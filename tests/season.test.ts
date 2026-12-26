import { expect, test } from 'vitest'
import { buildReport } from '../src/core/aggregate/index.ts'
import { sampleChat } from '../src/core/sample.ts'
import { copyOf, SEASON_ACCENT, seasonOf } from '../src/season.ts'
import { TONES } from '../src/ui/tones.ts'

test.each([
  ['2026-11-30T23:59:59+09:00', 'usual', null, 2025],
  ['2026-12-01T00:00:00+09:00', 'yearend', 2026, 2026],
  ['2026-12-31T23:59:59+09:00', 'yearend', 2026, 2026],
  ['2027-01-01T00:00:00+09:00', 'newyear', 2026, 2026],
  ['2027-01-31T23:59:59+09:00', 'newyear', 2026, 2026],
  ['2027-02-01T00:00:00+09:00', 'usual', null, 2026],
  ['2027-12-01T00:00:00+09:00', 'yearend', 2027, 2027],
])('%s는 %s', (at, id, focus, sampleYear) => {
  const season = seasonOf(Date.parse(at))
  expect(season).toEqual({ id, focus, sampleYear })
  expect(JSON.stringify(copyOf(season))).not.toMatch(/올해|카카오|카톡|null/)
  expect(buildReport(sampleChat(sampleYear), focus)!.members).toHaveLength(7)
})

test('시즌 강조색도 대비 기준을 지킨다', () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (light: string, dark: string) => (lum(light) + 0.05) / (lum(dark) + 0.05)
  for (const accent of Object.values(SEASON_ACCENT)) {
    // 표의 작은 글자에도 쓰므로 도형 기준(3:1)이 아니라 글자 기준을 지킨다
    expect(ratio(accent, TONES.blue.bg)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(accent, TONES.blue.onAccent)).toBeGreaterThanOrEqual(4.5)
  }
})
