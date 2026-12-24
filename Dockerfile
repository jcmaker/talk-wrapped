FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Railway가 서비스 도메인을 빌드 인자로 넣어 준다. OG 이미지의 절대 주소에 쓴다.
ARG RAILWAY_PUBLIC_DOMAIN
RUN VITE_SITE_URL=${RAILWAY_PUBLIC_DOMAIN:+https://$RAILWAY_PUBLIC_DOMAIN} npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
