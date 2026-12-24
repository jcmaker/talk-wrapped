import { inflateRawSync } from 'node:zlib'
import { deflateSync, strToU8 } from 'fflate'
import { describe, expect, test } from 'vitest'
import { AWARD_IDS } from '../src/core/awards.ts'
import { parseFiles } from '../src/core/parse/index.ts'
import type { Member, Report } from '../src/core/types.ts'
import { anonymize } from '../src/share/anonymize.ts'
import { makeShareLink, readShareLink } from '../src/share/link.ts'

const SECRET = '절대로 새어 나가면 안 되는 원문'
const SURNAMES = [...'김이박최정강조윤장임한오서신권황안송전홍유고문양손배백허남심']
const GIVEN = ['민지', '서준', '하은', '도윤', '지우', '예린', '시우', '유나', '건우', '수아', '현우', '다은']
const WORDS = ['맥주', '회의', '떡볶이', '등산', '고양이', '주말', '야근', '치킨', '여행', '막걸리', '커피', '퇴근']

/** 압축이 거저 잘 되지 않도록 숫자를 흩뿌린 현실적인 크기의 리포트 */
function makeReport(n: number): Report {
  let seed = 7
  const rnd = (max: number) => (seed = (seed * 48271) % 2147483647) % max
  const members: Member[] = Array.from({ length: n }, (_, i) => ({
    name: `${SURNAMES[i % SURNAMES.length]}${GIVEN[rnd(GIVEN.length)]}${i >= 30 ? i : ''}`,
    messages: 9000 - i * 97 - rnd(90) > 0 && n <= 90 ? 9000 - i * 97 - rnd(90) : 2000 - i,
    days: rnd(300) + 1, laughs: rnd(9999), cries: rnd(999), photos: rnd(500), videos: rnd(50), emoticons: rnd(900),
    links: rnd(200), night: rnd(700), early: rnd(700), starts: rnd(90), closes: rnd(90),
    replySec: rnd(5) ? rnd(3000) : null,
    word: { text: WORDS[rnd(WORDS.length)]!, count: rnd(200) + 3 },
    award: { id: AWARD_IDS[i % AWARD_IDS.length]!, value: rnd(3000) + 1 },
  }))
  const messages = members.reduce((a, m) => a + m.messages, 0)
  const spread = (k: number) => {
    const xs = Array.from({ length: k }, () => 1 + rnd(Math.floor(messages / k)))
    xs[0]! += messages - xs.reduce((a, b) => a + b, 0)
    return xs
  }
  return {
    title: '주말등산회 🏔', anonymous: false, year: 2026, from: '2026-01-01', to: '2026-12-24',
    totals: { messages, members: n, days: 340, photos: 4021, videos: 301, emoticons: 8120, links: 877, laughs: 90211, cries: 3121 },
    members,
    peak: { date: '2026-05-05', messages: 1204 },
    heat: Array.from({ length: 358 }, () => rnd(5)),
    months: spread(12), hours: spread(24), weekdays: spread(7),
    words: WORDS.slice(0, 10).map((text) => ({ text, count: rnd(900) + 1 })).toSorted((a, b) => b.count - a.count),
    longestLaugh: { member: n - 1, length: 84 },
    records: {
      streak: { from: '2026-03-01', to: '2026-04-09', days: 40 },
      silence: { from: '2026-08-01', to: '2026-08-04', hours: 71 },
      longest: { member: 0, length: 1803, quote: SECRET },
    },
    pairs: n > 1 ? [{ a: 0, b: n - 1, count: 812 }] : [],
  }
}
const best = (x: Report) => x.members.toSorted((a, b) => b.photos - a.photos)[0]!.name
const O = 'https://talk.example'
const hashOf = (r: Report) => makeShareLink(r, O).slice(O.length + 1)
const open = (hash: string) => {
  const res = readShareLink(hash)
  if (!res || 'error' in res) throw new Error(res ? res.error : 'null')
  return res.report
}
/** 임의의 JSON을 올바른 체크섬으로 포장한다(조작된 링크 흉내) */
function forge(value: unknown): string {
  const body = deflateSync(strToU8(JSON.stringify(value)))
  let h = 0x811c9dc5
  for (const b of body) h = Math.imul(h ^ b, 0x01000193) >>> 0
  return `#r=1.${Buffer.from([h >>> 24, (h >>> 16) & 255, (h >>> 8) & 255, h & 255, ...body]).toString('base64url')}`
}
function unforge(hash: string): unknown[] {
  // deflate-raw를 node로 풀어 원래 배열을 얻는다
  const bytes = Buffer.from(hash.slice(5), 'base64url').subarray(4)
  return JSON.parse(inflate(bytes)) as unknown[]
}
const inflate = (b: Buffer) => inflateRawSync(b).toString('utf8')

