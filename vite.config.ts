import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// 보안 헤더의 단일 원천은 Caddyfile이다. preview(e2e)에서도 실제 배포와 같은 정책으로 돈다.
const caddy = readFileSync(new URL('./Caddyfile', import.meta.url), 'utf8')
const securityHeaders = Object.fromEntries(
  [...caddy.matchAll(/^\t\t([A-Z][\w-]+) "(.+)"$/gm)]
    .map((m) => [m[1]!, m[2]!] as const)
    .filter(([name]) => name !== 'Strict-Transport-Security'),
)

// 기준 주소는 VITE_SITE_URL 하나로 바꾼다(src/site.ts). 비우면 canonical·워터마크는 확정 도메인, 공유 링크는 현재 주소를 쓴다.
// OG 이미지는 실제로 열리는 절대 주소여야 하므로 도메인을 연결하기 전에는 Railway가 준 도메인을 쓴다.
const { VITE_SITE_URL, RAILWAY_PUBLIC_DOMAIN } = process.env
const site = VITE_SITE_URL ? new URL(VITE_SITE_URL).origin : ''
process.env.VITE_SITE_URL = site
process.env.VITE_HOME_URL = site || 'https://talkwrapped.com'
process.env.VITE_IMAGE_URL = site || (RAILWAY_PUBLIC_DOMAIN ? `https://${RAILWAY_PUBLIC_DOMAIN}` : '')

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  build: {
    assetsInlineLimit: 0, // CSP font-src 'self' — data: 폰트를 만들지 않는다
    modulePreload: { polyfill: false }, // polyfill은 fetch를 쓴다. connect-src 'none'과 충돌
  },
  preview: { headers: securityHeaders },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
