import type { OnProgress } from '../types.ts'
import { ParseError } from '../types.ts'
import { STEP, TIME, systemNames, toTime } from './common.ts'
import type { ParsedFile, Row } from './common.ts'

export const CSV_HEADER = /^Date,User,Message\r?(?:\n|$)/
const DATE = new RegExp(`^(?<y>\\d{4})(?:-|\\. ?)(?<m>\\d{1,2})(?:-|\\. ?)(?<d>\\d{1,2})\\.?[ \\u00a0\\u202f]${TIME}$`)
/** 손상된 행 뒤에서 다시 읽기 시작할 자리. 날짜나 빈 날짜 칸으로 시작하는 줄 */
const RECORD = /^(?:"?\d{4}(?:-|\. ?)\d|,)/
const FILE_NAME = /^KakaoTalk_Chat_(.+)_\d{4}(?:-\d{2}){5}/

export function parseCsv(text: string, fileName: string, onProgress: OnProgress): ParsedFile {
  const rows: Row[] = []
  let bad = 0
  let pos = text.indexOf('\n') + 1 || text.length

  /** 칸 하나를 읽고 pos를 구분자 뒤로 옮긴다. 따옴표나 구분자가 어긋나면 null */
  const field = (last: boolean): string | null => {
    const from = pos
    if (text[pos] !== '"') {
      const eol = text.indexOf('\n', from)
      const line = text.slice(from, eol < 0 ? text.length : eol)
      const comma = line.indexOf(',')
      if (last ? comma >= 0 : comma < 0) return null // 칸 수가 다르다
      const value = last ? line : line.slice(0, comma)
      pos = from + value.length + 1
      return value.includes('"') ? null : value.replace(/\r$/, '')
    }
    let end = from + 1
    let escaped = false
    for (;;) {
      end = text.indexOf('"', end)
      if (end < 0) return null // 잘린 파일
      if (text[end + 1] !== '"') break
      escaped = true
      end += 2
    }
    pos = end + 1
    if (last && text[pos] === '\r') pos++
    if (pos < text.length ? text[pos] !== (last ? '\n' : ',') : !last) return null
    pos++
    const value = text.slice(from + 1, end)
    return escaped ? value.replaceAll('""', '"') : value
  }

  for (let n = 1; pos < text.length; n++) {
    if (n % STEP === 0) onProgress(pos / text.length)
    const blank = /^\r?(?:\n|$)/.exec(text.slice(pos, pos + 2))
    if (blank) {
      pos += blank[0].length || 1
      continue
    }
    const start = pos
    const date = field(false)
    const name = date === null ? null : field(false)
    const body = name === null ? null : field(true)
    if (date === null || name === null || body === null) {
      // 다음 행의 따옴표를 삼키지 않도록 이 행의 다음 줄부터 다시 맞춘다
      pos = start
      do {
        bad++
        const eol = text.indexOf('\n', pos)
        pos = eol < 0 ? text.length : eol + 1
      } while (pos < text.length && !RECORD.test(text.slice(pos, pos + 8)))
      continue
    }

    if (!date.trim() || !name) continue // 삭제된 메시지: 누가 언제 보냈는지 남지 않는다
    const m = DATE.exec(date)
    const t = m && toTime(m.groups!)
    if (t === null) bad++
    else rows.push({ t, name, text: body.replaceAll('\r\n', '\n').trimEnd() })
  }
  if (!rows.length && bad) throw new ParseError('unknown-format')

  const known = new Set(rows.map((r) => r.name))
  return {
    format: 'mac-csv',
    notes: bad ? { skipped: bad } : {},
    title: FILE_NAME.exec(fileName.normalize('NFC'))?.[1] ?? null,
    rows: rows.filter((r) => {
      const names = systemNames(r.text)
      return !names || !known.has(names[0]!)
    }),
  }
}