describe('왕복', () => {
  test.each([1, 2, 6, 10])('%i명 방은 원문 인용만 빼고 그대로 복원된다', (n) => {
    const r = makeReport(n)
    expect(open(hashOf(r))).toEqual({ ...r, records: { ...r.records, longest: { member: 0, length: 1803, quote: null } } })
  })
  test('원문은 링크 어디에도 없다', () => {
    expect(inflate(Buffer.from(hashOf(makeReport(6)).slice(5), 'base64url').subarray(4))).not.toContain('원문')
  })
  test('300명 방은 50명으로 줄지만 지표별 1등과 단짝은 남는다', () => {
    const r = makeReport(300)
    const back = open(hashOf(r))
    expect(back.members).toHaveLength(50)
    expect(back.totals.members).toBe(300)
    expect(best(back)).toBe(best(r))
    expect(back.members[back.pairs[0]!.b]!.name).toBe(r.members[299]!.name)
  })
  test('여러 해(히트맵 없음)와 최소 데이터도 왕복한다', () => {
    const r = makeReport(2)
    const long: Report = { ...r, year: null, from: '2023-01-01', heat: [], months: Array.from({ length: 48 }, () => 3), longestLaugh: null, words: [], pairs: [], records: { ...r.records, silence: null, longest: null } }
    expect(open(hashOf(long))).toEqual(long)
  })
})

test('링크 길이 실측', () => {
  const size = Object.fromEntries([2, 6, 10, 30, 50, 300].map((n) => [`${n}명`, makeShareLink(makeReport(n), O).length]))
  console.log('공유 링크 길이(자):', size)
  expect(size['30명']!).toBeLessThan(3000)
  expect(size['300명']!).toBeLessThan(4000)
})

describe('신뢰 경계', () => {
  const good = hashOf(makeReport(6))
  test('공유 링크가 아니면 null', () => {
    for (const h of ['', '#', '#guide']) expect(readShareLink(h)).toBeNull()
  })
  test('모르는 버전', () => expect(readShareLink(good.replace('#r=1.', '#r=2.'))).toEqual({ error: 'link-version' }))
  test('어디서 잘려도 깨진 링크로 처리한다', () => {
    for (let i = 3; i < good.length; i += 7) expect(readShareLink(good.slice(0, i))).toEqual({ error: 'link-broken' })
  })
  test('한 글자만 바뀌어도 깨진 링크로 처리한다', () => {
    for (let i = 5; i < good.length - 1; i += 5) {
      const h = good.slice(0, i) + (good[i] === 'A' ? 'B' : 'A') + good.slice(i + 1)
      expect(readShareLink(h)).toEqual({ error: 'link-broken' })
    }
  })
  test('압축 폭탄', () => expect(readShareLink(forge('0'.repeat(5_000_000)))).toEqual({ error: 'link-broken' }))
  test('체크섬까지 맞춘 조작 값도 거부한다', () => {
    const base = unforge(good)
    expect(readShareLink(forge(base))).toHaveProperty('report')
    const tamper: [string, (a: any[]) => void][] = [
      ['항목 부족', (a) => a.pop()],
      ['제목이 객체', (a) => (a[0] = { toString: 1 })],
      ['제목이 너무 김', (a) => (a[0] = '가'.repeat(61))],
      ['양방향 덮어쓰기 문자', (a) => (a[0] = 'abc\u202Edcba')],
      ['단어 0번', (a) => (a[12][1] = a[12][1].map(() => 0))],
      ['단어가 적게 쓴 순서', (a) => (a[12][1] = a[12][1].toReversed())],
      ['시그니처 0번', (a) => (a[6].at(-3)[0] = 0)],
      ['시그니처가 전체보다 많음', (a) => (a[6].at(-3)[0] = 1e8)],
      ['가렸다면서 이름이 그대로', (a) => (a[0] = '', a[1] = 1)],
      ['연도 불일치', (a) => (a[2] = 2025)],
      ['음수 기간', (a) => (a[4] = -1)],
      ['시작일 문자열', (a) => (a[3] = '2026-01-01')],
      ['총합 불일치', (a) => (a[5][0] += 1)],
      ['인원 0', (a) => (a[6][0] = [])],
      ['열 길이 불일치', (a) => a[6][3].pop()],
      ['이름이 숫자', (a) => (a[6][0][0] = 5)],
      ['소수 메시지', (a) => (a[6][1][0] = 1.5)],
      ['없는 칭호', (a) => (a[6].at(-2)[0] = 999)],
      ['히트맵 문자', (a) => (a[8] = '9' + a[8].slice(1))],
      ['히트맵 길이', (a) => (a[8] += '0')],
      ['월 개수', (a) => a[9].push(1)],
      ['범위 밖 멤버', (a) => (a[13][0] = 6)],
      ['연속 일수가 기간 초과', (a) => (a[14][1] = 9999)],
      ['자기 자신과 단짝', (a) => (a[17][0][1] = 0)],
      ['__proto__', (a) => (a[5] = JSON.parse('{"__proto__":[1]}'))],
    ]
    for (const [name, f] of tamper) {
      const copy = structuredClone(base)
      f(copy as any[])
      expect(readShareLink(forge(copy)), name).toEqual({ error: 'link-broken' })
    }
    for (const v of [null, 1, 'x', {}, []]) expect(readShareLink(forge(v))).toEqual({ error: 'link-broken' })
  })
})

