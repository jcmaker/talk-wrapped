import { expect, test } from 'vitest'
import { buildReport } from '../src/core/aggregate/index.ts'
import { sampleChat } from '../src/core/sample.ts'

const chat = sampleChat()
const r = buildReport(chat, 2026)!

test('언제나 같은, 시간순의 5천~7천 메시지', () => {
  expect(sampleChat()).toEqual(chat)
  expect(r.totals.messages).toBeGreaterThanOrEqual(5000)
  expect(r.totals.messages).toBeLessThanOrEqual(7000)
  expect(chat.messages.every((m, i) => i === 0 || m.t >= chat.messages[i - 1]!.t)).toBe(true)
  expect([r.from, r.to]).toEqual(['2026-01-01', '2026-12-20'])
})

test('모든 지표가 채워진다', () => {
  for (const v of Object.values(r.totals)) expect(v).toBeGreaterThan(0)
  expect(r.words).toHaveLength(10)
  expect(r.pairs).toHaveLength(3)
  expect(r.longestLaugh!.length).toBeGreaterThan(30)
  expect(r.records.longest!.length).toBeGreaterThan(120)
  expect(r.records.silence!.hours).toBeGreaterThan(72)
  expect(r.records.streak.days).toBeGreaterThan(14)
  expect(Math.min(...r.hours)).toBeGreaterThan(0)
  expect(r.peak.messages).toBeGreaterThan((5 * r.totals.messages) / r.totals.days)
  expect(r.members.every((m) => m.word && m.replySec)).toBe(true)
})

test('사람마다 개성에 맞는 칭호를 받는다', () => {
  expect(Object.fromEntries(r.members.map((m) => [m.name, m.award.id]))).toEqual({
    오르막: 'chatter', 도토리: 'laugher', 정상봉: 'replier', 김밥말: 'photographer', 하산해: 'owl', 배낭순: 'curator', 한마디: 'haiku',
  })
})
