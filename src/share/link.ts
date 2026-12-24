import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import { nameParts, showable } from '../core/aggregate/words.ts'
import { AWARD_IDS } from '../core/awards.ts'
import { cleanLine, cut, NO_NAME } from '../core/text.ts'
import type { Member, Report, WordCount } from '../core/types.ts'
import { isAlias } from './anonymize.ts'
import { PLAIN } from './plainWords.ts'

export type ShareErrorCode =
  | 'link-broken' // 잘렸거나 손상·조작됨
  | 'link-version' // 이 앱이 모르는 버전

/*
 * 주소 형식: `/#r=<버전>.<base64url(체크섬 4바이트 + deflate(JSON 배열))>`
 * fragment는 서버로 전송되지 않는다. 필드 순서를 바꾸면 반드시 VERSION을 올린다.
 */
const VERSION = 1
/** 링크에 담는 최대 인원. 나머지는 totals.members로 "외 N명" 처리 */
const MAX_MEMBERS = 50
/** 지표마다 상위 몇 명의 숫자를 남길지. 10명 이하 방은 손실이 없다 */
const KEEP_TOP = 10
const MAX_HASH = 24_000
const MAX_JSON = 200_000

const METRICS = ['days', 'laughs', 'cries', 'photos', 'videos', 'emoticons', 'links', 'night', 'early', 'starts', 'closes'] as const
const TOTALS = ['messages', 'members', 'days', 'photos', 'videos', 'emoticons', 'links', 'laughs', 'cries'] as const

// ── 만들기 ──────────────────────────────────────────────────

/** 큰 방을 링크 길이에 맞게 줄인다. 각 지표의 1등과 단짝 조합은 반드시 남긴다 */
function trim(r: Report): Report {
  const order = (key: (typeof METRICS)[number]) => r.members.map((m, i) => ({ i, v: m[key] })).toSorted((a, b) => b.v - a.v || a.i - b.i)
  const byReply = r.members
    .map((m, i) => ({ i, v: m.replySec }))
    .filter((x) => x.v !== null)
    .toSorted((a, b) => a.v! - b.v! || a.i - b.i)

  const keep = new Set<number>(METRICS.map((k) => order(k)[0]!.i))
  if (byReply[0]) keep.add(byReply[0].i)
  if (r.longestLaugh) keep.add(r.longestLaugh.member)
  if (r.records.longest) keep.add(r.records.longest.member)
  for (const p of r.pairs) keep.add(p.a).add(p.b)
  for (let i = 0; i < r.members.length && keep.size < MAX_MEMBERS; i++) keep.add(i)
  const kept = [...keep].toSorted((a, b) => a - b)
  const at = (old: number) => kept.indexOf(old)

  const top = Object.fromEntries(METRICS.map((k) => [k, new Set(order(k).slice(0, KEEP_TOP).map((x) => x.i))])) as Record<(typeof METRICS)[number], Set<number>>
  const topReply = new Set(byReply.slice(0, KEEP_TOP).map((x) => x.i))
  return {
    ...r,
    members: kept.map((i) => {
      const m = r.members[i]!
      const slim = { ...m, replySec: topReply.has(i) ? m.replySec : null, word: i < KEEP_TOP ? m.word : null }
      for (const k of METRICS) if (!top[k].has(i)) slim[k] = 0
      return slim
    }),
    longestLaugh: r.longestLaugh && { ...r.longestLaugh, member: at(r.longestLaugh.member) },
    records: { ...r.records, longest: r.records.longest && { ...r.records.longest, member: at(r.records.longest.member) } },
    pairs: r.pairs.map((p) => ({ ...p, a: at(p.a), b: at(p.b) })),
  }
}

const day = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000
/** 우리가 만든 링크에는 나올 수 없는 글자. 들어 있으면 누가 손댄 것이다 */
const UNSAFE = /[\p{Cc}\u2028-\u202e\u2066-\u2069]/u
const words = (ws: WordCount[]) => [ws.map((w) => w.text), ws.map((w) => w.count)]

