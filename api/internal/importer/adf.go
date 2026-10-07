package importer

import (
	"encoding/json"
	"fmt"
	"regexp"
	"sort"
	"strings"
	"time"
)

// adfNode 是 Atlassian Document Format 的節點（只取轉換用得到的部分）。
type adfNode struct {
	Type    string         `json:"type"`
	Text    string         `json:"text"`
	Attrs   map[string]any `json:"attrs"`
	Marks   []adfMark      `json:"marks"`
	Content []adfNode      `json:"content"`
}

type adfMark struct {
	Type  string         `json:"type"`
	Attrs map[string]any `json:"attrs"`
}

type adfConverter struct{ unknown map[string]bool }

// ADFToMarkdown 把 Jira 的 ADF 轉成 Markdown（給前端 markdown-it 渲染）。
// 第二個回傳值是不認得的節點類型（已盡量取出裡面的文字），給匯入報告用。
// 對照的節點清單見設計文件 S6「開工前提查證結果」。
func ADFToMarkdown(raw json.RawMessage) (string, []string) {
	if len(raw) == 0 || string(raw) == "null" {
		return "", nil
	}
	var doc adfNode
	if err := json.Unmarshal(raw, &doc); err != nil {
		return "", []string{"無法解析的 ADF"}
	}
	c := &adfConverter{unknown: map[string]bool{}}
	md := strings.TrimSpace(c.blocks(doc.Content))
	unknown := make([]string, 0, len(c.unknown))
	for t := range c.unknown {
		unknown = append(unknown, t)
	}
	sort.Strings(unknown)
	return md, unknown
}

func attrString(attrs map[string]any, key string) string {
	if v, ok := attrs[key].(string); ok {
		return v
	}
	return ""
}

func attrInt(attrs map[string]any, key string, def int) int {
	if v, ok := attrs[key].(float64); ok {
		return int(v)
	}
	return def
}

// blocks 把一串區塊節點各自轉換後用空行隔開。
func (c *adfConverter) blocks(nodes []adfNode) string {
	var parts []string
	for _, n := range nodes {
		if s := c.block(n); s != "" {
			parts = append(parts, s)
		}
	}
	return strings.Join(parts, "\n\n")
}

func (c *adfConverter) block(n adfNode) string {
	switch n.Type {
	case "paragraph":
		return escapeLineStarts(c.inline(n.Content))
	case "heading":
		return strings.Repeat("#", min(max(attrInt(n.Attrs, "level", 1), 1), 6)) + " " + c.inline(n.Content)
	case "bulletList":
		return c.list(n, func(int) string { return "- " })
	case "orderedList":
		start := attrInt(n.Attrs, "order", 1)
		return c.list(n, func(i int) string { return fmt.Sprintf("%d. ", start+i) })
	case "taskList":
		var lines []string
		for _, item := range n.Content {
			// ADF 的巢狀待辦是 taskList 直接包 taskList（不經過 taskItem），往內縮一層
			if item.Type == "taskList" {
				for _, l := range strings.Split(c.block(item), "\n") {
					lines = append(lines, "  "+l)
				}
				continue
			}
			box := "- [ ] "
			if attrString(item.Attrs, "state") == "DONE" {
				box = "- [x] "
			}
			lines = append(lines, box+c.inline(item.Content))
		}
		return strings.Join(lines, "\n")
	case "codeBlock":
		code := plainText(n.Content)
		// 內容有 ``` 時圍欄要比它長，不然會提早結束
		fence := strings.Repeat("`", max(3, longestRun(code, '`')+1))
		return fence + attrString(n.Attrs, "language") + "\n" + code + "\n" + fence
	case "blockquote":
		lines := strings.Split(c.blocks(n.Content), "\n")
		for i, l := range lines {
			lines[i] = strings.TrimRight("> "+l, " ")
		}
		return strings.Join(lines, "\n")
	case "rule":
		return "---"
	case "table":
		return c.table(n)
	case "mediaSingle", "mediaGroup":
		var parts []string
		for _, m := range n.Content {
			parts = append(parts, mediaText(m))
		}
		return strings.Join(parts, "\n\n")
	case "media":
		return mediaText(n)
	case "blockCard", "embedCard":
		if url := attrString(n.Attrs, "url"); url != "" {
			return "<" + escapeURL(url) + ">"
		}
		return ""
	case "expand", "nestedExpand":
		title := attrString(n.Attrs, "title")
		body := c.blocks(n.Content)
		if title == "" {
			return body
		}
		return "**" + escapeText(title) + "**\n\n" + body
	}
	// 不認得的區塊：記下來，盡量取出裡面的內容
	c.unknown[n.Type] = true
	if len(n.Content) > 0 {
		return c.blocks(n.Content)
	}
	return escapeText(n.Text)
}

