/**
 * 모듈 경계 계약. 파서 → 집계 → (공유 링크) → 슬라이드/카드가 모두 이 타입만 보고 만난다.
 * 시각은 "내보내기 파일에 적힌 벽시계 시각"을 UTC로 간주한 epoch ms다. 기기 시간대에 흔들리지 않는다.
 * 따라서 읽을 때는 반드시 getUTC*()를 쓴다.
 */

// ── 파서 출력 ────────────────────────────────────────────────
export type ExportFormat = 'mac-csv' | 'windows' | 'android' | 'ios'

export type MessageKind =
  | 'text'
  | 'photo'
  | 'video'
  | 'emoticon'
  | 'voice'
  | 'file'
  | 'call'
  /** 삭제·가려진 메시지. 메시지 수에 세지 않는다 */
  | 'deleted'
  /** 투표·송금·지도·샵검색 등 텍스트가 아닌 나머지 */
  | 'etc'

export interface Message {
  /** 벽시계 시각(UTC로 간주한 ms) */
  t: number
  /** ParsedChat.users 인덱스 */
  user: number
  kind: MessageKind
  /** kind가 'text'일 때만 원문. 그 외에는 '' */
  text: string
  /** 첨부 개수("사진 6장" → 6). 그 외 1 */
  count: number
}

/** 파일만으로 확정할 수 없어 짐작했거나 빼고 센 것. 조용히 넘기지 않고 결산 전에 알린다 */
export type NoteId =
  | 'skipped' // 손상되어 읽지 못한 줄
  | 'names' // 이름과 본문의 경계를 짐작한 메시지
  | 'dates' // 본문인지 구조인지 모를 날짜·메시지 꼴의 줄
  | 'repeats' // 분할 파일이 맞닿은 자리에서 중복인지 알 수 없어 모두 센 메시지
/** 0인 항목은 넣지 않는다 */
export type Notes = Partial<Record<NoteId, number>>

export interface ParsedChat {
  format: ExportFormat
  /** 톡방 이름. 파일에 없으면 null */
  title: string | null
  users: string[]
  /** 시간순. 시스템 메시지(입장·퇴장·초대)는 들어 있지 않다 */
  messages: Message[]
  notes?: Notes
}

export interface RawFile {
  name: string
  bytes: Uint8Array
}

export type ParseErrorCode =
  | 'empty' // 빈 파일
  | 'unknown-format' // 내보내기 파일로 보이지 않음
  | 'no-messages' // 형식은 맞지만 사람이 보낸 메시지가 없음
  | 'bad-zip' // zip이 깨졌거나 안에 대화 파일이 없음
  | 'mixed-files' // 서로 다른 방이나 다른 기기의 파일을 함께 골랐음
  | 'too-large' // 처리 한도 초과

/** 분석 한 단계(읽기, 집계)가 이보다 오래 걸리면 멈춘 것으로 본다. 한도인 300MB를 느린 휴대폰에서 읽는 시간보다 넉넉하다 */
export const TIME_LIMIT = 90_000

export class ParseError extends Error {
  constructor(public readonly code: ParseErrorCode) {
    super(code)
    this.name = 'ParseError'
  }
}

// ── 집계 결과 (= 공유 링크 payload의 원천) ─────────────────────
export type AwardId =
  | 'chatter' | 'laugher' | 'crier' | 'photographer' | 'director' | 'emoticon' | 'curator'
  | 'starter' | 'replier' | 'closer' | 'owl' | 'early' | 'novelist' | 'haiku' | 'curious'
  | 'exclaimer' | 'regular' | 'weekender' | 'lunch' | 'signature' | 'burst' | 'presence'

export interface Award {
  id: AwardId
  /** 칭호 근거 숫자. 의미는 AWARDS[id].reason 참고 */
  value: number
}

export interface WordCount {
  text: string
  count: number
}

export interface Member {
  name: string
  messages: number
  /** 한 번이라도 말한 날 수 */
  days: number
  laughs: number // ㅋ·ㅎ 글자 수
  cries: number // ㅠ·ㅜ 글자 수
  photos: number
  videos: number
  emoticons: number
  links: number
  night: number // 0~5시(05:00 미만) 메시지 수
  early: number // 5~9시(09:00 미만) 메시지 수
  starts: number // 긴 침묵을 깬 횟수
  closes: number // 긴 침묵 직전 마지막 메시지 횟수
  /** 응답 시간 중앙값(초). 표본이 부족하면 null */
  replySec: number | null
  /** 이 사람이 유독 많이 쓰는 말. 없으면 null */
  word: WordCount | null
  award: Award
}

/** 'YYYY-MM-DD' */
export type DateStr = string

