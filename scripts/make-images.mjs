/**
 * public/og.png와 public/apple-touch-icon.png를 src/ui/tones.ts의 색으로 다시 만든다.
 * 색이나 결산의 해를 바꾼 뒤 `node scripts/make-images.mjs`로 한 번 돌린다. Playwright의 Chromium을 쓴다.
 */
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { TONES } from '../src/ui/tones.ts'

const root = new URL('../', import.meta.url)
const out = process.argv[2] ? new URL(process.argv[2], root) : new URL('public/', root)
const { bg, fg, accent } = TONES.blue
const rows = [['2026년의 수다왕', '누구일까'], ['대화가 기기 밖으로 나간 양', '0'], ['Talk Wrapped', '우리 톡방 연말결산']]

const og = `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="node_modules/@fontsource/gasoek-one/index.css">
<link rel="stylesheet" href="node_modules/pretendard/dist/web/variable/pretendardvariable.css">
<style>
* { margin: 0; box-sizing: border-box }
body { position: relative; width: 1200px; height: 630px; overflow: hidden; background: ${bg}; color: ${fg}; font-family: 'Pretendard Variable' }
h1, .year, .stamp { font-family: 'Gasoek One'; font-weight: 400 }
h1 { position: absolute; left: 64px; top: 55px; font-size: 132px; line-height: 143px; letter-spacing: -4px; white-space: nowrap }
.year { position: absolute; left: -14px; top: 312px; font-size: 448px; line-height: 1; white-space: nowrap; color: color-mix(in srgb, ${bg} 80%, black) }
.stamp { position: absolute; left: 900px; top: 84px; width: 212px; height: 212px; display: grid; place-items: center; border: 14px double ${accent}; border-radius: 50%; color: ${accent}; font-size: 53px; line-height: 1; text-align: center; transform: rotate(-11deg) }
dl { position: absolute; left: 64px; top: 393px; width: 720px; height: 173px; border-bottom: 12px double ${fg}; font-size: 32px; font-weight: 700; line-height: 52px }
dl div { display: flex; align-items: baseline; gap: 14px }
i { flex: 1; height: 4px; opacity: .5; background: radial-gradient(circle, ${fg} 2px, transparent 2.2px) 0 0 / 8px 4px }
</style>
<p class="year">2026</p><h1>우리 톡방의<br>결산 나왔습니다</h1><p class="stamp">결산<br>완료</p>
<dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><i></i><dd>${v}</dd></div>`).join('')}</dl>`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
// 글꼴을 상대 경로로 읽으려면 파일로 열어야 한다
const tmp = new URL('og.tmp.html', root)
writeFileSync(tmp, og)
try {
  await page.goto(tmp.href)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: fileURLToPath(new URL('og.png', out)) })
} finally {
  rmSync(tmp)
}
await page.setViewportSize({ width: 180, height: 180 })
await page.setContent(`<style>*{margin:0}svg{display:block;width:180px;height:180px}</style>${readFileSync(new URL('public/favicon.svg', root), 'utf8')}`)
await page.screenshot({ path: fileURLToPath(new URL('apple-touch-icon.png', out)) })
await browser.close()
