import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { buildReport } from '../src/core/aggregate/index.ts'
import { sampleChat } from '../src/core/sample.ts'
import { ART } from '../src/ui/art.ts'
import { copyOf, LOOKS, seasonOf } from '../src/season.ts'

test.each([
  ['2026-11-30T23:59:59+09:00', 'usual', null, 2025],
  ['2026-12-01T00:00:00+09:00', 'christmas', 2026, 2026],
  ['2026-12-25T23:59:59+09:00', 'christmas', 2026, 2026],
  ['2026-12-26T00:00:00+09:00', 'yearend', 2026, 2026],
  ['2026-12-31T23:59:59+09:00', 'yearend', 2026, 2026],
  ['2027-01-01T00:00:00+09:00', 'newyear', 2026, 2026],
  ['2027-01-31T23:59:59+09:00', 'newyear', 2026, 2026],
  ['2027-02-01T00:00:00+09:00', 'usual', null, 2026],
  ['2027-12-01T00:00:00+09:00', 'christmas', 2027, 2027],
])('%s는 %s', (at, id, focus, sampleYear) => {
  const season = seasonOf(Date.parse(at))
  expect(season).toEqual({ id, focus, sampleYear })
  expect(JSON.stringify(copyOf(season))).not.toMatch(/올해|카카오|카톡|null/)
  expect(buildReport(sampleChat(sampleYear), focus)!.members).toHaveLength(7)
})

test('시즌 색도 대비 기준을 지킨다', () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a: string, b: string) => {
    const [hi, lo] = [lum(a), lum(b)].toSorted((x, y) => y - x) as [number, number]
    return (hi + 0.05) / (lo + 0.05)
  }
  for (const { main, strip } of Object.values(LOOKS).filter((look) => look !== null))
    for (const plate of [main, strip]) {
      expect(ratio(plate.bg, plate.fg)).toBeGreaterThanOrEqual(4.5)
      expect(ratio(plate.accent, plate.onAccent)).toBeGreaterThanOrEqual(4.5)
      expect(ratio(plate.accent, plate.bg)).toBeGreaterThanOrEqual(4.5) // 작은 표의 글자에도 쓴다
    }
})

test('26일부터는 색과 눈은 두고 인사, 도장, 나무만 바꾼다', () => {
  const { christmas, yearend } = LOOKS
  expect(christmas).toMatchObject({ tag: '메리 크리스마스', stamp: ['메리', '성탄'], winter: true, trees: true })
  expect(yearend).toEqual({ ...christmas, tag: '연말 마감', stamp: ['결산', '완료'], trees: false })
  expect(JSON.stringify(ART.yearendScene)).not.toMatch(/tree/i)
})

test('검색용 제목과 공유 미리보기는 시기를 타지 않는다', () => {
  const html = readFileSync('index.html', 'utf8')
  const head = html.slice(0, html.indexOf('</head>'))
  expect(head).toContain('<title>Talk Wrapped — 우리 톡방 결산</title>')
  expect(head).not.toMatch(/올해|지난해|연말|새해|크리스마스|New Year|20\d\d/)
})
