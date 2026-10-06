package db

import (
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

// Open 以 DSN（postgres://... 或 key=value 格式）連線 PostgreSQL。
func Open(dsn string) (*gorm.DB, error) {
	return gorm.Open(postgres.Open(dsn), &gorm.Config{})
}
