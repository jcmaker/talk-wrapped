import type { ChatInfo, ExportFormat, ParseErrorCode } from './core/types.ts'

/**
 * 세는 것의 전부. 서버(server/counter.ts)는 이 목록에 있는 문자열만 받고 나머지는 버린다.
 * 정확한 수치·이름·방 제목·단어·파일명은 어떤 형태로도 넣지 않는다.
 */
export const EVENTS = ['visit', 'sample_start', 'analyze_done', 'analyze_fail', 'story_end', 'card_save', 'slide_save', 'link_create', 'link_open'] as const
export const FORMATS = ['mac', 'windows', 'android', 'ios'] as const
export const PEOPLE = ['people_2', 'people_3-9', 'people_10+'] as const
export const MESSAGES = ['messages_under_1000', 'messages_1000-9999', 'messages_10000-99999', 'messages_100000+'] as const
/** 분석이 끝나지 못한 까닭: 모르는 형식, 비었거나 섞인 파일, 크기·시간 초과, 예외 */
export const REASONS = ['format', 'file', 'limit', 'crash'] as const

type Plain = Exclude<(typeof EVENTS)[number], 'analyze_done' | 'analyze_fail'>
type Failed = `analyze_fail ${(typeof REASONS)[number]}`
type Analyzed = `analyze_done ${(typeof FORMATS)[number]} ${(typeof PEOPLE)[number]} ${(typeof MESSAGES)[number]}`

const FORMAT: Record<ExportFormat, (typeof FORMATS)[number]> = { 'mac-csv': 'mac', windows: 'windows', android: 'android', ios: 'ios' }

const REASON: Record<ParseErrorCode | 'crash' | 'too-slow', (typeof REASONS)[number]> = {
  'unknown-format': 'format',
  empty: 'file',
  'no-messages': 'file',
  'bad-zip': 'file',
  'mixed-files': 'file',
  'too-large': 'limit',
  'too-slow': 'limit',
  crash: 'crash',
}

export const failed = (code: keyof typeof REASON): Failed => `analyze_fail ${REASON[code]}`

/** 형식과 크기를 고정된 구간 이름으로만 바꾼다 */
export const analyzed = ({ format, users, total }: Pick<ChatInfo, 'format' | 'users' | 'total'>): Analyzed =>
  `analyze_done ${FORMAT[format]} ${PEOPLE[users < 3 ? 0 : users < 10 ? 1 : 2]} ${MESSAGES[total < 1000 ? 0 : total < 10_000 ? 1 : total < 100_000 ? 2 : 3]}`

/** 횟수 하나를 보낸다. 실패해도 다시 보내지 않고 아무것도 알리지 않는다. 추적 거부(DNT·GPC)를 켠 사람은 세지 않는다 */
export function track(event: Plain | Analyzed | Failed) {
  try {
    if (navigator.doNotTrack === '1' || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return
    navigator.sendBeacon('/e', event)
  } catch {
    // 세지 못해도 서비스는 그대로 돈다
  }
}
