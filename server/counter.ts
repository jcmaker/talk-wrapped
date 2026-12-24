// 이벤트 이름의 일별 합계만 세는 서버. Caddy가 /e와 /stats만 넘긴다.
// 요청에서 읽는 것은 본문(고정 목록과 대조), Sec-Fetch-Site, /stats의 Authorization뿐이다. IP·User-Agent는 읽지도 적지도 않는다.
import { createHash, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { EVENTS, FORMATS, MESSAGES, PEOPLE } from '../src/events.ts'

/** 받을 수 있는 본문 전부 → 1씩 더할 항목. 형식과 구간은 조합하지 않고 따로 센다 */
const ACCEPT = new Map<string, string[]>(EVENTS.filter((e) => e !== 'analyze_done').map((e) => [e, [e]]))
for (const f of FORMATS) for (const p of PEOPLE) for (const m of MESSAGES) ACCEPT.set(`analyze_done ${f} ${p} ${m}`, ['analyze_done', ...[f, p, m].map((x) => `analyze_done:${x}`)])
const COLUMNS = [...EVENTS, ...[...FORMATS, ...PEOPLE, ...MESSAGES].map((x) => `analyze_done:${x}`)]

const MAX_BODY = 100
// ponytail: IP를 다루지 않으려고 전체 합산으로만 제한한다. 한 사람이 한도를 채우면 그동안 다른 사람 것이 빠진다
const MAX_PER_SECOND = 100
/** 틀린 비밀번호의 답은 늦춘다. 맞는 비밀번호는 언제나 바로 답하므로 남이 일부러 틀려도 주인을 막지 못한다 */
const WRONG_DELAY = 1000
/** 답을 기다리는 틀린 요청이 이만큼 쌓이면 더 쥐고 있지 않고 바로 429로 끊는다 */
const MAX_WAITING = 50

const sha = (s: string) => createHash('sha256').update(s).digest()
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10) // 한국 날짜

/** `Bearer 값` 또는 `Basic base64(아이디:값)`만 받는다 */
function password(auth: string): string | null {
  const [, scheme, value] = /^(Basic|Bearer) ([\w+/.~-]+=*)$/i.exec(auth) ?? []
  if (!scheme || !value) return null
  if (scheme.toLowerCase() === 'bearer') return value
  const pair = Buffer.from(value, 'base64').toString()
  return pair.includes(':') ? pair.slice(pair.indexOf(':') + 1) : null
}

export function createCounter(file: string, token: string | undefined) {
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

  function stats(req: IncomingMessage, res: ServerResponse, format: string | null) {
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
    const rows = all.all() as { day: string; event: string; n: number }[]
    const total: Record<string, number> = {}
    const days: Record<string, Record<string, number>> = {}
    for (const { day, event, n } of rows) {
      total[event] = (total[event] ?? 0) + n
      ;(days[day] ??= {})[event] = n
    }
    if (format === 'json') return end(res, 200, 'application/json', JSON.stringify({ timezone: 'Asia/Seoul', total, days }, null, 2))
    if (format === 'csv') return end(res, 200, 'text/csv', ['day,event,count', ...rows.map((r) => `${r.day},${r.event},${r.n}`)].join('\n'))
    // 항목이 줄, 날짜가 칸. 저장된 값은 모두 고정 목록에서 왔으므로 이스케이프할 것이 없다
    const cols = Object.keys(days)
    const line = (tag: string, cells: (string | number)[]) => `<tr>${cells.map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`
    const table = [line('th', ['event', '누적', ...cols]), ...COLUMNS.map((e) => line('td', [e, total[e] ?? 0, ...cols.map((d) => days[d]![e] ?? 0)]))]
    end(res, 200, 'text/html', `<!doctype html><html lang="ko"><meta charset="utf-8"><title>통계</title><h1>일별 횟수(한국 시간)</h1><p><a href="?format=csv">CSV</a> <a href="?format=json">JSON</a></p><table border="1" cellpadding="6">${table.join('')}</table></html>`)
  }

  return function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://x')
    if (url.pathname === '/stats' && req.method === 'GET') return stats(req, res, url.searchParams.get('format'))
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
  res.setHeader('Cache-Control', 'no-store')
  if (type) res.setHeader('Content-Type', `${type}; charset=utf-8`)
  res.end(body)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = createServer(createCounter(process.env.COUNTER_DB ?? '/data/counts.db', process.env.STATS_TOKEN))
  server.requestTimeout = 5000
  server.headersTimeout = 5000
  server.listen(9100, '127.0.0.1')
}
