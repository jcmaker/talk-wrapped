/**
 * README 그림(assets/)을 다시 만든다. 화면은 전부 앱에 들어 있는 샘플 톡방이다. ffmpeg가 필요하다.
 *   npm run build && npx vite preview --port 4173
 *   node design/readme/make.mjs
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { TONES } from '../../src/ui/tones.ts'

const here = fileURLToPath(new URL('./', import.meta.url))
const tmp = mkdtempSync(`${tmpdir()}/readme-`)
const browser = await chromium.launch()
const { blue, pink, mint, night } = TONES

/** 글꼴과 그림을 상대 경로로 읽도록 파일로 열어 찍는다 */
async function shoot(html, out, width, height) {
  const file = `${here}${out.replace(/\W/g, '-')}.tmp.html`
  const page = await browser.newPage({ viewport: { width, height } })
  writeFileSync(file, html)
  try {
    await page.goto(`file://${file}`, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `${here}${out}` })
  } finally {
    rmSync(file)
    await page.close()
  }
}

async function capture() {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })
  const page = await context.newPage()
  await page.goto('http://localhost:4173')
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: '샘플로 체험하기' }).first().click()
  await page.getByRole('region', { name: 'Talk Wrapped' }).waitFor()
  await page.keyboard.press(' ') // 자동 넘김을 멈춘다
  const card = page.getByRole('region', { name: '카드 미리보기' })
  let n = 0
  for (; n < 25 && !(await card.isVisible()); n++) {
    await page.waitForTimeout(1300) // 등장 효과가 끝날 때까지
    if (await card.isVisible()) break
    await page.screenshot({ path: `${tmp}/s${String(n).padStart(2, '0')}.png` })
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(150)
  }
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '0.6', '-i', `${tmp}/s%02d.png`, '-filter_complex', 'scale=480:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none', `${here}assets/story.gif`])
}

const fonts = `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="../../node_modules/@fontsource/gasoek-one/index.css">
<link rel="stylesheet" href="../../node_modules/pretendard/dist/web/variable/pretendardvariable.css">
<style>*{margin:0;box-sizing:border-box}body{font-family:'Pretendard Variable';word-break:keep-all;overflow:hidden}b,h1,h2{font-family:'Gasoek One';font-weight:400}</style>`

const hero = `${fonts}<style>
body{position:relative;width:1760px;height:860px;background:${blue.bg};color:${blue.fg}}
.name{position:absolute;left:72px;top:64px;font-size:40px;font-weight:700}
h1{position:absolute;left:66px;top:168px;font-size:136px;line-height:152px;letter-spacing:-4px;white-space:nowrap}
.stamp{position:absolute;left:760px;top:540px;width:200px;height:200px;display:grid;place-items:center;text-align:center;border:13px double ${blue.accent};border-radius:50%;color:${blue.accent};font:50px/1 'Gasoek One';transform:rotate(-11deg)}
.say{position:absolute;left:72px;top:570px;width:640px;padding-bottom:26px;border-bottom:12px double;font-size:38px;font-weight:700;line-height:58px}
img{position:absolute;top:64px;width:366px;border:6px solid ${blue.fg}}
</style><p class="name">Talk Wrapped</p><h1>우리 톡방의<br>결산 나왔습니다</h1>
<p class="say">톡방 대화 파일 하나로 보는 한 해.<br>대화는 브라우저 밖으로 안 나갑니다.</p><p class="stamp">결산<br>완료</p>
<img src="${tmp}/s03.png" style="left:1330px;top:52px"><img src="${tmp}/s01.png" style="left:1010px;top:210px">`

const privacy = `${fonts}<style>
body{width:1200px;height:850px;padding:36px;background:${blue.fg};color:${night.bg};font-size:32px;font-weight:600;line-height:42px}
b{display:block;font-size:46px;line-height:56px;margin-bottom:8px}
.browser{height:398px;padding:30px;background:${blue.bg};color:${blue.fg}}
.row{display:grid;grid-template-columns:270px 1fr 300px;gap:52px;margin-top:22px;height:220px}
.row>div{position:relative;padding:22px;border:5px solid;}
.row>div+div::before{content:'→';position:absolute;left:-54px;top:70px;width:48px;text-align:center;font-size:48px;color:${blue.fg}}
code{font:700 30px/40px Menlo,monospace}
.arrows{display:grid;grid-template-columns:1fr 1fr;gap:36px;height:112px;align-items:center;font-size:34px;text-align:center}
.out{display:grid;grid-template-columns:1fr 1fr;gap:36px;height:268px}.out>div{padding:28px}
</style>
<div class="browser"><b>내 브라우저</b><div class="row"><div><b>대화 파일</b>내보내기 한<br>txt · csv · zip</div><div style="background:${blue.fg};color:${blue.bg}"><b>Web Worker</b>원문을 읽고 집계한 뒤 종료<br><code>connect-src 'none'</code></div><div><b>결산</b>화면과 카드.<br>공유 링크는<br># 뒤에 집계만</div></div></div>
<div class="arrows"><p>↓ 정해진 이벤트 이름만</p><p>✕ CSP가 막는다</p></div>
<div class="out"><div style="background:${mint.bg}"><b>서버 카운터 /e</b>날짜별 횟수만 저장.<br>방문: 유입 경로 · 기기 구간<br>분석 완료: 유입 경로, 파일 형식,<br>인원 · 메시지 수 구간</div><div style="background:${pink.bg}"><b>다른 출처</b>외부 분석 도구, LLM,<br>광고 스크립트 없음<br><code>connect-src 'self'</code></div></div>`

await capture()
await shoot(hero, 'assets/hero.png', 1760, 860)
await shoot(privacy, 'assets/privacy.png', 1200, 850)
await browser.close()
rmSync(tmp, { recursive: true })
