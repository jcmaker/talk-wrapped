// 떠 있는 서버가 배포 기준(정적 본문·404·보안·캐시·압축 헤더)을 지키는지 검사한다.
// 사용: node scripts/check-server.mjs https://주소
import assert from 'node:assert/strict'
import { request as http } from 'node:http'
import { request as https } from 'node:https'

const base = process.argv[2]
assert(base, '사용법: node scripts/check-server.mjs <주소>')
// 프록시는 브라우저에게만 스크립트를 끼워 넣기도 한다
const BROWSER = { accept: 'text/html,*/*', 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' }
async function get(path, encoding = 'br, gzip', init = {}) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(base + path, { headers: { 'accept-encoding': encoding, ...BROWSER, ...init.headers }, method: init.method, body: init.body, redirect: 'manual', signal: AbortSignal.timeout(10_000) })
      // 본문을 읽지 않으면 연결이 남아 프로세스가 끝나지 않는다
      return { status: r.status, headers: r.headers, body: await r.text() }
    } catch (e) {
      if (i > 20) throw e
      await new Promise((r) => setTimeout(r, 500))
    }
  }
}
const request = (url, ...rest) => (url.protocol === 'https:' ? https : http)(url, ...rest)
const h = (r, k) => r.headers.get(k) ?? ''

const health = await get('/healthz')
assert.equal(health.status, 200)

const home = await get('/')
const html = home.body
assert.equal(home.status, 200)
assert.equal(h(home, 'cache-control'), 'no-cache, no-transform')
// 구조화 데이터는 실행되지 않는 데이터 블록이라 따로 본다
const DATA = '<script type="application/ld+json">'
const scripts = [...html.matchAll(/<script[^>]*>/g)].map((m) => m[0]).filter((tag) => tag !== DATA)
assert(scripts.length === 1 && / src="\/assets\//.test(scripts[0]), `HTML에 우리 것이 아닌 스크립트가 있음: ${scripts}`)
const csp = h(home, 'content-security-policy')
for (const need of ["default-src 'none'", "script-src 'self'", "connect-src 'self'", "form-action 'none'", "frame-ancestors 'none'"]) assert(csp.includes(need), `CSP에 ${need} 없음`)
assert(!/unsafe|https?:|\*/.test(csp), `CSP가 느슨함: ${csp}`)
assert.equal(h(home, 'x-content-type-options'), 'nosniff')
assert.equal(h(home, 'referrer-policy'), 'no-referrer')
assert.equal(h(home, 'cross-origin-resource-policy'), 'same-origin')
assert.equal(h(home, 'strict-transport-security'), 'max-age=31536000; includeSubDomains')
// 앞단 프록시가 다시 켜면 브라우저가 접속 주소를 다른 곳에 보고한다
for (const name of ['nel', 'report-to', 'reporting-endpoints']) assert.equal(h(home, name), '', `${name} 헤더가 붙음`)

const deep = await get('/does/not/exist')
// 없는 경로는 404이고, 보안 헤더는 홈과 같다
const SECURITY = ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'cross-origin-opener-policy', 'cross-origin-resource-policy', 'strict-transport-security']
for (const [path, r] of [['/does/not/exist', deep], ...(await Promise.all(['/nope', '/guide/x', '/404.html', '/assets', '/index.php'].map(async (p) => [p, await get(p)])))]) {
  assert.equal(r.status, 404, `${path}가 404가 아님`)
  assert(r.body.includes('없는 페이지예요'), `${path}에 404 화면이 없음`)
  assert.equal(h(r, 'cache-control'), 'no-store, no-transform')
  assert.match(h(r, 'content-type'), /text\/html/)
  for (const name of SECURITY) assert.equal(h(r, name), h(home, name), `${path} 404에 ${name} 다름`)
}

