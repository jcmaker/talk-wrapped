FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# 기준 주소(선택)와 Railway가 넣어 주는 서비스 도메인. 쓰임은 vite.config.ts 참고
ARG VITE_SITE_URL
ARG RAILWAY_PUBLIC_DOMAIN
RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
