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
