// Package importer 把 Jira 專案的資料匯入新工具（可重複執行，Jira 為準）。
package importer

import (
	"context"
	"encoding/json"
	"io"
)

// 以下型別只取匯入用得到的欄位，形狀照 Jira REST API v3 / Agile 1.0 的回應。

type JiraUser struct {
	AccountID    string `json:"accountId"`
	DisplayName  string `json:"displayName"`
	EmailAddress string `json:"emailAddress"`
}

type JiraSprint struct {
	ID           int64  `json:"id"`
	Name         string `json:"name"`
	State        string `json:"state"` // future / active / closed
	Goal         string `json:"goal"`
	StartDate    string `json:"startDate"`
	EndDate      string `json:"endDate"`
	CompleteDate string `json:"completeDate"`
}

type JiraComment struct {
	ID      string          `json:"id"`
	Author  *JiraUser       `json:"author"`
	Body    json.RawMessage `json:"body"`
	Created string          `json:"created"`
	Updated string          `json:"updated"`
}

type JiraAttachment struct {
	ID       string    `json:"id"`
	Filename string    `json:"filename"`
	Author   *JiraUser `json:"author"`
	Created  string    `json:"created"`
	Size     int64     `json:"size"`
}

type jiraRef struct {
	ID  string `json:"id"`
	Key string `json:"key"`
}

type JiraIssue struct {
	ID     string `json:"id"`
	Key    string `json:"key"`
	Fields struct {
		Summary   string `json:"summary"`
		IssueType struct {
			Name string `json:"name"`
		} `json:"issuetype"`
		Status struct {
			Name           string `json:"name"`
			StatusCategory struct {
				Key string `json:"key"`
			} `json:"statusCategory"`
		} `json:"status"`
		Priority *struct {
			Name string `json:"name"`
		} `json:"priority"`
		Description json.RawMessage `json:"description"`
		Parent      *jiraRef        `json:"parent"`
		Assignee    *JiraUser       `json:"assignee"`
		Reporter    *JiraUser       `json:"reporter"`
		Labels      []string        `json:"labels"`
		DueDate     *string         `json:"duedate"`
		Created     string          `json:"created"`
		Updated     string          `json:"updated"`
		// IINI 的 Sprint 欄位是 customfield_10020（一張工單待過的所有 Sprint，依時間先後）
		Sprints []JiraSprint `json:"customfield_10020"`
		// IINI 的點數欄位是 customfield_10016（Story point estimate），沒填是 null
		StoryPoints *float64 `json:"customfield_10016"`
		IssueLinks  []struct {
			ID   string `json:"id"`
			Type struct {
				Name string `json:"name"`
			} `json:"type"`
			OutwardIssue *jiraRef `json:"outwardIssue"`
		} `json:"issuelinks"`
		Comment struct {
			Total    int           `json:"total"`
			Comments []JiraComment `json:"comments"`
		} `json:"comment"`
		Attachment []JiraAttachment `json:"attachment"`
	} `json:"fields"`
}

// Source 是資料來源；正式用 HTTPSource 打 Jira，測試用假資料。
type Source interface {
	Issues(ctx context.Context) ([]JiraIssue, error)
	Sprints(ctx context.Context) ([]JiraSprint, error)
	// Attachment 下載附件內容（S6-2 用）
	Attachment(ctx context.Context, id string) (io.ReadCloser, error)
}
