package user

// BeforeUpdateFunc 讓外部測試在「通過權限檢查、寫入 DB 之前」插入同步點，重現同時修改的情境。
var BeforeUpdateFunc = &beforeUpdate
