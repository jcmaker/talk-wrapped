import { expect, test } from 'vitest'
import type { AwardId, Member, Report, Slide } from '../src/core/types.ts'
import { buildDeck, josa } from '../src/story/deck.ts'

const DAY = 86_400_000
const dateAt = (from: string, i: number) => new Date(Date.parse(`${from}T00:00:00Z`) + i * DAY).toISOString().slice(0, 10)
const NAMES = ['민지', '준호', '지은', '현우', '서연', 'Alex']
const WORDS = ['진짜', '그러니까', '대박', 'ㅇㅈ', '아니근데', '커피']
const IDS: AwardId[] = ['chatter', 'laugher', 'crier', 'photographer', 'starter', 'owl', 'emoticon', 'presence']

/** 집계 결과를 흉내 낸 리포트. 사람 수만 주면 나머지는 그럴듯하게 채운다 */
function fixture(people: number, over: Partial<Report> = {}): Report {
  const members: Member[] = Array.from({ length: people }, (_, i) => {
    const messages = Math.round(9000 / (i + 1.4))
    return {
      name: NAMES[i] ?? `손님${i + 1}`,
      messages,
      days: 300 - i * 5,
      laughs: 9000 - i * 200,
      cries: i === 2 ? 321 : 20,
      photos: i === 3 ? 612 : 40,
      videos: 5 + i,
      emoticons: 300 - i * 8,
      links: i,
      night: i === 1 ? 812 : 30,
      early: i === 4 ? 400 : 12,
      starts: i === 0 ? 132 : 98,
      closes: 120 - i,
      replySec: 40 + i * 30,
      word: WORDS[i] ? { text: WORDS[i], count: 412 - i * 50 } : null,
      award: { id: IDS[i % IDS.length]!, value: 1234 - i },
    }
  })
  const sum = (k: 'messages' | 'photos' | 'videos' | 'emoticons' | 'links' | 'laughs' | 'cries') => members.reduce((s, m) => s + m[k], 0)
  return {
    title: '주말 등산 모임',
    anonymous: false,
    year: 2026,
    from: '2026-01-02',
    to: '2026-12-24',
    totals: { messages: sum('messages'), members: people, days: 301, photos: sum('photos'), videos: sum('videos'), emoticons: sum('emoticons'), links: sum('links'), laughs: sum('laughs'), cries: sum('cries') },
    members,
    peak: { date: '2026-10-03', messages: 812 },
    heat: Array.from({ length: 357 }, (_, i) => (dateAt('2026-01-02', i) === '2026-10-03' ? 4 : (i * 7 + ((i * i) % 11)) % 5)),
    months: Array.from({ length: 12 }, (_, i) => 1000 + ((i * 577) % 900)),
    hours: Array.from({ length: 24 }, (_, h) => (h < 7 ? 90 : 300 + ((h * 137) % 500) + (h === 23 ? 700 : 0))),
    weekdays: [900, 800, 870, 990, 1500, 1200, 700],
    words: ['진짜', '오늘', '그러니까', '내일', '점심', '대박', '주말', '커피', '등산', '언제'].map((text, i) => ({ text, count: Math.round(1204 / (i + 1)) })),
    longestLaugh: { member: 0, length: 87 },
    records: {
      streak: { from: '2026-03-02', to: '2026-07-22', days: 143 },
      silence: { from: '2026-08-10', to: '2026-08-14', hours: 90 },
      longest: { member: people > 2 ? 2 : 0, length: 1204, quote: '아니 내가 오늘 산에 갔다가 진짜 신기한 일을 겪었는데 들어 봐. 정상에서 김밥을 먹고 있는데 옆자리 아저씨가 갑자기 우리 고등학교 교가를 부르시는 거야. 그래서 나도 모르게 같이 불렀지. 알고 보니 삼십 년 선배님이셨어.' },
    },
    pairs: people > 2 ? [{ a: 0, b: 1, count: 1893 }, { a: 0, b: 2, count: 900 }, { a: 1, b: 3, count: 412 }] : [],
    ...over,
  }
}

