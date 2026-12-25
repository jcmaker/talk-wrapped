import { readFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { deviceName, expect, type Page, test } from './test.ts'

const fixture = (name: string) => `tests/fixtures/${name}`
const SECRET_NAMES = ['김민준', '박서연', '이도윤', '최하은']

const pick = (page: Page, ...files: string[]) => page.locator('input[type=file]').first().setInputFiles(files.map(fixture))
const story = (page: Page) => page.getByRole('region', { name: 'Talk Wrapped' })
const card = (page: Page) => page.getByRole('region', { name: '카드 미리보기' }).getByRole('img')

/** 끝까지 넘기며 본 장의 제목을 모은다 */
async function finishStory(page: Page): Promise<string[]> {
  await expect(story(page)).toBeVisible()
  const seen: string[] = []
  const done = page.getByRole('heading', { name: '결산 카드가 나왔어요' })
  for (let i = 0; i < 25; i++) {
    await expect(story(page).or(done)).toBeVisible()
    if (await done.isVisible()) break
    seen.push((await story(page).locator('[aria-live]').textContent()) ?? '')
    await page.keyboard.press('ArrowRight')
  }
  await expect(done).toBeVisible()
  return seen
}

async function cardSize(page: Page, width: number, height: number) {
  await expect
    .poll(() => card(page).evaluate((el) => [(el as HTMLImageElement).naturalWidth, (el as HTMLImageElement).naturalHeight]), { timeout: 15_000 })
    .toEqual([width, height])
}

async function pickYear(page: Page, name = /2026/) {
  await page.getByRole('button', { name }).click()
}

/** 링크 복사 버튼이 클립보드에 넣은 주소를 돌려준다 */
async function copyLink(page: Page, hideNames = false): Promise<string> {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void (document.documentElement.dataset.copied = t) } })
  })
  await page.getByRole('button', { name: '링크 복사' }).click()
  const dialog = page.getByRole('dialog', { name: '링크를 보내기 전에' })
  await expect(dialog).toContainText('대화 원문')
  if (hideNames) await dialog.getByRole('switch', { name: '이름 가리기' }).click()
  await dialog.getByRole('button', { name: '링크 복사' }).click()
  await expect(dialog).toBeHidden()
  return (await page.locator('html').getAttribute('data-copied'))!
}

test('샘플 체험 → 스토리 끝까지 → 카드 두 비율과 저장', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto('/')
  await page.getByRole('button', { name: '샘플로 체험하기' }).click()
  const seen = await finishStory(page)
  expect(seen.length).toBeGreaterThanOrEqual(11)
  expect(new Set(seen).size).toBe(seen.length)

  await cardSize(page, 1080, 1920)
  await page.getByText('정사각 1:1').click()
  await cardSize(page, 1080, 1080)
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '이미지 저장' }).click()])
  const png = readFileSync((await download.path())!)
  expect(png.subarray(1, 4).toString()).toBe('PNG')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080])
  expect(png.length).toBeGreaterThan(20_000)
  expect(errors).toEqual([])
})

/** 받은 이벤트 본문을 모은다. 배포된 주소의 숫자를 테스트가 올리지 않도록 서버로는 보내지 않는다 */
async function catchEvents(page: Page): Promise<string[]> {
  const got: string[] = []
  await page.context().route('**/e', (route) => {
    got.push(route.request().postData() ?? '')
    return route.fulfill({ status: 204 })
  })
  return got
}

