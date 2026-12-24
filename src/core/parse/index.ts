import { unzipSync } from 'fflate'
import { cleanLine, cleanText, NO_NAME } from '../text.ts'
import type { Message, NoteId, Notes, OnProgress, ParsedChat, RawFile } from '../types.ts'
import { ParseError } from '../types.ts'
import { classify } from './common.ts'
import type { ParsedFile, Row } from './common.ts'
import { CSV_HEADER, parseCsv } from './csv.ts'
import { parseTxt } from './txt.ts'

/** 읽을 글자 파일의 크기 합 상한. zip은 풀린 크기로 센다 */
const MAX_BYTES = 300 * 1024 * 1024

/** 내보내기 파일(들)을 하나의 대화로 읽는다. 여러 개면 같은 방의 분할 파일로 보고 합친다. 실패는 ParseError */
export function parseFiles(files: RawFile[], onProgress?: OnProgress): ParsedChat {
  let size = 0
  const add = (bytes: number) => {
    size += bytes
    if (size > MAX_BYTES) throw new ParseError('too-large')
  }
  const parts = files.flatMap((file, i) => {
    const progress: OnProgress = (r) => onProgress?.((i + r) / files.length)
    if (isZip(file.bytes)) return parseZip(file.bytes, add, progress)
    add(file.bytes.length)
    return [parseFile(file, progress)]
  })
  if (!parts.length) throw new ParseError('empty')

  const filled = parts.filter((p) => p.rows.length)
  if (!filled.length) throw new ParseError('no-messages')
  const main = biggest(filled)
  // 형식마다 초 단위와 이름 표기가 달라 겹친 메시지를 가려낼 수 없다. 두 배로 세느니 거절한다
  if (filled.some((p) => p.format !== main.format || (p.title && main.title && p.title !== main.title))) throw new ParseError('mixed-files')

  const index = new Map<string, number>()
  const notes: Notes = {}
  for (const p of parts) for (const [id, n] of Object.entries(p.notes) as [NoteId, number][]) notes[id] = (notes[id] ?? 0) + n
  const { rows, repeats } = merge(filled)
  if (repeats) notes.repeats = repeats
  // 원래 글자로 다 나누고 합친 다음에 정리한다. 사람은 정리하기 전의 이름으로 가른다
  const messages = rows.map(({ t, name, text }): Message => {
    let user = index.get(name)
    if (user === undefined) index.set(name, (user = index.size))
    return { t, user, ...classify(cleanText(text)) }
  })
  onProgress?.(1)
  return { format: main.format, title: (main.title && cleanLine(main.title, 100)) || null, users: [...index.keys()].map((name) => cleanLine(name, 100) || NO_NAME), messages, notes }
}

const biggest = (parts: ParsedFile[]) => parts.reduce((a, b) => (b.rows.length > a.rows.length ? b : a))

const keyOf = (r: Row) => `${r.t}\n${r.name}\n${r.text}`

/**
 * 시간순으로 합친다. 내보내기는 시간순이므로, 뒤 파일이 앞 파일의 끝보다 **먼저** 시작할 때만 두 파일이 정말 겹친 것이다.
 * 그 구간은 두 파일이 모두 담고 있으니 같은 메시지를 "한 파일 안에서 가장 많이 나온 횟수"만큼만 남긴다.
 * 같은 분에 맞닿기만 했으면 이어진 것인지 겹친 것인지 알 수 없다. 지우지 않고 개수를 알린다.
 */
function merge(parts: ParsedFile[]): { rows: Row[]; repeats: number } {
  const sorted = parts.map((p) => p.rows.toSorted((a, b) => a.t - b.t)).toSorted((a, b) => a[0]!.t - b[0]!.t || b.length - a.length)
  const out: Row[] = []
  const have = new Map<string, number>() // 지금까지 남긴 메시지의 횟수. 뒤 파일과 겹칠 수 있는 구간만 적는다
  let end = -Infinity
  let repeats = 0
  for (const [i, rows] of sorted.entries()) {
    const next = sorted[i + 1]?.[0]!.t ?? Infinity
    const overlaps = rows[0]!.t < end
    const seen = new Map<string, number>()
    for (const r of rows) {
      if (r.t > end && r.t < next) {
        out.push(r) // 이 파일에만 있을 수 있는 구간
        continue
      }
      const key = keyOf(r)
      const nth = (seen.get(key) ?? 0) + 1
      seen.set(key, nth)
      const known = nth <= (have.get(key) ?? 0)
      if (known && !overlaps) repeats++
      if (!known || !overlaps) out.push(r)
    }
    for (const [key, n] of seen) have.set(key, overlaps ? Math.max(n, have.get(key) ?? 0) : n + (have.get(key) ?? 0))
    end = Math.max(end, rows.at(-1)!.t)
  }
  return { rows: out.toSorted((a, b) => a.t - b.t), repeats }
}

const isZip = (b: Uint8Array) => b[0] === 0x50 && b[1] === 0x4b && ((b[2] === 3 && b[3] === 4) || (b[2] === 5 && b[3] === 6))

function parseZip(bytes: Uint8Array, add: (bytes: number) => void, onProgress: OnProgress): ParsedFile[] {
  let entries: [string, Uint8Array][]
  try {
    entries = Object.entries(
      unzipSync(bytes, {
        filenameDecoder: decode,
        filter: ({ name, size, originalSize }) => {
          if (!/\.(?:txt|csv)$/i.test(name) || /(?:^|\/)(?:__MACOSX\/|\._)/.test(name)) return false
          add(Math.max(size, originalSize))
          return true
        },
      }),
    )
  } catch (e) {
    throw e instanceof ParseError ? e : new ParseError('bad-zip')
  }
  const parts = entries.flatMap(([path, bytes], i) => {
    try {
      const name = path.slice(path.lastIndexOf('/') + 1)
      return [parseFile({ name, bytes }, (r) => onProgress((i + r) / entries.length))]
    } catch (e) {
      if (e instanceof ParseError) return [] // 대화 속 첨부 파일
      throw e
    }
  })
  if (!parts.length) throw new ParseError('bad-zip')
  // 첨부로 오간 "다른 방 내보내기"가 섞이지 않게 가장 큰 대화와 같은 방만 남긴다
  const main = biggest(parts)
  return parts.filter((p) => p.format === main.format && (p.title === main.title || !p.title || !main.title))
}

function parseFile({ name, bytes }: RawFile, onProgress: OnProgress): ParsedFile {
  const text = decode(bytes)
  if (!text.trim()) throw new ParseError('empty')
  return CSV_HEADER.test(text) ? parseCsv(text, name, onProgress) : parseTxt(text, onProgress)
}

function decode(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b)
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b)
  if (b[0] !== 0xef || b[1] !== 0xbb || b[2] !== 0xbf) {
    for (const encoding of ['utf-8', 'euc-kr']) {
      try {
        return new TextDecoder(encoding, { fatal: true }).decode(b)
      } catch {
        // 다음 인코딩
      }
    }
  }
  return new TextDecoder().decode(b) // 몇 바이트만 깨진 UTF-8
}
