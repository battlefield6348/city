// Package testutil 提供連真實 PostgreSQL 的測試輔助。
package testutil

import (
	"fmt"
	"os"
	"strings"
	"testing"

	"gorm.io/gorm"

	"iini-city/api/internal/db"
	"iini-city/api/migrations"
)

// NewDB 為每個測試套件準備獨立的資料庫 iini_test_<name>（不存在就建立），
// 跑完 migration 並清空所有資料表。各套件用不同資料庫，go test 平行跑套件時才不會互相清掉資料。
//
// 連線位置取 TEST_DATABASE_URL 的主機與帳密，預設連 docker compose 起的 postgres。
func NewDB(t *testing.T, name string) *gorm.DB {
	t.Helper()
	base := os.Getenv("TEST_DATABASE_URL")
	if base == "" {
		base = "postgres://iini:iini@localhost:5432/iini?sslmode=disable"
	}
	dbName := "iini_test_" + name

	admin, err := db.Open(base)
	if err != nil {
		t.Fatalf("連線測試資料庫失敗（docker compose up -d postgres 了嗎？）: %v", err)
	}
	var exists bool
	if err := admin.Raw(`SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = ?)`, dbName).Scan(&exists).Error; err != nil {
		t.Fatal(err)
	}
	if !exists {
		if err := admin.Exec(fmt.Sprintf(`CREATE DATABASE %q`, dbName)).Error; err != nil {
			t.Fatal(err)
		}
	}
	if sqlDB, err := admin.DB(); err == nil {
		sqlDB.Close()
	}

	conn, err := db.Open(replaceDBName(base, dbName))
	if err != nil {
		t.Fatal(err)
	}
	if err := migrations.Run(conn); err != nil {
		t.Fatalf("migration 失敗: %v", err)
	}
	if err := conn.Exec(`
DO $$ DECLARE r RECORD; BEGIN
	FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'migrations' LOOP
		EXECUTE 'TRUNCATE TABLE ' || quote_ident(r.tablename) || ' RESTART IDENTITY CASCADE';
	END LOOP;
END $$;`).Error; err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if sqlDB, err := conn.DB(); err == nil {
			sqlDB.Close()
		}
	})
	return conn
}

// replaceDBName 把 postgres://.../<db>?... 的資料庫名稱換掉。
func replaceDBName(url, dbName string) string {
	query := ""
	if i := strings.Index(url, "?"); i >= 0 {
		url, query = url[:i], url[i:]
	}
	return url[:strings.LastIndex(url, "/")+1] + dbName + query
}