test('파일을 올린 뒤 나가는 것은 정적 파일과 정해진 이벤트 이름뿐이고, 다른 출처는 막힌다', async ({ page }) => {
  const events: string[] = []
  const sent: string[] = []
  const seen: string[] = []
  const origin = new URL(test.info().project.use.baseURL!).origin
  page.context().on('request', (r) => {
    const url = new URL(r.url())
    if (['blob:', 'data:'].includes(url.protocol)) return
    seen.push(`${decodeURIComponent(r.url())} ${JSON.stringify(r.headers())} ${r.postData() ?? ''}`)
    const own = url.origin === origin && url.search === ''
    const asset = own && r.method() === 'GET' && r.postData() === null && /^\/(assets\/[\w.[\]-]+|[\w.-]*)$/.test(url.pathname)
    const event = own && r.method() === 'POST' && url.pathname === '/e'
    if (event) events.push(r.postData() ?? '')
    else if (!asset) sent.push(`${r.method()} ${r.url()}`)
  })
  page.on('websocket', (ws) => sent.push(`WS ${ws.url()}`))

  await page.goto('/')
  await pick(page, 'mac.csv')
  await expect(page.getByRole('button', { name: /2026/ })).toBeVisible()
  // 대화 원문은 Worker에만 있다. Worker는 같은 출처로도 보내지 못한다(배포 컨테이너의 Caddyfile이 준 정책)
  const [worker] = page.workers()
  if (process.env.E2E_BASE_URL) expect(await worker!.evaluate((to) => fetch(to, { method: 'POST', body: 'x' }).then(() => 'sent', () => 'blocked'), `${origin}/e`)).toBe('blocked')
  await pickYear(page)
  await expect(story(page)).toBeVisible()
  // 연도까지 골랐으면 원문은 더 필요 없다. 쥐고 있던 Worker째 사라진다
  await expect.poll(() => page.workers().length).toBe(0)
  await finishStory(page)
  await cardSize(page, 1080, 1920)
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '이미지 저장' }).click()])
  await copyLink(page)
  await page.getByRole('button', { name: '처음부터 다시 보기' }).click()
  await finishStory(page) // 다시 본 것은 세지 않는다
  await expect.poll(() => events).toEqual([`visit from_direct ${deviceName()}`, 'analyze_done mac people_3-9 messages_under_1000 from_direct', 'story_end file', 'card_save', 'link_create'])
  expect(sent).toEqual([])

  // 요청의 주소·헤더·본문 어디에도 픽스처에서 나온 말이 없다
  const text = readFileSync(fixture('mac.csv'), 'utf8')
  const words = [...new Set(text.match(/[가-힣]{2,}/g))]
  expect(words).toEqual(expect.arrayContaining(SECRET_NAMES))
  const all = seen.join('\n')
  expect([...words, 'mac.csv'].filter((w) => all.includes(w) || all.includes(encodeURIComponent(w)))).toEqual([])

  // 정책이 실제로 막는지: 페이지와 Worker 안에서 일부러 내보내 본다
  const leaks = await page.evaluate(async () => {
    const blocked: string[] = []
    document.addEventListener('securitypolicyviolation', (e) => blocked.push(e.effectiveDirective))
    const results = await Promise.all([
      fetch('https://example.com/x', { method: 'POST', body: 'x', mode: 'no-cors' }).then(() => 'sent', () => 'blocked'),
      new Promise((r) => {
        const img = new Image()
        img.addEventListener('load', () => r('sent'))
        img.addEventListener('error', () => r('blocked'))
        img.src = 'https://example.com/x.png?d=1'
      }),
    ])
    await new Promise((r) => setTimeout(r, 200))
    return { results, blocked: [...new Set(blocked)].toSorted() }
  })
  expect(leaks).toEqual({ results: ['blocked', 'blocked'], blocked: ['connect-src', 'img-src'] })
})

test('샘플·장 저장·링크 열기를 세고, 막히거나 추적 거부여도 그대로 돈다', async ({ page, context, browser, baseURL }) => {
  const events = await catchEvents(page)
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false })) // 공유 창은 자동으로 닫을 수 없다
  await page.goto('/')
  await page.getByRole('button', { name: '샘플로 체험하기' }).click()
  await expect(story(page)).toBeVisible()
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '이 장 저장' }).click()])
  await finishStory(page)
  const link = await copyLink(page)
  await expect.poll(() => events).toEqual([`visit from_direct ${deviceName()}`, 'sample_start', 'slide_save', 'story_end sample', 'link_create'])
  events.length = 0
  const other = await context.newPage()
  await other.goto(link)
  await expect(story(other)).toBeVisible()
  await expect.poll(() => events).toEqual(['link_open'])
  await finishStory(other)
  await expect.poll(() => events).toEqual(['link_open', 'story_end link'])

  for (const optOut of [false, true]) {
    const next = await browser.newContext({ baseURL })
    const hits: string[] = []
    await next.route('**/e', (route) => {
      hits.push(route.request().url())
      return route.abort()
    })
    if (optOut) await next.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }))
    const p = await next.newPage()
    await p.goto('/')
    await p.getByRole('button', { name: '샘플로 체험하기' }).click()
    await finishStory(p)
    expect(hits.length > 0).toBe(!optOut)
    await next.close()
  }
})

