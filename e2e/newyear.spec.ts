import { AxeBuilder } from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import { expect, test } from './test.ts'

const link = readFileSync('tests/fixtures/link-2026.txt', 'utf8').trim()
/** 2026년 내내와 2027년 첫날에 걸친 지어낸 대화 */
const csv = `Date,User,Message\n${Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10))
  .flatMap((d) => [`${d} 10:00:00,"가람","떡볶이 먹자"`, `${d} 10:01:00,"나래","떡볶이 좋지"`, `${d} 10:02:00,"다온","도서관 가는 중"`])
  .join('\n')}\n`

/** 결산 내용은 언제나 다루는 해를 따르고, 첫 화면과 먼저 권하는 기간만 시기를 따른다(docs/adr/0025, 0026) */
const DAYS = [
  { today: '2026-12-10', lead: '2026년 우리', tag: '메리 크리스마스', stamp: '메리\n성탄', bg: 'rgb(30, 77, 59)', focus: 2026 },
  { today: '2026-12-26', lead: '2026년 우리', tag: '연말 마감', stamp: '결산\n완료', bg: 'rgb(30, 77, 59)', focus: 2026 },
  { today: '2026-12-31', lead: '2026년 우리', tag: '연말 마감', stamp: '결산\n완료', bg: 'rgb(30, 77, 59)', focus: 2026 },
  { today: '2027-01-01', lead: '지난해 우리', tag: 'Happy New Year', stamp: '근하\n신년', bg: 'rgb(122, 35, 56)', focus: 2026 },
  { today: '2027-01-15', lead: '지난해 우리', tag: 'Happy New Year', stamp: '근하\n신년', bg: 'rgb(122, 35, 56)', focus: 2026 },
  { today: '2027-03-01', lead: '우리 톡방 수다왕은', tag: '', stamp: '결산\n완료', bg: 'rgb(49, 65, 164)', focus: null },
]
for (const { today, lead, tag, stamp, bg, focus } of DAYS)
  test(`기기 날짜가 ${today}여도 2026년 결산으로 보이고, 겉모습은 시기를 따른다`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.setFixedTime(new Date(`${today}T12:00:00+09:00`))
    const story = page.getByRole('region', { name: 'Talk Wrapped' })
    const axe = async () => expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])
    const opens2026 = async () => {
      await expect(story).toContainText('2026년 결산')
      await page.keyboard.press('ArrowRight')
      await expect(story).toContainText('2026년의 수다왕')
      await expect(story).not.toContainText('올해')
    }

    await page.goto('/')
    await expect(page).toHaveTitle('Talk Wrapped — 우리 톡방 결산')
    const heading = page.getByRole('heading', { level: 1 })
    await expect(heading).toContainText(lead)
    await expect(heading).toContainText(tag)
    await expect(page.locator('main section').first()).toHaveCSS('background-color', bg)
    await expect(page.locator('body')).not.toContainText('올해')
    // 도장이 가장 큰 첫 순간으로 되돌려 놓고 잰다
    const over = await page.evaluate(() => {
      const stamps = document.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'stamp')
      for (const a of stamps) {
        a.pause()
        a.currentTime = 0
      }
      const width = document.documentElement.scrollWidth - innerWidth
      for (const a of stamps) a.finish()
      return { stamps: stamps.length, width }
    })
    expect(over).toEqual({ stamps: 1, width: 0 })
    // 움직임 줄이기를 켜면 눈과 색종이가 멈춘다
    await expect(page.locator('.season-fall')).toHaveCount(focus ? 1 : 0)
    if (focus) await expect(page.locator('.season-fall')).toHaveCSS('animation-name', 'none')
    await axe()
    await page.getByRole('button', { name: '샘플로 체험하기' }).click()
    await expect(story.getByText(stamp)).toBeVisible()
    await expect(story).toContainText(focus ? '2026년 결산' : '전체 기간 결산')
    await axe()

    await page.goto('/')
    await page.locator('input[type=file]').first().setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
    const year = page.getByRole('button', { name: /^2026/ })
    const strong = focus ? year : page.getByRole('button', { name: /^전체 기간/ })
    await expect(strong).toHaveClass(/bg-accent/)
    await expect(page.locator('main li button.bg-accent')).toHaveCount(1)
    await axe()
    await year.click()
    await opens2026()

    await page.goto('about:blank')
    await page.goto(`/${link}`)
    await expect(story).toContainText('공유받은 결산')
    await opens2026()
    expect(errors).toEqual([])
  })