// 자바스크립트 없이 읽히는 본문
const text = (s) => s.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, '')
const guide = await get('/guide')
assert.equal(guide.status, 200)
assert.equal(h(guide, 'cache-control'), 'no-cache, no-transform')
assert.equal(h(guide, 'content-security-policy'), csp)
const guideScripts = guide.body.match(/<script[^>]*>/g) ?? []
assert(guideScripts.length === 1 && / src="\/assets\/guide-/.test(guideScripts[0]), `안내 페이지에 횟수를 세는 것 말고 다른 스크립트가 있음: ${guideScripts}`)
for (const [name, page, path, needs] of [
  ['홈', html, '/', ['세 단계면', '대화가 서버로 가나요?', 'AI에 대화를 올리나요?', '카카오와 무관한 비공식 서비스']],
  ['안내', guide.body, '/guide', ['대화내용 내보내기', 'Ctrl+S', '대화 내용 관리', 'KakaoTalkChats.txt', '‘텍스트 메시지만 보내기’', '길게 눌러 ‘파일 앱에 저장’', '카카오와 무관한 비공식 서비스']],
]) {
  assert.equal(page.match(/<h1/g)?.length, 1, `${name}: h1이 하나가 아님`)
  for (const need of needs) assert(text(page).includes(need), `${name}: 본문에 "${need}" 없음`)
  assert(!/ style=/.test(page), `${name}: CSP가 막는 style 속성이 있음`)
  assert.match(page, new RegExp(`<link rel="canonical" href="https://[\\w.-]+${path}" />`))
}
const meta = (page) => [/<title>(.*?)<\/title>/, /name="description" content="(.*?)"/].map((re) => page.match(re)[1])
assert(meta(html).every((v, i) => v !== meta(guide.body)[i]), '제목이나 설명이 겹침')
assert(!/카카오톡|카톡|kakaotalk/i.test(html), '홈에 메신저 이름이 있음(docs/adr/0017)')

// 구조화 데이터: 화면에 있는 질문과 답 그대로
const graph = JSON.parse(html.split(DATA)[1].split('</script>')[0])['@graph']
assert.deepEqual(graph.map((x) => x['@type']), ['WebApplication', 'FAQPage'])
for (const { name, acceptedAnswer } of graph[1].mainEntity) for (const s of [name, acceptedAnswer.text]) assert(text(html).includes(s), `화면에 없는 FAQ: ${s}`)

const sitemap = await get('/sitemap.xml')
assert.equal(sitemap.status, 200)
assert.match(h(sitemap, 'content-type'), /xml/)
assert.deepEqual([...sitemap.body.matchAll(/<loc>(.*?)<\/loc>\s*<lastmod>\d{4}-\d\d-\d\d<\/lastmod>/g)].map((m) => m[1]), ['https://talkwrapped.com/', 'https://talkwrapped.com/guide'])
assert.match((await get('/robots.txt')).body, /\nSitemap: https:\/\/talkwrapped\.com\/sitemap\.xml\n$/)

const js = html.match(/\/assets\/[^"]+\.js/)[0]
for (const enc of ['br', 'gzip']) {
  const asset = await get(js, enc)
  assert.equal(asset.status, 200)
  assert.equal(h(asset, 'cache-control'), 'public, max-age=31536000, immutable')
  assert.equal(h(asset, 'content-encoding'), enc)
  assert.match(h(asset, 'content-type'), /javascript/)
}
const missing = await get('/assets/none-00000000.js')
assert.equal(missing.status, 404, '없는 에셋은 404여야 한다')
assert(!h(missing, 'cache-control').includes('immutable'))

// 대화 원문을 쥐는 Worker는 어디로도 연결하지 못한다
const worker = (await get(js)).body.match(/assets\/worker-[\w-]+\.js/)[0]
assert(h(await get(`/${worker}`), 'content-security-policy').includes("connect-src 'none'"), 'Worker에 connect-src none 없음')

// 이벤트: 목록 밖의 값은 버린다. 여기서는 숫자가 늘지 않는 요청만 보낸다
const send = async (body, headers = {}) => (await get('/e', undefined, { method: 'POST', body, headers })).status
// 컨테이너가 막 떴으면 Caddy가 카운터보다 먼저 준비된다
for (let i = 0; i < 20 && (await get('/stats')).status === 502; i++) await new Promise((r) => setTimeout(r, 500))
assert.equal(await send('hello'), 400)
assert.equal(await send('visit x'), 400)
for (const bad of ['analyze_fail unknown-format', 'visit from_nowhere device_pc', 'visit from_direct', 'pick_cancel', 'story_end other']) assert.equal(await send(bad), 400)
assert.equal(await send('visit'.padEnd(5000)), 413)
assert.equal(await send('visit', { 'sec-fetch-site': 'cross-site' }), 403)
const stats = await get('/stats')
assert([401, 404].includes(stats.status), '통계가 보호되지 않음')
assert.equal(h(stats, 'cache-control'), 'no-store, no-transform')

// www는 같은 경로의 기준 주소로 보낸다. 배포된 주소면 실제 www로, 로컬이면 Host만 바꿔 확인한다
const root = 'https://talkwrapped.com'
const redirected = await new Promise((resolve, reject) => {
  const url = new URL('/a/b?c=1', base === root ? 'https://www.talkwrapped.com' : base)
  if (base !== root && url.protocol === 'https:') return resolve(null) // 다른 배포 주소의 엣지는 Host를 바꾸면 거절한다
  request(url, { headers: base === root ? {} : { host: 'www.talkwrapped.com' } }, (r) => resolve(r.resume())).on('error', reject).end()
})
if (redirected) {
  assert.equal(redirected.statusCode, 301)
  assert.equal(redirected.headers.location, `${root}/a/b?c=1`)
}

const og = await get('/og.png')
assert.equal(og.status, 200)
assert.equal(h(og, 'content-type'), 'image/png')

console.log(`OK ${base}`)
console.log(`  CSP: ${csp}`)
console.log(`  ${js}: immutable, br/gzip`)
