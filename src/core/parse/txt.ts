import type { ExportFormat, OnProgress } from '../types.ts'
import { ParseError } from '../types.ts'
import { STEP, TIME, systemNames, toTime } from './common.ts'
import type { ParsedFile, Row } from './common.ts'
import { knownName, MAX_NAME, restoreNames } from './names.ts'

const KO_DATE = '(?<y>\\d{4})년 (?<m>\\d{1,2})월 (?<d>\\d{1,2})일'
const EN_DATE =
  '(?<m>Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?) (?<d>\\d{1,2}), (?<y>\\d{4})'
const EN_DAY = '(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, '
const SP = '[ \\u00a0\\u202f]'

/** 시각으로 시작하는 모바일 메시지 줄. 한 파일은 한 가지 꼴만 쓰므로 처음 맞은 것으로 고정한다 */
const STAMPS: { format: ExportFormat; re: RegExp; weak?: true }[] = [
  { format: 'android', re: new RegExp(`^${KO_DATE} ${TIME}(?<sep>,) ?`) },
  { format: 'android', re: new RegExp(`^${TIME}, ${KO_DATE}(?<sep>,) ?`) },
  { format: 'android', re: new RegExp(`^${EN_DATE}, ${TIME}(?<sep>,) ?`) },
  // 흔한 로그 줄과 닮아서 카카오톡 머리글이 있을 때만 믿는다
  { format: 'android', re: new RegExp(`^(?<y>\\d{4})-(?<m>\\d{2})-(?<d>\\d{2}) ${TIME}(?<sep>,) ?`), weak: true },
  { format: 'ios', re: new RegExp(`^(?<y>\\d{4})\\. (?<m>\\d{1,2})\\. (?<d>\\d{1,2})\\.${SP}${TIME}(?<sep>[,:]) ?`) },
  { format: 'ios', re: new RegExp(`^${EN_DATE} at${SP}${TIME}(?<sep>[,:]) ?`) },
]
const DAY_LINES = [
  new RegExp(`^${KO_DATE}(?: [월화수목금토일]요일| ${TIME})$`),
  new RegExp(`^${EN_DAY}${EN_DATE}$`),
  new RegExp(`^${EN_DATE}, ${TIME}$`),
  new RegExp(`^(?<y>\\d{4})-(?<m>\\d{2})-(?<d>\\d{2})(?: ${TIME})?$`),
]
const WIN_DAYS = [
  new RegExp(`^-{5,30} ${KO_DATE} [월화수목금토일]요일 -{5,30}$`),
  new RegExp(`^-{5,30} ${EN_DAY}${EN_DATE} -{5,30}$`),
]
const WIN_MESSAGE = new RegExp(`^\\[(?<name>.{1,100}?)\\] \\[${TIME}\\] ?`)
const HIDDEN = '채팅방 관리자가 메시지를 가렸습니다.'

const TITLE = /^(?:(.+?)(?: \(\d+명\)과| ?님과| \d+) 카카오톡 대화|KakaoTalk Chats with (.+))$/
const FILE_NAME = /^Talk_.+\.txt$/ // iOS는 방 이름 대신 파일명을 적기도 한다
const SAVED = /^(?:저장한 날짜|Date Saved|Saved) ?: /

const DAY = 86_400_000
const dayOf = (t: number) => Math.floor(t / DAY)
const firstTime = (line: string, res: RegExp[]): { t: number; timed: boolean } | null => {
  for (const re of res) {
    const g = re.exec(line)?.groups
    const t = g ? toTime(g) : null
    if (t !== null) return { t, timed: g!.h !== undefined }
  }
  return null
}

/** 저장한 날의 다음 날 0시. 모르면 무한대. 이보다 뒤의 날짜선은 진짜일 수 없다 */
function savedLimit(text: string): number {
  const g = /^(?:저장한 날짜|Date Saved|Saved) ?: \D*?(?<y>\d{4})\D+(?<m>\d{1,2})\D+(?<d>\d{1,2})/m.exec(text.slice(0, 1000))?.groups
  const t = g ? toTime(g) : null
  return t === null ? Infinity : t + 2 * DAY
}

/**
 * Windows 날짜선은 본문에 붙여넣은 것과 모양이 같다. 진짜는 날짜가 늘어나기만 하고 바로 뒤에 메시지가 온다.
 * 첫 날짜선에서 시작해 날짜가 늘어나는 가장 긴 줄기를 고른다. 뒤에 메시지가 오지 않는 것은 weak로 남겨 다음 메시지를 보고 정한다.
 */
