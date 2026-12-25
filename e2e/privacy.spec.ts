import { expect, type Page, test } from './test.ts'

const story = (page: Page) => page.getByRole('region', { name: 'Talk Wrapped' })
const done = (page: Page) => page.getByRole('heading', { name: '결산 카드가 나왔어요' })
const card = (page: Page) => page.getByRole('region', { name: '카드 미리보기' }).getByRole('img')

/** 랜딩에 없는 글자로만 된 합성 대화 */
interface Chat { title: string; names: [string, string]; word: string; long: string }
const A: Chat = { title: '판교 쀍쀍모임', names: ['홍길똠', '윤쟁뷁'], word: '뚧훍', long: '똠방각하 펲시콜라 찦차 쑛다리 햏자' }
const B: Chat = { title: '龍山 ЖЩ ñandú', names: ['Zoë Q', '佐藤'], word: 'żółw', long: 'Ωμέγα ザジズ 漢字만 있는 글 ẞ €' }
const upload = (page: Page, { title, names, word, long }: Chat) => {
  const lines = Array.from({ length: 12 }, (_, i) => `2026년 4월 16일 오전 9:${10 + i}, ${names[i % 2]} : ${i === 5 ? long.repeat(3) : `${word} ㅋㅋㅋ`}`)
  const text = `${title} 님과 카카오톡 대화\n저장한 날짜 : 2026년 12월 1일 오후 1:00\n\n${lines.join('\n')}`
  return page.locator('input[type=file]').first().setInputFiles({ name: 'talk.txt', mimeType: 'text/plain', buffer: Buffer.from(text) })
}
/** 스토리 전 장, 카드 두 비율, 이름 가리기, 링크 만들기까지 */
async function walk(page: Page): Promise<string> {
  await expect(story(page)).toBeVisible()
  for (let i = 0; i < 25 && !(await done(page).isVisible()); i++) {
    await page.waitForTimeout(60) // 장마다 실제로 그리게 둔다
    await page.keyboard.press('ArrowRight')
  }
  await expect(card(page)).toBeVisible()
  await page.getByText('정사각 1:1').click()
  await expect(card(page)).toHaveAttribute('height', '1080')
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void (document.documentElement.dataset.copied = t) } })
  })
  await page.getByRole('button', { name: '링크 복사' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '링크 복사' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('switch', { name: '이름 가리기' }).click()
  await expect(card(page)).toHaveAttribute('alt', /수다왕 A/)
  await page.waitForTimeout(300)
  return (await page.locator('html').getAttribute('data-copied'))!
}
/** 대화 글자를 그리는 통짜 글꼴 두 개 */
const FULL = /(?:PretendardVariable|gasoek-one-korean-400-normal)-[\w-]+\.woff2$/
const paths = (page: Page) => {
  const got: string[] = []
  page.on('request', (r) => {
    const url = new URL(r.url())
    if (url.protocol.startsWith('http')) got.push(`${r.method()} ${url.pathname}${url.search}`)
  })
  return got
}
/** 첫 화면이 나머지 코드와 글꼴을 받아 둘 때까지 */
const warmed = async (page: Page) => {
  await expect
    .poll(() => page.evaluate(() => [...document.fonts].filter((f) => f.family.includes('Full') && f.status === 'loaded').length), { timeout: 15_000 })
    .toBe(2)
  // 나머지 코드는 글꼴보다 늦게 받기 시작한다. 받은 파일 목록에는 다 받은 것만 오른다
  await page.waitForFunction(() => ['Story', 'deck', 'Result', 'saveSlide', 'sample', 'aggregate', 'worker'].every((name) => performance.getEntriesByType('resource').some((e) => e.name.includes(`/assets/${name}-`))))
  await page.waitForLoadState('networkidle')
}

test('글자가 전혀 다른 두 대화를 올려도 요청은 똑같다', async ({ browser, baseURL, live }) => {
  test.setTimeout(90_000)
  const fresh = async () => {
    const context = await browser.newContext({ baseURL })
    if (live) await context.route('**/e', (route) => route.fulfill({ status: 204 }))
    return context
  }
  const links: string[] = []
  const warm: string[][] = []
  const cold: string[][] = []
  const late: string[] = []
  for (const chat of [A, B]) {
    const context = await fresh()
    const page = await context.newPage()
    await page.goto('/')
    await warmed(page)
    const got = paths(page)
    await upload(page, chat)
    links.push(await walk(page))
    warm.push(got)
    await context.close()

    // 다 받기 전에 올려도 부르는 글꼴은 같다
    const early = await fresh()
    const first = await early.newPage()
    const rest = paths(first)
    await first.goto('/')
    await first.evaluate(() => document.fonts.ready)
    const before = rest.length
    await upload(first, chat)
    await walk(first)
    cold.push(rest.filter((p) => p.includes('.woff2')).toSorted())
    late.push(...rest.slice(before).filter((p) => p.includes('.woff2') && !FULL.test(p)))
    await early.close()
  }
  expect(warm[0]).toEqual(['POST /e', 'POST /e', 'POST /e'])
  expect(warm[1]).toEqual(warm[0])
  expect(cold[1]).toEqual(cold[0])
  expect(cold[0]!.filter((p) => FULL.test(p))).toHaveLength(2)
  expect(late).toEqual([]) // 올린 뒤에는 통짜 글꼴 말고는 부르지 않는다

  // 공유 링크도 대화에서 나온 글자다
  const opened: string[][] = []
  for (const link of links) {
    const context = await fresh()
    const page = await context.newPage()
    const got = paths(page)
    await page.goto(link)
    await expect(story(page)).toBeVisible()
    for (let i = 0; i < 25 && !(await done(page).isVisible()); i++) {
      await page.waitForTimeout(60)
      await page.keyboard.press('ArrowRight')
    }
    await expect(card(page)).toBeVisible()
    opened.push(got.filter((p) => p.includes('.woff2')).toSorted())
    await context.close()
  }
  expect(opened[1]).toEqual(opened[0])
  // WebKit은 글자를 그리기도 전에 기본 글꼴의 라틴 조각 하나를 부른다. 어느 링크든 같다
  expect(opened[0]!.length).toBeLessThanOrEqual(3)
})

test('글꼴까지 받아 둔 뒤에는 오프라인에서도 드문 글자가 제 글꼴로 나온다', async ({ page, context }) => {
  await page.goto('/')
  await warmed(page)
  await context.setOffline(true)
  await upload(page, A)
  await walk(page)
  const result = await page.evaluate(() => {
    const draw = (font: string) => {
      const c = document.createElement('canvas')
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      ctx.font = font
      ctx.fillText('똠쀍뷁', 10, 100)
      return ctx.getImageData(0, 0, 300, 150).data.join()
    }
    const system = draw('700 60px sans-serif')
    return {
      body: getComputedStyle(document.querySelector('main')!).fontFamily,
      own: draw('700 60px "Pretendard Full", sans-serif') !== system,
      failed: [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family),
    }
  })
  expect(result).toEqual({ body: expect.stringContaining('Pretendard Full'), own: true, failed: [] })
})

test('카카오톡 안: 확인하기 전에는 대화가 담긴 주소를 만들지 않는다', async ({ browser, baseURL, live }) => {
  const context = await browser.newContext({ baseURL, userAgent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36;KAKAOTALK 2610000' })
  if (live) await context.route('**/e', (route) => route.fulfill({ status: 204 }))
  const page = await context.newPage()
  await page.goto('/')
  test.skip(!(await page.evaluate(() => 'navigation' in window)), '이 브라우저는 앱 주소로 넘어가는 값을 볼 수 없다')
  // 앱 주소로 넘어가는 순간의 값을 적어 둔다. 리눅스 WebKit은 페이지가 열리기 전에 건 감시를 잃으므로 열린 뒤에 건다
  await page.evaluate(() => {
    const opened: string[] = ((window as any).opened = [])
    ;(window as any).navigation?.addEventListener('navigate', (e: any) => {
      if (e.destination.url.startsWith('kakaotalk:')) opened.push(decodeURIComponent(e.destination.url))
    })
  })
  await upload(page, A)
  await expect(story(page)).toBeVisible()
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowRight')
  await expect(card(page)).toBeVisible()
  const opened = () => page.evaluate(() => (window as any).opened as string[])
  await page.getByRole('button', { name: '다른 브라우저로 열기', exact: true }).click()
  await expect.poll(opened).toHaveLength(1)
  expect((await opened())[0]).toMatch(/^kakaotalk:\/\/web\/openExternal\?url=https?:\/\/[\w.:-]+\/#via=messenger$/)

  await page.getByRole('button', { name: '링크 복사' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('홍길똠')
  expect(await opened()).toHaveLength(1)
  await dialog.getByRole('switch', { name: '이름 가리기' }).click()
  await dialog.getByRole('button', { name: '이 결과를 다른 브라우저로 열기' }).click()
  await expect.poll(opened).toHaveLength(2)
  const other = await context.newPage()
  await other.goto(`/${new URL((await opened())[1]!.split('?url=')[1]!).hash}`)
  await expect(story(other)).toBeVisible()
  expect(await other.locator('body').innerText()).not.toMatch(/홍길똠|윤쟁뷁|쀍/)
  await context.close()
})

test('공유받은 결산은 첫 장에서 지어낼 수 있는 내용임을 밝힌다', async ({ page, context }) => {
  await page.goto('/')
  await upload(page, A)
  const notice = '실제 대화인지는 확인할 수 없어요'
  await expect(story(page)).toBeVisible()
  await expect(page.getByText(notice)).toHaveCount(0)
  const link = await walk(page)
  for (const [width, height] of [[360, 640], [1280, 720]] as const) {
    const other = await context.newPage()
    await other.setViewportSize({ width, height })
    await other.emulateMedia({ reducedMotion: 'reduce' })
    await other.goto(link)
    await expect(other.getByText(notice)).toBeInViewport({ ratio: 1 })
    // 안내가 자리를 차지해도 마지막 줄이 잘리지 않는다
    await expect(story(other).getByText('대화한 날')).toBeInViewport({ ratio: 1 })
    await other.screenshot({ path: test.info().outputPath(`shared-${width}.png`) })
    await other.close()
  }
})

test('이름을 가린 뒤 카드를 그리지 못하면 앞 카드를 내린다', async ({ page }) => {
  await page.goto('/')
  await upload(page, A)
  await expect(story(page)).toBeVisible()
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowRight')
  await expect(card(page)).toHaveAttribute('alt', /홍길똠/)
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (done) => done(null)
  })
  await page.getByRole('switch', { name: '이름 가리기' }).click()
  await expect(page.getByText('카드를 그리지 못했어요')).toBeVisible()
  await expect(card(page)).toHaveCount(0)
})

test('계산이 끝나지 않으면 멈추고 알린다', async ({ page }) => {
  // Worker에 일이 전해지지 않아 영영 답이 없다
  await page.addInitScript(() => {
    Worker.prototype.postMessage = () => {}
  })
  await page.clock.install()
  await page.goto('/')
  await upload(page, A)
  await expect(page.getByRole('progressbar')).toBeAttached()
  await page.clock.fastForward(89_000)
  await expect(page.getByRole('progressbar')).toBeAttached()
  await page.clock.fastForward(2000)
  await expect(page.getByRole('heading', { name: '계산이 끝나지 않아요' })).toBeVisible()
})

test('카카오톡 안: 저장 안내창은 뒤로 가면 닫히고, 늦게 만들어진 이미지도 띄우지 않는다', async ({ browser, baseURL, live }) => {
  const context = await browser.newContext({
    baseURL,
    hasTouch: true,
    isMobile: browser.browserType().name() !== 'firefox',
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36;KAKAOTALK 2610000',
  })
  if (live) await context.route('**/e', (route) => route.fulfill({ status: 204 }))
  const page = await context.newPage()
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined })
    const revoke = URL.revokeObjectURL
    URL.revokeObjectURL = (url) => {
      ;((window as any).revoked ??= []).push(url)
      revoke.call(URL, url)
    }
  })
  await page.goto('/')
  await upload(page, A)
  await expect(story(page)).toBeVisible()
  const dialog = page.getByRole('dialog', { name: '이미지 저장' })
  await page.getByRole('button', { name: '이 장 저장' }).click()
  await expect(dialog).toBeVisible()
  const src = await dialog.locator('img').getAttribute('src')
  await page.goBack()
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('dialog[aria-label="이미지 저장"]')).toHaveCount(0)
  expect(await page.evaluate(() => (window as any).revoked)).toContain(src)

  // 이미지를 만드는 사이에 나간 경우
  await upload(page, A)
  await expect(story(page)).toBeVisible()
  await page.evaluate(() => {
    const toBlob = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (done, ...rest) {
      toBlob.call(this, (b) => setTimeout(() => (done(b), ((window as any).drawn = true)), 700), ...rest)
    }
  })
  await page.getByRole('button', { name: '이 장 저장' }).click()
  await page.goBack()
  await page.waitForFunction(() => (window as any).drawn)
  await page.waitForTimeout(200)
  await expect(page.locator('dialog[aria-label="이미지 저장"]')).toHaveCount(0)
  await context.close()
})

