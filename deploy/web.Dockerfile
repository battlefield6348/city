# 前端：build 出 dist，交給 nginx 提供。build context 是 repo 根目錄（見 docker-compose.yml），
# 因為 API 說明頁會在 build 時讀 docs/api.md；根目錄的 .dockerignore 只放行 web/ 與 docs/api.md
FROM node:22-alpine AS build
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
COPY docs/api.md /src/docs/api.md
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /src/web/dist /usr/share/nginx/html
