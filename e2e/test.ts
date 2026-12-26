import { test as base } from '@playwright/test'

export { expect, type Page } from '@playwright/test'

/** 프로젝트마다 이 브라우저가 보내는 기기 구간 */
export const deviceName = () => ({ mobile: 'device_android', iphone: 'device_iphone' })[base.info().project.name] ?? 'device_pc'

const url = process.env.E2E_BASE_URL
const live = !!url && new URL(url).hostname !== 'localhost'

/** 앱이 시기를 정할 때 보는 Date.now만 바꾼다. page.clock은 성능 측정에 쓰는 시계까지 바꾼다 */
const USUAL_DAY = Date.parse('2027-04-10T12:00:00+09:00')
const fixDate = (now: number) => void (Date.now = () => now)

/** 배포된 주소를 검사할 때 테스트가 실제 이벤트 숫자를 올리지 않게 한다. 새로 만드는 context에는 직접 걸어야 한다 */
export const test = base.extend<{ live: boolean; keepCountsClean: void; sameDay: void }>({
  live, // 직접 만든 context에서 쓴다
  keepCountsClean: [
    async ({ context }, use) => {
      if (live) await context.route('**/e', (route) => route.fulfill({ status: 204 }))
      await use()
    },
    { auto: true },
  ],
  // 언제 돌려도 평상시 화면이다. 시기를 보는 테스트는 page.clock으로 날짜를 다시 정한다. 직접 만드는 context에도 건다
  sameDay: [
    async ({ context, browser }, use) => {
      await context.addInitScript(fixDate, USUAL_DAY)
      const open = browser.newContext
      browser.newContext = async (options) => {
        const made = await open.call(browser, options)
        await made.addInitScript(fixDate, USUAL_DAY)
        return made
      }
      await use()
      browser.newContext = open
    },
    { auto: true },
  ],
})