// list 轉換清單；項目內第一個區塊接在符號後面，其餘（例如巢狀清單）往內縮。
func (c *adfConverter) list(n adfNode, marker func(i int) string) string {
	var items []string
	for i, item := range n.Content {
		m := marker(i)
		indent := strings.Repeat(" ", len(m))
		var parts []string
		for _, b := range item.Content {
			if s := c.block(b); s != "" {
				parts = append(parts, s)
			}
		}
		lines := strings.Split(strings.Join(parts, "\n"), "\n")
		for k := range lines {
			if k == 0 {
				lines[k] = m + lines[k]
			} else if lines[k] != "" {
				lines[k] = indent + lines[k]
			}
		}
		items = append(items, strings.Join(lines, "\n"))
	}
	return strings.Join(items, "\n")
}

// table 轉成 GFM 表格：第一列當標題列；儲存格內換行改空白、| 要跳脫。
func (c *adfConverter) table(n adfNode) string {
	var rows [][]string
	cols := 0
	for _, r := range n.Content {
		var cells []string
		for _, cell := range r.Content {
			s := strings.ReplaceAll(c.blocks(cell.Content), "\n", " ")
			cells = append(cells, strings.ReplaceAll(s, "|", `\|`))
		}
		cols = max(cols, len(cells))
		rows = append(rows, cells)
	}
	if len(rows) == 0 || cols == 0 {
		return ""
	}
	line := func(cells []string) string {
		for len(cells) < cols {
			cells = append(cells, "")
		}
		return "| " + strings.Join(cells, " | ") + " |"
	}
	out := []string{line(rows[0]), line(strings.Split(strings.Repeat("---,", cols-1)+"---", ","))}
	for _, r := range rows[1:] {
		out = append(out, line(r))
	}
	return strings.Join(out, "\n")
}

// mediaText：內嵌圖片轉成文字提示（使用者決定），圖片本身在附件區看。
func mediaText(m adfNode) string {
	if alt := attrString(m.Attrs, "alt"); alt != "" {
		return "📎 附件：" + alt
	}
	return "📎 附件"
}

func (c *adfConverter) inline(nodes []adfNode) string {
	var b strings.Builder
	for _, n := range nodes {
		switch n.Type {
		case "text":
			b.WriteString(applyMarks(n.Text, n.Marks))
		case "hardBreak":
			// 前端 markdown-it 開了 breaks，單一換行就會換行
			b.WriteString("\n")
		case "inlineCard":
			if url := attrString(n.Attrs, "url"); url != "" {
				b.WriteString("<" + escapeURL(url) + ">")
			}
		case "emoji":
			if t := attrString(n.Attrs, "text"); t != "" && !strings.HasPrefix(t, ":") {
				b.WriteString(t)
			} else {
				b.WriteString(escapeText(attrString(n.Attrs, "shortName")))
			}
		case "mention":
			b.WriteString("@" + escapeText(strings.TrimPrefix(attrString(n.Attrs, "text"), "@")))
		case "status":
			b.WriteString("[" + escapeText(attrString(n.Attrs, "text")) + "]")
		case "date":
			if ms, err := json.Number(attrString(n.Attrs, "timestamp")).Int64(); err == nil {
				b.WriteString(time.UnixMilli(ms).In(taipei).Format("2006-01-02"))
			}
		default:
			c.unknown[n.Type] = true
			if len(n.Content) > 0 {
				b.WriteString(c.inline(n.Content))
			} else {
				b.WriteString(escapeText(n.Text))
			}
		}
	}
	return b.String()
}

