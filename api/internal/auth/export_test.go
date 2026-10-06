package auth

// CheckPasswordFunc 讓外部測試替換密碼比對函式，用來確認每條登入路徑都有跑 bcrypt。
var CheckPasswordFunc = &checkPassword