function pack(full: Report): unknown[] {
  const r = trim(full)
  const from = day(r.from)
  const { streak, silence, longest } = r.records
  return [
    cleanLine(r.title, 60),
    r.anonymous ? 1 : 0,
    r.year,
    from,
    day(r.to) - from,
    TOTALS.map((k) => r.totals[k]),
    // 열 단위로 모으면 비슷한 숫자가 붙어 더 잘 압축된다
    [
      r.members.map((m) => cleanLine(m.name, 40) || NO_NAME),
      r.members.map((m) => m.messages),
      ...METRICS.map((k) => r.members.map((m) => m[k])),
      r.members.map((m) => m.replySec),
      r.members.map((m) => (m.word ? cut(m.word.text, 40) : 0)),
      r.members.map((m) => m.word?.count ?? 0),
      r.members.map((m) => AWARD_IDS.indexOf(m.award.id)),
      r.members.map((m) => m.award.value),
    ],
    [day(r.peak.date) - from, r.peak.messages],
    r.heat.join(''),
    r.months,
    r.hours,
    r.weekdays,
    words(r.words.map((w) => ({ ...w, text: cut(w.text, 40) }))),
    r.longestLaugh && [r.longestLaugh.member, r.longestLaugh.length],
    [day(streak.from) - from, streak.days],
    silence && [day(silence.from) - from, day(silence.to) - from, silence.hours],
    longest && [longest.member, longest.length], // 원문(quote)은 담지 않는다
    r.pairs.map((p) => [p.a, p.b, p.count]),
  ]
}

/** FNV-1a. 메신저가 주소를 자르거나 바꾼 경우를 잡는다(보안용 서명이 아니다) */
function checksum(bytes: Uint8Array): Uint8Array {
  let h = 0x811c9dc5
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193) >>> 0
  return new Uint8Array([h >>> 24, h >>> 16, h >>> 8, h])
}

/** 현재 주소에 `#r=...`를 붙인 공유 링크. 원문(quote)은 절대 담지 않는다 */
export function makeShareLink(report: Report, origin: string): string {
  const body = deflateSync(strToU8(JSON.stringify(pack(report))), { level: 9 })
  let bin = ''
  for (const b of checksum(body)) bin += String.fromCharCode(b)
  for (const b of body) bin += String.fromCharCode(b)
  return `${origin}/#r=${VERSION}.${btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}`
}

// ── 읽기: 남이 만든 주소이므로 모든 값을 의심한다 ─────────────────

class Bad extends Error {}
function must(ok: boolean): asserts ok {
  if (!ok) throw new Bad()
}
function arr(v: unknown, min: number, max = min): unknown[] {
  must(Array.isArray(v) && v.length >= min && v.length <= max)
  return v
}
function int(v: unknown, max = 1e9, min = 0): number {
  must(typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max)
  return v
}
const ints = (v: unknown, min: number, max = min) => arr(v, min, max).map((x) => int(x))
/** 파일을 읽을 때와 같은 규칙으로 정리한다. 길이는 만들 때처럼 글자(코드 포인트)로 센다 */
function str(v: unknown, max: number): string {
  must(typeof v === 'string' && [...v].length <= max && !UNSAFE.test(v))
  return cleanLine(v, max)
}
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)
const date = (d: number) => new Date(d * 86_400_000).toISOString().slice(0, 10)

