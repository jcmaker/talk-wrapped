import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { TONES } from '../src/ui/tones.ts'

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].toSorted((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

test.each(Object.entries(TONES))('%s 톤은 대비 기준을 지킨다', (_, t) => {
  expect(ratio(t.bg, t.fg)).toBeGreaterThanOrEqual(4.5)
  expect(ratio(t.accent, t.onAccent)).toBeGreaterThanOrEqual(4.5)
  expect(ratio(t.bg, t.accent)).toBeGreaterThanOrEqual(3)
})

test('토큰을 읽지 못하는 파일의 색이 토큰과 같다', () => {
  const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').toUpperCase()
  const { blue, night } = TONES
  const css = read('src/index.css')
  for (const [name, value] of Object.entries({ BG: blue.bg, FG: blue.fg, ACCENT: blue.accent, 'ON-ACCENT': blue.onAccent, 'COLOR-INK': night.bg })) expect(css).toContain(`--${name}: ${value};`)
  for (const [name, t] of Object.entries(TONES)) expect(css).toContain(`.tone-${name} { --bg: ${t.bg}; --fg: ${t.fg}; --accent: ${t.accent}; --on-accent: ${t.onAccent}; }`.toUpperCase())
  expect(read('index.html')).toContain(`<META NAME="THEME-COLOR" CONTENT="${blue.bg}" />`)
  expect(new Set(read('public/favicon.svg').match(/#[0-9A-F]{6}/g))).toEqual(new Set([blue.bg, blue.accent]))
})
