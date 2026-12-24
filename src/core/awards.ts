import type { AwardId } from './types.ts'

const n = (v: number) => v.toLocaleString('ko-KR')
const dur = (sec: number) => (sec < 60 ? `${Math.max(1, Math.round(sec))}초` : sec < 3600 ? `${Math.round(sec / 60)}분` : `${Math.round(sec / 360) / 10}시간`)

/** 칭호 문구. 깎아내리는 칭호는 만들지 않는다. value의 뜻은 reason이 정의한다 */
export const AWARDS: Record<AwardId, { title: string; reason: (value: number) => string }> = {
  chatter: { title: '수다왕', reason: (v) => `메시지 ${n(v)}개` },
  laugher: { title: '웃음왕', reason: (v) => `ㅋㅎ ${n(v)}번` },
  crier: { title: '감성왕', reason: (v) => `ㅠㅜ ${n(v)}방울` },
  photographer: { title: '전속 사진가', reason: (v) => `사진 ${n(v)}장` },
  director: { title: '영상 감독', reason: (v) => `동영상 ${n(v)}편` },
  emoticon: { title: '이모티콘 부자', reason: (v) => `이모티콘 ${n(v)}개` },
  curator: { title: '링크 큐레이터', reason: (v) => `링크 ${n(v)}개` },
  starter: { title: '선톡왕', reason: (v) => `침묵 깨기 ${n(v)}번` },
  replier: { title: '칼답왕', reason: (v) => `보통 ${dur(v)} 만에 답장` },
  closer: { title: '막타왕', reason: (v) => `마지막 한마디 ${n(v)}번` },
  owl: { title: '새벽 지킴이', reason: (v) => `새벽 메시지 ${n(v)}개` },
  early: { title: '아침 알람', reason: (v) => `아침 메시지 ${n(v)}개` },
  novelist: { title: '톡방 소설가', reason: (v) => `메시지당 평균 ${n(v)}자` },
  haiku: { title: '핵심만 콕', reason: (v) => `메시지당 평균 ${n(v)}자` },
  curious: { title: '질문 요정', reason: (v) => `물음표 ${n(v)}개` },
  exclaimer: { title: '리액션 장인', reason: (v) => `느낌표 ${n(v)}개` },
  regular: { title: '출석왕', reason: (v) => `${n(v)}일 출석` },
  weekender: { title: '주말의 주인공', reason: (v) => `주말 메시지 ${n(v)}개` },
  lunch: { title: '점심 메이트', reason: (v) => `점심 메시지 ${n(v)}개` },
  signature: { title: '유행어 제조기', reason: (v) => `같은 말 ${n(v)}번` },
  burst: { title: '연타 장인', reason: (v) => `최대 ${n(v)}연속 메시지` },
  presence: { title: '든든한 존재감', reason: (v) => `메시지 ${n(v)}개` },
}
export const AWARD_IDS = Object.keys(AWARDS) as AwardId[]

/** 사람이 읽는 시간 길이 */
export const formatDuration = dur
