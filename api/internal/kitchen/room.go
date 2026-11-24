package kitchen

import (
	"errors"
	"fmt"
	"math"
	"sort"
	"strconv"
	"sync"
	"time"
)

// 3D 房間使用同一組明確的食譜階段與餐盤規則，與 TS cooking.ts 對照驗證。
// 不使用舊的 2D Lab 的「直接完成切菜」快捷指令。
type KitchenRecipe struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	Needs      []Item `json:"needs"`
	Points     int    `json:"points"`
	Assembly   bool   `json:"assembly"`
	FinalModel string `json:"finalModel"`
}

var kitchenRecipes = []KitchenRecipe{
	{"salad", "番茄生菜沙拉", []Item{{"lettuce", "chopped"}, {"tomato", "chopped"}}, 100, true, "salad"},
	{"breakfast", "荷包蛋早餐盤", []Item{{"egg", "cooked"}, {"mushroom", "cooked"}}, 130, true, "breakfast"},
	{"steak", "煎肉排餐", []Item{{"patty", "cooked"}, {"onion", "cooked"}}, 160, true, "steak"},
	{"burger", "經典漢堡", []Item{{"bun", "raw"}, {"patty", "cooked"}}, 170, true, "burger-basic"},
	{"cheeseburger", "起司漢堡", []Item{{"bun", "raw"}, {"patty", "cooked"}, {"cheese", "raw"}}, 200, true, "burger-cheese"},
	{"veggie_burger", "蔬菜漢堡", []Item{{"bun", "raw"}, {"patty", "cooked"}, {"lettuce", "chopped"}, {"tomato", "chopped"}}, 230, true, "burger-veggie"},
	{"garden_salad", "田園三色沙拉", []Item{{"lettuce", "chopped"}, {"tomato", "chopped"}, {"onion", "chopped"}}, 125, true, "salad-garden"},
	{"mushroom_salad", "暖蘑菇沙拉", []Item{{"lettuce", "chopped"}, {"tomato", "chopped"}, {"mushroom", "cooked"}}, 155, true, "salad-mushroom"},
	{"onion_burger", "焦糖洋蔥漢堡", []Item{{"bun", "raw"}, {"patty", "cooked"}, {"onion", "cooked"}}, 205, true, "burger-onion"},
	{"mushroom_burger", "蘑菇起司漢堡", []Item{{"bun", "raw"}, {"patty", "cooked"}, {"cheese", "raw"}, {"mushroom", "cooked"}}, 245, true, "burger-mushroom"},
	{"egg_burger", "荷包蛋漢堡", []Item{{"bun", "raw"}, {"patty", "cooked"}, {"egg", "cooked"}}, 225, true, "burger-egg"},
	{"deluxe_burger", "豪華總匯漢堡", []Item{{"bun", "raw"}, {"patty", "cooked"}, {"cheese", "raw"}, {"lettuce", "chopped"}, {"tomato", "chopped"}, {"onion", "cooked"}}, 295, true, "burger-deluxe"},
	{"loaded_breakfast", "起司蘑菇早餐", []Item{{"egg", "cooked"}, {"mushroom", "cooked"}, {"cheese", "raw"}}, 165, true, "breakfast-cheesy"},
	{"mushroom_steak", "蘑菇洋蔥肉排", []Item{{"patty", "cooked"}, {"mushroom", "cooked"}, {"onion", "cooked"}}, 205, true, "steak-mushroom"},
}
var kitchenOrderSequence = []string{"salad", "burger", "cheeseburger", "veggie_burger", "egg_burger", "garden_salad", "mushroom_burger", "onion_burger", "loaded_breakfast", "steak", "deluxe_burger", "mushroom_salad", "breakfast", "mushroom_steak"}
var kitchenFoodBins = map[string][2]float64{
	"tomato": {.75, -2.52}, "lettuce": {1.43, -2.52}, "mushroom": {2.11, -2.52}, "onion": {2.79, -2.52},
	"egg": {3.47, -2.52}, "patty": {4.15, -2.52}, "bun": {-3.05, -2.52}, "cheese": {-2.36, -2.52},
}

func kitchenRecipe(id string) (KitchenRecipe, bool) {
	for _, r := range kitchenRecipes {
		if r.ID == id {
			return r, true
		}
	}
	return KitchenRecipe{}, false
}
func kitchenStageNeeded(orders []string, item Item) bool {
	for _, id := range orders {
		r, _ := kitchenRecipe(id)
		for _, n := range r.Needs {
			if n.Kind == item.Kind && n.Stage == item.Stage {
				return true
			}
		}
	}
	return false
}
func kitchenChoppable(orders []string, item *Item) bool {
	if item == nil || item.Stage != "raw" {
		return false
	}
	if item.Kind != "tomato" && item.Kind != "lettuce" && item.Kind != "mushroom" && item.Kind != "onion" {
		return false
	}
	for _, id := range orders {
		r, _ := kitchenRecipe(id)
		for _, n := range r.Needs {
			if n.Kind == item.Kind && (n.Stage == "chopped" || n.Stage == "cooked") {
				return true
			}
		}
	}
	return false
}
func kitchenPannable(item *Item) bool {
	if item == nil {
		return false
	}
	if _, ok := times[item.Kind]; !ok {
		return false
	}
	target := "raw"
	if item.Kind == "mushroom" || item.Kind == "onion" {
		target = "chopped"
	}
	return item.Stage == target
}

