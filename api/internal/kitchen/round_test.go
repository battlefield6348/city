package kitchen

import (
	"strings"
	"testing"
	"time"
)

func TestRoundChallengeTimerExpiryAndRestart(t *testing.T) {
	now := time.Unix(1770000000, 0)
	r := NewKitchenRoom()
	if !r.join("host", "房主") || !r.join("guest", "隊友") {
		t.Fatal("無法加入")
	}
	if _, err := r.Apply("guest", "not-host", "round_challenge", "3", "", 0, 0, 0, now); err == nil {
		t.Fatal("隊友不應能開局")
	}
	if _, err := r.Apply("host", "start-1", "round_challenge", "3", "", 0, 0, 0, now); err != nil {
		t.Fatal(err)
	}
	snap := r.Snapshot(now)
	if snap.Mode != "challenge" || snap.Phase != "playing" || snap.EndsAt != now.Add(3*time.Minute).UnixMilli() {
		t.Fatalf("開始結果錯誤: %+v", snap)
	}
	if len(snap.OrderExpiresAt) != 3 {
		t.Fatal("應有三張訂單期限")
	}
	// 87 秒後沙拉與漢堡各逾時一次；一次廣播只扣一次。
	a := r.Snapshot(now.Add(88 * time.Second))
	b := r.Snapshot(now.Add(88 * time.Second))
	if a.Failed != 2 || b.Failed != 2 {
		t.Fatalf("不能重複扣分: %d %d", a.Failed, b.Failed)
	}
	if a.Orders[0] == "salad" || a.Orders[1] == "burger" {
		t.Fatal("逾時應補新訂單")
	}
	end := r.Snapshot(now.Add(181 * time.Second))
	if end.Phase != "finished" {
		t.Fatal("時間到了應結算")
	}
	if _, err := r.Apply("guest", "take-after", "take", "tomato", "", 0, 0, 0, now.Add(182*time.Second)); err == nil || !strings.Contains(err.Error(), "回合") {
		t.Fatal("結算後不應繼續拿食材")
	}
	if _, err := r.Apply("host", "restart-1", "round_casual", "", "", 0, 0, 0, now.Add(182*time.Second)); err != nil {
		t.Fatal(err)
	}
	restart := r.Snapshot(now.Add(182 * time.Second))
	if restart.Mode != "casual" || restart.Phase != "playing" || restart.Completed != 0 || restart.Failed != 0 || restart.Score != 0 || restart.Clean != 3 {
		t.Fatalf("重開局應重置: %+v", restart)
	}
}

func TestRoundComboScoringAndPlatePreservation(t *testing.T) {
	now := time.Unix(1770000000, 0)
	r := NewKitchenRoom()
	r.join("a", "A")
	if _, err := r.Apply("a", "start", "round_challenge", "5", "", 0, 0, 0, now); err != nil {
		t.Fatal(err)
	}
	r.mu.Lock()
	p := r.players["a"]
	p.X = 2.9
	p.Z = 2.95
	r.plate = append([]Item{}, kitchenRecipes[0].Needs...)
	r.assembled = true
	p.PlateHeld = true
	r.clean = 2
	r.mu.Unlock()
	if _, err := r.Apply("a", "serve-1", "serve", "", "", 0, 0, 0, now.Add(5*time.Second)); err != nil {
		t.Fatal(err)
	}
	snap := r.Snapshot(now.Add(5 * time.Second))
	if snap.Score != 100 || snap.Completed != 1 || snap.Streak != 1 || snap.LastBonus != 0 {
		t.Fatalf("第一單分數有誤: %+v", snap)
	}
	// 再完成經典漢堡，應有 10% 連續獎勵。
	r.mu.Lock()
	r.focusPlate(1)
	p.SelectedOrder = 1
	r.plate = append([]Item{}, kitchenRecipes[3].Needs...)
	r.assembled = true
	r.clean--
	p.PlateHeld = true
	r.mu.Unlock()
	if _, err := r.Apply("a", "serve-2", "serve", "", "", 0, 0, 0, now.Add(10*time.Second)); err != nil {
		t.Fatal(err)
	}
	snap = r.Snapshot(now.Add(10 * time.Second))
	if snap.Score != 287 || snap.Completed != 2 || snap.Streak != 2 || snap.LastBonus != 17 {
		t.Fatalf("連續獎勵有誤: %+v", snap)
	}
	// 逾時只清空部分餐盤，不可清除鍋中半成品。
	r.mu.Lock()
	r.focusPlate(2)
	p.SelectedOrder = 2
	r.plate = []Item{{Kind: "lettuce", Stage: "chopped"}}
	r.clean--
	r.pan = &Item{Kind: "egg", Stage: "raw"}
	r.panSince = now.Add(84 * time.Second)
	r.mu.Unlock()
	after := r.Snapshot(now.Add(104 * time.Second))
	if after.Failed == 0 || len(after.Plate) != 0 || after.Pan == nil {
		t.Fatalf("逾時應回收餐盤但保留鍋具狀態: %+v", after)
	}
}

func TestRoundHostTransfer(t *testing.T) {
	r := NewKitchenRoom()
	r.join("a", "A")
	r.join("b", "B")
	r.leave("a")
	if r.Snapshot(time.Now()).HostID != "b" {
		t.Fatal("房主離線後沒有轉移")
	}
}

func TestCasualHostMayEndAndViewResults(t *testing.T) {
	now := time.Unix(1770000100, 0)
	r := NewKitchenRoom()
	r.join("host", "房主")
	r.join("guest", "隊友")
	if _, err := r.Apply("guest", "end-invalid", "round_end", "", "", 0, 0, 0, now); err == nil {
		t.Fatal("隊友不可結算")
	}
	if _, err := r.Apply("host", "end-ok", "round_end", "", "", 0, 0, 0, now); err != nil {
		t.Fatal(err)
	}
	if r.Snapshot(now).Phase != "finished" {
		t.Fatal("悠閒模式結算失敗")
	}
	if _, err := r.Apply("host", "restart", "round_casual", "", "", 0, 0, 0, now.Add(time.Second)); err != nil {
		t.Fatal(err)
	}
	if r.Snapshot(now).Phase != "playing" {
		t.Fatal("無法再玩一局")
	}
}