// applyMarks 套用文字格式；程式碼 mark 裡的文字不跳脫。底線、文字顏色等 Markdown 沒有的格式直接忽略。
// 前後的空白放到記號外面（Jira 常把空白切進粗體的 text node），`** 粗 **` 在 Markdown 不會變粗體。
func applyMarks(text string, marks []adfMark) string {
	if len(marks) > 0 {
		trimmed := strings.TrimSpace(text)
		if trimmed == "" {
			return text
		}
		if trimmed != text {
			lead := text[:strings.Index(text, trimmed)]
			return lead + applyMarks(trimmed, marks) + text[len(lead)+len(trimmed):]
		}
	}
	has := func(t string) *adfMark {
		for k := range marks {
			if marks[k].Type == t {
				return &marks[k]
			}
		}
		return nil
	}
	s := escapeText(text)
	if has("code") != nil {
		fence := "`"
		if strings.Contains(text, "`") {
			fence = "``"
		}
		s = fence + text + fence
	}
	if has("strong") != nil {
		s = "**" + s + "**"
	}
	if has("em") != nil {
		s = "*" + s + "*"
	}
	if has("strike") != nil {
		s = "~~" + s + "~~"
	}
	if l := has("link"); l != nil {
		if href := attrString(l.Attrs, "href"); href != "" {
			s = "[" + s + "](" + escapeURL(href) + ")"
		}
	}
	return s
}

var markdownEscaper = strings.NewReplacer(`\`, `\\`, "*", `\*`, "_", `\_`, "`", "\\`", "[", `\[`, "]", `\]`, "~", `\~`)

// escapeText 跳脫一般文字裡會被當成 Markdown 格式的符號。
func escapeText(s string) string { return markdownEscaper.Replace(s) }

// escapeURL 把網址裡會讓 Markdown 提早結束連結的字元編碼（例如 `)` 後面接 `![...](...)` 會插入外部圖片）。
var escapeURL = strings.NewReplacer(" ", "%20", "(", "%28", ")", "%29", "<", "%3C", ">", "%3E", "[", "%5B", "]", "%5D").Replace

// lineStartPattern 是行首會被當成標題、引用、清單的寫法。
var lineStartPattern = regexp.MustCompile(`^(#{1,6}\s|>|[-+]\s|\d+[.)]\s)`)

// escapeLineStarts：段落裡每一行開頭的 # > - + 1. 是一般文字，要跳脫才不會變成標題、引用或清單。
func escapeLineStarts(s string) string {
	lines := strings.Split(s, "\n")
	for i, l := range lines {
		m := lineStartPattern.FindString(l)
		switch {
		case m == "":
		case m[0] >= '0' && m[0] <= '9':
			// 「1. 」把 . 或 ) 跳脫
			lines[i] = m[:len(m)-2] + `\` + l[len(m)-2:]
		default:
			lines[i] = `\` + l
		}
	}
	return strings.Join(lines, "\n")
}

// longestRun 回傳 s 裡連續出現 c 的最長長度。
func longestRun(s string, c rune) int {
	best, cur := 0, 0
	for _, r := range s {
		if r == c {
			cur++
			best = max(best, cur)
		} else {
			cur = 0
		}
	}
	return best
}

// plainText 取節點裡的純文字（程式碼區塊用，不跳脫）。
func plainText(nodes []adfNode) string {
	var b strings.Builder
	for _, n := range nodes {
		if n.Type == "hardBreak" {
			b.WriteString("\n")
		}
		b.WriteString(n.Text)
		b.WriteString(plainText(n.Content))
	}
	return b.String()
}