type KitchenPlayer struct {
	ID            string  `json:"id"`
	Name          string  `json:"name"`
	X             float64 `json:"x"`
	Z             float64 `json:"z"`
	Yaw           float64 `json:"yaw"`
	Hand          *Item   `json:"hand"`
	DirtyHeld     bool    `json:"dirtyHeld"`
	PlateHeld     bool    `json:"plateHeld"`
	SelectedOrder int     `json:"selectedOrder"`
	Ready         bool    `json:"ready"`
	movedAt       time.Time
}

// 三個訂單各自持有一份餐盤與組裝進度，切換目標不會覆蓋其他人的料理。
type KitchenPlate struct {
	Items            []Item
	Assembled        bool
	AssemblingPlayer string
	AssemblyStarted  time.Time
}
type KitchenPlateSnapshot struct {
	Items            []Item `json:"items"`
	Assembled        bool   `json:"assembled"`
	AssemblingPlayer string `json:"assemblingPlayer"`
	AssemblyStarted  int64  `json:"assemblyStarted"`
}
type KitchenGround struct {
	Kind  string  `json:"kind"`
	Stage string  `json:"stage"`
	X     float64 `json:"x"`
	Z     float64 `json:"z"`
}
type KitchenSnapshot struct {
	Mode             string                 `json:"mode"`
	Phase            string                 `json:"phase"`
	DurationMS       int64                  `json:"durationMs"`
	EndsAt           int64                  `json:"endsAt"`
	OrderExpiresAt   []int64                `json:"orderExpiresAt"`
	Failed           int                    `json:"failed"`
	Streak           int                    `json:"streak"`
	BestStreak       int                    `json:"bestStreak"`
	LastBonus        int                    `json:"lastBonus"`
	HostID           string                 `json:"hostId"`
	Version          uint64                 `json:"version"`
	Players          []KitchenPlayer        `json:"players"`
	Orders           []string               `json:"orders"`
	SelectedOrder    int                    `json:"selectedOrder"`
	Plates           []KitchenPlateSnapshot `json:"plates"`
	Prep             *Item                  `json:"prep"`
	Pan              *Item                  `json:"pan"`
	PanSince         int64                  `json:"panSince"`
	PanCookMS        int64                  `json:"panCookMs"`
	Staging          [2]*Item               `json:"staging"`
	Plate            []Item                 `json:"plate"`
	Assembled        bool                   `json:"assembled"`
	Clean            int                    `json:"clean"`
	Dirty            int                    `json:"dirty"`
	Sink             int                    `json:"sink"`
	Returning        int                    `json:"returning"`
	Ground           []KitchenGround        `json:"ground"`
	WashingPlayer    string                 `json:"washingPlayer"`
	WashStarted      int64                  `json:"washStarted"`
	ChoppingPlayer   string                 `json:"choppingPlayer"`
	ChopStarted      int64                  `json:"chopStarted"`
	AssemblingPlayer string                 `json:"assemblingPlayer"`
	AssemblyStarted  int64                  `json:"assemblyStarted"`
	Score            int                    `json:"score"`
	Completed        int                    `json:"completed"`
}
type KitchenRoom struct {
	cityLayout                            bool
	mode, phase, hostID                   string
	roundEndsAt                           time.Time
	roundDuration                         time.Duration
	orderExpiresAt                        []time.Time
	failed, streak, bestStreak, lastBonus int
	mu                                    sync.Mutex
	players                               map[string]*KitchenPlayer
	seen                                  map[string]map[string]bool
	prep, pan                             *Item
	prepPlayer                            string
	chopStarted                           time.Time
	panSince                              time.Time
	staging                               [2]*Item
	plate                                 []Item
	plates                                [3]KitchenPlate
	assembled                             bool
	assemblyPlayer                        string
	assemblyStarted                       time.Time
	clean, dirty, sink, score, completed  int
	returning                             []time.Time
	washPlayer                            string
	washStarted                           time.Time
	orders                                []string
	selected                              int
	nextSerial                            int
	ground                                []KitchenGround
	version                               uint64
}

