import type { ExportFormat, MessageKind, Notes } from '../types.ts'

export interface Row {
  t: number
  name: string
  text: string
}

export interface ParsedFile {
  format: ExportFormat
  title: string | null
  rows: Row[]
  notes: Notes
}

/** 진행률을 알리는 줄 간격 */
export const STEP = 5000

/** 정규식에 끼워 쓰는 시각 조각. iOS는 U+202F·U+00A0을 섞어 쓴다 */
export const TIME =
  '(?:(?<ko>오전|오후|AM|PM)[ \\u00a0\\u202f]*)?(?<h>\\d{1,2}):(?<mi>\\d{2})(?::(?<s>\\d{2}))?(?:[ \\u00a0\\u202f]*(?<en>[AaPp][Mm]))?'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

type Groups = Record<string, string | undefined>

/** 정규식 그룹 y·m·d(·시각)를 벽시계 ms로. 없는 날짜·시각이면 null */
export function toTime(g: Groups): number | null {
  const [y, d, mi, s] = [Number(g.y), Number(g.d), Number(g.mi ?? 0), Number(g.s ?? 0)]
  const m = Number(g.m) || MONTHS.indexOf(g.m!.slice(0, 3)) + 1
  let h = Number(g.h ?? 0)
  const half = (g.ko ?? g.en)?.toUpperCase()
  if (half) {
    if (h > 12) return null
    h = (h % 12) + (half === '오후' || half === 'PM' ? 12 : 0)
  }
  if (h > 23 || mi > 59 || s > 59) return null
  const date = new Date(Date.UTC(y, m - 1, d, h, mi, s))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.getTime() : null
}

const MOVED = /^(.+)님이 (?:들어왔습니다\.(?:(?:타인|운영).*)?|나갔습니다\.)$/s
const INVITED = /^(.+)님이 (.+)님을 초대했습니다\.$/
const KICKED = /^(.+)님을 내보냈습니다\.$/

/** 입장·퇴장·초대·내보내기 문구면 등장하는 이름들(첫 번째가 주어), 아니면 null */
export function systemNames(text: string): string[] | null {
  if (text.length > 2000) return null
  const one = MOVED.exec(text) ?? KICKED.exec(text)
  if (one) return [one[1]!]
  const invited = INVITED.exec(text)
  return invited && [invited[1]!, ...invited[2]!.split('님, ')]
}

const COUNTED_PHOTO = /^(?:사진 ([1-9]\d{0,2})장|([1-9]\d{0,2}) photos)$/

// 자리표시는 메시지 전체가 정확히 맞을 때만 인정한다. 애매하면 사람이 쓴 글로 둔다.
const KINDS: [MessageKind, RegExp][] = [
  ['photo', /^(?:사진|Photo|[\w-]+\.(?:jpe?g|png|gif|webp|heic))$/],
  ['video', /^(?:동영상|Video|[\w-]+\.(?:mp4|mov|avi|m4v))$/],
  ['emoticon', /^(?:이모티콘|\(이모티콘\)(?: .*)?|Emoticons?|Emoticon\(s\)|\(Emoticons?\))$/],
  ['voice', /^(?:음성 ?메시지|Voice message)$/],
  ['file', /^(?:파일|File): ?.+\.[0-9A-Za-z]{1,10}$/],
  [
    'call',
    /^(?:그룹콜|(?:그룹 ?)?(?:보이스톡|페이스톡|그룹콜|라이브톡) (?:해요|취소|부재중|거절|응답 ?없음|시작|종료|참여|(?:통화 ?시간 )?\d{1,3}:\d{2}(?::\d{2})?))\.?$/,
  ],
  ['deleted', /^(?:삭제된 메시지입니다|메시지가 삭제되었습니다|채팅방 관리자가 메시지를 가렸습니다)\.?$/],
  ['etc', /^(?:투표|지도: .+|샵검색: .+|송금(?:봉투)?(?::? [\d,]+원)?(?:을 (?:보냈|받았)(?:어요|습니다)\.?)?)$/],
]

export function classify(raw: string): { kind: MessageKind; text: string; count: number } {
  const text = raw.trim()
  if (text.length <= 300) {
    const photos = COUNTED_PHOTO.exec(text)
    if (photos) return { kind: 'photo', text: '', count: Number(photos[1] ?? photos[2]) }
    for (const [kind, pattern] of KINDS) if (pattern.test(text)) return { kind, text: '', count: 1 }
  }
  return { kind: 'text', text: raw, count: 1 }
}