function windowsDays(text: string): { strong: Map<number, number>; weak: Map<number, number>; pasted: number } {
  const limit = savedLimit(text)
  const strong: { pos: number; t: number; prev: number }[] = []
  const weak = new Map<number, number>()
  let first = -Infinity
  for (const m of text.matchAll(/^-{5,30} [^\r\n]{5,60} -{5,30}(?=\r?$)/gm)) {
    const t = firstTime(m[0], WIN_DAYS)?.t
    if (t === undefined) continue
    const after = /[^\s][^\r\n]*/.exec(text.slice(m.index + m[0].length, m.index + m[0].length + 400))?.[0] ?? ''
    if (first === -Infinity) {
      first = t
      strong.push({ pos: m.index, t, prev: -1 })
    } else if (WIN_MESSAGE.test(after) || after === HIDDEN || systemNames(after)) strong.push({ pos: m.index, t, prev: -1 })
    else if (t < limit) weak.set(m.index, t)
  }
  // 가장 긴 증가 부분 수열. tails[k]는 길이 k+1인 줄기 가운데 끝 날짜가 가장 이른 것
  const tails: number[] = []
  strong.forEach((s, i) => {
    if (i && (s.t <= first || s.t >= limit)) return
    let lo = 0
    let hi = tails.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (strong[tails[mid]!]!.t < s.t) lo = mid + 1
      else hi = mid
    }
    if (lo < tails.length && strong[tails[lo]!]!.t === s.t) return // 같은 날이면 먼저 나온 것
    s.prev = tails[lo - 1] ?? -1
    tails[lo] = i
  })
  const keep = new Map<number, number>()
  for (let i = tails.at(-1) ?? -1; i >= 0; i = strong[i]!.prev) keep.set(strong[i]!.pos, strong[i]!.t)
  return { strong: keep, weak, pasted: strong.length - keep.size }
}