// 所有方法都在 r.mu 下呼叫。舊互動邏輯使用 r.plate 作為當前訂單餐盤；
// 進出操作時同步到 r.plates，保留其餘兩張訂單互不干擾。
func (r *KitchenRoom) savePlate() {
	if r.selected < 0 || r.selected >= len(r.plates) {
		return
	}
	r.plates[r.selected] = KitchenPlate{Items: append([]Item(nil), r.plate...), Assembled: r.assembled, AssemblingPlayer: r.assemblyPlayer, AssemblyStarted: r.assemblyStarted}
}
func (r *KitchenRoom) loadPlate(index int) {
	r.selected = index
	slot := r.plates[index]
	r.plate = append([]Item(nil), slot.Items...)
	r.assembled = slot.Assembled
	r.assemblyPlayer = slot.AssemblingPlayer
	r.assemblyStarted = slot.AssemblyStarted
}
func (r *KitchenRoom) focusPlate(index int) {
	if index < 0 || index >= len(r.plates) {
		return
	}
	r.savePlate()
	r.loadPlate(index)
}
func NewKitchenRoom() *KitchenRoom {
	return &KitchenRoom{players: map[string]*KitchenPlayer{}, seen: map[string]map[string]bool{}, mode: "casual", phase: "playing", roundDuration: 240 * time.Second, clean: 3, orders: append([]string{}, kitchenOrderSequence[:3]...), nextSerial: 3}
}
func (r *KitchenRoom) join(id, name string) bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	if len(r.players) >= 4 {
		return false
	}
	r.players[id] = &KitchenPlayer{ID: id, Name: name, X: -.8, Z: 1.55}
	if r.hostID == "" {
		r.hostID = id
	}
	r.version++
	return true
}
func (r *KitchenRoom) leave(id string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if p := r.players[id]; p != nil {
		// 斷線時同時清除所有訂單槽的組裝占用，不能只檢查最後操作的那一槽。
		r.savePlate()
		for i := range r.plates {
			if r.plates[i].AssemblingPlayer == id {
				r.plates[i].AssemblingPlayer = ""
				r.plates[i].AssemblyStarted = time.Time{}
			}
		}
		r.loadPlate(r.selected)
		if p.PlateHeld {
			p.PlateHeld = false
		} // Disconnect returns completed dish to its slot.
		if r.washPlayer == id {
			r.washPlayer = ""
			r.washStarted = time.Time{}
		}
		if r.prepPlayer == id {
			r.prepPlayer = ""
			r.chopStarted = time.Time{}
		}
		if r.assemblyPlayer == id {
			r.assemblyPlayer = ""
			r.assemblyStarted = time.Time{}
		}
		if p.DirtyHeld {
			r.dirty++
		}
		delete(r.players, id)
		if r.hostID == id {
			r.hostID = ""
			ids := make([]string, 0, len(r.players))
			for id := range r.players {
				ids = append(ids, id)
			}
			sort.Strings(ids)
			if len(ids) > 0 {
				r.hostID = ids[0]
				if r.phase == "lobby" {
					r.players[r.hostID].Ready = true
				}
			}
		}
		delete(r.seen, id)
		r.version++
	}
}

// Return a new order distinct from the other two active tickets.
func (r *KitchenRoom) nextUniqueOrder(slot int) string {
	for i := 0; i < len(kitchenOrderSequence); i++ {
		next := kitchenOrderSequence[r.nextSerial%len(kitchenOrderSequence)]
		r.nextSerial++
		unique := true
		for j, existing := range r.orders {
			if j != slot && existing == next {
				unique = false
				break
			}
		}
		if unique {
			return next
		}
	}
	next := kitchenOrderSequence[r.nextSerial%len(kitchenOrderSequence)]
	r.nextSerial++
	return next
}
func kitchenOrderDeadline(id string) time.Duration {
	recipe, _ := kitchenRecipe(id)
	seconds := 55 + len(recipe.Needs)*16
	if seconds > 175 {
		seconds = 175
	}
	return time.Duration(seconds) * time.Second
}

