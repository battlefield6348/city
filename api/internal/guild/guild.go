// Package guild 是市政大樓冒險者公會（S130）布告欄的 AI 擬稿：把使用者寫的需求交給 OpenAI 相容的 LLM，
// 回傳草稿動作（create／update／comment）。只擬稿、不寫入；使用者在前端確認後才用一般工單 API 建立。
// 沒設定 LLM 時回 {"llm": false}，前端改用自己的規則解析（web/src/guild/draft.ts）。
package guild

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	"iini-city/api/internal/user"
)

// LLM 是 OpenAI 相容 API 的設定（環境變數 LLM_BASE_URL、LLM_API_KEY、LLM_MODEL）。
type LLM struct {
	BaseURL string
	APIKey  string
	Model   string
}

// Enabled：有金鑰，或明確設了網址（內網的 Ollama 不用金鑰；API 在容器裡，網址通常是主機 IP，不會是 localhost）。
func (l LLM) Enabled() bool {
	return l.APIKey != "" || l.BaseURL != ""
}

const defaultBaseURL = "https://api.openai.com/v1"

func (l LLM) url() string {
	if l.BaseURL == "" {
		return defaultBaseURL
	}
	return strings.TrimRight(l.BaseURL, "/")
}

const (
	maxText    = 4000
	maxContext = 30000
	// 每次都花 LLM 的錢：每人一口氣最多 burst 次（布告欄一次寫好幾張是逐張送），之後每 refill 補一次
	burst     = 5
	refill    = 3 * time.Second
	callLimit = 50 * time.Second // 整個擬稿（含 400 重試）的上限，要比 nginx 的 proxy_read_timeout 60 秒短
)

type draftReq struct {
	Text    string `json:"text"`
	Context string `json:"context"`
}

// Register 掛 POST /city/guild/draft（已登入、可寫的人）。
func Register(g *gin.RouterGroup, llm LLM) {
	client := &http.Client{}
	var mu sync.Mutex
	type bucket struct {
		tokens float64
		at     time.Time
	}
	buckets := map[int64]*bucket{} // 帳號 id 為鍵，大小受成員數限制
	g.POST("/city/guild/draft", func(c *gin.Context) {
		if !llm.Enabled() {
			c.JSON(200, gin.H{"llm": false})
			return
		}
		var req draftReq
		if c.ShouldBindJSON(&req) != nil || strings.TrimSpace(req.Text) == "" {
			c.JSON(400, gin.H{"error": "請輸入委託內容"})
			return
		}
		if utf8.RuneCountInString(req.Text) > maxText || utf8.RuneCountInString(req.Context) > maxContext {
			c.JSON(400, gin.H{"error": "委託內容太長"})
			return
		}
		u := user.Current(c)
		now := time.Now()
		mu.Lock()
		b := buckets[u.ID]
		if b == nil {
			b = &bucket{tokens: burst, at: now}
			buckets[u.ID] = b
		}
		b.tokens = min(burst, b.tokens+now.Sub(b.at).Seconds()/refill.Seconds())
		b.at = now
		ok := b.tokens >= 1
		if ok {
			b.tokens--
		}
		mu.Unlock()
		if !ok {
			c.JSON(429, gin.H{"error": "擬稿太頻繁，稍等幾秒再試"})
			return
		}
		ctx, cancel := context.WithTimeout(c.Request.Context(), callLimit)
		defer cancel()
		out, err := callLLM(ctx, client, llm, systemPrompt(u.DisplayName, u.ID, req.Context, now), req.Text)
		if err != nil {
			// 原因只記在伺服器（錯誤字串可能含內部的 LLM 網址）
			log.Printf("guild: LLM 擬稿失敗: %v", err)
			c.JSON(502, gin.H{"error": "AI 擬稿暫時失敗"})
			return
		}
		c.JSON(200, gin.H{"llm": true, "model": llm.Model, "reply": out.Reply, "actions": out.Actions, "notes": out.Notes})
	})
}

type llmResult struct {
	Reply   string            `json:"reply"`
	Actions []json.RawMessage `json:"actions"`
	Notes   []string          `json:"notes"`
}

