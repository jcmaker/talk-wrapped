import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cardModel, cardSummary } from '../src/card/layout.ts'
import { buildReport, chatInfo } from '../src/core/aggregate/index.ts'
import { parseFiles } from '../src/core/parse/index.ts'
import type { Report } from '../src/core/types.ts'
import { home } from '../src/prerender.tsx'
import { readShareLink } from '../src/share/link.ts'
import { buildDeck } from '../src/story/deck.ts'

const DAY = 86_400_000
/** 하루 네 마디씩 지어낸 대화 */
function chat(from: string, to: string) {
  let csv = 'Date,User,Message\n'
  for (let t = Date.parse(from); t <= Date.parse(to); t += DAY)
    for (const [i, name] of ['가람', '나래', '다온', '가람'].entries()) csv += `${new Date(t).toISOString().slice(0, 10)} 1${i}:00:00,"${name}","${['떡볶이 먹자', '떡볶이 좋지', '도서관 가는 중', '커피 마실래'][i]}"\n`
  return parseFiles([{ name: 'a.csv', bytes: new TextEncoder().encode(csv) }])
}
/** 스토리와 카드(저장하는 그림도 같은 자료로 그린다)에 나오는 글자 */
const words = (r: Report) => JSON.stringify(buildDeck(r)) + cardSummary(cardModel(r))
function expect2026(r: Report) {
  expect(r.year).toBe(2026)
  expect([r.from, r.to]).toEqual(['2026-01-01', '2026-12-31'])
  for (const text of ['2026년 결산', '2026년의 수다왕', '2026년의 단어', '2026년의 단짝']) expect(words(r)).toContain(text)
  expect(words(r)).not.toMatch(/올해|2027/)
}

// Worker에서 도는 코드까지 그날의 시계로 돌린다
describe.each(['2027-01-01', '2027-01-15', '2027-03-01'])('기기 날짜가 %s여도', (today) => {
  beforeEach(() => void vi.useFakeTimers({ now: Date.parse(`${today}T12:00:00+09:00`) }))
  afterEach(() => void vi.useRealTimers())

  test('2026년 대화는 2026년으로 결산한다', () => {
    const only = chat('2026-01-01', '2026-12-31')
    expect(chatInfo(only).years).toEqual([{ year: 2026, count: 1460 }])
    expect2026(buildReport(only, 2026)!)
  })

  test('2027년 대화가 섞여도 2026년 결산에 들어오지 않는다', () => {
    const both = chat('2026-01-01', today)
    expect(chatInfo(both).years.map((y) => y.year)).toEqual([2027, 2026])
    expect(buildReport(both, 2026)!.totals.messages).toBe(1460)
    expect2026(buildReport(both, 2026)!)
  })

  test('2026년 12월에 만든 링크가 그대로 열린다', () => {
    const shared = readShareLink(readFileSync('tests/fixtures/link-2026.txt', 'utf8').trim())
    if (!shared || 'error' in shared) throw new Error('링크가 열리지 않는다')
    expect2026(shared.report)
  })
})

test('정적 본문은 언제 빌드해도 평상시 문구다', () => {
  expect(home()).toContain('우리 톡방 수다왕은')
  expect(home()).not.toMatch(/올해|지난해|연말|크리스마스|New Year|20\d\d년/)
})
