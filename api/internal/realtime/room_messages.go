package realtime

import "encoding/json"

// 連線已由 Handler 驗證。城市和地下城沿用各自的房間與限流額度。
func (h *Hub) relayClientMessage(cl *client, userID int64, raw []byte, cityLimit, brawlLimit *bucket) {
	var msg struct {
		Type string          `json:"type"`
		Data json.RawMessage `json:"data"`
		Room int64           `json:"room"`
	}
	if json.Unmarshal(raw, &msg) != nil {
		return
	}
	// 非物件略過而不斷線；伺服器將物件原樣轉發，來源身分由伺服器補上。
	object := len(msg.Data) > 0 && msg.Data[0] == '{'
	switch msg.Type {
	case "element":
		if object && cityLimit.take() {
			h.element(cl, msg.Room, msg.Data)
		}
	case "city-leave":
		if h.setInCity(cl, false, 0) {
			h.publishExcept(Event{Type: "left", From: cl.id}, cl)
		}
	case "city":
		if object && cityLimit.take() {
			h.setInCity(cl, true, msg.Room)
			h.publishExcept(Event{Type: "city", From: cl.id, User: userID, Data: msg.Data}, cl)
		}
	case "brawl-room":
		if msg.Room >= 0 {
			h.setRoom(cl, msg.Room)
		}
	case "brawl":
		if object && brawlLimit.take() {
			h.publishRoom(Event{Type: "brawl", From: cl.id, User: userID, Data: msg.Data}, cl)
		}
	}
}
