import { mkdtempSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { analyzed, track } from '../src/events.ts'
import { createCounter } from '../server/counter.ts'
import { buckets, page, parseTestDays, type Row } from '../server/stats.ts'

let server: Server
let base: string
const file = () => join(mkdtempSync(join(tmpdir(), 'counter-')), 'counts.db')
async function start(db: string) {
  server = createServer(createCounter(db, 'secret'))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}
const send = async (body: string, headers = {}) => (await fetch(`${base}/e`, { method: 'POST', body, headers })).status
const stats = (query = '?format=json', auth = `Basic ${btoa('any:secret')}`) => fetch(`${base}/stats${query}`, { headers: { authorization: auth } })
const total = async () => ((await (await stats()).json()) as { total: Record<string, number> }).total

beforeEach(() => start(file()))
afterEach(() => {
  server.close()
  vi.unstubAllGlobals()
})

test('목록에 있는 이벤트만 센다', async () => {
  expect(await send('visit')).toBe(204)
  expect(await send('visit')).toBe(204)
  for (const bad of ['', 'visit ', 'VISIT', 'login', '김민준', 'visit 김민준', 'analyze_done', 'analyze_done mac people_4 messages_under_1000', '__proto__', "visit'); DROP TABLE counts;--"]) expect(await send(bad), bad).toBe(400)
  expect(await send('visit'.repeat(1000))).toBe(413)
  expect(await send('visit', { 'sec-fetch-site': 'cross-site' })).toBe(403)
  expect((await fetch(`${base}/e`)).status).toBe(405)
  expect(await total()).toEqual({ visit: 2 })
})

test('분석 완료는 형식과 구간을 따로 센다. 정확한 수는 구간으로만 나간다', async () => {
  expect(analyzed({ format: 'mac-csv', users: 2, total: 999 })).toBe('analyze_done mac people_2 messages_under_1000')
  expect(analyzed({ format: 'windows', users: 3, total: 1000 })).toBe('analyze_done windows people_3-9 messages_1000-9999')
  expect(analyzed({ format: 'android', users: 9, total: 99_999 })).toBe('analyze_done android people_3-9 messages_10000-99999')
  for (const format of ['mac-csv', 'windows', 'android', 'ios'] as const)
    for (const users of [1, 5, 1234]) for (const n of [1, 5000, 50_000, 1_234_567]) expect(await send(analyzed({ format, users, total: n }))).toBe(204)
  const t = await total()
  expect(t).toMatchObject({ analyze_done: 48, 'analyze_done:ios': 12, 'analyze_done:people_10+': 16, 'analyze_done:messages_100000+': 12 })
  expect(Object.keys(t)).toHaveLength(12)
})

test('통계는 비밀번호가 있어야 보이고 표·JSON·CSV로 준다', async () => {
  await send('visit')
  const bad = ['', 'Basic', `Basic ${btoa('any:wrong')}`, 'Bearer', 'Bearer x', `Weird ${btoa('any:secret')}`, `Basic ${btoa('secret')}`, 'Bearer secret x']
  expect(await Promise.all(bad.map(async (auth) => (await stats('', auth)).status))).toEqual(bad.map(() => 401))
  expect((await stats('', 'Bearer secret')).status).toBe(200)
  expect(await (await stats('')).text()).toContain('<dt>방문</dt><dd><strong>1</strong>')
  expect(await (await stats('?format=csv')).text()).toMatch(/^day,event,count\n\d{4}-\d\d-\d\d,visit,1$/)
})

test('틀린 비밀번호는 늦게 답하고, 아무리 틀려도 맞는 비밀번호는 바로 답한다', async () => {
  const start = performance.now()
  const wrong = Promise.all(Array.from({ length: 60 }, (_, i) => stats('', `Bearer wrong-${i}`).then((r) => r.status)))
  await vi.waitFor(async () => expect((await stats('', 'Bearer x')).status).toBe(429)) // 대기 자리가 다 찼다
  expect((await stats()).status).toBe(200)
  expect((await fetch(`${base}/stats`)).status).toBe(401)
  expect(await send('visit')).toBe(204)
  expect(performance.now() - start).toBeLessThan(900)
  const codes = await wrong
  expect(performance.now() - start).toBeGreaterThan(900)
  expect(new Set(codes)).toEqual(new Set([401, 429]))
  expect((await stats('', 'Bearer x')).status).toBe(401) // 자리는 비워진다
})

test('다시 켜도 숫자가 남고, 비밀번호를 정하지 않으면 통계가 없다', async () => {
  const db = file()
  server.close()
  await start(db)
  await send('link_open')
  server.close()
  await start(db)
  await send('link_open')
  expect(await total()).toEqual({ link_open: 2 })
  const none = createServer(createCounter(':memory:', undefined))
  await new Promise<void>((r) => none.listen(0, '127.0.0.1', r))
  expect((await fetch(`http://127.0.0.1:${(none.address() as AddressInfo).port}/stats`)).status).toBe(404)
  none.close()
})

test('1초에 100개를 넘으면 버린다', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000)
  const codes = await Promise.all(Array.from({ length: 120 }, () => send('visit')))
  vi.restoreAllMocks()
  expect(codes.filter((c) => c === 204)).toHaveLength(100)
  expect(codes.filter((c) => c === 429)).toHaveLength(20)
})

