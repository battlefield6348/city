package importer

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// HTTPSource 透過 Jira REST API（Basic Auth：帳號 + API token）讀資料；只讀不寫。
type HTTPSource struct {
	BaseURL  string // 例如 https://xxx.atlassian.net
	Username string
	Token    string
	Project  string // Jira 專案 key，例如 IINI
	BoardID  int64  // 看板 id，用來列出所有 Sprint（含沒有工單的未開始 Sprint）
	Client   *http.Client
}

// issueFields 是匯入用到的欄位；customfield_10020 是 IINI 的 Sprint 欄位，customfield_10016 是點數。
var issueFields = []string{"summary", "issuetype", "status", "priority", "description", "parent", "assignee", "reporter",
	"labels", "duedate", "created", "updated", "customfield_10020", "customfield_10016", "issuelinks", "comment", "attachment"}

func (s *HTTPSource) client() *http.Client {
	if s.Client != nil {
		return s.Client
	}
	return &http.Client{Timeout: 60 * time.Second}
}

func (s *HTTPSource) do(ctx context.Context, method, path string, body any, out any) error {
	var rd io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return err
		}
		rd = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, strings.TrimRight(s.BaseURL, "/")+path, rd)
	if err != nil {
		return err
	}
	req.SetBasicAuth(s.Username, s.Token)
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := s.client().Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode >= 300 {
		msg, _ := io.ReadAll(io.LimitReader(res.Body, 500))
		return fmt.Errorf("Jira %s %s 回 %d: %s", method, path, res.StatusCode, msg)
	}
	return json.NewDecoder(res.Body).Decode(out)
}

// Issues 用 POST /rest/api/3/search/jql 依單號順序分頁讀完整個專案。
func (s *HTTPSource) Issues(ctx context.Context) ([]JiraIssue, error) {
	var all []JiraIssue
	token := ""
	for {
		body := map[string]any{"jql": fmt.Sprintf("project = %q ORDER BY key ASC", s.Project), "maxResults": 100, "fields": issueFields}
		if token != "" {
			body["nextPageToken"] = token
		}
		var page struct {
			Issues        []JiraIssue `json:"issues"`
			NextPageToken string      `json:"nextPageToken"`
		}
		if err := s.do(ctx, "POST", "/rest/api/3/search/jql", body, &page); err != nil {
			return nil, err
		}
		all = append(all, page.Issues...)
		if page.NextPageToken == "" {
			break
		}
		token = page.NextPageToken
	}
	// 單上內嵌的留言有上限；不夠的另外分頁抓完
	for k := range all {
		c := &all[k].Fields.Comment
		for c.Total > len(c.Comments) {
			var page struct {
				Comments []JiraComment `json:"comments"`
			}
			path := fmt.Sprintf("/rest/api/3/issue/%s/comment?startAt=%d&maxResults=100", url.PathEscape(all[k].ID), len(c.Comments))
			if err := s.do(ctx, "GET", path, nil, &page); err != nil {
				return nil, err
			}
			if len(page.Comments) == 0 {
				break
			}
			c.Comments = append(c.Comments, page.Comments...)
		}
	}
	return all, nil
}

// Sprints 用 Agile API 分頁讀看板上所有 Sprint。
func (s *HTTPSource) Sprints(ctx context.Context) ([]JiraSprint, error) {
	var all []JiraSprint
	for start := 0; ; {
		var page struct {
			Values []JiraSprint `json:"values"`
			IsLast bool         `json:"isLast"`
		}
		path := fmt.Sprintf("/rest/agile/1.0/board/%d/sprint?startAt=%d&maxResults=50", s.BoardID, start)
		if err := s.do(ctx, "GET", path, nil, &page); err != nil {
			return nil, err
		}
		all = append(all, page.Values...)
		if page.IsLast || len(page.Values) == 0 {
			return all, nil
		}
		start += len(page.Values)
	}
}

// Attachment 下載附件內容；Jira 會轉址到 media 服務（轉到別的網域時 Go 會自動拿掉 Authorization）。
func (s *HTTPSource) Attachment(ctx context.Context, id string) (io.ReadCloser, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", strings.TrimRight(s.BaseURL, "/")+"/rest/api/3/attachment/content/"+url.PathEscape(id), nil)
	if err != nil {
		return nil, err
	}
	req.SetBasicAuth(s.Username, s.Token)
	res, err := s.client().Do(req)
	if err != nil {
		// url.Error 會帶上最後一跳的網址（media 服務的網址可能含短效 token），只留底層錯誤
		var uerr *url.Error
		if errors.As(err, &uerr) {
			err = uerr.Err
		}
		return nil, fmt.Errorf("下載 Jira 附件 %s 失敗: %w", id, err)
	}
	if res.StatusCode >= 300 {
		res.Body.Close()
		return nil, fmt.Errorf("下載 Jira 附件 %s 回 %d", id, res.StatusCode)
	}
	return res.Body, nil
}