// 房主可重新開局；工作站與盤子清空，但玩家仍留在同一房間。
func (r *KitchenRoom) resetRound(mode string, duration time.Duration, now time.Time) {
	r.mode, r.phase = mode, "playing"
	r.roundDuration = duration
	r.roundEndsAt = time.Time{}
	if mode == "challenge" {
		r.roundEndsAt = now.Add(duration)
	}
	r.orderExpiresAt = nil
	r.orders = append([]string{}, kitchenOrderSequence[:3]...)
	r.nextSerial, r.selected = 3, 0
	if mode == "challenge" {
		for _, id := range r.orders {
			r.orderExpiresAt = append(r.orderExpiresAt, now.Add(kitchenOrderDeadline(id)))
		}
	}
	r.score, r.completed, r.failed, r.streak, r.bestStreak, r.lastBonus = 0, 0, 0, 0, 0, 0
	r.clean, r.dirty, r.sink = 3, 0, 0
	r.returning = nil
	r.prep = nil
	r.pan = nil
	r.prepPlayer = ""
	r.panSince = time.Time{}
	r.chopStarted = time.Time{}
	r.staging = [2]*Item{}
	r.plate = nil
	r.assembled = false
	r.assemblyPlayer = ""
	r.assemblyStarted = time.Time{}
	r.plates = [3]KitchenPlate{}
	r.washPlayer = ""
	r.washStarted = time.Time{}
	r.ground = nil
	for _, p := range r.players {
		p.Hand = nil
		p.DirtyHeld = false
		p.PlateHeld = false
		p.SelectedOrder = 0
		p.Ready = false
	}
}
func (r *KitchenRoom) advance(now time.Time) {
	r.savePlate()
	if r.mode == "challenge" && r.phase == "playing" {
		if !now.Before(r.roundEndsAt) {
			r.phase = "finished"
			r.version++
			return
		}
		for i, due := range r.orderExpiresAt {
			if now.Before(due) {
				continue
			}
			// 只收走逾時訂單的餐盤，避免連動清空其他隊友製作中的餐點。
			if len(r.plates[i].Items) > 0 {
				r.clean++
			}
			r.plates[i] = KitchenPlate{}
			for _, player := range r.players {
				if player.SelectedOrder == i {
					player.PlateHeld = false
				}
			}
			r.orders[i] = r.nextUniqueOrder(i)
			r.orderExpiresAt[i] = now.Add(kitchenOrderDeadline(r.orders[i]))
			r.failed++
			r.streak = 0
			r.lastBonus = 0
			r.score -= 20
			if r.score < 0 {
				r.score = 0
			}
			r.version++
		}
	}

	r.loadPlate(r.selected)
	if len(r.returning) > 0 {
		rest := r.returning[:0]
		for _, due := range r.returning {
			if !now.Before(due) {
				r.dirty++
				r.version++
			} else {
				rest = append(rest, due)
			}
		}
		r.returning = rest
	}
	if r.pan != nil {
		elapsed := now.Sub(r.panSince).Milliseconds()
		cook := times[r.pan.Kind]
		if elapsed >= cook+3500 && r.pan.Stage != "burnt" {
			r.pan.Stage = "burnt"
			r.version++
		} else if elapsed >= cook && r.pan.Stage != "cooked" && r.pan.Stage != "burnt" {
			r.pan.Stage = "cooked"
			r.version++
		}
	}
}
func (r *KitchenRoom) Snapshot(now time.Time) KitchenSnapshot {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.advance(now)
	s := KitchenSnapshot{Version: r.version, Mode: r.mode, Phase: r.phase, DurationMS: r.roundDuration.Milliseconds(),
		Failed: r.failed, Streak: r.streak, BestStreak: r.bestStreak, LastBonus: r.lastBonus, HostID: r.hostID, Orders: append([]string{}, r.orders...), SelectedOrder: r.selected,
		Prep: copyItem(r.prep), Pan: copyItem(r.pan), Staging: [2]*Item{copyItem(r.staging[0]), copyItem(r.staging[1])}, Plate: append([]Item{}, r.plate...),
		Assembled: r.assembled, Clean: r.clean, Dirty: r.dirty, Sink: r.sink, Returning: len(r.returning),
		Ground: append([]KitchenGround{}, r.ground...), WashingPlayer: r.washPlayer, ChoppingPlayer: r.prepPlayer,
		AssemblingPlayer: r.assemblyPlayer, Score: r.score, Completed: r.completed}
	if !r.roundEndsAt.IsZero() {
		s.EndsAt = r.roundEndsAt.UnixMilli()
	}
	for _, due := range r.orderExpiresAt {
		s.OrderExpiresAt = append(s.OrderExpiresAt, due.UnixMilli())
	}
	if r.pan != nil {
		s.PanSince = r.panSince.UnixMilli()
		s.PanCookMS = times[r.pan.Kind]
	}
	if !r.washStarted.IsZero() {
		s.WashStarted = r.washStarted.UnixMilli()
	}
	if !r.chopStarted.IsZero() {
		s.ChopStarted = r.chopStarted.UnixMilli()
	}
	if !r.assemblyStarted.IsZero() {
		s.AssemblyStarted = r.assemblyStarted.UnixMilli()
	}
	r.savePlate()
	for _, slot := range r.plates {
		v := KitchenPlateSnapshot{Items: append([]Item{}, slot.Items...), Assembled: slot.Assembled, AssemblingPlayer: slot.AssemblingPlayer}
		if !slot.AssemblyStarted.IsZero() {
			v.AssemblyStarted = slot.AssemblyStarted.UnixMilli()
		}
		s.Plates = append(s.Plates, v)
	}
	for _, p := range r.players {
		cp := *p
		cp.Hand = copyItem(p.Hand)
		s.Players = append(s.Players, cp)
	}
	sort.Slice(s.Players, func(i, j int) bool { return s.Players[i].ID < s.Players[j].ID })
	return s
}
func sqDistance(p *KitchenPlayer, x, z float64) float64 { return math.Hypot(p.X-x, p.Z-z) }

// v2.16 must match src/core/plateLayout.ts (long-axis island extension).
// Each player selects one of three independent order slots; the authoritative
// server checks THAT slot, never a hard-coded common plate point.
var kitchenPlateSlots = [3]struct{ X, Z float64 }{
	{.10, -.35},
	{.95, -.35},
	{1.80, -.35},
}

const kitchenPlateInteractionZ = .76

func kitchenPlateSlot(index int) (float64, float64) {
	if index < 0 || index >= len(kitchenPlateSlots) {
		index = 0
	}
	slot := kitchenPlateSlots[index]
	return slot.X, slot.Z
}
func atPlate(p *KitchenPlayer) bool {
	x, _ := kitchenPlateSlot(p.SelectedOrder)
	return sqDistance(p, x, kitchenPlateInteractionZ) <= .78
}

// v2.18 matches front-side chopping/staging E rings in plateLayout.ts.
func at(p *KitchenPlayer, station string) bool {
	var x, z, dist float64
	switch station {
	case "prep":
		x, z, dist = -.8, .98, 1.35
	case "staging":
		x, z, dist = -1.88, .98, 1.0
	case "pan":
		x, z, dist = -3.57, -1.28, 2.0
	case "plate":
		return atPlate(p)
	case "table":
		x, z, dist = 2.9, 2.95, 1.85
	case "return":
		x, z, dist = -.18, -2.56, 1.27
	case "sink":
		x, z, dist = -1.02, -2.56, 1.28
	default:
		return false
	}
	return sqDistance(p, x, z) <= dist
}