for (const file of ['mac.csv', 'windows.txt', 'android.txt', 'ios.txt'])
  test(`실제 형식 업로드: ${file}`, async ({ page }) => {
    await page.goto('/')
    await pick(page, file)
    await expect(page.getByRole('button', { name: /2025/ })).toBeVisible()
    await pickYear(page)
    const seen = await finishStory(page)
    expect(seen.join(' ')).toContain('박서연') // 2026년 최다 발화자
    await expect(card(page)).toHaveAttribute('alt', /70/)
  })

test('나뉜 iPhone 파일을 함께 올린다', async ({ page }) => {
  await page.goto('/')
  await pick(page, 'ios-split-1.txt', 'ios-split-2.txt')
  await expect(story(page).or(page.getByRole('button', { name: /2026/ }))).toBeVisible()
})

test('잘못된 파일은 이유와 기기별 안내를 보여 주고, 다시 고르면 이어진다', async ({ page }) => {
  await page.goto('/')
  await pick(page, 'not-a-chat.txt')
  await expect(page.getByRole('heading', { name: '대화 파일이 아닌 것 같아요' })).toBeFocused()
  for (const device of ['Android', 'iPhone', 'PC', 'Mac']) {
    await page.getByRole('tab', { name: device }).click()
    await expect(page.getByRole('tabpanel')).toBeVisible()
  }
  await pick(page, 'windows.txt', 'mac.csv')
  await expect(page.getByRole('heading', { name: '장부가 섞였어요' })).toBeVisible()
  await pick(page, 'windows.txt')
  await expect(page.getByRole('button', { name: /2026/ })).toBeVisible()
})

test('공유 링크: 파일 없이 같은 결산이 열리고 랜딩으로 이어진다', async ({ page, context }) => {
  await page.goto('/')
  await pick(page, 'windows.txt')
  await pickYear(page)
  const original = await finishStory(page)
  const link = await copyLink(page)
  // 도메인을 연결하기 전에도 링크는 지금 열린 주소에서 열려야 한다
  expect(new URL(link).origin).toBe(new URL(page.url()).origin)
  test.info().annotations.push({ type: '링크 길이', description: String(link.length) })

  const other = await context.newPage()
  const requested: string[] = []
  other.on('request', (r) => requested.push(r.url()))
  await other.goto(link)
  await expect(story(other).getByText('공유받은 결산')).toBeVisible()
  const replay = await finishStory(other)
  expect(replay).toHaveLength(original.length)
  expect(replay[0]).toBe(original[0])
  expect(requested.filter((u) => u.includes('#') || u.includes('r=1'))).toEqual([])
  await cardSize(other, 1080, 1920)
  await expect(other.getByText('실제 대화인지는 확인할 수 없어요')).toBeVisible()
  await expect(page.getByText('공유받은 결산')).toHaveCount(0)
  await other.getByRole('button', { name: '내 톡방도 해보기' }).click()
  await expect(other.getByRole('button', { name: '대화 파일 고르기' })).toBeVisible()
  expect(new URL(other.url()).hash).toBe('')
})

test('이름을 가린 링크에는 실명이 화면 어디에도 없다', async ({ page, context }) => {
  await page.goto('/')
  await pick(page, 'android.txt')
  await pickYear(page)
  await finishStory(page)
  const link = await copyLink(page, true)
  const other = await context.newPage()
  await other.goto(link)
  await expect(story(other)).toBeVisible()
  let text = ''
  const done = other.getByRole('heading', { name: '결산 카드가 나왔어요' })
  for (let i = 0; i < 25; i++) {
    await expect(story(other).or(done)).toBeVisible()
    if (await done.isVisible()) break
    text += await other.locator('body').innerText()
    await other.keyboard.press('ArrowRight')
  }
  text += (await card(other).getAttribute('alt')) ?? ''
  expect(text).toContain('수다왕 A')
  for (const name of SECRET_NAMES) for (const part of [name, name.slice(1)]) expect(text).not.toContain(part)
  await expect(other.getByRole('switch')).toHaveCount(0)
})