// callLLM 照原型 server.js：先要求 JSON 格式，模型不支援（400）就拿掉再試一次；回應取第一個 { 到最後一個 }。
func callLLM(ctx context.Context, client *http.Client, llm LLM, system, text string) (*llmResult, error) {
	body := map[string]any{
		"model":           llm.Model,
		"temperature":     0.2,
		"messages":        []map[string]string{{"role": "system", "content": system}, {"role": "user", "content": text}},
		"response_format": map[string]string{"type": "json_object"},
	}
	res, err := post(ctx, client, llm, body)
	if err == nil && res.StatusCode == 400 {
		res.Body.Close()
		delete(body, "response_format")
		res, err = post(ctx, client, llm, body)
	}
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode >= 300 {
		return nil, fmt.Errorf("LLM 回應 %d", res.StatusCode)
	}
	var data struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if json.Unmarshal(raw, &data) != nil || len(data.Choices) == 0 {
		return nil, fmt.Errorf("LLM 回應格式不對")
	}
	content := data.Choices[0].Message.Content
	i, j := strings.Index(content, "{"), strings.LastIndex(content, "}")
	var out llmResult
	if i < 0 || j < i || json.Unmarshal([]byte(content[i:j+1]), &out) != nil {
		return nil, fmt.Errorf("LLM 沒有回 JSON")
	}
	return &out, nil
}

func post(ctx context.Context, client *http.Client, llm LLM, body any) (*http.Response, error) {
	buf, _ := json.Marshal(body)
	req, err := http.NewRequestWithContext(ctx, "POST", llm.url()+"/chat/completions", bytes.NewReader(buf))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	if llm.APIKey != "" {
		req.Header.Set("Authorization", "Bearer "+llm.APIKey)
	}
	return client.Do(req)
}

// systemPrompt 照原型 server.js 的 buildPrompt；成員、Epic、Sprint、進行中工單那幾段由前端照目前登入者看得到的資料組好（context）。
func systemPrompt(name string, id int64, context string, now time.Time) string {
	taipei := time.FixedZone("Asia/Taipei", 8*3600)
	return fmt.Sprintf(`你是 IINI City 專案管理系統的開單助理。把使用者的自然語言轉成 IINI API 動作，只輸出 JSON。

今天日期（台北）：%s
目前使用者：%s (id %d)，「我」指的是他。

## 欄位規則
- type：epic | story | task | bug | feature | subtask（沒講就用 task；描述錯誤/異常/修復用 bug）
- status：todo | idea | in_progress | in_review | done
- priority：highest | high | medium | low | lowest（沒講用 medium）
- 層級：epic 不能有 parent_key；story/task/bug/feature 的 parent_key 只能是 epic 或 null；subtask 一定要有 parent_key 且父層是 story/task/bug/feature
- sprint_id 只有 story/task/bug/feature 能填；「這個 sprint / 本期」用 active 那個
- story_points 0~999 最多一位小數，epic 不能填
- due_date 格式 YYYY-MM-DD
- summary 簡潔明確（可沿用團隊習慣的前綴如 [APP]、[後端]、[UI/UX]）；description 用 Markdown，整理需求與驗收條件
- 找不到對應的人或 epic 就填 null，不要亂猜

%s

## 輸出格式
{
  "reply": "用一句有遊戲感的繁體中文回覆使用者（例如：收到！已擬好 2 張委託卷軸）",
  "actions": [
    {"op": "create", "fields": {"type": "task", "summary": "...", "description": "...", "priority": "medium", "assignee_id": null, "parent_key": null, "sprint_id": null, "due_date": null, "story_points": null, "labels": []}},
    {"op": "update", "key": "IINI-12", "fields": {"status": "in_progress"}},
    {"op": "comment", "key": "IINI-12", "body": "Markdown 留言"}
  ],
  "notes": ["需要使用者注意或確認的事項"]
}
update 的 fields 只放要改的欄位。一句話可以產生多個動作。`, now.In(taipei).Format("2006-01-02"), name, id, context)
}
