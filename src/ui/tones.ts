import type { CSSProperties } from 'react'
import type { ToneId } from '../core/types.ts'
import { LOOKS, setActive, type SeasonId } from '../season.ts'

/**
 * 색의 단일 원천. DOM은 toneStyle()로 CSS 변수를 받고, canvas는 값을 직접 읽는다.
 * CSS 기본값(src/index.css), theme-color(index.html), favicon.svg는 여기 값을 베껴 쓴다. tests/tones.test.ts가 어긋나면 알려 준다.
 * bg-fg는 모두 4.5:1 이상, accent는 큰 글자·도형용(3:1 이상).
 */
export const TONES: Record<ToneId, { name: string; bg: string; fg: string; accent: string; onAccent: string }> = {
  blue: { name: '파랑', bg: '#3141A4', fg: '#F3EDE1', accent: '#EFAFC6', onAccent: '#16172B' },
  pink: { name: '분홍', bg: '#EBA7BF', fg: '#16172B', accent: '#900E26', onAccent: '#F3EDE1' },
  red: { name: '빨강', bg: '#A63129', fg: '#F3EDE1', accent: '#EFAFC6', onAccent: '#16172B' },
  mint: { name: '민트', bg: '#95D2B6', fg: '#16172B', accent: '#3141A4', onAccent: '#F3EDE1' },
  lilac: { name: '연보라', bg: '#A796DE', fg: '#16172B', accent: '#900E26', onAccent: '#F3EDE1' },
  night: { name: '밤', bg: '#16172B', fg: '#F3EDE1', accent: '#95D2B6', onAccent: '#16172B' },
}

/** 시즌 층을 얹는다. 앱이 뜰 때 한 번 부른다. 화면과 저장하는 그림이 같은 값을 쓴다 */
export function applySeason(id: SeasonId) {
  setActive(id)
  const look = LOOKS[id]
  if (!look) return
  const { main, strip } = look
  TONES.blue = main
  const root = document.documentElement
  root.classList.add('season', look.winter ? 'winter' : 'newyear')
  for (const [name, plate] of Object.entries({ main, strip }))
    for (const key of ['bg', 'fg', 'accent', 'onAccent'] as const) root.style.setProperty(`--${name}-${key}`, plate[key])
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', main.bg)
}

export function toneStyle(tone: ToneId): CSSProperties {
  const t = TONES[tone]
  return { '--bg': t.bg, '--fg': t.fg, '--accent': t.accent, '--on-accent': t.onAccent } as CSSProperties
}

/** canvas에서 쓰는 글꼴 이름. DOM의 font-display / font-sans와 같다 */
/** canvas는 대화에서 나온 글자를 그리므로 통짜 글꼴만 쓴다(src/fonts.ts) */
export const FONT_DISPLAY = '"Gasoek Full", "Pretendard Full", sans-serif'
export const FONT_BODY = '"Pretendard Full", sans-serif'
