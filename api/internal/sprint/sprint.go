// Package sprint 處理 Sprint 的建立、開始、結束與 API。
package sprint

import (
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"iini-city/api/internal/issue"
	"iini-city/api/internal/user"
)

type State string

const (
	StateFuture State = "future"
	StateActive State = "active"
	StateClosed State = "closed"
)

// DefaultLength 是開始 Sprint 沒給結束日時的長度（IINI 慣例兩週）。
const DefaultLength = 14 * 24 * time.Hour

type Sprint struct {
	ID          int64       `json:"id"`
	Name        string      `json:"name"`
	Goal        string      `json:"goal"`
	State       State       `json:"state"`
	StartDate   *issue.Date `json:"start_date"`
	EndDate     *issue.Date `json:"end_date"`
	CompletedAt *time.Time  `json:"completed_at"`
	CreatedAt   time.Time   `json:"created_at"`
	UpdatedAt   time.Time   `json:"updated_at"`
}

type errBadRequest struct{ msg string }

func (e errBadRequest) Error() string { return e.msg }

func badRequest(format string, args ...any) error { return errBadRequest{fmt.Sprintf(format, args...)} }

var errNotFound = errors.New("找不到這個 Sprint")

func abort(c *gin.Context, code int, msg string) {
	c.AbortWithStatusJSON(code, gin.H{"error": msg})
}

func respondErr(c *gin.Context, err error, fallback string) {
	var bad errBadRequest
	switch {
	case errors.As(err, &bad):
		abort(c, http.StatusBadRequest, bad.msg)
	case errors.Is(err, errNotFound), errors.Is(err, gorm.ErrRecordNotFound):
		abort(c, http.StatusNotFound, errNotFound.Error())
	default:
		abort(c, http.StatusInternalServerError, fallback)
	}
}

// Register 掛上 Sprint API；建立、開始、結束只給管理員（requireAdmin，常被誤按，使用者決定），
// 改名稱、目標、日期所有能編輯的人都可以。
func Register(g *gin.RouterGroup, db *gorm.DB, requireAdmin gin.HandlerFunc) {
	g.GET("", list(db))
	g.POST("", requireAdmin, create(db))
	g.PATCH("/:id", update(db))
	g.POST("/:id/start", requireAdmin, start(db))
	g.POST("/:id/complete", requireAdmin, complete(db))
}

// list 依「進行中 → 未開始（舊到新）→ 已結束（新到舊）」排序。
func list(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var sprints []Sprint
		err := db.Order("CASE state WHEN 'active' THEN 0 WHEN 'future' THEN 1 ELSE 2 END").
			Order("CASE WHEN state = 'closed' THEN -id ELSE id END").Find(&sprints).Error
		if err != nil {
			abort(c, http.StatusInternalServerError, "讀取 Sprint 失敗")
			return
		}
		c.JSON(http.StatusOK, sprints)
	}
}

func parseOptionalDate(s *string, name string) (*issue.Date, error) {
	if s == nil {
		return nil, nil
	}
	d, err := issue.ParseDate(*s)
	if err != nil {
		return nil, badRequest("%s格式應為 YYYY-MM-DD", name)
	}
	return &d, nil
}

func checkRange(start, end *issue.Date) error {
	if start != nil && end != nil && end.Before(start.Time) {
		return badRequest("結束日不能早於開始日")
	}
	return nil
}

// lockSprint 鎖住 Sprint 列；結束 Sprint 與排工單（issue.checkSprint 的 FOR SHARE）因此互斥。
func lockSprint(tx *gorm.DB, idParam string) (*Sprint, error) {
	id, err := strconv.ParseInt(idParam, 10, 64)
	if err != nil {
		return nil, errNotFound
	}
	var s Sprint
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&s, id).Error; err != nil {
		return nil, err
	}
	return &s, nil
}

type dateBody struct {
	StartDate *string `json:"start_date"`
	EndDate   *string `json:"end_date"`
}

func (b dateBody) parse() (start, end *issue.Date, err error) {
	if start, err = parseOptionalDate(b.StartDate, "開始日"); err != nil {
		return
	}
	if end, err = parseOptionalDate(b.EndDate, "結束日"); err != nil {
		return
	}
	err = checkRange(start, end)
	return
}

// create 建立未開始的 Sprint；沒給名稱就用「IINI 衝刺 <目前數量+1>」（沿用 Jira 的命名）。
func create(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Name string `json:"name"`
			Goal string `json:"goal"`
			dateBody
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		startDate, endDate, err := req.parse()
		if err != nil {
			respondErr(c, err, "建立 Sprint 失敗")
			return
		}
		s := Sprint{Name: strings.TrimSpace(req.Name), Goal: strings.TrimSpace(req.Goal), State: StateFuture, StartDate: startDate, EndDate: endDate}
		if s.Name == "" {
			var n int64
			if err := db.Model(&Sprint{}).Count(&n).Error; err != nil {
				abort(c, http.StatusInternalServerError, "建立 Sprint 失敗")
				return
			}
			s.Name = fmt.Sprintf("IINI 衝刺 %d", n+1)
		}
		if err := db.Create(&s).Error; err != nil {
			abort(c, http.StatusInternalServerError, "建立 Sprint 失敗")
			return
		}
		c.JSON(http.StatusCreated, s)
	}
}

