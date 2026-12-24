import type { ExportFormat, OnProgress } from '../types.ts'
import { ParseError } from '../types.ts'
import { STEP, TIME, systemNames, toTime } from './common.ts'
import type { ParsedFile, Row } from './common.ts'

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
  new RegExp(`^\\d{4}-\\d{2}-\\d{2}(?: ${TIME})?$`),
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

export function parseTxt(text: string, onProgress: OnProgress): ParsedFile {
  const rows: Row[] = []
  /** 이름에 " : "가 든 사람들. 본문과 헷갈리지 않게 확인된 이름을 먼저 맞춰 본다 */
  const tricky: string[] = []
  const learn = (names: string[]) => {
    for (const n of names) if (n.includes(' : ') && !tricky.includes(n)) tricky.push(n)
    tricky.sort((a, b) => b.length - a.length)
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
  let dayLineAt = -1 // 본문 끝에 붙은 것이 날짜선일 수 있는 자리

  /** 다음 메시지가 시작될 때 본문 끝의 날짜선과 빈 줄을 떼어 낸다 */
  const close = () => {
    if (cur) cur.text = (dayLineAt < 0 ? cur.text : cur.text.slice(0, dayLineAt)).trimEnd()
    cur = null
    dayLineAt = -1
  }
  const open = (t: number, name: string, body: string) => {
    close()
    started = true
    cur = { t, name, text: body }
    rows.push(cur)
  }

  /** 새 메시지·시스템·날짜 줄이면 처리하고 true. 아니면 앞 메시지의 이어지는 줄이다 */
  const readWindows = (line: string): boolean => {
    if (line.startsWith('-----')) {
      for (const re of WIN_DAYS) {
        const m = re.exec(line)
        const t = m && toTime(m.groups!)
        if (t !== null) {
          day = t
          return true
        }
      }
    }
    if (day === null) return false
    const m = line.startsWith('[') ? WIN_MESSAGE.exec(line) : null
    if (m) {
      const d = new Date(day)
      const t = toTime({ ...m.groups, y: `${d.getUTCFullYear()}`, m: `${d.getUTCMonth() + 1}`, d: `${d.getUTCDate()}` })
      if (t === null) return false
      open(t, m.groups!.name!, line.slice(m[0].length))
      return true
    }
    if (line === HIDDEN || systemNames(line)) {
      close()
      return true
    }
    return false
  }

  const readMobile = (line: string): boolean => {
    for (const s of stamp ? [stamp] : STAMPS) {
      if (s.weak && !header) continue
      const m = s.re.exec(line)
      const t = m && toTime(m.groups!)
      if (t === null) continue
      stamp = s
      const rest = line.slice(m![0].length)
      const name = tricky.find((n) => rest.startsWith(`${n} : `))
      // 빈 메시지는 끝 공백이 잘려 "이름 :"만 남기도 한다
      const at = name?.length ?? (rest.includes(' : ') ? rest.indexOf(' : ') : rest.endsWith(' :') ? rest.length - 2 : -1)
      const names = name === undefined ? systemNames(rest) : null
      // "가님이 나님, 팀장 : 다님을 초대했습니다."처럼 시스템 문구 속 이름에 " : "가 있을 수도 있다
      const inName = names && (rest.slice(0, at).includes('님이 ') || tricky.includes(names[0]!))
      if (m!.groups!.sep === ':' || at <= 0 || inName) {
        close()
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
    if ((!stamp && readWindows(line)) || (day === null && readMobile(line))) continue

    if (cur) {
      const row: Row = cur
      if (!blank) dayLineAt = day === null && DAY_LINES.some((re) => re.test(line)) ? row.text.length : -1
      row.text += `\n${line}`
    } else if (!started && !blank && !DAY_LINES.some((re) => re.test(line)) && ++strays > 1 && !header) {
      throw new ParseError('unknown-format')
    }
  }
  close()

  // 머리글도 없는데 메시지 꼴이 한 줄뿐이면 대화라고 말할 근거가 없다
  if (!header && rows.length < 2) throw new ParseError('unknown-format')
  if (!rows.length && !stamp && day === null && !(title && saved)) throw new ParseError('unknown-format')
  return { format: stamp?.format ?? 'windows', title, rows }
}
