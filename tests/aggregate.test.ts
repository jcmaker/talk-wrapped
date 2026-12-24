import { describe, expect, test } from 'vitest'
import { buildReport, chatInfo } from '../src/core/aggregate/index.ts'
import { AWARDS } from '../src/core/awards.ts'
import type { ExportFormat, Message, ParsedChat, Report } from '../src/core/types.ts'

type Row = [at: string, user: string, what?: string | Partial<Message>]

/** ['2026-01-01 10:00', '가람', '안녕'] 꼴로 대화를 만든다 */
function chat(rows: Row[], format: ExportFormat = 'mac-csv'): ParsedChat {
  const users = [...new Set(rows.map((r) => r[1]))]
  const messages = rows.map(([at, user, what = '안녕']): Message => ({
    t: Date.parse(`${at.replace(' ', 'T')}Z`),
    user: users.indexOf(user),
    kind: 'text',
    text: '',
    count: 1,
    ...(typeof what === 'string' ? { text: what } : what),
  }))
  return { format, title: '시험방', users, messages }
}
const report = (rows: Row[], year: number | null = null, format?: ExportFormat): Report => {
  const r = buildReport(chat(rows, format), year)
  if (!r) throw new Error('리포트가 없다')
  return r
}
const member = (r: Report, name: string) => r.members.find((m) => m.name === name)!
const at = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ')
const repeat = (n: number, f: (i: number) => Row): Row[] => Array.from({ length: n }, (_, i) => f(i))
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

/** 어떤 방에서도 지켜야 할 것 */
function sane(r: Report) {
  expect(r.members.length).toBeGreaterThan(0)
  expect(r.totals.members).toBe(r.members.length)
  for (const total of [sum(r.months), sum(r.hours), sum(r.weekdays), sum(r.members.map((m) => m.messages))])
    expect(total).toBe(r.totals.messages)
  expect(r.hours).toHaveLength(24)
  expect(r.weekdays).toHaveLength(7)
  expect(r.members[0]!.award).toEqual({ id: 'chatter', value: r.members[0]!.messages })
  for (const m of r.members) {
    expect(Number.isInteger(m.award.value)).toBe(true)
    expect(m.award.value).toBeGreaterThan(0)
    expect(AWARDS[m.award.id].reason(m.award.value)).not.toMatch(/NaN|undefined/)
  }
  for (const p of r.pairs) expect(p.a).toBeLessThan(p.b)
  if (r.heat.length) {
    expect(r.heat.filter((h) => h > 0)).toHaveLength(r.totals.days)
    expect(Math.max(...r.heat)).toBe(4)
  }
}

/** 나래가 n번, gaps초 만에 답한다 */
const replies = (gaps: number[]): Row[] => {
  let t = Date.parse('2026-01-01T09:00:00Z')
  return gaps.flatMap((g): Row[] => {
    t += 600_000
    return [[at(t), '가람'], [at((t += g * 1000)), '나래'], [at(t), '나래']] // 자기 말 잇기는 답장이 아니다
  })
}

const days = (counts: number[]) =>
  counts.flatMap((n, d) => repeat(n, () => [`2026-01-${String(d + 1).padStart(2, '0')} 10:00`, '가람']))

const say = (...texts: string[]) => report(texts.map((t, i) => [at(Date.parse('2026-01-01T09:00:00Z') + i * 60_000), i % 2 ? '김가람' : '이나래', t]))

const words = (...texts: string[]) => Object.fromEntries(say(...texts).words.map((w) => [w.text, w.count]))

/** 사람마다 다른 버릇을 가진 큰 방 */
const crowd = (people: number, perPerson: number) =>
  report(repeat(people * perPerson, (i) => {
    const u = (i * 11) % people
    const text = ['ㅋㅋㅋㅋ 등산 가자', '정말?? 어디로??', '좋다!! 최고!!', '슬프다 ㅠㅠㅠ', '네네'][u % 5]!
    return [at(Date.parse('2026-01-01T00:00:00Z') + i * 1_700_000), `참가자${String(u).padStart(3, '0')}`, u % 6 ? text : { kind: 'photo', count: 2 }]
  }))

