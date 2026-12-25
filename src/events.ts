import type { ChatInfo, ExportFormat, ParseErrorCode } from './core/types.ts'

/**
 * 세는 것의 전부. 서버(server/counter.ts)는 이 목록에 있는 문자열만 받고 나머지는 버린다.
 * 정확한 수치·이름·방 제목·단어·파일명은 어떤 형태로도 넣지 않는다.
 */
export const EVENTS = ['visit', 'sample_start', 'analyze_done', 'analyze_fail', 'story_end', 'card_save', 'slide_save', 'link_create', 'link_open', 'guide_open', 'pick_cancel'] as const
/** 첫 화면에 어디서 왔는지. 가르는 법은 src/visit.ts. 앞 페이지의 주소나 User-Agent는 보내지 않는다 */
export const SOURCES = ['from_direct', 'from_messenger', 'from_messenger_pc', 'from_instagram', 'from_threads', 'from_search', 'from_blog', 'from_geeknews', 'from_disquiet', 'from_github', 'from_other'] as const
/** 분석 완료에 붙는 유입 경로. from_none은 유입 구간이 없는 방문(공유 링크로 들어옴, 사이트 안 이동, 다시 엶)에서 분석한 것 */
export const ORIGINS = [...SOURCES, 'from_none'] as const
/** 첫 화면을 연 기기와 파일 선택을 취소한 기기 */
export const DEVICES = ['device_android', 'device_iphone', 'device_pc', 'device_other'] as const
/** 끝까지 본 스토리가 올린 파일의 것인지, 샘플인지, 공유 링크로 받은 것인지 */
export const ENDS = ['file', 'sample', 'link'] as const
export const FORMATS = ['mac', 'windows', 'android', 'ios'] as const
export const PEOPLE = ['people_2', 'people_3-9', 'people_10+'] as const
export const MESSAGES = ['messages_under_1000', 'messages_1000-9999', 'messages_10000-99999', 'messages_100000+'] as const
/** 분석이 끝나지 못한 까닭: 모르는 형식, 비었거나 섞인 파일, 크기·시간 초과, 예외 */
export const REASONS = ['format', 'file', 'limit', 'crash'] as const

type Plain = Exclude<(typeof EVENTS)[number], 'analyze_done' | 'analyze_fail' | 'pick_cancel' | 'story_end'>
export type Visit = 'visit' | `visit ${(typeof SOURCES)[number]} ${(typeof DEVICES)[number]}`
export type Cancelled = `pick_cancel ${(typeof DEVICES)[number]}`
type Ended = `story_end ${(typeof ENDS)[number]}`
type Failed = `analyze_fail ${(typeof REASONS)[number]}`
type Analyzed = `analyze_done ${(typeof FORMATS)[number]} ${(typeof PEOPLE)[number]} ${(typeof MESSAGES)[number]} ${(typeof ORIGINS)[number]}`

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

/** 형식과 크기를 고정된 구간 이름으로만 바꾸고, 이 페이지를 어디서 열었는지 붙인다 */
export const analyzed = ({ format, users, total }: Pick<ChatInfo, 'format' | 'users' | 'total'>, from: (typeof ORIGINS)[number]): Analyzed =>
  `analyze_done ${FORMAT[format]} ${PEOPLE[users < 3 ? 0 : users < 10 ? 1 : 2]} ${MESSAGES[total < 1000 ? 0 : total < 10_000 ? 1 : total < 100_000 ? 2 : 3]} ${from}`

/** 횟수 하나를 보낸다. 실패해도 다시 보내지 않고 아무것도 알리지 않는다. 추적 거부(DNT·GPC)를 켠 사람은 세지 않는다 */
export function track(event: Plain | Visit | Cancelled | Ended | Analyzed | Failed) {
  try {
    if (navigator.doNotTrack === '1' || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return
    navigator.sendBeacon('/e', event)
  } catch {
    // 세지 못해도 서비스는 그대로 돈다
  }
}
