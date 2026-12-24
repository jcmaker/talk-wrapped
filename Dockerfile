FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# 기준 주소(선택)와 Railway가 넣어 주는 서비스 도메인. 쓰임은 vite.config.ts 참고
ARG VITE_SITE_URL
ARG RAILWAY_PUBLIC_DOMAIN
RUN npm run build

FROM caddy:2-alpine AS caddy

FROM node:22-alpine
WORKDIR /app
COPY --from=caddy /usr/bin/caddy /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
COPY package.json ./
COPY server ./server
COPY src/events.ts ./src/events.ts
COPY --from=build /app/dist /srv
RUN apk add --no-cache su-exec
# Railway 볼륨은 root 소유로 붙는다. root로는 소유자만 바꾸고 바로 node 사용자로 내려가 Caddy와 카운터를 띄운다.
# 카운터가 죽어도 사이트는 떠 있고 카운터만 다시 켠다. 저장소는 /data(Railway 볼륨)
CMD ["sh", "-c", "mkdir -p /data && chown -R node:node /data && exec su-exec node sh -c '(while :; do node --disable-warning=ExperimentalWarning server/counter.ts; sleep 2; done) & exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile'"]
