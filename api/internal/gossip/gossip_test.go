package gossip

import (
	"testing"
	"time"
)

func TestValidate(t *testing.T) {
	for _, body := range []string{"王 小 明說了", "王\u200b小明說了", "RＹＡＮ 到了", "旅人@example.com", "https://example.com", "０９１２３４５６７８"} {
		if validate(body, []string{"王小明", "ryan"}) == nil {
			t.Errorf("應阻擋姓名／個資：%q", body)
		}
	}
	if err := validate("聽說某位旅人把下午茶藏在山頂", []string{"王小明", "ryan"}); err != nil {
		t.Fatal(err)
	}
}

func TestLimiter(t *testing.T) {
	l := &limiter{last: map[int64]time.Time{}}
	t0 := time.Unix(1000, 0)
	if !l.allow(1, t0, time.Minute) || l.allow(1, t0.Add(59*time.Second), time.Minute) {
		t.Fatal("一分鐘內第二則應被擋")
	}
	if !l.allow(2, t0, time.Minute) {
		t.Fatal("不同人互不影響")
	}
	if !l.allow(1, t0.Add(time.Minute), time.Minute) {
		t.Fatal("滿一分鐘應放行")
	}
	if len(l.last) != 1 {
		t.Fatalf("過期紀錄應清掉，剩 %v", l.last)
	}
	at := t0.Add(2 * time.Minute)
	l.allow(3, at, time.Minute)
	l.undo(3, at)
	if !l.allow(3, at, time.Minute) {
		t.Fatal("寫入失敗撤回後應可重試")
	}
}