test('추적 거부를 켜면 보내지 않고, 전송이 막혀도 예외가 없다', () => {
  const sendBeacon = vi.fn()
  vi.stubGlobal('navigator', { sendBeacon })
  track('visit')
  expect(sendBeacon).toHaveBeenCalledExactlyOnceWith('/e', 'visit')
  vi.stubGlobal('navigator', { sendBeacon, doNotTrack: '1' })
  track('visit')
  vi.stubGlobal('navigator', { sendBeacon, globalPrivacyControl: true })
  track('visit')
  expect(sendBeacon).toHaveBeenCalledTimes(1)
  vi.stubGlobal('navigator', {})
  expect(() => track('visit')).not.toThrow()
})

describe('통계 화면', () => {
  const row = (day: string, event: string, n: number): Row => ({ day, event, n })
  const rows = [
    row('2026-12-25', 'visit', 1000),
    row('2026-12-26', 'visit', 100),
    row('2026-12-26', 'analyze_done', 40),
    row('2026-12-26', 'analyze_done:mac', 30),
    row('2026-12-26', 'analyze_done:ios', 10),
    row('2027-01-04', 'visit', 20),
    row('2027-01-04', 'card_save', 3),
    row('2027-01-04', 'slide_save', 4),
    row('2027-01-10', 'visit', 5),
  ]
  const now = Date.parse('2027-01-10T00:30:00+09:00') // UTC로는 아직 9일이다
  const tests = parseTestDays(' 2026-12-25, 2026-13-40, x,')
  const read = (query: string) => {
    const html = page(rows, new URLSearchParams(query), tests, now)
    const hero = [...html.matchAll(/<dt>([^<]+)<\/dt><dd><strong>([\d,]+)<\/strong><span>최근 7일 <b>([\d,]+)<\/b><\/span><span>30일 <b>([\d,]+)/g)].map((m) => m.slice(1))
    const foot = [...html.match(/<tfoot>.*<\/tfoot>/)![0].matchAll(/<td>([\d,]+)/g)].map((m) => m[1])
    return { html, hero: Object.fromEntries(hero.map(([k, ...v]) => [k, v])), foot }
  }

  test('누적과 최근 7일·30일은 한국 날짜로 세고, 테스트 날짜는 뺀다', () => {
    const { html, hero } = read('')
    expect(hero['방문']).toEqual(['125', '25', '125'])
    expect(hero['카드·장 저장']).toEqual(['7', '7', '7'])
    expect(html).toContain('2027.01.10 00:30:00 (KST)')
    expect(html).toContain('테스트 날짜(2026.12.25)를 뺀 숫자')
    expect(read('test=1').hero['방문']).toEqual(['1,125', '25', '1,125'])
  })
  test('기간을 고르면 그 아래 숫자만 바뀐다', () => {
    expect(read('').foot).toEqual(['125', '40', '0', '7', '0', '0'])
    expect(read('days=7').foot).toEqual(['25', '0', '0', '7', '0', '0'])
    expect(read('from=2026-12-25&to=2026-12-26').foot).toEqual(['100', '40', '0', '0', '0', '0'])
    expect(read('from=2026-12-26&to=2026-12-25&test=1').foot[0]).toBe('1,100') // 거꾸로 적어도 된다
    expect(read('days=7').hero).toEqual(read('').hero)
  })
  test('전환 비율과 구간 분포', () => {
    const { html } = read('')
    expect(html).toContain('방문 대비 32% · 앞 단계 대비 32%')
    expect(html).toMatch(/<b>Mac<\/b><span>30회 · 75%<\/span>/)
  })
  test('빈 날을 채우고, 길면 묶어도 합계가 같다', () => {
    const range = (from: string, to: string) => buckets(rows, { from, to }, tests)
    expect(range('2026-12-25', '2027-01-10').list).toHaveLength(17)
    for (const [from, unit] of [['2026-12-25', '하루'], ['2026-09-01', '7일'], ['2024-05-03', '한 달']] as const) {
      const { unit: got, list } = range(from, '2027-01-10')
      expect(got).toBe(unit)
      expect(list.reduce((s, b) => s + (b.total.visit ?? 0), 0)).toBe(1125)
      expect(list.filter((b) => b.test)).toHaveLength(1)
      expect([list[0]!.from, list.at(-1)!.to]).toEqual([from, '2027-01-10'])
    }
  })
  test('기록이 없거나 주소가 이상해도 열리고, 주소의 값이 화면에 섞이지 않는다', () => {
    expect(page([], new URLSearchParams(), new Set(), now)).toContain('조회 시각')
    for (const q of ['from=<script>&to=x', 'days="><b>', 'from=9999-01-01&to=9999-12-31', 'from=0001-01-01&to=0001-01-02', 'from=2026-02-31']) {
      const { html } = read(q)
      expect(html, q).not.toMatch(/<script>|"><b>&|NaN|Infinity|undefined/)
      expect(html.length).toBeLessThan(60_000)
    }
  })
  test('CSP가 막는 인라인 스타일·스크립트를 쓰지 않는다', () => {
    expect(read('test=1').html).not.toMatch(/ style=|<style| on\w+=|<form|https?:\/\//)
  })
  test('CSV·JSON: 조건 없는 주소는 저장된 것 전부, 단추는 화면과 같은 숫자를 준다', async () => {
    const db = file()
    server.close()
    server = createServer(createCounter(db, 'secret', { testDays: '2026-12-25' }))
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const store = new DatabaseSync(db)
    for (const r of rows) store.prepare('INSERT INTO counts VALUES (?, ?, ?)').run(r.day, r.event, r.n)
    store.close()
    vi.spyOn(Date, 'now').mockReturnValue(now)
    const text = async (q: string) => (await stats(q)).text()
    expect((await text('?format=csv')).split('\n')).toHaveLength(1 + rows.length)
    expect((await text('?format=json')).startsWith('{\n  "timezone": "Asia/Seoul",\n  "total": {')).toBe(true)
    expect(JSON.parse(await text('?format=json')).total.visit).toBe(1125)
    expect(JSON.parse(await text('?format=json&test=0')).total.visit).toBe(125)
    expect(await text('?days=7&format=csv&test=0')).not.toContain('2026-')
    expect((await stats('?format=css')).headers.get('content-type')).toContain('text/css')
    for (const q of ['?format=css', '?format=js', '?format=csv']) {
      const r = await fetch(`${base}/stats${q}`)
      expect([r.status, r.headers.get('cache-control')]).toEqual([401, 'no-store'])
    }
    vi.restoreAllMocks()
  })
})
