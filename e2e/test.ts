import { test as base } from '@playwright/test'

export { expect, type Page } from '@playwright/test'

/** 프로젝트마다 이 브라우저가 보내는 기기 구간 */
export const deviceName = () => ({ mobile: 'device_android', iphone: 'device_iphone' })[base.info().project.name] ?? 'device_pc'

const url = process.env.E2E_BASE_URL
const live = !!url && new URL(url).hostname !== 'localhost'

/** 배포된 주소를 검사할 때 테스트가 실제 이벤트 숫자를 올리지 않게 한다. 새로 만드는 context에는 직접 걸어야 한다 */
export const test = base.extend<{ live: boolean; keepCountsClean: void }>({
  live, // 직접 만든 context에서 쓴다
  keepCountsClean: [
    async ({ context }, use) => {
      if (live) await context.route('**/e', (route) => route.fulfill({ status: 204 }))
      await use()
    },
    { auto: true },
  ],
})