describe('chatInfo', () => {
  test('삭제된 메시지를 빼고 최신 연도부터 센다', () => {
    const c = chat([
      ['2024-12-31 23:59', '가람'],
      ['2025-01-01 00:00', '나래'],
      ['2025-06-01 00:00', '가람'],
      ['2026-01-01 00:00', '다온', { kind: 'deleted' }],
    ])
    expect(chatInfo(c)).toEqual({
      title: '시험방', format: 'mac-csv', total: 3, users: 2, notes: {},
      years: [{ year: 2025, count: 2 }, { year: 2024, count: 1 }],
    })
  })
})

describe('기간과 기본 수', () => {
  test('메시지가 없거나 전부 삭제됐으면 null', () => {
    expect(buildReport(chat([]), null)).toBeNull()
    expect(buildReport(chat([['2026-01-01 00:00', '가람', { kind: 'deleted' }]]), null)).toBeNull()
    expect(buildReport(chat([['2026-01-01 00:00', '가람']]), 2025)).toBeNull()
  })

  test('메시지 1개', () => {
    const r = report([['2026-03-02 13:00', '가람', '첫 메시지']])
    sane(r)
    expect(r).toMatchObject({
      title: '시험방', anonymous: false, year: null, from: '2026-03-02', to: '2026-03-02',
      peak: { date: '2026-03-02', messages: 1 }, heat: [4], months: [1],
      weekdays: [1, 0, 0, 0, 0, 0, 0], // 월요일
      longestLaugh: null, pairs: [],
      records: { streak: { days: 1 }, silence: null, longest: { member: 0, length: 5, quote: '첫 메시지' } },
    })
    expect(r.members[0]).toMatchObject({ starts: 0, closes: 0, replySec: null, word: null })
  })

  test('연도 경계: 그 해 메시지만, 자정 기준으로 나눈다', () => {
    const rows: Row[] = [
      ['2025-12-31 23:59:59', '가람'],
      ['2026-01-01 00:00:00', '나래'],
      ['2026-12-31 23:59:59', '가람'],
      ['2027-01-01 00:00:00', '나래'],
    ]
    const r = report(rows, 2026)
    sane(r)
    expect(r).toMatchObject({ year: 2026, from: '2026-01-01', to: '2026-12-31', totals: { messages: 2, days: 2 }, pairs: [] })
    expect(r.months).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1])
    expect(r.heat).toHaveLength(365)
    // 전년도 메시지와의 간격으로 침묵·답장을 만들지 않는다
    expect(member(r, '나래')).toMatchObject({ starts: 0, closes: 1 })
    expect(member(r, '가람')).toMatchObject({ starts: 1, closes: 0 })
  })

  test('자정을 넘긴 대화는 이틀이고 이어진 대화다', () => {
    const r = report([['2026-05-01 23:59', '가람'], ['2026-05-02 00:01', '나래']])
    expect(r.totals.days).toBe(2)
    expect(r.records.streak).toEqual({ from: '2026-05-01', to: '2026-05-02', days: 2 })
    expect(r.pairs).toEqual([{ a: 0, b: 1, count: 1 }])
    expect(member(r, '나래').night).toBe(1)
  })

  test('2월 29일: 윤년은 366칸, 연속 일수도 이어진다', () => {
    const r = report([['2024-01-01 10:00', '가람'], ['2024-02-28 10:00', '가람'], ['2024-02-29 10:00', '가람'], ['2024-03-01 10:00', '가람'], ['2024-12-31 10:00', '가람']], 2024)
    sane(r)
    expect(r.heat).toHaveLength(366)
    expect(r.heat[59]).toBe(4)
    expect(r.months.slice(0, 3)).toEqual([1, 2, 1])
    expect(r.records.streak).toEqual({ from: '2024-02-28', to: '2024-03-01', days: 3 })
  })

  test('전체 기간 3년: heat는 비우고 months는 달마다', () => {
    const r = report(repeat(36, (i) => [`${2023 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-15 12:00`, i % 2 ? '가람' : '나래']))
    sane(r)
    expect(r.heat).toEqual([])
    expect(r.months).toEqual(Array(36).fill(1))
  })

  test('첨부는 count만큼, 메시지는 하나로 센다', () => {
    const r = report([
      ['2026-01-01 04:59', '가람', { kind: 'photo', count: 6 }],
      ['2026-01-01 05:00', '가람', { kind: 'video', count: 2 }],
      ['2026-01-01 08:59', '가람', { kind: 'emoticon' }],
      ['2026-01-01 09:00', '가람', { kind: 'deleted' }],
      ['2026-01-01 09:00', '가람', '여기 https://a.example/x?y=1 랑 http://b.example 봐'],
    ])
    expect(r.totals).toEqual({ messages: 4, members: 1, days: 1, photos: 6, videos: 2, emoticons: 1, links: 2, laughs: 0, cries: 0 })
    expect(r.members[0]).toMatchObject({ messages: 4, photos: 6, videos: 2, emoticons: 1, links: 2, night: 1, early: 2 })
  })

  test('웃음과 울음', () => {
    const r = report([['2026-01-01 10:00', '가람', 'ㅋㅋ아ㅋㅋㅋㅎㅎ'], ['2026-01-01 10:01', '나래', 'ㅎㅎㅎㅎ ㅠㅜㅠ']])
    expect(r.longestLaugh).toEqual({ member: 1, length: 4 })
    expect(member(r, '가람')).toMatchObject({ laughs: 7, cries: 0 })
    expect(member(r, '나래')).toMatchObject({ laughs: 4, cries: 3 })
  })
})