/** 메시지 10개짜리 방. 셀 만한 것이 거의 없다 */
function tiny(people: number): Report {
  const base = fixture(people)
  const members = base.members.map((m, i) => ({ ...m, messages: i ? 2 : 10 - (people - 1) * 2, laughs: 0, cries: 0, photos: 0, videos: 0, emoticons: 0, links: 0, night: 0, early: 0, starts: 0, closes: 0, replySec: null, word: null, award: { id: 'presence' as const, value: 5 } }))
  return {
    ...base,
    members,
    to: base.from,
    totals: { messages: 10, members: people, days: 1, photos: 0, videos: 0, emoticons: 0, links: 0, laughs: 0, cries: 0 },
    peak: { date: base.from, messages: 10 },
    heat: [4],
    months: [10],
    hours: base.hours.map((_, h) => (h === 14 ? 10 : 0)),
    weekdays: [0, 0, 0, 0, 10, 0, 0],
    words: [{ text: '안녕', count: 2 }],
    longestLaugh: null,
    records: { streak: { from: base.from, to: base.from, days: 1 }, silence: { from: base.from, to: base.from, hours: 1 }, longest: { member: 0, length: 12, quote: '안녕하세요 반갑습니다' } },
    pairs: [],
  }
}

function renamed(report: Report, names: string[]): Report {
  return { ...report, members: report.members.map((m, i) => ({ ...m, name: names[i] ?? m.name })) }
}
const LONG = '가나다라마바사아자차카타파하거너더러머버'

const MANY_YEARS: Partial<Report> = { year: null, from: '2019-03-02', to: '2026-12-24', heat: [], months: Array.from({ length: 94 }, (_, i) => 100 + i) }
const CASES: Record<string, Report> = {
  '1명': fixture(1),
  '2명': fixture(2),
  '6명': fixture(6),
  '35명': fixture(35),
  '10메시지 1명': tiny(1),
  '10메시지 2명': tiny(2),
  '10메시지 4명': tiny(4),
  '긴 이름': renamed(fixture(6), [LONG, LONG, LONG, LONG, LONG, LONG]),
  '빈 제목': fixture(6, { title: '' }),
  익명: renamed(fixture(6, { title: '', anonymous: true }), ['수다왕 A', '웃음왕 B', '감성왕 C', '전속 사진가 D', '선톡왕 E', '새벽 지킴이 F']),
  '전체 기간': fixture(6, MANY_YEARS),
}
const ids = (r: Report) => buildDeck(r).map((s) => s.id)
const find = (r: Report, id: Slide['id']) => buildDeck(r).find((s) => s.id === id)!
const allText = (deck: Slide[]) => JSON.stringify(deck)

test.each(Object.entries(CASES))('%s: 어떤 방이든 지켜야 할 것', (_, report) => {
  const deck = buildDeck(report)
  expect(deck.length).toBeGreaterThanOrEqual(3)
  expect(deck[0]!.id).toBe('opening')
  expect(deck.at(-1)!.id).toBe('awards')
  for (const [i, s] of deck.entries()) {
    expect(s.title).not.toBe('')
    if (i) expect(s.tone).not.toBe(deck[i - 1]!.tone)
  }
  expect(allText(deck)).not.toMatch(/undefined|NaN|null명|Infinity|카카오|읽씹|읽음|!/)
})

test('단체방은 모든 장이 정해진 순서로 나온다', () => {
  expect(ids(fixture(6))).toEqual(['opening', 'chatter', 'peak', 'clock', 'words', 'signature', 'laugh', 'media', 'dynamics', 'records', 'longest', 'chemistry', 'awards'])
})

test('둘이면 순위·단짝 대신 균형을 말한다', () => {
  const deck = buildDeck(fixture(2, { pairs: [{ a: 0, b: 1, count: 9 }] }))
  expect(deck.map((s) => s.id)).not.toContain('chemistry')
  expect(allText(deck)).not.toMatch(/단짝|수다왕의|선톡왕|칼답왕|사진왕/)
  expect(deck[1]!.kicker).toContain('둘의 균형')
  expect(deck[0]!.title).toContain('민지와 준호의')
})