// Positions use the same local units as the city home's interaction rings (S186: web/src/city/homeCooking.ts COOKING_STATIONS, v2.18 anchors via kx/kz).
var cityStations = map[string][2]float64{
	"supply": {3.286, -1.854}, "prep": {1.920, -0.570}, "pan": {3.349, -0.882},
	"staging": {1.559, -0.570}, "plate": {2.220, -0.570}, "table": {1.67, .1},
	"return": {2.117, -1.739}, "sink": {1.836, -1.739},
}

// cityKitchen：住家廚房範圍（本地座標 minX, maxX, minZ, maxZ），跟 web/src/city/homeKitchenLayout.ts 的廚房與餐桌一帶一致。
var cityKitchen = [4]float64{0.3, 4.0, -2.4, 0.7}

// 城市走路 0.37、跑 ×4（web/src/city/CityScene.ts 的 WALK_SPEED、RUN_FACTOR）；伺服器放寬到 2 單位／秒，再加輪詢延遲的餘裕
const cityMoveSpeed, cityMoveSlack = 2.0, 0.35

// cityFoodBins: the city home's eight ingredient bins (front standing points), same as web/src/city/homeKitchenLayout.ts KITCHEN_BINS.
var cityFoodBins = map[string][2]float64{
	"tomato": {2.438, -1.598}, "lettuce": {2.665, -1.598}, "mushroom": {2.892, -1.598}, "onion": {3.119, -1.598}, "egg": {3.346, -1.598}, "patty": {3.573, -1.598}, "bun": {1.168, -1.598}, "cheese": {1.399, -1.598},
}

func (r *KitchenRoom) at(p *KitchenPlayer, station string) bool {
	if !r.cityLayout {
		return at(p, station)
	}
	loc, ok := cityStations[station]
	return ok && sqDistance(p, loc[0], loc[1]) <= .25
}

func (r *KitchenRoom) canThrow(p *KitchenPlayer, station string, x, z float64) bool {
	if r.cityLayout {
		loc := cityStations[station]
		return sqDistance(p, loc[0], loc[1]) <= .8
	}
	return sqDistance(p, x, z) <= 3.5
}