// update 修改名稱、目標、日期；已結束的 Sprint 不能改。
// 日期只有管理員能改（跟開始、結束一樣怕誤改，使用者決定）；管理員的 API token 已被降成成員，一樣擋。
func update(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Name *string `json:"name"`
			Goal *string `json:"goal"`
			dateBody
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		if (req.StartDate != nil || req.EndDate != nil) && user.Current(c).Role != user.RoleAdmin {
			abort(c, http.StatusForbidden, "需要管理員權限")
			return
		}
		var s *Sprint
		err := db.Transaction(func(tx *gorm.DB) error {
			var err error
			if s, err = lockSprint(tx, c.Param("id")); err != nil {
				return err
			}
			if s.State == StateClosed {
				return badRequest("Sprint 已結束，不能修改")
			}
			startDate, endDate, err := req.parse()
			if err != nil {
				return err
			}
			changes := map[string]any{"updated_at": time.Now()}
			if req.Name != nil {
				name := strings.TrimSpace(*req.Name)
				if name == "" {
					return badRequest("請輸入 Sprint 名稱")
				}
				changes["name"] = name
			}
			if req.Goal != nil {
				changes["goal"] = strings.TrimSpace(*req.Goal)
			}
			if startDate != nil {
				changes["start_date"] = *startDate
			} else {
				startDate = s.StartDate
			}
			if endDate != nil {
				changes["end_date"] = *endDate
			} else {
				endDate = s.EndDate
			}
			if err := checkRange(startDate, endDate); err != nil {
				return err
			}
			if err := tx.Model(s).Updates(changes).Error; err != nil {
				return err
			}
			return tx.First(s, s.ID).Error
		})
		if err != nil {
			respondErr(c, err, "更新 Sprint 失敗")
			return
		}
		c.JSON(http.StatusOK, s)
	}
}

// start 開始 Sprint。開始日預設今天（不用預先存的計畫日期，使用者決定）；
// 結束日預設今天加上原計畫長度，沒有計畫就加兩週。同時只能有一個進行中（DB 唯一索引保證）。
func start(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req dateBody
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		var s *Sprint
		err := db.Transaction(func(tx *gorm.DB) error {
			var err error
			if s, err = lockSprint(tx, c.Param("id")); err != nil {
				return err
			}
			if s.State != StateFuture {
				return badRequest("只有未開始的 Sprint 能開始")
			}
			startDate, endDate, err := req.parse()
			if err != nil {
				return err
			}
			if startDate == nil {
				// 用本地時區（容器設 Asia/Taipei）的今天；Truncate 是以 UTC 切，台北早上 8 點前會變成前一天
				y, m, d := time.Now().Date()
				startDate = &issue.Date{Time: time.Date(y, m, d, 0, 0, 0, 0, time.Local)}
			}
			if endDate == nil {
				length := DefaultLength
				if s.StartDate != nil && s.EndDate != nil && s.EndDate.After(s.StartDate.Time) {
					length = s.EndDate.Sub(s.StartDate.Time)
				}
				endDate = &issue.Date{Time: startDate.AddDate(0, 0, int(length.Hours()/24))}
			} else if endDate.Before(startDate.Time) {
				return badRequest("結束日不能早於開始日")
			}
			err = tx.Model(s).Updates(map[string]any{
				"state": StateActive, "start_date": *startDate, "end_date": *endDate, "updated_at": time.Now(),
			}).Error
			var pgErr *pgconn.PgError
			if errors.As(err, &pgErr) && pgErr.Code == "23505" {
				return badRequest("已經有進行中的 Sprint，請先結束它")
			}
			if err != nil {
				return err
			}
			return tx.First(s, s.ID).Error
		})
		if err != nil {
			respondErr(c, err, "開始 Sprint 失敗")
			return
		}
		c.JSON(http.StatusOK, s)
	}
}

// complete 結束進行中的 Sprint；還沒 Done 的工單移到 move_to（未開始的 Sprint），null 代表回 Backlog（使用者決定）。
func complete(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			MoveTo *int64 `json:"move_to"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		var (
			s     *Sprint
			moved int64
		)
		err := db.Transaction(func(tx *gorm.DB) error {
			var err error
			if s, err = lockSprint(tx, c.Param("id")); err != nil {
				return err
			}
			if s.State != StateActive {
				return badRequest("只有進行中的 Sprint 能結束")
			}
			if req.MoveTo != nil {
				var target Sprint
				// 目標只需要「存在、狀態不變」，用 SHARE；用 UPDATE 會和「同時把單排進目標」死鎖（實測過）
				if err := tx.Clauses(clause.Locking{Strength: "SHARE"}).First(&target, *req.MoveTo).Error; errors.Is(err, gorm.ErrRecordNotFound) {
					return badRequest("要移入的 Sprint 不存在")
				} else if err != nil {
					return err
				}
				if target.State != StateFuture {
					return badRequest("未完成的工單只能移到未開始的 Sprint")
				}
			}
			res := tx.Exec(`UPDATE issues SET sprint_id = ?, updated_at = now()
WHERE sprint_id = ? AND status <> 'done' AND deleted_at IS NULL`, req.MoveTo, s.ID)
			if res.Error != nil {
				return res.Error
			}
			moved = res.RowsAffected
			now := time.Now()
			if err := tx.Model(s).Updates(map[string]any{"state": StateClosed, "completed_at": now, "updated_at": now}).Error; err != nil {
				return err
			}
			return tx.First(s, s.ID).Error
		})
		if err != nil {
			respondErr(c, err, "結束 Sprint 失敗")
			return
		}
		c.JSON(http.StatusOK, gin.H{"sprint": s, "moved": moved})
	}
}