describe('대화의 흐름', () => {
  test('6시간 침묵을 깬 사람과 남긴 사람', () => {
    const r = report([
      ['2026-01-01 00:00', '가람'],
      ['2026-01-01 05:59:59', '나래'], // 6시간 미만: 이어진 대화
      ['2026-01-01 11:59:59', '다온'], // 정확히 6시간: 침묵
      ['2026-01-03 12:59:58', '가람'], // 48시간 59분 59초
    ])
    expect(r.members.map((m) => [m.name, m.starts, m.closes])).toEqual([['가람', 1, 0], ['나래', 0, 1], ['다온', 1, 1]])
    expect(r.records.silence).toEqual({ from: '2026-01-01', to: '2026-01-03', hours: 48 })
    expect(r.pairs).toEqual([{ a: 0, b: 1, count: 1 }])
  })

  test('답장 시간은 중앙값, 표본 5개 미만이면 null', () => {
    expect(member(report(replies([10, 20, 30, 40])), '나래').replySec).toBeNull()
    expect(member(report(replies([10, 300, 20, 30, 290])), '나래').replySec).toBe(30)
    expect(member(report(replies([10, 20, 30, 40, 50, 60])), '나래').replySec).toBe(35)
  })
  test('초가 없는 형식의 0초는 30초, 초가 있으면 1초로 본다', () => {
    const rows = replies([0, 0, 0, 0, 60])
    expect(member(report(rows, null, 'android'), '나래').replySec).toBe(30)
    expect(member(report(rows, null, 'mac-csv'), '나래').replySec).toBe(1)
  })

  test('짝은 무순서로 합쳐 상위 3개', () => {
    const order = '가나가나가다가다나다가라'
    const r = report([...order].map((u, i) => [`2026-01-01 10:${String(i).padStart(2, '0')}`, `${u}님`]))
    const named = r.pairs.map((p) => [r.members[p.a]!.name, r.members[p.b]!.name, p.count])
    expect(named).toEqual([['가님', '나님', 4], ['가님', '다님', 4], ['나님', '다님', 2]])
  })
})

describe('heat', () => {
  test('빈 날은 0, 나머지는 순위로 1~4', () => {
    expect(report(days([1, 0, 2, 3, 100])).heat).toEqual([1, 0, 2, 3, 4])
  })
  test('폭발한 하루가 나머지를 1로 뭉개지 않는다', () => {
    const heat = report(days([10, 11, 12, 13, 14, 15, 16, 5000])).heat
    expect(heat).toEqual([1, 1, 2, 2, 3, 3, 4, 4])
  })
})