export function parseTxt(text: string, onProgress: OnProgress): ParsedFile {
  const rows: Row[] = []
  /** 이름에 " : "가 든 사람들. 본문과 헷갈리지 않게 확인된 이름을 먼저 맞춰 본다 */
  const tricky = new Set<string>()
  const learn = (names: string[]) => {
    for (const n of names) if (n.includes(' : ') && n.length <= MAX_NAME) tricky.add(n)
  }

  let title: string | null = null
  let saved = false
  let header = false
  let head = 0 // 지금까지 본, 비어 있지 않은 줄 수(앞부분 판정용)
  let strays = 0 // 첫 메시지 전에 나온 정체 모를 줄 수
  let stamp: (typeof STAMPS)[number] | undefined
  let day: number | null = null // windows 날짜선
  let started = false
  let cur: Row | null = null
  /** 본문 끝에 붙은, 날짜선일 수도 있는 줄. at은 그 줄 앞까지의 본문 길이 */
  let tail: { at: number; t: number; timed: boolean; afterBlank: boolean } | null = null
  let blankEnd = false // 본문의 마지막 줄이 빈 줄인가
  let weakDay: { row: Row | null; at: number; t: number } | null = null // windows
  const days = windowsDays(text)
  let dates = 0 // 본문인지 구조인지 확정하지 못한 줄 수

  /** 진짜 날짜선은 날이 바뀔 때, 다음 메시지의 날짜(와 시각)로 찍힌다. 그렇지 않으면 사람이 쓴 날짜다 */
  const isDayLine = (row: Row, next: number | null): boolean => {
    if (!tail || dayOf(tail.t) <= dayOf(row.t)) return false
    if (next !== null && dayOf(tail.t) !== dayOf(next)) return false
    if (next !== null && (!tail.timed || tail.t === next - (next % 60_000))) return true
    if (next === null && !tail.afterBlank) return false
    dates++
    return tail.afterBlank
  }
  /** 다음 줄의 시각(파일 끝이면 null)을 보고 본문 끝의 날짜선과 빈 줄을 떼어 낸다 */
  const close = (next: number | null) => {
    if (cur) cur.text = (tail && isDayLine(cur, next) ? cur.text.slice(0, tail.at) : cur.text).trimEnd()
    cur = null
    tail = null
  }
  const open = (t: number, name: string, body: string) => {
    close(t)
    started = true
    const last = rows.at(-1)
    if (last && t < last.t - 60_000) dates++ // 내보내기는 시간순이다. 거꾸로 가면 붙여넣은 대화일 수 있다
    cur = { t, name, text: body }
    rows.push(cur)
    blankEnd = false
  }

  /** 새 메시지·시스템·날짜 줄이면 처리하고 true. 아니면 앞 메시지의 이어지는 줄이다 */
  const readWindows = (line: string, at: number): boolean => {
    const next = days.strong.get(at)
    if (next !== undefined) {
      day = next
      weakDay = null
      return true
    }
    if (day === null) return false
    const maybe = days.weak.get(at)
    if (maybe !== undefined && maybe > day) weakDay = { row: cur, at: cur?.text.length ?? 0, t: maybe }
    const m = line.startsWith('[') ? WIN_MESSAGE.exec(line) : null
    if (m) {
      const clock = toTime({ ...m.groups, y: '2000', m: '1', d: '1' })
      if (clock === null) {
        dates++
        return false
      }
      let t: number = day + (clock % DAY)
      if (weakDay) {
        const last = rows.at(-1)
        if (last && t < last.t) {
          // 같은 날이라면 시간이 거꾸로 간다. 날이 바뀐 것이 맞다
          if (weakDay.row) weakDay.row.text = weakDay.row.text.slice(0, weakDay.at).trimEnd()
          t += weakDay.t - day
          day = weakDay.t
        } else dates++
        weakDay = null
      }
      open(t, m.groups!.name!, line.slice(m[0].length))
      return true
    }
    if (line === HIDDEN || systemNames(line)) {
      close(null)
      return true
    }
    return false
  }

  const readMobile = (line: string): boolean => {
    for (const s of stamp ? [stamp] : STAMPS) {
      if (s.weak && !header) continue
      const m = s.re.exec(line)
      if (!m) continue
      const t = toTime(m.groups!)
      if (t === null) {
        if (stamp) dates++
        continue
      }
      stamp = s
      const rest = line.slice(m[0].length)
      const name = knownName(rest, tricky, ' : ')
      // 빈 메시지는 끝 공백이 잘려 "이름 :"만 남기도 한다
      const at = name?.length ?? (rest.includes(' : ') ? rest.indexOf(' : ') : rest.endsWith(' :') ? rest.length - 2 : -1)
      const names = name === undefined ? systemNames(rest) : null
      // "가님이 나님, 팀장 : 다님을 초대했습니다."처럼 시스템 문구 속 이름에 " : "가 있을 수도 있다
      const inName = names && (rest.slice(0, at).includes('님이 ') || tricky.has(names[0]!))
      if (m.groups!.sep === ':' || at <= 0 || inName) {
        close(t)
        started = true
        learn(names ?? [])
      } else open(t, rest.slice(0, at), rest.slice(at + 3))
      return true
    }
    return false
  }

  let pos = 0
  for (let n = 1; pos < text.length; n++) {
    let end = text.indexOf('\n', pos)
    if (end < 0) end = text.length
    const line = text.slice(pos, text[end - 1] === '\r' && end > pos ? end - 1 : end)
    const at = pos
    pos = end + 1
    if (n % STEP === 0) onProgress(Math.min(pos / text.length, 1))

    const blank = !line.trim()
    if (!blank && head < 3 && !started) {
      head++
      const m = head === 1 ? TITLE.exec(line) : null
      if (m) {
        title = (m[1] ?? m[2])!.trim() || null
        if (title) learn([title])
      }
      const isSaved = SAVED.test(line)
      saved ||= isSaved
      if (m || isSaved || (head === 1 && FILE_NAME.test(line))) {
        header = true
        continue
      }
    }
    if ((!stamp && readWindows(line, at)) || (day === null && readMobile(line))) continue

    if (cur) {
      const row: Row = cur
      if (!blank) {
        const d = day === null ? firstTime(line, DAY_LINES) : null
        tail = d && { ...d, at: row.text.length, afterBlank: blankEnd }
      }
      row.text += `\n${line}`
      blankEnd = /^[ \t]*$/.test(line)
    } else if (!started && !blank && !DAY_LINES.some((re) => re.test(line)) && ++strays > 1 && !header) {
      throw new ParseError('unknown-format')
    }
  }
  close(null)
  if (day !== null) dates += days.pasted

  // 머리글도 없는데 메시지 꼴이 한 줄뿐이면 대화라고 말할 근거가 없다
  if (!header && rows.length < 2) throw new ParseError('unknown-format')
  if (!rows.length && !stamp && day === null && !(title && saved)) throw new ParseError('unknown-format')
  const restored = stamp ? restoreNames(rows, tricky) : { rows, unsure: 0 }
  return {
    format: stamp?.format ?? 'windows',
    title,
    rows: restored.rows,
    notes: { ...(restored.unsure && { names: restored.unsure }), ...(dates && { dates }) },
  }
}