function unpack(raw: unknown): Report {
  const [title, anon, year, from0, span0, totals0, cols0, peak, heat0, months0, hours0, weekdays0, words0, laugh, streak, silence, longest, pairs0] = arr(raw, 18)
  const from = int(from0, 36_500, 10_957) // 2000-01-01 ~ 2069
  const span = int(span0, 36_500)
  must(from + span <= 36_500)
  const at = (v: unknown) => date(from + int(v, span))

  const t = ints(totals0, TOTALS.length)
  const totals = Object.fromEntries(TOTALS.map((k, i) => [k, t[i]!])) as Report['totals']
  must(totals.messages > 0 && totals.days > 0 && totals.days <= span + 1)

  const cols = arr(cols0, METRICS.length + 7)
  const n = arr(cols[0], 1, MAX_MEMBERS).length
  must(totals.members >= n && (n === MAX_MEMBERS || totals.members === n || totals.members > MAX_MEMBERS))
  const col = cols.map((c) => arr(c, n))
  const members = Array.from({ length: n }, (_, i): Member => {
    const cell = (c: number) => col[c]![i]
    const metrics = Object.fromEntries(METRICS.map((k, j) => [k, int(cell(2 + j))])) as Pick<Member, (typeof METRICS)[number]>
    const base = 2 + METRICS.length
    const reply = cell(base)
    const award = AWARD_IDS[int(cell(base + 3), AWARD_IDS.length - 1)]!
    return {
      name: str(cell(0), 40) || NO_NAME,
      messages: int(cell(1), totals.messages),
      ...metrics,
      replySec: reply === null ? null : int(reply),
      word: cell(base + 1) === 0 ? null : { text: str(cell(base + 1), 40), count: int(cell(base + 2), totals.messages, 1) },
      award: { id: award, value: int(cell(base + 4)) },
    }
  })
  must(members.every((m, i) => i === 0 || m.messages <= members[i - 1]!.messages))
  const sent = sum(members.map((m) => m.messages))
  must(n === totals.members ? sent === totals.messages : sent <= totals.messages)
  const who = (v: unknown) => int(v, n - 1)

  must(typeof heat0 === 'string' && /^[0-4]*$/.test(heat0) && heat0.length === (span + 1 <= 366 ? span + 1 : 0))
  const a = new Date(from * 86_400_000)
  const b = new Date((from + span) * 86_400_000)
  const monthCount = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() + 1
  const months = ints(months0, Math.min(monthCount, 240))
  const hours = ints(hours0, 24)
  const weekdays = ints(weekdays0, 7)
  must(sum(hours) === totals.messages && sum(weekdays) === totals.messages)

  const [texts, counts] = arr(words0, 2).map((x) => arr(x, 0, 10)) as [unknown[], unknown[]]
  must(texts.length === counts.length)

  const y = year === null ? null : int(year, 2100, 2000)
  must(y === null || (a.getUTCFullYear() === y && b.getUTCFullYear() === y))
  const [peakAt, peakN] = arr(peak, 2)
  const [streakAt, streakDays] = arr(streak, 2)
  const days = int(streakDays, span + 1, 1)
  must(int(streakAt, span) + days <= span + 1)
  let quiet: Report['records']['silence'] = null
  if (silence !== null) {
    const [s, e, h] = arr(silence, 3)
    must(int(s) <= int(e))
    quiet = { from: at(s), to: at(e), hours: int(h) }
  }
  const pair2 = (v: unknown) => {
    if (v === null) return null
    const [m, len] = arr(v, 2)
    return { member: who(m), length: int(len) }
  }
  const long = pair2(longest)
  const anonymous = int(anon, 1) === 1
  const roomTitle = str(title, 60)
  // 가렸다는 링크는 가리기가 만드는 모양 그대로여야 한다
  must(!anonymous || (roomTitle === '' && members.every((m) => isAlias(m.name, m.award.id))))
  const uses = ints(counts, texts.length)
  must(uses.every((c, i) => c >= 1 && (i === 0 || c <= uses[i - 1]!)))
  // 링크는 누구나 지어낼 수 있다. 파일을 분석할 때와 같은 단어 필터를 지나게 한다
  const names = nameParts(members.map((m) => m.name))
  const fine = (w: WordCount) => showable(w.text, names) && (!anonymous || PLAIN.has(w.text))
  return {
    title: roomTitle,
    anonymous,
    year: y,
    from: date(from),
    to: date(from + span),
    totals,
    members: members.map((m) => (m.word && !fine(m.word) ? { ...m, word: null } : m)),
    peak: { date: at(peakAt), messages: int(peakN, totals.messages, 1) },
    heat: [...heat0].map(Number),
    months,
    hours,
    weekdays,
    words: texts.map((w, i) => ({ text: str(w, 40), count: uses[i]! })).filter(fine),
    longestLaugh: pair2(laugh),
    records: {
      streak: { from: at(streakAt), to: date(from + (streakAt as number) + days - 1), days },
      silence: quiet,
      longest: long && { ...long, quote: null },
    },
    pairs: arr(pairs0, 0, 3).map((p) => {
      const [x, z, c] = arr(p, 3)
      must(who(x) < who(z))
      return { a: x as number, b: z as number, count: int(c) }
    }),
  }
}

/** location.hash를 읽는다. 공유 링크가 아니면 null */
export function readShareLink(hash: string): { report: Report } | { error: ShareErrorCode } | null {
  if (!hash.startsWith('#r=')) return null
  const m = /^#r=(\d{1,4})\.([\w-]+)$/.exec(hash)
  if (!m || hash.length > MAX_HASH) return { error: 'link-broken' }
  if (Number(m[1]) !== VERSION) return { error: 'link-version' }
  try {
    const bytes = Uint8Array.from(atob(m[2]!.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
    const body = bytes.subarray(4)
    must(checksum(body).every((b, i) => b === bytes[i]))
    // out 크기를 고정해 압축 폭탄을 막는다. 넘치면 fflate가 예외를 던진다
    const json = strFromU8(inflateSync(body, { out: new Uint8Array(MAX_JSON) }))
    return { report: unpack(JSON.parse(json)) }
  } catch {
    return { error: 'link-broken' }
  }
}