describe('기록', () => {
  test('최장 메시지는 코드포인트 수, 인용은 120자', () => {
    const r = report([['2026-01-01 10:00', '가람', '가'.repeat(120)], ['2026-01-01 10:01', '나래', '🎉'.repeat(130)]])
    expect(r.records.longest).toEqual({ member: 1, length: 130, quote: '🎉'.repeat(120) })
  })
  test('텍스트가 없으면 최장 메시지도 없다', () => {
    expect(report([['2026-01-01 10:00', '가람', { kind: 'photo' }]]).records.longest).toBeNull()
  })
  test('동점이면 메시지 수, 그다음 이름', () => {
    const r = report([['2026-01-01 10:00', '하늘'], ['2026-01-01 10:01', '가람'], ['2026-01-02 10:00', '나래'], ['2026-01-02 10:01', '나래']])
    expect(r.members.map((m) => m.name)).toEqual(['나래', '가람', '하늘'])
    expect(r.peak.date).toBe('2026-01-01')
  })
})

describe('단어', () => {

  test('조사는 뗀 형태가 따로 쓰였을 때만 뗀다', () => {
    expect(words('떡볶이 먹자', '떡볶이가 최고', '고양이 봐', '고양이는 귀여워', '도서관에서')).toMatchObject({ 떡볶이: 2, 고양이: 2, 도서관에서: 1 })
    expect(words('고양이', '고양이')).toEqual({ 고양이: 2 })
  })
  test('드문 동형어에 끌려가지 않는다', () => {
    expect(words('고양 갔다옴', ...Array<string>(20).fill('고양이'))).toMatchObject({ 고양이: 20 })
  })
  test('한 메시지 안 중복과 되풀이된 긴 복붙은 한 번', () => {
    const paste = '공동구매 안내드립니다 선착순 마감이니 서둘러 신청해주세요 감사합니다'
    const w = words('파전 파전 파전을', '파전', paste, paste, paste)
    expect(w).toMatchObject({ 파전: 2, 공동구매: 1 })
  })
  test('불용어·URL·숫자·웃음·한 글자·이름·멘션·비속어는 빠진다', () => {
    expect(words(
      '진짜 근데 오늘은 그냥 ㅋㅋㅋㅋ ㅠㅠ 2026 7시 나 하하하',
      'https://noise.example/등산 @김가람 @이나래님 가람아 나래야 김가람이 나래언니가',
      '씨발 존나 파전ㅋㅋㅋ',
    )).toEqual({ 파전: 1 })
  })
  test('활용한 동사 꼬리는 빠지고 감탄사는 남는다', () => {
    expect(words('늦었는데 남았어', '도착했네 날씨 미쳤다')).toEqual({ 날씨: 1, 미쳤다: 1 })
  })
  test('대화명이 별명이어도 호칭으로 드러난 실명은 단어와 시그니처에 나오지 않는다', () => {
    // 실제 대화에서 "○○님"이 올해의 단어 1위로 올라온 문제를 합성으로 재현
    const texts = [...Array<string>(6).fill('하늬님 파전 드세요'), '하늬님이 최고', '하늬씨 왔다', '하늬야 파전', '하늬 어디갔지', '설님 파전', '선생님 날씨 좋네요', '아저씨 파전', '커피님 등장', '커피', '커피 주문']
    const r = say(...texts)
    const seen = [...r.words, ...r.members.map((m) => m.word)].map((w) => w?.text ?? '')
    expect(seen.filter((w) => /하늬|설님|커피님/.test(w))).toEqual([])
    expect(seen).toEqual(expect.arrayContaining(['파전', '선생님', '날씨', '아저씨', '커피']))
  })
  test('띄어쓰기 있는 이름의 멘션도 통째로 빠진다', () => {
    const r = report([['2026-01-01 10:00', '산타는 곰'], ['2026-01-01 10:01', '나래', '@산타는 곰 파전']])
    expect(r.words.map((w) => w.text)).toEqual(['파전'])
  })
  test('시그니처: 남보다 유독 많이 쓰는 말, 서로 겹치지 않는다', () => {
    const r = report(repeat(40, (i) => [at(Date.parse('2026-01-01T09:00:00Z') + i * 60_000), i % 2 ? '가람' : '나래', i % 2 ? '등산 막걸리' : '등산 가즈아']))
    expect(member(r, '가람').word).toEqual({ text: '막걸리', count: 20 })
    expect(member(r, '나래').word).toEqual({ text: '가즈아', count: 20 })
    expect(r.words[0]).toEqual({ text: '등산', count: 40 })
  })
  test('시그니처: 2번뿐이거나 모두 똑같이 쓰면 null', () => {
    expect(say('막걸리', '파전', '막걸리', '파전').members.map((m) => m.word)).toEqual([null, null])
    expect(say(...Array<string>(20).fill('파전')).members.map((m) => m.word)).toEqual([null, null])
  })
})

