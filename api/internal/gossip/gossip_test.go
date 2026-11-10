package gossip

import "testing"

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
