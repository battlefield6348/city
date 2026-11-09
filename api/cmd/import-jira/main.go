// import-jira 把 Jira 專案匯入新工具；可重複執行，以 Jira 為準。只讀 Jira，不會改 Jira 上的資料。
//
//	set -a; source ~/.config/jira.env; set +a
//	DATABASE_URL=postgres://... go run ./cmd/import-jira -dry-run   # 先看報告，不寫入
//	DATABASE_URL=postgres://... go run ./cmd/import-jira            # 正式匯入
//
// Jira 連線讀 JIRA_URL、JIRA_USERNAME、JIRA_API_TOKEN；不要把它們寫進 repo。
// 附件存到 ATTACHMENTS_DIR，要跟 API 用的是同一個目錄（docker compose 的 attachments volume）。
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log"
	"os"
	"strings"

	"iini-city/api/internal/db"
	"iini-city/api/internal/importer"
	"iini-city/api/migrations"
)

func main() {
	project := flag.String("project", "IINI", "Jira 專案 key")
	board := flag.Int64("board", 34, "Jira 看板 id（列出所有 Sprint 用）")
	dryRun := flag.Bool("dry-run", false, "跑完整流程但不寫入，只看報告")
	flag.Parse()

	env := func(name string) string {
		v := os.Getenv(name)
		if v == "" {
			log.Fatalf("%s 未設定", name)
		}
		return v
	}
	src := &importer.HTTPSource{
		BaseURL: env("JIRA_URL"), Username: env("JIRA_USERNAME"), Token: env("JIRA_API_TOKEN"),
		Project: *project, BoardID: *board,
	}
	conn, err := db.Open(env("DATABASE_URL"))
	if err != nil {
		log.Fatalf("連線資料庫失敗: %v", err)
	}
	if err := migrations.Run(conn); err != nil {
		log.Fatalf("執行 migration 失敗: %v", err)
	}

	attachmentsDir := env("ATTACHMENTS_DIR")
	if err := os.MkdirAll(attachmentsDir, 0o750); err != nil {
		log.Fatalf("建立附件目錄失敗: %v", err)
	}
	rep, err := importer.Run(context.Background(), conn, src, importer.Options{DryRun: *dryRun, AttachmentsDir: attachmentsDir})
	printReport(rep, *dryRun)
	switch {
	case errors.Is(err, importer.ErrCollision):
		log.Fatalf("%v。過渡期請只在 Jira 開單；新工具自己開的工單要先處理掉才能再匯入", err)
	case err != nil:
		log.Fatalf("匯入失敗（已整批回滾）: %v", err)
	}
}

func printReport(r *importer.Report, dryRun bool) {
	if r == nil {
		return
	}
	if dryRun {
		fmt.Println("== 試跑（沒有寫入）==")
	}
	line := func(name string, c importer.Counts) {
		fmt.Printf("%-6s 新增 %d、更新 %d、接上 %d、救回 %d、略過 %d\n", name, c.Created, c.Updated, c.Linked, c.Restored, c.Skipped)
	}
	line("成員", r.Users)
	line("Sprint", r.Sprints)
	line("工單", r.Issues)
	line("關聯", r.Links)
	line("留言", r.Comments)
	line("附件", r.Attachments)
	if len(r.Collisions) > 0 {
		fmt.Println("撞號（新工具自己開的工單）：", strings.Join(r.Collisions, ", "))
	}
	if len(r.LinkedUsers) > 0 {
		fmt.Println("同名接上的成員（請確認是同一個人；接上後改用 Jira 內部 id 對應）：", strings.Join(r.LinkedUsers, ", "))
	}
	for _, m := range []struct {
		name string
		list []string
	}{{"工單", r.MissingInJira}, {"留言", r.MissingComments}, {"附件", r.MissingAttachments}, {"關聯", r.MissingLinks}} {
		if len(m.list) > 0 {
			fmt.Printf("Jira 已經沒有、新工具還留著的%s（沒有刪，請自行確認）：%s\n", m.name, strings.Join(m.list, ", "))
		}
	}
	for _, w := range r.Warnings {
		fmt.Println("注意：", w)
	}
}