describe('남이 지어낸 링크의 단어', () => {
  const words = (...texts: string[]) => texts.map((text) => ({ text, count: 9 }))
  test('파일을 분석할 때 버리는 말은 링크로 들어와도 보여 주지 않는다', () => {
    const r = makeReport(6)
    const forged = { ...r, words: words('맥주', '시발새끼', 'fuck', '진짜', '이 문장은 지어냄', 'http://a.b', r.members[0]!.name, '치킨'), members: r.members.map((m) => ({ ...m, word: { text: '병신같은', count: 9 } })) }
    const back = open(hashOf(forged))
    expect(back.words.map((w) => w.text)).toEqual(['맥주', '치킨'])
    expect(back.members.every((m) => m.word === null)).toBe(true)
  })
  test('이름을 가렸다는 링크에 이름이 들어 있으면 버린다(고치기 전에 만든 링크 포함)', () => {
    const r = { ...anonymize(makeReport(6)), words: words('김민지', '박서연', '등산') }
    expect(open(hashOf(r)).words.map((w) => w.text)).toEqual(['등산'])
  })
  test('이름이나 방 이름에 줄바꿈·방향 문자가 있어도 우리가 만든 링크는 열린다', () => {
    const r = makeReport(2)
    r.members[0]!.name = '가람\n총무'
    r.title = '등산\u202e방'
    const back = open(hashOf(r))
    expect([back.title, back.members[0]!.name]).toEqual(['등산방', '가람 총무'])
  })
})

test('이름을 가렸다는 링크는 가리기가 만드는 모양일 때만 연다', () => {
  const hidden = unforge(hashOf(anonymize(makeReport(30))))
  expect(readShareLink(forge(hidden))).toHaveProperty('report.anonymous', true)
  const tamper: ((a: any[]) => void)[] = [
    (a) => (a[0] = '긴급 공지: 당첨금 수령'),
    (a) => (a[6][0][0] = '관리자_공지(bit.ly/x)'),
    (a) => (a[6][0][0] = '야식왕 A'), // 그 사람의 칭호가 아니다
    (a) => (a[6][0][0] = '수다왕 A 010-0000-0000'),
  ]
  for (const f of tamper) {
    const copy = structuredClone(hidden) as any[]
    f(copy)
    expect(readShareLink(forge(copy)), String(f)).toEqual({ error: 'link-broken' })
  }
})

