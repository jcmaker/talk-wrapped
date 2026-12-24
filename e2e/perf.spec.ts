import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'

declare global {
  interface Window { gaps: number[]; progress: Set<number> }
}

test('10만 메시지를 메인 스레드를 막지 않고 처리한다', async ({ page }, info) => {
  test.setTimeout(60_000)
  const big = info.outputPath('big.txt')
  execFileSync('node', ['scripts/make-big.mjs', '100000', big])
  await page.goto('/')
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    window.gaps = []
    window.progress = new Set()
    let last = performance.now()
    const tick = () => {
      const now = performance.now()
      window.gaps.push(now - last)
      last = now
      const bar = document.querySelector('progress')
      if (bar) window.progress.add(bar.value)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  const start = Date.now()
  await page.locator('input[type=file]').first().setInputFiles(big)
  await expect(page.getByRole('region', { name: 'Talk Wrapped' })).toBeVisible({ timeout: 30_000 })
  const total = Date.now() - start
  const { gap, steps } = await page.evaluate(() => ({ gap: Math.round(Math.max(...window.gaps)), steps: window.progress.size }))
  console.log(`[${info.project.name}] 10만 메시지: 업로드→첫 장 ${total}ms, 가장 긴 프레임 간격 ${gap}ms, 진행률 단계 ${steps}`)
  expect(total).toBeLessThan(10_000)
  expect(gap).toBeLessThan(300)
  expect(steps).toBeGreaterThanOrEqual(3)
})
