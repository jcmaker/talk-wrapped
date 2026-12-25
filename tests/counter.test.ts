import { mkdtempSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { analyzed, DEVICES, failed, SOURCES, track } from '../src/events.ts'
import { createCounter } from '../server/counter.ts'

let server: Server
let base: string
const file = () => join(mkdtempSync(join(tmpdir(), 'counter-')), 'counts.db')
async function start(db: string, tests?: string) {
  server = createServer(createCounter(db, 'secret', tests))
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
  expect(analyzed({ format: 'mac-csv', users: 2, total: 999 }, 'from_geeknews')).toBe('analyze_done mac people_2 messages_under_1000 from_geeknews')
  expect(analyzed({ format: 'windows', users: 3, total: 1000 }, 'from_geeknews')).toBe('analyze_done windows people_3-9 messages_1000-9999 from_geeknews')
  expect(analyzed({ format: 'android', users: 9, total: 99_999 }, 'from_geeknews')).toBe('analyze_done android people_3-9 messages_10000-99999 from_geeknews')
  for (const format of ['mac-csv', 'windows', 'android', 'ios'] as const)
    for (const users of [1, 5, 1234]) for (const n of [1, 5000, 50_000, 1_234_567]) expect(await send(analyzed({ format, users, total: n }, 'from_geeknews'))).toBe(204)
  expect(await send('analyze_done ios people_2 messages_under_1000 from_none')).toBe(204)
  expect(await send('analyze_done ios people_2 messages_under_1000')).toBe(204) // 유입 경로를 붙이기 전의 화면
  for (const bad of ['analyze_done ios people_2 messages_under_1000 from_x', 'analyze_done ios from_geeknews', 'visit from_none device_pc']) expect(await send(bad), bad).toBe(400)
  const t = await total()
  expect(t).toMatchObject({ analyze_done: 50, 'analyze_done:from_geeknews': 48, 'analyze_done:from_none': 1, 'analyze_done:ios': 14, 'analyze_done:people_10+': 16, 'analyze_done:messages_100000+': 12 })
  expect(Object.keys(t)).toHaveLength(14) // 조합은 저장하지 않는다
})

test('분석 실패는 고정된 원인 이름 넷으로만 센다', async () => {
  const codes = ['empty', 'unknown-format', 'no-messages', 'bad-zip', 'mixed-files', 'too-large', 'too-slow', 'crash'] as const
  for (const code of codes) expect(await send(failed(code))).toBe(204)
  for (const bad of ['analyze_fail', 'analyze_fail unknown-format', 'analyze_fail 김민준.txt', 'analyze_fail format x']) expect(await send(bad), bad).toBe(400)
  expect(await total()).toEqual({ analyze_fail: 8, 'analyze_fail:format': 1, 'analyze_fail:file': 4, 'analyze_fail:limit': 2, 'analyze_fail:crash': 1 })
  expect(await (await stats('')).text()).toContain('<tr><th>합계</th><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>8</td>')
})

test('방문은 유입 경로와 기기를 따로 세고, 구간 없는 예전 방문과 합계가 이어진다', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-27T03:00:00Z')) // 나눠 센 숫자는 12월 26일부터 표에 나온다
  const db = file()
  server.close()
  const old = new DatabaseSync(db) // 구간이 생기기 전에 쌓인 저장소
  old.exec("CREATE TABLE counts (day TEXT, event TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, event)) WITHOUT ROWID; INSERT INTO counts VALUES ('2026-12-25', 'visit', 40), ('2026-12-25', 'story_end', 7)")
  old.close()
  await start(db)
  for (const s of SOURCES) for (const d of DEVICES) expect(await send(`visit ${s} ${d}`)).toBe(204)
  for (const ok of ['visit', 'guide_open', 'pick_cancel device_iphone']) expect(await send(ok), ok).toBe(204)
  for (const bad of ['visit from_direct', 'visit device_pc', 'visit device_pc from_direct', 'visit from_news.hada.io device_pc', 'visit from_direct device_pc Mozilla/5.0', 'visit https://news.hada.io/ device_pc', 'pick_cancel', 'pick_cancel from_direct', 'guide_open device_pc']) expect(await send(bad), bad).toBe(400)
  const t = await total()
  expect(t).toMatchObject({ visit: 40 + SOURCES.length * DEVICES.length + 1, story_end: 7, 'visit:from_geeknews': 4, 'visit:device_android': SOURCES.length, guide_open: 1, pick_cancel: 1, 'pick_cancel:device_iphone': 1 })
  expect(Object.keys(t).filter((k) => k.startsWith('visit:'))).toHaveLength(SOURCES.length + DEVICES.length) // 조합은 저장하지 않는다
  const html = await (await stats('')).text()
  for (const has of ['<dt>방문</dt><dd><b>85</b></dd>', '<tr><th>합계</th><td>85</td><td>0</td><td>1</td><td>1</td>', '<td>4</td><td>0</td><td><span class="hold">보류</span> <small>0 ÷ 4</small></td>', '<td>1</td><td><span class="hold">보류</span> <small>1 ÷ 11</small></td>']) expect(html).toContain(has)
  expect(await (await stats('?format=csv')).text()).toContain(',visit:from_threads,4')
  expect(await (await stats('?format=csv&days=7')).text()).toContain('2026-12-25,visit,40')
  vi.mocked(Date.now).mockReturnValue(Date.parse('2027-01-02T03:00:00Z'))
  for (const q of ['?format=csv&days=7', '?format=json&days=7', '?days=7']) expect(await (await stats(q)).text()).not.toContain('2026-12-25')
  expect(await (await stats('?format=csv&days=3')).text()).toContain('2026-12-25') // 목록에 없는 기간은 전체
  vi.restoreAllMocks()
})