test('보이지 않는 글자는 파일과 링크에서 같은 규칙으로 정리한다', () => {
  const dirty = ['\u3164', '가\u200b람', '나\u200f래', `다온${'\u0301'.repeat(20)}`, '👨\u200d👩\u200d👧 라\u200d움', '\u1112\u1161\u11ab']
  const clean = ['이름 없음', '가람', '나래', '다온\u0301\u0301\u0301', '👨\u200d👩\u200d👧 라움', '한']
  const link = unforge(hashOf(makeReport(6))) as any[]
  link[0] = '등산\u200b방\u3164'
  link[6][0] = dirty
  expect(open(forge(link)).members.map((m) => m.name)).toEqual(clean)
  expect(open(forge(link)).title).toBe('등산방')
  const lines = [...dirty, '나쁜\u202e사람'].map((name, i) => `2026-04-16 09:0${i}:00,"${name}","안녕\u202e\u3164\n하세요${'\u0301'.repeat(9)}"`)
  const chat = parseFiles([{ name: 'a.csv', bytes: strToU8(`Date,User,Message\n${lines.join('\n')}`) }])
  expect(chat.users).toEqual([...clean, '나쁜사람'])
  expect(chat.messages[0]!.text).toBe('안녕\n하세요\u0301\u0301\u0301')
})

test('길이로 자를 때 글자 묶음을 쪼개지 않고, 보이지 않는 글자뿐이면 이름이 없는 것으로 본다', () => {
  const family = '👨\u200d👩\u200d👧\u200d👦'
  const cases: [string, string][] = [
    [`${'가'.repeat(38)}${family}`, '가'.repeat(38)],
    [`${'가'.repeat(33)}${family}`, `${'가'.repeat(33)}${family}`],
    [`${'가'.repeat(39)}🇰🇷`, '가'.repeat(39)],
    [`${'가'.repeat(39)}e\u0323\u0302\u0308`, '가'.repeat(39)],
    ['1\ufe0f\u20e3 ❤️\u200d🔥', '1\ufe0f\u20e3 ❤️\u200d🔥'],
    ...['\u034f', '\ufe0f', '\ufe0e \u034f', '\u0301', '\u200d', '\u{e0100}', ' \u3000 '].map((s): [string, string] => [s, '이름 없음']),
    ['가\u034f람\ufe0f', '가람'],
  ]
  for (const [name, want] of cases) {
    const report = makeReport(6)
    report.members[0]!.name = name
    expect(open(hashOf(report)).members[0]!.name, JSON.stringify(name)).toBe(want)
    const chat = parseFiles([{ name: 'a.csv', bytes: strToU8(`Date,User,Message\n2026-04-16 09:00:00,"${name}","안녕"`) }])
    expect(chat.users[0], JSON.stringify(name)).toBe([...name].length > 40 ? name.normalize('NFC') : want)
  }
  const report = makeReport(6)
  report.title = `${'가'.repeat(59)}🇰🇷`
  expect(open(hashOf(report)).title).toBe('가'.repeat(59))
})

describe('이름 가리기', () => {
  const r = makeReport(6)
  r.members[0]!.name = '김민지(회사)'
  r.members[1]!.word = { text: '민지야', count: 9 }
  r.words = [{ text: '민지', count: 40 }, { text: '회사', count: 30 }, { text: '맥주', count: 20 }]
  const a = anonymize(r)
  test('이름·방 이름·인용·이름이 섞인 단어가 사라진다', () => {
    const json = JSON.stringify(a)
    for (const m of r.members) expect(json).not.toContain(m.name)
    for (const s of ['민지', '회사', '등산회', SECRET]) expect(json).not.toContain(s)
    expect(a.words).toEqual([{ text: '맥주', count: 20 }])
    expect(a.members[0]!.name).toBe('수다왕 A')
  })
  test('파서가 이름을 잘못 잘라 단어로 넘겨도, 톡방에 없는 사람의 이름이어도 남지 않는다', () => {
    const leaky = { ...r, words: ['박서연', '지훈', '몽실이', '치킨'].map((text) => ({ text, count: 6 })), members: r.members.map((m) => ({ ...m, word: { text: '서연', count: 5 } })) }
    const hidden = anonymize(leaky)
    expect(hidden.words.map((w) => w.text)).toEqual(['치킨'])
    expect(hidden.members.every((m) => m.word === null)).toBe(true)
  })
  test('원본은 그대로이고, 링크에도 가린 이름만 담긴다', () => {
    expect(r.members[0]!.name).toBe('김민지(회사)')
    expect(open(hashOf(a)).members.map((m) => m.name)).toEqual(a.members.map((m) => m.name))
    expect(open(hashOf(a)).anonymous).toBe(true)
  })
  test('27명째는 AA', () => expect(anonymize(makeReport(27)).members[26]!.name).toMatch(/ AA$/))
})
