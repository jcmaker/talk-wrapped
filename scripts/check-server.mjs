// 떠 있는 서버가 배포 기준(SPA fallback·보안·캐시·압축 헤더)을 지키는지 검사한다.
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
const scripts = [...html.matchAll(/<script[^>]*>/g)].map((m) => m[0])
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
assert.equal(deep.status, 200)
assert.equal(deep.body, html, 'SPA fallback이 index.html이 아님')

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
