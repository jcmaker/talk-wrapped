import { readFileSync } from 'node:fs'
import { expect, test } from './test.ts'

const link = readFileSync('tests/fixtures/link-2026.txt', 'utf8').trim()
/** 2026년 내내와 2027년 첫날에 걸친 지어낸 대화 */
const csv = `Date,User,Message\n${Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10))
  .flatMap((d) => [`${d} 10:00:00,"가람","떡볶이 먹자"`, `${d} 10:01:00,"나래","떡볶이 좋지"`, `${d} 10:02:00,"다온","도서관 가는 중"`])
  .join('\n')}\n`

for (const today of ['2027-01-01', '2027-01-15', '2027-03-01'])
  test(`기기 날짜가 ${today}여도 2026년 결산으로 보인다`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(`${today}T12:00:00+09:00`))
    const story = page.getByRole('region', { name: 'Talk Wrapped' })
    const opens2026 = async () => {
      await expect(story).toContainText('2026년 결산')
      await page.keyboard.press('ArrowRight')
      await expect(story).toContainText('2026년의 수다왕')
      await expect(story).not.toContainText('올해')
    }

    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('2026년 우리')
    await expect(page.locator('body')).not.toContainText('올해')
    await page.getByRole('button', { name: '샘플로 체험하기' }).click()
    await opens2026()

    await page.goto('/')
    await page.locator('input[type=file]').first().setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
    const year = page.getByRole('button', { name: /^2026/ })
    await expect(year).toHaveClass(/bg-accent/)
    await expect(page.getByRole('button', { name: /^2027/ })).not.toHaveClass(/bg-accent/)
    await year.click()
    await opens2026()

    await page.goto('about:blank')
    await page.goto(`/${link}`)
    await expect(story).toContainText('공유받은 결산')
    await opens2026()
  })