/** 이미지에 그려지는 글자를 모두 적어 둔다. PNG 안의 글자는 DOM으로 읽을 수 없다 */
const recordInk = (page: Page) =>
  page.addInitScript(() => {
    const ink: string[] = ((window as any).ink = [])
    const draw = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y) {
      ink.push(text)
      draw.call(this, text, x, y)
    }
  })
const ink = (page: Page) => page.evaluate(() => (window as any).ink.splice(0).join('\n') as string)

for (const file of ['review-colon.txt', 'review-colon-ios.txt'])
  test(`이름에 콜론이 있어도(${file}) 가린 카드 PNG·링크·확인 창에 이름이 없고, 짐작했다고 알린다`, async ({ page, context }) => {
    await recordInk(page)
    await page.goto('/')
    await pick(page, file)
    await expect(page.getByRole('heading', { name: '숫자가 정확하지 않을 수 있어요' })).toBeVisible()
    await expect(page.getByText(/이름에 콜론.*12개/)).toBeVisible()
    await pickYear(page)
    await finishStory(page)
    await cardSize(page, 1080, 1920)
    expect(await ink(page)).toContain('김민지') // 기록이 실제로 되는지 확인
    await page.getByRole('switch', { name: '이름 가리기' }).click()
    await expect(card(page)).toHaveAttribute('alt', /수다왕 A/)
    await expect.poll(async () => (await page.evaluate(() => (window as any).ink.join('|') as string)).includes('수다왕 A')).toBe(true)
    await page.waitForTimeout(500)
    await ink(page)
    await page.getByText('정사각 1:1').click()
    await cardSize(page, 1080, 1080)
    const link = await copyLink(page)
    const other = await context.newPage()
    await other.goto(link)
    const seen = (await finishStory(other)).join('\n')
    const everything = [await ink(page), await card(page).getAttribute('alt'), seen, await other.locator('body').innerText()].join('\n')
    expect(everything).toContain('등산')
    for (const part of ['김민지', '민지', '박서연', '서연', '팀장']) expect(everything).not.toContain(part)
  })

test('가장 긴 메시지 장을 저장해도 이미지에는 원문이 없다', async ({ page }) => {
  await recordInk(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await pick(page, 'review-secret.txt')
  await expect(story(page)).toBeVisible()
  const quote = story(page).getByText(/합성 비밀문장/).first()
  for (let i = 0; i < 15 && !(await quote.count()); i++) {
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(50)
  }
  await expect(quote).toBeAttached()
  await page.getByRole('button', { name: '이 장 저장' }).click()
  await expect.poll(() => page.evaluate(() => (window as any).ink.join('\n') as string)).toContain('talkwrapped.com')
  const drawn = await ink(page)
  expect(drawn).toContain('130')
  for (const part of ['비밀', '계좌', '긴 문장']) expect(drawn).not.toContain(part)
})

test('손상된 파일과 맞닿은 분할 파일은 결산 전에 알린다', async ({ page }) => {
  await page.goto('/')
  await pick(page, 'review-broken.csv')
  await expect(page.getByText(/손상된 1줄을 읽지 못해/)).toBeVisible()
  await page.getByRole('button', { name: '처음으로' }).click()
  await pick(page, 'review-split1.txt', 'review-split2.txt')
  await expect(page.getByText(/같은 메시지가 1개/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  await pickYear(page)
  await expect(story(page)).toBeVisible()
})

test('깨진 링크와 모르는 버전은 오류 화면으로 간다', async ({ page }) => {
  await page.goto('/#r=1.AAAAinvalid')
  await expect(page.getByRole('heading', { name: '링크가 잘렸거나 손상됐어요' })).toBeVisible()
  await page.goto('/#r=99.AAAA')
  await expect(page.getByRole('heading', { name: '이 링크는 읽을 수 없는 판이에요' })).toBeVisible()
  await page.getByRole('button', { name: '처음으로' }).click()
  await expect(page.getByRole('button', { name: '대화 파일 고르기' })).toBeVisible()
})

test('뒤로 가기는 사이트를 떠나지 않고 랜딩으로 온다', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '샘플로 체험하기' }).click()
  await expect(story(page)).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: '대화 파일 고르기' })).toBeVisible()
})