test('혼자면 비교하는 장이 없다', () => {
  const got = ids(fixture(1))
  for (const id of ['chatter', 'signature', 'dynamics', 'chemistry'] as const) expect(got).not.toContain(id)
  expect(allText(buildDeck(fixture(1)))).not.toMatch(/"role":"[^"]*왕"/)
})

test('35명이면 순위는 6명 + 외 N명, 칭호는 3장까지', () => {
  const report = fixture(35)
  const { visual } = find(report, 'chatter')
  if (visual.type !== 'bars') throw new Error('bars가 아니다')
  expect(visual.rows.map((r) => r.label).at(-1)).toBe('외 29명')
  expect(visual.rows).toHaveLength(7)
  expect(visual.rows.reduce((s, r) => s + r.value, 0)).toBe(report.totals.messages)
  const pages = buildDeck(report).flatMap((s) => (s.visual.type === 'awards' ? [s.visual] : []))
  expect(pages.map((p) => [p.rows.length, p.more])).toEqual([[8, 0], [8, 0], [8, 11]])
})

test('빈 데이터는 건너뛴다', () => {
  expect(ids(tiny(4))).toEqual(['opening', 'chatter', 'clock', 'awards'])
  expect(ids(tiny(1))).toEqual(['opening', 'clock', 'awards'])
  const base = fixture(6)
  const without = (over: Partial<Report>) => ids({ ...base, ...over })
  expect(without({ words: base.words.slice(0, 2) })).not.toContain('words')
  expect(without({ totals: { ...base.totals, laughs: 0 } })).not.toContain('laugh')
  expect(without({ pairs: [] })).not.toContain('chemistry')
  expect(without({ records: { ...base.records, longest: null } })).not.toContain('longest')
})

test('원문이 없으면 글자 수만, 잔디가 없으면 막대로', () => {
  const base = fixture(6)
  const longest = find({ ...base, records: { ...base.records, longest: { member: 0, length: 300, quote: null } } }, 'longest')
  expect(longest.visual.type).toBe('none')
  expect(longest.hero?.value).toBe(300)
  const columns = (over: Partial<Report>) => {
    const { visual } = find(fixture(6, { ...MANY_YEARS, ...over }), 'peak')
    if (visual.type !== 'columns') throw new Error('columns가 아니다')
    return { count: visual.bars.length, peak: visual.bars[visual.highlight]!.label }
  }
  expect(columns({})).toEqual({ count: 8, peak: '2026' })
  expect(columns({ from: '2025-06-01', months: Array.from({ length: 19 }, () => 5) })).toEqual({ count: 19, peak: '2026.10' })
})

test('전체 기간이면 "올해"라고 하지 않고, 이름을 모르면 우리 톡방이라 한다', () => {
  expect(allText(buildDeck(CASES['전체 기간']!))).not.toContain('올해')
  expect(find(CASES['빈 제목']!, 'opening').title).toContain('우리 톡방의')
  expect(find(CASES['익명']!, 'opening').title).toContain('우리 톡방의')
})

test.each([
  ['지은', '이/가', '지은이'],
  ['민지', '이/가', '민지가'],
  ['민지🐰', '은/는', '민지🐰는'],
  ['준호(회사)', '과/와', '준호(회사)와'],
  ['Alex', '을/를', 'Alex를'],
  ['Kevin', '을/를', 'Kevin을'],
  ['수다왕 A', '이/가', '수다왕 A가'],
  ['수다왕 L', '이/가', '수다왕 L이'],
  ['손님13', '은/는', '손님13은'],
  ['손님12', '은/는', '손님12는'],
  ['田中', '은/는', '田中님은'],
  ['🐰🐰', '이/가', '🐰🐰님이'],
  ['ㅇㅈ', '이었습니다/였습니다', 'ㅇㅈ이었습니다'],
])('조사: %s + %s', (word, pair, expected) => {
  expect(josa(word, pair)).toBe(expected)
})
