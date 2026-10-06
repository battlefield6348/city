package main

import (
	"log"
	"os"

	"iini-city/api/internal/db"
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

	conn, err := db.Open(dsn)
	if err != nil {
		log.Fatalf("連線資料庫失敗: %v", err)
	}
	if err := migrations.Run(conn); err != nil {
		log.Fatalf("執行 migration 失敗: %v", err)
	}

	if err := server.NewRouter(conn).Run(":" + port); err != nil {
		log.Fatal(err)
	}
}
