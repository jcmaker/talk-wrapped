import { expect, test } from '@playwright/test'

// 작은 화면에서도 단어가 잘리지 않는지. 잘린 글자는 눈으로만 보이고 다른 테스트는 통과한다
for (const [width, height] of [[360, 640], [390, 844], [412, 915], [1280, 720]] as const)
  test(`올해의 단어가 ${width}x${height}에서 잘리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await page.getByRole('button', { name: '샘플로 체험하기' }).click()
    const story = page.getByRole('region', { name: '톡 연말결산' })
    await expect(story).toBeVisible()
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
    const list = story.locator('ol')
    await expect(list).toContainText('정상')
    await page.evaluate(() => document.fonts.ready)
    const { scroll, client, words } = await list.evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight, words: el.children.length }))
    expect(scroll).toBeLessThanOrEqual(client + 2)
    expect(words).toBeGreaterThanOrEqual(6)
  })