test('완주는 합계를 이어 가며 셋으로 나누고, 완주율은 나눠 센 날부터 내 파일만 본다', async () => {
  const db = file()
  server.close()
  await start(db)
  for (const ok of ['story_end', 'story_end file', 'story_end sample', 'story_end link']) expect(await send(ok), ok).toBe(204)
  for (const bad of ['story_end files', 'story_end file x', 'story_end:file']) expect(await send(bad), bad).toBe(400)
  expect(await total()).toEqual({ story_end: 4, 'story_end:file': 1, 'story_end:sample': 1, 'story_end:link': 1 })
  const store = new DatabaseSync(db)
  store.exec("DELETE FROM counts; INSERT INTO counts VALUES ('2026-12-25', 'analyze_done', 90), ('2026-12-25', 'story_end', 35), ('2026-12-26', 'analyze_done', 24), ('2026-12-26', 'story_end', 20), ('2026-12-26', 'story_end:file', 18), ('2026-12-26', 'story_end:sample', 10), ('2026-12-26', 'story_end:link', 4), ('2026-12-27', 'visit', 1)")
  store.close()
  const html = await (await stats('')).text()
  const row = '<td>20</td><td>18</td><td>10</td><td>4</td><td>24</td><td>75%</td>'
  expect(html).toContain(`<th>2026-12-26</th>${row}`)
  expect(html).toContain(`<tr><th>합계</th>${row}`)
  expect(html).toContain('<th>2026-12-27</th><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>보류</td>') // 0으로 나누지 않는다
  expect(html.split('<th>2026-12-25</th>')).toHaveLength(2) // 나누기 전의 날은 이 표에 없다
})

test('통계는 비밀번호가 있어야 보이고 표·JSON·CSV로 준다', async () => {
  await send('visit')
  const bad = ['', 'Basic', `Basic ${btoa('any:wrong')}`, 'Bearer', 'Bearer x', `Weird ${btoa('any:secret')}`, `Basic ${btoa('secret')}`, 'Bearer secret x']
  expect(await Promise.all(bad.map(async (auth) => (await stats('', auth)).status))).toEqual(bad.map(() => 401))
  expect((await stats('', 'Bearer secret')).status).toBe(200)
  expect(await (await stats('')).text()).toContain('<dt>방문</dt><dd><b>1</b></dd>')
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

test('통계 화면·CSV·JSON은 기본으로 전부 보여 주고, test=0이면 똑같이 테스트 날짜를 뺀다', async () => {
  const db = file()
  server.close()
  await start(db, ' 2026-12-25,<b>,')
  const store = new DatabaseSync(db)
  const rows = [['2026-12-25', 'visit', 1000], ['2026-12-26', 'visit', 234], ['2026-12-26', 'card_save', 3], ['2026-12-26', 'slide_save', 4], ['2026-12-26', 'analyze_done:mac', 9]] as const
  for (const r of rows) store.prepare('INSERT INTO counts VALUES (?, ?, ?)').run(...r)
  store.close()
  const text = async (q: string) => (await stats(q)).text()

  const all = await text('')
  expect(all).toContain('<dt>방문</dt><dd><b>1,234</b></dd>')
  expect(all).toContain('<dt>저장·링크 만들기</dt><dd><b>7</b></dd>')
  expect(all).toContain('<th>2026-12-25<br><small>테스트 포함</small></th><td>1,000</td>')
  expect(all).toContain('<th>2026-12-26</th><td>234</td>')
  expect(all).toMatch(/조회 시각 \d{4}-\d\d-\d\d \d\d:\d\d:\d\d \(KST\)/)
  expect(all).not.toMatch(/ style=|<style|<script/) // CSP가 막는다
  expect((await text('?format=csv')).split('\n')).toHaveLength(1 + rows.length)
  expect(JSON.parse(await text('?format=json')).total.visit).toBe(1234)

  const without = await text('?test=0')
  expect(without).toContain('<dt>방문</dt><dd><b>234</b></dd>')
  expect(without).toContain('테스트 날짜(2026-12-25)를 뺀 숫자')
  expect(without).toContain('?format=csv&amp;test=0')
  expect(await text('?format=csv&test=0')).not.toContain('2026-12-25')
  expect(JSON.parse(await text('?format=json&test=0')).total.visit).toBe(234)

  expect((await stats('?format=css')).headers.get('content-type')).toContain('text/css')
  const closed = await fetch(`${base}/stats?format=css`)
  expect([closed.status, closed.headers.get('cache-control')]).toEqual([401, 'no-store, no-transform'])
})
