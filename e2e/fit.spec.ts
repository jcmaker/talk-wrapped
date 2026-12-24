import { expect, test } from './test.ts'

// 작은 화면에서도 단어가 잘리지 않는지. 잘린 글자는 눈으로만 보이고 다른 테스트는 통과한다
for (const [width, height] of [[360, 640], [390, 844], [412, 915], [1280, 720]] as const)
  test(`올해의 단어가 ${width}x${height}에서 잘리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await page.getByRole('button', { name: '샘플로 체험하기' }).click()
    const story = page.getByRole('region', { name: 'Talk Wrapped' })
    await expect(story).toBeVisible()
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
    const list = story.locator('ol')
    await expect(list).toContainText('정상')
    await page.evaluate(() => document.fonts.load('100px "Gasoek Full"', document.querySelector('ol')!.textContent))
    // 글자가 찍히는 동안에는 크기가 다르다
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a instanceof CSSAnimation).map((a) => a.finished)))
    // scrollHeight에는 화면에 안 보이는 sr-only 글자도 들어가므로 단어 상자를 직접 잰다
    const { over, words } = await list.evaluate((el) => {
      const items = [...el.children].map((li) => li.getBoundingClientRect())
      const box = el.getBoundingClientRect()
      return { over: Math.max(...items.map((r) => Math.max(r.bottom - box.bottom, r.right - box.right))), words: items.length }
    })
    expect(over).toBeLessThanOrEqual(1)
    expect(words).toBeGreaterThanOrEqual(6)
  })