describe('칭호', () => {
  test('4명: 각자 두드러진 것을 받는다', () => {
    const t0 = Date.parse('2026-01-05T14:00:00Z')
    const rows: Row[] = repeat(40, (i) => {
      const u = i % 2 ? '수다' : (['사진', '웃음', '이모'] as const)[(i / 2) % 3]!
      const what = { 수다: '그렇구나', 사진: { kind: 'photo', count: 3 }, 웃음: 'ㅋㅋㅋㅋㅋㅋㅋㅋ', 이모: { kind: 'emoticon' } } as const
      return [at(t0 + i * 400_000), u, what[u]]
    })
    const r = report(rows)
    sane(r)
    expect(Object.fromEntries(r.members.map((m) => [m.name, m.award]))).toEqual({
      수다: { id: 'chatter', value: 20 },
      사진: { id: 'photographer', value: 21 },
      웃음: { id: 'laugher', value: 56 },
      이모: { id: 'emoticon', value: 6 },
    })
  })
  test('메시지 10개짜리 방은 억지 칭호 대신 존재감', () => {
    const r = report(repeat(10, (i) => [`2026-01-05 15:0${i}`, i < 9 ? '가람' : '나래']))
    sane(r)
    expect(member(r, '나래').award).toEqual({ id: 'presence', value: 1 })
  })

  test('35명: 칭호를 고루 쓰고 나서야 돌려 쓴다', () => {
    const r = crowd(35, 12)
    sane(r)
    const ids = r.members.map((m) => m.award.id)
    expect(ids.filter((id) => id === 'chatter')).toHaveLength(1)
    // 이 방에서 나올 수 있는 칭호는 9가지. 34명이 8가지를 나눠 가지므로 한 칭호에 많아야 5명
    expect(new Set(ids).size).toBe(9)
    for (const id of new Set(ids)) expect(ids.filter((x) => x === id).length).toBeLessThanOrEqual(5)
  })
  test('300명도 전원 담고 결과가 매번 같다', () => {
    const r = crowd(300, 5)
    sane(r)
    expect(r.members).toHaveLength(300)
    expect(crowd(300, 5)).toEqual(r)
  })
})

test('10만 메시지: 진행률은 늘기만 하고 1로 끝나며 충분히 빠르다', () => {
  const vocab = ['등산', '파전을', '막걸리', '무릎이', '날씨가', '도시락', '정상에서', '내려가는', '버스', '예약했어', '김밥은', '커피']
  const c = chat(repeat(100_000, (i) => [at(Date.parse('2026-01-01T00:00:00Z') + i * 300_000), `참가자${(i * 13) % 50}`,
    `${vocab[i % 12]} ${vocab[(i * 5) % 11]} 단어${(i * 31) % 20_000}번 ${vocab[(i * 3) % 7]} ㅋㅋㅋ`]))
  const seen: number[] = []
  const start = performance.now()
  sane(buildReport(c, null, (x) => seen.push(x))!)
  const ms = performance.now() - start
  console.log(`10만 메시지 ${Math.round(ms)}ms`)
  expect(ms).toBeLessThan(5000) // 목표는 1500ms. 느린 CI에서 흔들리지 않게 여유를 둔다
  expect(seen.length).toBeGreaterThanOrEqual(20)
  expect(seen).toEqual(seen.toSorted((a, b) => a - b))
  expect(seen.at(-1)).toBe(1)
})
