package main

import (
	"log"
	"os"

	"iini-city/api/internal/db"
	"iini-city/api/internal/guild"
	"iini-city/api/internal/server"
	"iini-city/api/migrations"
)

func main() {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		log.Fatal("DATABASE_URL 未設定")
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	attachmentsDir := os.Getenv("ATTACHMENTS_DIR")
	if attachmentsDir == "" {
		attachmentsDir = "/data/attachments"
	}
	if err := os.MkdirAll(attachmentsDir, 0o750); err != nil {
		log.Fatalf("建立附件目錄失敗: %v", err)
	}

	conn, err := db.Open(dsn)
	if err != nil {
		log.Fatalf("連線資料庫失敗: %v", err)
	}
	if err := migrations.Run(conn); err != nil {
		log.Fatalf("執行 migration 失敗: %v", err)
	}

	if err := server.NewRouter(conn, server.Config{AttachmentsDir: attachmentsDir, LLM: llmConfig()}).Run(":" + port); err != nil {
		log.Fatal(err)
	}
}

// llmConfig 讀公會 AI 擬稿的模型設定（S130，OpenAI 相容 API）；LLM_API_KEY 沒設而且不是本機模型就不啟用。
func llmConfig() guild.LLM {
	l := guild.LLM{BaseURL: os.Getenv("LLM_BASE_URL"), APIKey: os.Getenv("LLM_API_KEY"), Model: os.Getenv("LLM_MODEL")}
	if l.BaseURL == "" {
		l.BaseURL = "https://api.openai.com/v1"
	}
	if l.Model == "" {
		l.Model = "gpt-4o-mini"
	}
	return l
}
