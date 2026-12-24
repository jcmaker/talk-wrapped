import type { CSSProperties } from 'react'
import type { ToneId } from '../core/types.ts'

/**
 * 색의 단일 원천. DOM은 toneStyle()로 CSS 변수를 받고, canvas는 값을 직접 읽는다.
 * bg-fg는 모두 4.5:1 이상, accent는 큰 글자·도형용(3:1 이상).
 */
export const TONES: Record<ToneId, { name: string; bg: string; fg: string; accent: string; onAccent: string }> = {
  blue: { name: '파랑', bg: '#2A35F0', fg: '#FFFFFF', accent: '#FFA9DA', onAccent: '#14122B' },
  pink: { name: '분홍', bg: '#FFA9DA', fg: '#14122B', accent: '#B8001F', onAccent: '#FFFFFF' },
  red: { name: '빨강', bg: '#CC1F12', fg: '#FFFFFF', accent: '#FFC9E8', onAccent: '#14122B' },
  mint: { name: '민트', bg: '#8FE6C3', fg: '#14122B', accent: '#2A35F0', onAccent: '#FFFFFF' },
  lilac: { name: '연보라', bg: '#CBBBFF', fg: '#14122B', accent: '#B8001F', onAccent: '#FFFFFF' },
  night: { name: '밤', bg: '#14122B', fg: '#F4F0FF', accent: '#8FE6C3', onAccent: '#14122B' },
}

export function toneStyle(tone: ToneId): CSSProperties {
  const t = TONES[tone]
  return { '--bg': t.bg, '--fg': t.fg, '--accent': t.accent, '--on-accent': t.onAccent } as CSSProperties
}

/** canvas에서 쓰는 글꼴 이름. DOM의 font-display / font-sans와 같다 */
export const FONT_DISPLAY = '"Gasoek One", "Pretendard Variable", sans-serif'
export const FONT_BODY = '"Pretendard Variable", sans-serif'
