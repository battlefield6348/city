// admin 建立管理員帳號（用來建第一個 admin，之後的帳號由 admin 在網頁上建）。
//
//	echo -n '<密碼>' | DATABASE_URL=... go run ./cmd/admin -username jason -name Jason
//
// 密碼從 stdin 讀，避免留在 shell 歷史與 process 列表。
package main

import (
	"bufio"
	"flag"
	"log"
	"os"
	"strings"

	"iini-city/api/internal/db"
	"iini-city/api/internal/user"
	"iini-city/api/migrations"
)

func main() {
	username := flag.String("username", "", "帳號（小寫英數字）")
	name := flag.String("name", "", "顯示名稱")
	flag.Parse()
	if *username == "" || *name == "" {
		log.Fatal("用法: echo -n '<密碼>' | go run ./cmd/admin -username <帳號> -name <顯示名稱>")
	}

	password, err := bufio.NewReader(os.Stdin).ReadString('\n')
	if err != nil && password == "" {
		log.Fatal("請從 stdin 輸入密碼")
	}
	password = strings.TrimRight(password, "\r\n")
	if err := user.ValidatePassword(password); err != nil {
		log.Fatal(err)
	}
	normalized, err := user.NormalizeUsername(*username)
	if err != nil {
		log.Fatal(err)
	}

	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		log.Fatal("DATABASE_URL 未設定")
	}
	conn, err := db.Open(dsn)
	if err != nil {
		log.Fatalf("連線資料庫失敗: %v", err)
	}
	if err := migrations.Run(conn); err != nil {
		log.Fatalf("執行 migration 失敗: %v", err)
	}

	hash, err := user.HashPassword(password)
	if err != nil {
		log.Fatal(err)
	}
	u := user.User{
		Username:     normalized,
		DisplayName:  *name,
		PasswordHash: &hash,
		Role:         user.RoleAdmin,
		Active:       true,
	}
	if err := conn.Create(&u).Error; err != nil {
		log.Fatalf("建立帳號失敗: %v", err)
	}
	log.Printf("已建立管理員 %s（id=%d）", u.Username, u.ID)
}