export interface Report {
  /** 톡방 이름. 모르면 '' */
  title: string
  /** 이름 가리기가 적용된 리포트인지 */
  anonymous: boolean
  /** 연도 결산이면 그 해, 전체 기간이면 null */
  year: number | null
  /** 실제 첫/마지막 메시지 날짜 */
  from: DateStr
  to: DateStr
  totals: {
    messages: number
    /** 기간 안에 말한 사람 수. members보다 클 수 있다(링크에서 잘린 경우) */
    members: number
    /** 대화가 있었던 날 수 */
    days: number
    photos: number
    videos: number
    emoticons: number
    links: number
    laughs: number
    cries: number
  }
  /** 메시지 수 내림차순. 1명 이상 */
  members: Member[]
  peak: { date: DateStr; messages: number }
  /** from부터 to까지 하루 한 칸, 0(없음)~4(가장 뜨거움). 기간이 366일을 넘으면 [] */
  heat: number[]
  /** from의 달부터 to의 달까지 월별 메시지 수(최대 240칸) */
  months: number[]
  /** 24칸 */
  hours: number[]
  /** 7칸, 월요일부터 */
  weekdays: number[]
  /** 상위 단어(최대 10) */
  words: WordCount[]
  /** 가장 긴 ㅋㅋㅋ. members 인덱스 */
  longestLaugh: { member: number; length: number } | null
  records: {
    /** 최장 연속 대화 일수 */
    streak: { from: DateStr; to: DateStr; days: number }
    /** 가장 긴 침묵. 메시지가 1개면 null */
    silence: { from: DateStr; to: DateStr; hours: number } | null
    /** 가장 긴 텍스트 메시지. quote는 원문 앞부분이며 링크에는 절대 담지 않는다(null) */
    longest: { member: number; length: number; quote: string | null } | null
  }
  /** 가장 많이 주고받은 조합, 내림차순 최대 3. a < b, members 인덱스 */
  pairs: { a: number; b: number; count: number }[]
}

/** 이번 결산의 해. 기기 날짜를 따르지 않는다. 바꿀 때는 샘플(sample.ts)의 해도 함께 옮긴다. ADR 0025 */
export const THIS_YEAR = 2026
/** 그림과 링크는 해가 바뀐 뒤에도 남으므로 "올해"라고 쓰지 않는다 */
export const yearWord = (year: number | null) => (year === null ? '그동안' : `${year}년`)

/** 메시지가 이보다 적은 해는 "전체 기간으로 볼까요?"를 권한다 */
export const FEW_MESSAGES = 30

// ── Worker 프로토콜 ──────────────────────────────────────────
export interface ChatInfo {
  title: string | null
  format: ExportFormat
  total: number
  users: number
  /** 최신 연도부터 */
  years: { year: number; count: number }[]
  notes: Notes
}

export type WorkerRequest =
  | { type: 'load'; files: File[] }
  | { type: 'report'; year: number | null }

export type WorkerResponse =
  | { type: 'progress'; phase: 'read' | 'parse' | 'count'; ratio: number }
  | { type: 'ready'; info: ChatInfo }
  | { type: 'report'; report: Report }
  | { type: 'error'; code: ParseErrorCode | 'crash' }

/** 0~1 */
export type OnProgress = (ratio: number) => void

// ── 슬라이드 ────────────────────────────────────────────────
export type ToneId = 'blue' | 'pink' | 'red' | 'mint' | 'lilac' | 'night'

export type SlideId =
  | 'opening' | 'chatter' | 'peak' | 'clock' | 'words' | 'signature' | 'laugh'
  | 'media' | 'dynamics' | 'records' | 'longest' | 'chemistry' | 'awards'

export interface BarRow {
  label: string
  value: number
  /** 화면에 찍을 값("1,204개 · 38%") */
  display: string
}

export type Visual =
  | { type: 'none' }
  | { type: 'bars'; rows: BarRow[] }
  | { type: 'calendar'; from: DateStr; heat: number[]; peak: DateStr }
  | { type: 'columns'; bars: { label: string; value: number }[]; highlight: number }
  | { type: 'clock'; hours: number[]; weekdays: number[] }
  | { type: 'words'; words: WordCount[] }
  | { type: 'roles'; rows: { role: string; name: string; detail: string }[] }
  | { type: 'laugh'; length: number }
  | { type: 'pair'; a: string; b: string; count: number }
  | { type: 'quote'; text: string }
  | { type: 'awards'; rows: { name: string; title: string; reason: string }[]; more: number }

/** 한 장에 하나의 발견. 화면(DOM)과 이미지(canvas)가 같은 모델을 그린다 */
export interface Slide {
  id: SlideId
  tone: ToneId
  /** 작은 머리표("제3장 · 가장 불탄 날") */
  kicker: string
  /** 큰 제목. 줄바꿈은 \n */
  title: string
  /** 큰 숫자 하나. 없을 수 있다 */
  hero: { value: number; unit: string } | null
  /** 한두 문장 */
  body: string
  visual: Visual
}
