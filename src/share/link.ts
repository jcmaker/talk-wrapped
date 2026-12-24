import type { Report } from '../core/types.ts'

export type ShareErrorCode =
  | 'link-broken' // 잘렸거나 손상·조작됨
  | 'link-version' // 이 앱이 모르는 버전

/** 현재 주소에 `#r=...`를 붙인 공유 링크. 원문(quote)은 절대 담지 않는다 */
export function makeShareLink(_report: Report, _origin: string): string {
  throw new Error('stub')
}

/** location.hash를 읽는다. 공유 링크가 아니면 null */
export function readShareLink(_hash: string): { report: Report } | { error: ShareErrorCode } | null {
  return null
}