func (r *KitchenRoom) current() KitchenRecipe { d, _ := kitchenRecipe(r.orders[r.selected]); return d }
func (r *KitchenRoom) ready() bool {
	dish := r.current()
	if len(r.plate) != len(dish.Needs) {
		return false
	}
	for _, n := range dish.Needs {
		if !contains(r.plate, n) {
			return false
		}
	}
	return !dish.Assembly || r.assembled
}
func (r *KitchenRoom) ingredientsReady() bool {
	dish := r.current()
	if len(r.plate) != len(dish.Needs) {
		return false
	}
	for _, n := range dish.Needs {
		if !contains(r.plate, n) {
			return false
		}
	}
	return true
}
func (r *KitchenRoom) placePlate(p *KitchenPlayer, fromThrow bool) error {
	plateX, plateZ := kitchenPlateSlot(p.SelectedOrder)
	if (!fromThrow && !r.at(p, "plate")) || (fromThrow && !r.canThrow(p, "plate", plateX, plateZ)) {
		return errors.New("離餐盤太遠")
	}
	if p.Hand == nil {
		return errors.New("手上沒有食材")
	}
	dish := r.current()
	if !contains(dish.Needs, *p.Hand) {
		return errors.New("食材狀態不符合目前訂單")
	}
	if len(r.plate) >= len(dish.Needs) {
		return errors.New("餐盤已放滿")
	}
	for _, v := range r.plate {
		if v.Kind == p.Hand.Kind {
			return errors.New("餐盤已有相同食材")
		}
	}
	if len(r.plate) == 0 {
		if r.clean <= 0 {
			return errors.New("乾淨餐盤不足，請洗碗")
		}
		r.clean--
	}
	r.plate = append(r.plate, *p.Hand)
	p.Hand = nil
	return nil
}
func (r *KitchenRoom) Apply(id, req, action, kind, target string, x, z, yaw float64, now time.Time) (string, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	p := r.players[id]
	if p == nil {
		return "", errors.New("不是房間成員")
	}
	if action == "move" {
		if math.IsNaN(x) || math.IsNaN(z) || math.IsInf(x, 0) || math.IsInf(z, 0) {
			return "", errors.New("位置無效")
		}
		if r.cityLayout {
			// S186：城市住家廚房——位置要在廚房範圍內（住家本地座標），移動速度不超過跑步再加一點延遲餘裕，超過就只往那邊走到上限
			if x < cityKitchen[0] || x > cityKitchen[1] || z < cityKitchen[2] || z > cityKitchen[3] {
				return "", errors.New("不在住家廚房裡")
			}
			if !p.movedAt.IsZero() {
				limit := cityMoveSpeed*now.Sub(p.movedAt).Seconds() + cityMoveSlack
				if d := math.Hypot(x-p.X, z-p.Z); d > limit {
					x = p.X + (x-p.X)*limit/d
					z = p.Z + (z-p.Z)*limit/d
				}
			}
			p.movedAt = now
			p.X, p.Z = x, z
		} else {
			// 獨立 Sandbox 的範圍
			p.X = math.Max(-4.4, math.Min(4.4, x))
			p.Z = math.Max(-3.2, math.Min(3.4, z))
		}
		p.Yaw = yaw
		r.version++
		return "位置已更新", nil
	}
	if req == "" || len(req) > 96 {
		return "", errors.New("缺少有效的操作 ID")
	}
	// 各玩家的目標訂單只影響自己的料理操作，不會替隊友切換。
	r.focusPlate(p.SelectedOrder)
	defer r.savePlate()
	if r.seen[id] == nil {
		r.seen[id] = map[string]bool{}
	}
	if r.seen[id][req] {
		return "重複指令已忽略", nil
	}
	r.advance(now)
	// IINI City 手機準備室：預設在房間內時不攔截舊版測試指令，
	// 只有房主明確建立準備室後才啟用就緒檢查與禁止操作。
	if action == "room_lobby" {
		if r.hostID != id {
			return "", errors.New("只有房主能建立準備室")
		}
		r.resetRound("casual", 240*time.Second, now)
		r.phase = "lobby"
		for _, member := range r.players {
			member.Ready = member.ID == r.hostID
		}
		r.seen[id][req] = true
		r.version++
		return "已建立料理準備室", nil
	}
	if action == "room_ready" {
		if r.phase != "lobby" {
			return "", errors.New("目前不是準備階段")
		}
		if id == r.hostID {
			return "", errors.New("房主預設已準備")
		}
		if kind != "true" && kind != "false" {
			return "", errors.New("準備狀態無效")
		}
		p.Ready = kind == "true"
		r.seen[id][req] = true
		r.version++
		if p.Ready {
			return "已準備，可以開始", nil
		}
		return "已取消準備", nil
	}
	if action == "room_start_challenge" || action == "room_start_casual" {
		if r.hostID != id {
			return "", errors.New("只有房主可以開始")
		}
		if r.phase != "lobby" {
			return "", errors.New("請先建立準備室")
		}
		for _, member := range r.players {
			if !member.Ready {
				return "", fmt.Errorf("%s 尚未準備", member.Name)
			}
		}
		if action == "room_start_challenge" {
			minutes, parseErr := strconv.Atoi(kind)
			if parseErr != nil || (minutes != 3 && minutes != 4 && minutes != 5) {
				return "", errors.New("挑戰時間只能是 3、4、5 分鐘")
			}
			r.resetRound("challenge", time.Duration(minutes)*time.Minute, now)
		} else {
			r.resetRound("casual", 240*time.Second, now)
		}
		r.seen[id][req] = true
		r.version++
		return "合作料理開始！", nil
	}
	if r.phase == "lobby" {
		return "", errors.New("目前在準備室，請等待房主開始")
	}
	if action == "round_end" {
		if r.hostID != id {
			return "", errors.New("只有房主可以結算")
		}
		if r.mode != "casual" || r.phase != "playing" {
			return "", errors.New("目前不能結束這局")
		}
		r.phase = "finished"
		r.seen[id][req] = true
		r.version++
		return "悠閒料理已結束", nil
	}
	if action == "round_challenge" || action == "round_casual" {
		if r.hostID != id {
			return "", errors.New("只有房主可以開始新回合")
		}
		duration := 240 * time.Second
		if action == "round_challenge" {
			minutes, parseErr := strconv.Atoi(kind)
			if parseErr != nil || (minutes != 3 && minutes != 4 && minutes != 5) {
				return "", errors.New("挑戰時間只能是 3、4 或 5 分鐘")
			}
			duration = time.Duration(minutes) * time.Minute
			r.resetRound("challenge", duration, now)
		} else {
			r.resetRound("casual", duration, now)
		}
		r.seen[id][req] = true
		r.version++
		return "新回合開始！", nil
	}
	if r.phase == "finished" {
		return "", errors.New("回合已結束，請房主開始新回合")
	}
	var err error
	msg := ""
	switch action {
	case "select":
		if p.PlateHeld || r.assemblyPlayer == id {
			return "", errors.New("正在端餐或組裝，請先完成此動作")
		}
		found := -1
		for i, v := range r.orders {
			if v == kind {
				found = i
			}
		}
		if found < 0 {
			return "", errors.New("這張訂單不在待完成清單")
		}
		r.focusPlate(found)
		p.SelectedOrder = found
		msg = "已切換自己的訂單"
	case "take":
		if p.Hand != nil || p.DirtyHeld || p.PlateHeld {
			return "", errors.New("手上已有物品")
		}
		location, ok := kitchenFoodBins[kind]
		if !ok {
			return "", errors.New("找不到食材")
		}
		if r.cityLayout {
			location = cityFoodBins[kind]
		}
		if (r.cityLayout && sqDistance(p, location[0], location[1]) > .09) || (!r.cityLayout && sqDistance(p, location[0], location[1]) > 1.06) {
			return "", errors.New("請走近這一籃食材")
		}
		p.Hand = &Item{kind, "raw"}
		msg = "取得 " + kind
	case "prep":
		if !r.at(p, "prep") {
			return "", errors.New("請靠近砧板")
		}
		if p.Hand != nil {
			if r.prep != nil {
				return "", errors.New("砧板已有食材")
			}
			if !kitchenChoppable(r.orders, p.Hand) {
				return "", errors.New("這道訂單不需要切這個食材")
			}
			r.prep = p.Hand
			p.Hand = nil
			msg = "食材放上砧板"
		} else if r.prep != nil && r.prep.Stage == "chopped" {
			p.Hand = r.prep
			r.prep = nil
			msg = "拿起切好的食材"
		} else {
			return "", errors.New("目前沒有可拿起的食材")
		}
	case "chop_start":
		if !r.at(p, "prep") || r.prep == nil || r.prep.Stage != "raw" {
			return "", errors.New("砧板沒有待切食材")
		}
		if r.prepPlayer != "" {
			return "", errors.New("其他玩家正在切菜")
		}
		r.prepPlayer = id
		r.chopStarted = now
		msg = "開始切菜"
	case "chop_finish":
		if r.prepPlayer != id || r.chopStarted.IsZero() {
			return "", errors.New("請先開始切菜")
		}
		if now.Sub(r.chopStarted) < 1600*time.Millisecond {
			return "", errors.New("切菜時間還沒完成")
		}
		if r.prep == nil {
			return "", errors.New("砧板沒有食材")
		}
		r.prep.Stage = "chopped"
		r.prepPlayer = ""
		r.chopStarted = time.Time{}
		msg = "切菜完成"
	case "chop_cancel":
		if r.prepPlayer == id {
			r.prepPlayer = ""
			r.chopStarted = time.Time{}
		}
		msg = "停止切菜"
	case "pan":
		if !r.at(p, "pan") {
			return "", errors.New("請靠近煎鍋")
		}
		if p.Hand != nil {
			if r.pan != nil {
				return "", errors.New("鍋子已有食材")
			}
			if !kitchenPannable(p.Hand) {
				return "", errors.New("請先處理食材或選擇可煎的食材")
			}
			r.pan = p.Hand
			p.Hand = nil
			r.panSince = now
			msg = "下鍋，開始加熱"
		} else if r.pan != nil && r.pan.Stage == "cooked" {
			p.Hand = r.pan
			r.pan = nil
			msg = "取出熟食"
		} else {
			return "", errors.New("還無法取出熟食")
		}
	case "clear":
		if !r.at(p, "pan") || r.pan == nil || r.pan.Stage != "burnt" {
			return "", errors.New("沒有需要清除的焦食")
		}
		r.pan = nil
		msg = "清除焦食"
	case "staging":
		if !r.at(p, "staging") {
			return "", errors.New("請靠近暫放區")
		}
		// target=0/1 表示左／右格，空字串相容舊客戶端，固定從左找。
		slot := -1
		if target == "0" {
			slot = 0
		} else if target == "1" {
			slot = 1
		} else if target != "" {
			return "", errors.New("暫放區格位無效")
		}
		if slot == -1 {
			for i, item := range r.staging {
				if (p.Hand != nil && item == nil) || (p.Hand == nil && item != nil) {
					slot = i
					break
				}
			}
		}
		if slot == -1 {
			return "", errors.New("暫放區沒有可取放的格位")
		}
		if p.Hand != nil {
			if r.staging[slot] != nil {
				return "", errors.New("選取格已有食材，請改選空格")
			}
			r.staging[slot] = copyItem(p.Hand)
			p.Hand = nil
			msg = "食材已放入暫放區"
		} else {
			if r.staging[slot] == nil {
				return "", errors.New("選取格沒有食材")
			}
			p.Hand = copyItem(r.staging[slot])
			r.staging[slot] = nil
			msg = "已取回暫放食材"
		}
	case "plate":
		if err = r.placePlate(p, false); err == nil {
			msg = "食材已加入餐盤"
		}
	case "assemble_start":
		if !r.at(p, "plate") || !r.current().Assembly || !r.ingredientsReady() {
			return "", errors.New("料理的食材尚未備齊")
		}
		if r.assembled || r.assemblyPlayer != "" {
			return "", errors.New("料理已完成或有人正在處理")
		}
		r.assemblyPlayer = id
		r.assemblyStarted = now
		msg = "開始完成料理"
	case "assemble_finish":
		if r.assemblyPlayer != id || r.assemblyStarted.IsZero() {
			return "", errors.New("請先開始組裝")
		}
		if now.Sub(r.assemblyStarted) < 1000*time.Millisecond {
			return "", errors.New("組裝時間不足")
		}
		r.assembled = true
		r.assemblyPlayer = ""
		r.assemblyStarted = time.Time{}
		msg = "組裝完成"
	case "assemble_cancel":
		if r.assemblyPlayer == id {
			r.assemblyPlayer = ""
			r.assemblyStarted = time.Time{}
		}
		msg = "停止組裝"
	case "pickup_plate":
		if !r.at(p, "plate") || !r.ready() {
			return "", errors.New("餐點還沒完成")
		}
		if p.Hand != nil || p.DirtyHeld {
			return "", errors.New("請先空出雙手")
		}
		for _, p2 := range r.players {
			if p2.PlateHeld && p2.SelectedOrder == r.selected {
				return "", errors.New("有玩家已端起這份料理")
			}
		}
		p.PlateHeld = true
		msg = "已端起完成料理"
	case "serve":
		if !r.at(p, "table") || !p.PlateHeld || !r.ready() {
			return "", errors.New("請把完成的餐點端到餐桌")
		}
		dish := r.current()
		bonus := 0
		if r.mode == "challenge" {
			combo := r.streak
			if combo > 3 {
				combo = 3
			}
			bonus = int(math.Round(float64(dish.Points) * float64(combo) * 0.10))
		}
		r.lastBonus = bonus
		r.score += dish.Points + bonus
		r.completed++
		r.streak++
		if r.streak > r.bestStreak {
			r.bestStreak = r.streak
		}
		r.returning = append(r.returning, now.Add(1500*time.Millisecond))
		r.plate = nil
		r.assembled = false
		p.PlateHeld = false
		r.orders[r.selected] = r.nextUniqueOrder(r.selected)
		if r.mode == "challenge" {
			r.orderExpiresAt[r.selected] = now.Add(kitchenOrderDeadline(r.orders[r.selected]))
		}
		msg = "出餐成功！"
	case "collect":
		if !r.at(p, "return") || r.dirty < 1 {
			return "", errors.New("回收區還沒有髒盤")
		}
		if p.Hand != nil || p.PlateHeld || p.DirtyHeld {
			return "", errors.New("請先空出雙手")
		}
		r.dirty--
		p.DirtyHeld = true
		msg = "已收髒盤"
	case "sink":
		if !r.at(p, "sink") || !p.DirtyHeld {
			return "", errors.New("請拿髒盤到水槽")
		}
		p.DirtyHeld = false
		r.sink++
		msg = "髒盤放入水槽"
	case "wash_start":
		if !r.at(p, "sink") || r.sink < 1 || r.washPlayer != "" {
			return "", errors.New("水槽無法開始清洗")
		}
		r.washPlayer = id
		r.washStarted = now
		msg = "開始洗碗"
	case "wash_finish":
		if r.washPlayer != id || r.washStarted.IsZero() || now.Sub(r.washStarted) < 1800*time.Millisecond {
			return "", errors.New("清洗時間不足或未開始")
		}
		if r.sink <= 0 {
			return "", errors.New("沒有待洗餐盤")
		}
		r.sink--
		r.clean++
		r.washPlayer = ""
		r.washStarted = time.Time{}
		msg = "洗碗完成，乾淨盤子 +1"
	case "wash_cancel":
		if r.washPlayer == id {
			r.washPlayer = ""
			r.washStarted = time.Time{}
		}
		msg = "停止洗碗"
	case "throw":
		if p.Hand == nil {
			return "", errors.New("手上沒有食材")
		}
		if target == "pan" {
			if !r.canThrow(p, "pan", -3.57, -1.28) || r.pan != nil || !kitchenPannable(p.Hand) {
				return "", errors.New("無法把這個食材投進鍋子")
			}
			r.pan = p.Hand
			p.Hand = nil
			r.panSince = now
			msg = "食材投進煎鍋"
		} else if target == "plate" {
			if err = r.placePlate(p, true); err == nil {
				msg = "食材投進餐盤"
			}
		} else if target == "staging" {
			if !r.canThrow(p, "staging", -1.90, -.47) {
				return "", errors.New("暫放區距離太遠")
			}
			slot := -1
			for i, item := range r.staging {
				if item == nil {
					slot = i
					break
				}
			}
			if slot == -1 {
				return "", errors.New("暫放區已滿")
			}
			r.staging[slot] = copyItem(p.Hand)
			p.Hand = nil
			msg = "投到暫放區"
		} else {
			other := r.players[target]
			if other == nil || other.ID == id || other.Hand != nil || other.DirtyHeld || other.PlateHeld {
				return "", errors.New("隊友無法接住")
			}
			if sqDistance(p, other.X, other.Z) > 3.5 {
				return "", errors.New("隊友太遠")
			}
			other.Hand = p.Hand
			p.Hand = nil
			msg = "隊友接住食材"
		}
	case "drop":
		if p.Hand == nil {
			return "", errors.New("沒有手持食材")
		}
		if len(r.ground) >= 10 {
			return "", errors.New("地上食材太多")
		}
		r.ground = append(r.ground, KitchenGround{Kind: p.Hand.Kind, Stage: p.Hand.Stage, X: p.X + .35*math.Sin(p.Yaw), Z: p.Z + .35*math.Cos(p.Yaw)})
		p.Hand = nil
		msg = "食材落地"
	case "pickup":
		if p.Hand != nil || p.DirtyHeld || p.PlateHeld {
			return "", errors.New("先空出雙手")
		}
		found := -1
		for i, v := range r.ground {
			if math.Hypot(p.X-v.X, p.Z-v.Z) <= 1.0 {
				found = i
				break
			}
		}
		if found < 0 {
			return "", errors.New("附近沒有可撿的食材")
		}
		v := r.ground[found]
		p.Hand = &Item{v.Kind, v.Stage}
		r.ground = append(r.ground[:found], r.ground[found+1:]...)
		msg = "撿回食材"
	case "discard":
		if p.Hand == nil {
			return "", errors.New("沒有可丟棄的食材")
		}
		p.Hand = nil
		msg = "食材已丟棄"
	default:
		return "", fmt.Errorf("未知的操作 %s", action)
	}
	if err != nil {
		return "", err
	}
	if len(r.seen[id]) > 1024 {
		r.seen[id] = map[string]bool{}
	}
	r.seen[id][req] = true
	r.version++
	return msg, nil
}
