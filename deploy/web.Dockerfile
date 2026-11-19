# 前端：build 出 dist，交給 nginx 提供。build context 是 repo 根目錄（見 docker-compose.yml），
# 因為 API 說明頁會在 build 時讀 docs/api.md；根目錄的 .dockerignore 只放行 web/ 與 docs/api.md
FROM node:22-alpine AS build
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
COPY docs/api.md /src/docs/api.md
# 電視小屋的媒體（S160）：vite.config.ts 的 tvMedia 在 build 結束時從 ../deploy/assets 複製到 dist/tv-media，
# 沒有這個資料夾就靜靜略過（部署後電視全黑、/tv-media/ 被 try_files 回成首頁）
COPY deploy/assets/ /src/deploy/assets/
# 遊玩模式（S52）：deploy/.env 的 VITE_PLAY_MODE=on 才開，build 時寫死進前端，改了要重 build
ARG VITE_PLAY_MODE
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /src/web/dist /usr/share/nginx/html