test('페이지가 열린 뒤에는 네트워크가 끊겨도 분석된다', async ({ page, context }) => {
  await page.goto('/', { waitUntil: 'load' })
  await page.waitForTimeout(3000) // 나머지 코드를 미리 받는 시간
  await context.setOffline(true)
  await pick(page, 'windows.txt')
  await pickYear(page)
  await finishStory(page)
  await cardSize(page, 1080, 1920)
})

test('탭·일시정지·동작 줄이기', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: '샘플로 체험하기' }).click()
  await expect(page.getByRole('button', { name: '재생' })).toBeVisible() // 자동 넘김이 꺼진 채 시작
  const live = story(page).locator('[aria-live]')
  await expect(live).toContainText('중 1장')
  const box = (await story(page).boundingBox())!
  await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.5)
  await expect(live).toContainText('중 2장')
  await page.mouse.click(box.x + box.width * 0.1, box.y + box.height * 0.5)
  await expect(live).toContainText('중 1장')
})

test('카카오톡 안에서는 다른 브라우저로 열기를 안내한다', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, userAgent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36;KAKAOTALK 2610000' })
  await context.route('**/e', (route) => route.fulfill({ status: 204 }))
  const page = await context.newPage()
  await page.goto('/')
  await expect(page.getByText('카카오톡 안에서는 파일 고르기가 안 될 수 있어요')).toBeVisible()
  await expect(page.getByRole('button', { name: '다른 브라우저로 열기' }).or(page.getByRole('link', { name: '다른 브라우저로 열기' }))).toBeVisible()
  await context.close()
})

test('스토리가 뜨는 순간의 입력도 버리지 않는다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.evaluate(() => {
    new MutationObserver((_, observer) => {
      if (!document.querySelector('.story')) return
      observer.disconnect()
      for (const key of ['ArrowLeft', 'ArrowRight']) dispatchEvent(new KeyboardEvent('keydown', { key }))
    }).observe(document.body, { childList: true, subtree: true })
  })
  await page.getByRole('button', { name: '샘플로 체험하기' }).click()
  await expect(page.getByText(/중 2장/)).toBeAttached()
})

test('동작 줄이기에서는 장을 넘겨도 앞 장의 색이 남지 않는다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: '샘플로 체험하기' }).click()
  await expect(story(page)).toBeVisible()
  const transitions = await page.evaluate(async () => {
    dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    let most = 0
    for (let i = 0; i < 10; i++) {
      await new Promise(requestAnimationFrame)
      most = Math.max(most, document.getAnimations().filter((a) => a instanceof CSSTransition).length)
    }
    return most
  })
  await expect(page.getByText(/중 2장/)).toBeAttached()
  expect(transitions).toBe(0)
})

test('자동 접근성 검사(axe): 랜딩·스토리 전 장·결과·오류', async ({ page }) => {
  test.setTimeout(90_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const scan = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html} ${v.nodes[0]?.failureSummary}`), where).toEqual([])
  }
  await page.goto('/')
  await scan('랜딩')
  await page.getByRole('button', { name: '샘플로 체험하기' }).click()
  await expect(story(page)).toBeVisible()
  const done = page.getByRole('heading', { name: '결산 카드가 나왔어요' })
  for (let i = 1; i < 25; i++) {
    await expect(story(page).or(done)).toBeVisible()
    if (await done.isVisible()) break
    await page.waitForTimeout(100)
    await scan(`스토리 ${i}장`)
    await page.keyboard.press('ArrowRight')
  }
  await cardSize(page, 1080, 1920)
  await scan('결과')
  await page.goto('/#r=1.AAAA')
  await page.reload()
  await scan('오류')
})
