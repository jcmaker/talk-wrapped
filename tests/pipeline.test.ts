import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { cardModel, cardSummary, withoutQuote } from '../src/card/layout.ts'
import { buildReport, chatInfo } from '../src/core/aggregate/index.ts'
import { parseFiles } from '../src/core/parse/index.ts'
import { sampleChat } from '../src/core/sample.ts'
import type { Report } from '../src/core/types.ts'
import { anonymize } from '../src/share/anonymize.ts'
import { makeShareLink, readShareLink } from '../src/share/link.ts'
import { buildDeck } from '../src/story/deck.ts'

const load = (name: string) => parseFiles([{ name, bytes: new Uint8Array(readFileSync(new URL(`fixtures/${name}`, import.meta.url))) }])
const reopen = (r: Report) => readShareLink(new URL(makeShareLink(r, 'https://a.b')).hash)
const noQuote = (r: Report): Report => ({ ...r, records: { ...r.records, longest: r.records.longest && { ...r.records.longest, quote: null } } })

test.each(['mac.csv', 'windows.txt', 'android.txt', 'ios.txt'])('%s: 파일 → 리포트 → 링크 → 같은 리포트', (name) => {
  const chat = load(name)
  expect(chatInfo(chat).years.map((y) => [y.year, y.count])).toEqual([[2026, 70], [2025, 6]])
  for (const year of [2026, 2025, null]) {
    const r = buildReport(chat, year)!
    expect(reopen(r)).toEqual({ report: noQuote(r) })
    expect(reopen(anonymize(r))).toEqual({ report: anonymize(r) })
  }
})

test.each(['review-colon.txt', 'review-colon-ios.txt'])('%s: 이름을 가리면 파일 → 리포트 → 카드 → 슬라이드 → 링크 어디에도 이름 조각이 없다', (name) => {
  const once = '연말 모임 (3명)과 카카오톡 대화\n저장한 날짜 : 2026년 12월 25일 오전 9:00\n\n' + ['팀장 : 김민지 : 등산', '팀장 : 박서연 : 등산', '나래 : 김민지 박서연 등산', '나래 : 김민지 박서연 등산'].map((s, i) => `2026년 4월 16일 오전 9:0${i}, ${s}`).join('\n')
  for (const chat of [load(name), parseFiles([{ name: 'once.txt', bytes: new TextEncoder().encode(once) }])]) {
    expect(chatInfo(chat).notes.names).toBeGreaterThan(0)
    const r = anonymize(buildReport(chat, 2026)!)
    const opened = reopen(r) as { report: Report }
    const out = JSON.stringify([r, opened, cardModel(r), cardSummary(cardModel(r)), buildDeck(r), buildDeck(opened.report)])
    for (const part of ['김민지', '민지', '박서연', '서연', '팀장', '나래', '연말 모임']) expect(out).not.toContain(part)
    expect(out).toContain('등산')
  }
})

test('저장하는 슬라이드 이미지에는 원문이 없고 숫자는 남는다', () => {
  const deck = buildDeck(buildReport(load('review-secret.txt'), 2026)!)
  const slide = deck.find((s) => s.id === 'longest')!
  expect(JSON.stringify(slide)).toContain('비밀문장') // 화면에는 보인다
  const image = withoutQuote(slide)
  expect(JSON.stringify(deck.map(withoutQuote))).not.toContain('비밀문장')
  expect(image.hero).toEqual({ value: 130, unit: '자' })
})

test('샘플 톡방도 링크로 왕복한다', () => {
  const r = buildReport(sampleChat(), 2026)!
  expect(reopen(r)).toEqual({ report: noQuote(r) })
  console.log('샘플 링크 길이', makeShareLink(r, 'https://talkwrapped.com').length)
})

test('"왕" 칭호는 스토리가 말하는 1등에게만 간다', () => {
  // 실제 대화에서 칼답왕 슬라이드의 주인공과 칼답왕 칭호의 주인공이 달랐던 문제
  const KEY = { laugher: 'laughs', crier: 'cries', starter: 'starts', closer: 'closes', owl: 'night', early: 'early', regular: 'days' } as const
  // 말수 1등이 답장도 가장 빠르고 가장 많이 웃는 방. 나머지는 웃음왕·칼답왕이 될 수 없다
  const t0 = Date.UTC(2026, 2, 2, 13)
  const messages = Array.from({ length: 400 }, (_, i) => ({ t: t0 + i * 60_000 - (i % 2 ? 0 : 50_000), user: i % 2 ? 1 + ((i >> 1) % 3) : 0, kind: 'text' as const, text: i % 2 ? 'ㅋㅋ 네' : 'ㅋㅋㅋㅋㅋ 그래요', count: 1 }))
  const crowded = { format: 'mac-csv' as const, title: null, users: ['가온', '나래', '다솜', '라온'], messages }
  for (const chat of [crowded, sampleChat(), load('mac.csv'), load('windows.txt')]) {
    const { members } = buildReport(chat, 2026)!
    for (const m of members) {
      if (m.award.id === 'replier') expect(m.replySec).toBe(Math.min(...members.map((x) => x.replySec ?? Infinity)))
      const key = KEY[m.award.id as keyof typeof KEY]
      if (key) expect(m[key], m.award.id).toBe(Math.max(...members.map((x) => x[key])))
    }
  }
})
