import type { ChatInfo, OnProgress, ParsedChat, Report } from '../types.ts'

export function chatInfo(_chat: ParsedChat): ChatInfo {
  throw new Error('stub')
}

/** year가 null이면 전체 기간. 해당 기간에 메시지가 없으면 null */
export function buildReport(_chat: ParsedChat, _year: number | null, _onProgress?: OnProgress): Report | null {
  throw new Error('stub')
}