test('글꼴을 받다 실패하면 다음에 다시 받는다', async ({ page, context }) => {
  let blocked = 0
  await context.route(FULL, (route) => (blocked++, route.abort()))
  await page.goto('/')
  await expect.poll(() => blocked, { timeout: 15_000 }).toBeGreaterThanOrEqual(2)
  await context.unroute(FULL)
  await upload(page, A)
  await expect(story(page)).toBeVisible()
  await warmed(page)
})

test('어느 화면에 파일을 떨어뜨려도 브라우저가 열지 않는다', async ({ page }) => {
  const drop = () =>
    page.evaluate(() => {
      const data = new DataTransfer()
      data.items.add(new File(['x'], 'x.txt', { type: 'text/plain' }))
      return ['dragover', 'drop'].map((type) => !document.body.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data })))
    })
  await page.goto('/')
  await upload(page, A)
  await expect(story(page)).toBeVisible()
  expect(await drop()).toEqual([true, true])
  await expect(story(page)).toBeVisible() // 새로 분석하지도 않는다
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowRight')
  await expect(done(page)).toBeVisible()
  expect(await drop()).toEqual([true, true])
  await page.getByRole('button', { name: '내 톡방으로 해보기' }).or(page.getByRole('button', { name: '다른 톡방' })).first().click()
  const years = ['2025', '2026'].map((y) => `${y}년 4월 16일 오전 9:10, 가 : 안녕`).join('\n')
  await page.locator('input[type=file]').first().setInputFiles({ name: 'talk.txt', mimeType: 'text/plain', buffer: Buffer.from(`방 님과 카카오톡 대화\n저장한 날짜 : 2026년 12월 1일 오후 1:00\n\n${years}`) })
  await expect(page.getByRole('heading', { name: '어느 해를 결산할까요' })).toBeVisible()
  expect(await drop()).toEqual([true, true])
})
