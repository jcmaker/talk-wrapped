// 이벤트 이름의 일별 합계만 세는 서버. Caddy가 /e와 /stats만 넘긴다.
// 요청에서 읽는 것은 본문(고정 목록과 대조), Sec-Fetch-Site, /stats의 Authorization뿐이다. IP·User-Agent는 읽지도 적지도 않는다.
import { createHash, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { DEVICES, ENDS, EVENTS, FORMATS, MESSAGES, ORIGINS, PEOPLE, REASONS, SOURCES } from '../src/events.ts'
import { css, kst, PERIODS, page, parseTestDays, sum } from './stats.ts'
import { recent, type Row } from './summary.ts'

/** 구간 이름이 꼭 붙어야 하는 이벤트. visit과 story_end는 구간 없이도, analyze_done은 유입 경로 없이도 받는다(사이트 안 이동, 옛 화면을 열어 둔 사람) */
const DETAILED = new Set<string>(['analyze_done', 'analyze_fail', 'pick_cancel'])
/** 받을 수 있는 본문 전부 → 1씩 더할 항목. 형식과 구간은 조합하지 않고 따로 센다 */
const ACCEPT = new Map<string, string[]>(EVENTS.filter((e) => !DETAILED.has(e)).map((e) => [e, [e]]))
for (const s of SOURCES) for (const d of DEVICES) ACCEPT.set(`visit ${s} ${d}`, ['visit', `visit:${s}`, `visit:${d}`])
for (const x of ENDS) ACCEPT.set(`story_end ${x}`, ['story_end', `story_end:${x}`])
for (const d of DEVICES) ACCEPT.set(`pick_cancel ${d}`, ['pick_cancel', `pick_cancel:${d}`])
for (const f of FORMATS)
  for (const p of PEOPLE)
    for (const m of MESSAGES)
      for (const o of [null, ...ORIGINS]) {
        const parts = [f, p, m, ...(o ? [o] : [])]
        ACCEPT.set(`analyze_done ${parts.join(' ')}`, ['analyze_done', ...parts.map((x) => `analyze_done:${x}`)])
      }
for (const r of REASONS) ACCEPT.set(`analyze_fail ${r}`, ['analyze_fail', `analyze_fail:${r}`])

const MAX_BODY = 100
// ponytail: IP를 다루지 않으려고 전체 합산으로만 제한한다. 한 사람이 한도를 채우면 그동안 다른 사람 것이 빠진다
const MAX_PER_SECOND = 100
/** 틀린 비밀번호의 답은 늦춘다. 맞는 비밀번호는 언제나 바로 답하므로 남이 일부러 틀려도 주인을 막지 못한다 */
const WRONG_DELAY = 1000
/** 답을 기다리는 틀린 요청이 이만큼 쌓이면 더 쥐고 있지 않고 바로 429로 끊는다 */
const MAX_WAITING = 50

const sha = (s: string) => createHash('sha256').update(s).digest()
const today = () => kst(Date.now()).slice(0, 10)

/** `Bearer 값` 또는 `Basic base64(아이디:값)`만 받는다 */
function password(auth: string): string | null {
  const [, scheme, value] = /^(Basic|Bearer) ([\w+/.~-]+=*)$/i.exec(auth) ?? []
  if (!scheme || !value) return null
  if (scheme.toLowerCase() === 'bearer') return value
  const pair = Buffer.from(value, 'base64').toString()
  return pair.includes(':') ? pair.slice(pair.indexOf(':') + 1) : null
}

export function createCounter(file: string, token: string | undefined, tests?: string) {
  const testDays = parseTestDays(tests)
  const db = new DatabaseSync(file)
  db.exec('CREATE TABLE IF NOT EXISTS counts (day TEXT, event TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, event)) WITHOUT ROWID')
  const add = db.prepare('INSERT INTO counts VALUES (?, ?, 1) ON CONFLICT (day, event) DO UPDATE SET n = n + 1')
  const all = db.prepare('SELECT day, event, n FROM counts ORDER BY day DESC, event')
  let second = 0
  let used = 0
  let waiting = 0

  function count(body: string): number {
    const items = ACCEPT.get(body)
    if (!items) return 400
    const now = Math.floor(Date.now() / 1000)
    if (now !== second) [second, used] = [now, 0]
    if (++used > MAX_PER_SECOND) return 429
    const day = today()
    db.exec('BEGIN')
    try {
      for (const item of items) add.run(day, item)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
    return 204
  }

  function stats(req: IncomingMessage, res: ServerResponse, q: URLSearchParams) {
    if (!token) return end(res, 404)
    const auth = req.headers.authorization
    const given = auth ? password(auth) : null
    if (given === null || !timingSafeEqual(sha(given), sha(token))) {
      if (auth && waiting >= MAX_WAITING) return end(res, 429)
      res.setHeader('WWW-Authenticate', 'Basic realm="stats", charset="UTF-8"')
      if (!auth) return end(res, 401) // 비밀번호를 묻기 전의 첫 요청
      waiting++
      setTimeout(() => {
        waiting--
        end(res, 401)
      }, WRONG_DELAY)
      return
    }
    const format = q.get('format')
    if (format === 'css') return end(res, 200, 'text/css', css)
    // 기본은 저장된 것 전부다. 테스트 날짜는 test=0일 때만 빼고 기간은 days로 고르며 화면·CSV·JSON이 같다
    const without = q.get('test') === '0'
    const days = PERIODS.find((d) => String(d) === q.get('days'))
    const kept = (all.all() as unknown as Row[]).filter((r) => !without || !testDays.has(r.day))
    const rows = recent(kept, today(), days)
    if (format === 'csv') return end(res, 200, 'text/csv', ['day,event,count', ...rows.map((r) => `${r.day},${r.event},${r.n}`)].join('\n'))
    if (format !== 'json') return end(res, 200, 'text/html', page(kept, testDays, without, Date.now(), days))
    const byDay: Record<string, Record<string, number>> = {}
    for (const { day, event, n } of rows) (byDay[day] ??= {})[event] = n
    end(res, 200, 'application/json', JSON.stringify({ timezone: 'Asia/Seoul', total: sum(rows), days: byDay }, null, 2))
  }

  return function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://x')
    if (url.pathname === '/stats' && req.method === 'GET') return stats(req, res, url.searchParams)
    if (url.pathname !== '/e') return end(res, 404)
    if (req.method !== 'POST') return end(res, 405)
    // 다른 사이트가 방문자를 시켜 숫자를 올리지 못하게 한다. 이 헤더가 없는 옛 브라우저는 받는다
    if ((req.headers['sec-fetch-site'] ?? 'same-origin') !== 'same-origin') return end(res, 403)
    let body = ''
    req.on('data', (chunk: Buffer) => {
      if (body.length <= MAX_BODY) body += chunk.toString('latin1')
      if (body.length > MAX_BODY && !res.headersSent) {
        res.setHeader('Connection', 'close')
        end(res, 413)
      }
    })
    req.on('end', () => {
      if (res.headersSent) return
      try {
        end(res, count(body))
      } catch {
        process.stderr.write('counter: 저장 실패\n') // 요청 내용은 적지 않는다
        end(res, 500)
      }
    })
  }
}

function end(res: ServerResponse, status: number, type?: string, body?: string) {
  res.statusCode = status
  // no-transform: 앞단 프록시(Cloudflare)가 통계 화면에 분석 스크립트를 끼워 넣지 못하게 한다
  res.setHeader('Cache-Control', 'no-store, no-transform')
  if (type) res.setHeader('Content-Type', `${type}; charset=utf-8`)
  res.end(body)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = createServer(createCounter(process.env.COUNTER_DB ?? '/data/counts.db', process.env.STATS_TOKEN, process.env.STATS_TEST_DAYS))
  server.requestTimeout = 5000
  server.headersTimeout = 5000
  server.listen(9100, '127.0.0.1')
}
