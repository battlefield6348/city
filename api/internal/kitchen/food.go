package kitchen

type Item struct {
	Kind  string `json:"kind"`
	Stage string `json:"stage"`
}

var times = map[string]int64{"egg": 2400, "mushroom": 2800, "onion": 3000, "patty": 4000}

func copyItem(i *Item) *Item {
	if i == nil {
		return nil
	}
	j := *i
	return &j
}
func contains(xs []Item, target Item) bool {
	for _, x := range xs {
		if x == target {
			return true
		}
	}
	return false
}
