import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { runnerImport } from 'vite'
import { defineConfig } from 'vitest/config'
import { createCounter } from './server/counter.ts'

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
  appType: 'mpa', // 없는 경로에 홈을 주지 않는다. 배포에서는 Caddyfile이 같은 일을 한다
  plugins: [
    react(),
    tailwindcss(),
    {
      // 자바스크립트 없이도 읽히는 본문을 HTML에 넣는다
      name: 'prerender',
      transformIndexHtml: {
        order: 'pre',
        async handler(html) {
          if (!/<!--(home|guide)-->/.test(html)) return html
          const { module } = await runnerImport<typeof import('./src/prerender.tsx')>('/src/prerender.tsx')
          return html
            .replace('<!--home-->', module.home)
            .replace('<!--guide-->', module.guide)
            .replace('<!--jsonld-->', () => module.jsonLd(process.env.VITE_HOME_URL!))
        },
      },
    },
    {
      // 스크립트가 준비되기 전에는 그리지 않는다. 공유 링크를 연 사람에게 첫 화면이 먼저 번쩍이지 않고, 앱 안 안내가 끼어들며 화면이 밀리지도 않는다. 안내 페이지는 횟수만 세므로 기다리지 않는다
      name: 'render-with-script',
      apply: 'build',
      transformIndexHtml: { order: 'post', handler: (html, { path }) => (path === '/index.html' ? html.replace('<script type="module"', '<script type="module" blocking="render"') : html) },
    },
    {
      // preview(e2e)에서도 실제 카운터가 받는다. 저장은 메모리에만
      name: 'counter',
      configurePreviewServer({ middlewares }) {
        const counter = createCounter(':memory:', 'preview')
        middlewares.use((req, res, next) => (/^\/(e|stats)(\?|$)/.test(req.url ?? '') ? counter(req, res) : next()))
      },
    },
  ],
  worker: { format: 'es' },
  build: {
    rolldownOptions: { input: ['index.html', 'guide.html', '404.html'] },
    assetsInlineLimit: 0, // CSP font-src 'self' — data: 폰트를 만들지 않는다
    modulePreload: { polyfill: false }, // 지원 브라우저에 필요 없는 fetch 코드를 넣지 않는다
  },
  preview: { headers: securityHeaders },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
