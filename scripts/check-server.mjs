// 떠 있는 서버가 배포 기준(SPA fallback·보안·캐시·압축 헤더)을 지키는지 검사한다.
// 사용: node scripts/check-server.mjs https://주소
import assert from 'node:assert/strict'

const base = process.argv[2]
assert(base, '사용법: node scripts/check-server.mjs <주소>')
// 프록시는 브라우저에게만 스크립트를 끼워 넣기도 한다
const BROWSER = { accept: 'text/html,*/*', 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' }
async function get(path, encoding = 'br, gzip') {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(base + path, { headers: { 'accept-encoding': encoding, ...BROWSER }, redirect: 'manual', signal: AbortSignal.timeout(10_000) })
      // 본문을 읽지 않으면 연결이 남아 프로세스가 끝나지 않는다
      return { status: r.status, headers: r.headers, body: await r.text() }
    } catch (e) {
      if (i > 20) throw e
      await new Promise((r) => setTimeout(r, 500))
    }
  }
}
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
for (const need of ["default-src 'none'", "script-src 'self'", "connect-src 'none'", "form-action 'none'", "frame-ancestors 'none'"]) assert(csp.includes(need), `CSP에 ${need} 없음`)
assert(!/unsafe|https?:|\*/.test(csp), `CSP가 느슨함: ${csp}`)
assert.equal(h(home, 'x-content-type-options'), 'nosniff')
assert.equal(h(home, 'referrer-policy'), 'no-referrer')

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

const og = await get('/og.png')
assert.equal(og.status, 200)
assert.equal(h(og, 'content-type'), 'image/png')

console.log(`OK ${base}`)
console.log(`  CSP: ${csp}`)
console.log(`  ${js}: immutable, br/gzip`)
