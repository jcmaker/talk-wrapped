import type { OnProgress } from '../types.ts'
import { ParseError } from '../types.ts'
import { STEP, TIME, systemNames, toTime } from './common.ts'
import type { ParsedFile, Row } from './common.ts'

export const CSV_HEADER = /^Date,User,Message\r?(?:\n|$)/
const DATE = new RegExp(`^(?<y>\\d{4})(?:-|\\. ?)(?<m>\\d{1,2})(?:-|\\. ?)(?<d>\\d{1,2})\\.?[ \\u00a0\\u202f]${TIME}$`)
const FILE_NAME = /^KakaoTalk_Chat_(.+)_\d{4}(?:-\d{2}){5}/

export function parseCsv(text: string, fileName: string, onProgress: OnProgress): ParsedFile {
  const rows: Row[] = []
  let bad = 0
  let pos = text.indexOf('\n') + 1 || text.length

  /** 칸 하나를 읽고 pos를 구분자 위로 옮긴다 */
  const field = (last: boolean): string => {
    const from = pos
    if (text[pos] !== '"') {
      const eol = text.indexOf('\n', from)
      pos = eol < 0 ? text.length : eol
      if (!last) {
        // 줄 안에서만 쉼표를 찾는다
        const comma = text.slice(from, pos).indexOf(',')
        if (comma >= 0) pos = from + comma
      }
      return text.slice(from, pos)
    }
    let end = from + 1
    let escaped = false
    for (;;) {
      end = text.indexOf('"', end)
      if (end < 0) end = text.length // 잘린 파일
      if (text[end + 1] !== '"') break
      escaped = true
      end += 2
    }
    pos = end + 1
    const value = text.slice(from + 1, end)
    return escaped ? value.replaceAll('""', '"') : value
  }

  for (let n = 1; pos < text.length; n++) {
    const date = field(false)
    if (text[pos] === ',') pos++
    const name = field(false)
    if (text[pos] === ',') pos++
    const body = field(true)
    const eol = text.indexOf('\n', pos)
    pos = eol < 0 ? text.length : eol + 1
    if (n % STEP === 0) onProgress(pos / text.length)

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
    title: FILE_NAME.exec(fileName.normalize('NFC'))?.[1] ?? null,
    rows: rows.filter((r) => {
      const names = systemNames(r.text)
      return !names || !known.has(names[0]!)
    }),
  }
}
