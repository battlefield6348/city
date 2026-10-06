# web/src/router/

前端路由表。

## 關鍵檔案

- `index.ts`：`createWebHistory()`；目前只有 `/` → `views/HomeView.vue`

## 慣例與約束

- 頁面元件一律用 `() => import('@/views/...')` lazy 載入
- 每條路由都要給 `name`

## 與上層的關係

由 `src/main.ts` 掛載。
