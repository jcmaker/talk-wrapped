import { AxeBuilder } from '@axe-core/playwright'
import { deviceName, expect, type Page, test } from './test.ts'

const IN_APP = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 385.0.0.30.76'
const axe = async (page: Page) =>
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([])

test('홈에서 내보내기 안내로 갔다가 돌아온다. 정책 위반도 가로 넘침도 없다', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto('/')
  await page.getByRole('link', { name: '모든 기기 안내와 자주 묻는 질문' }).click()
  await expect(page).toHaveURL(/\/guide$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('내보내는 법')
  for (const name of ['Android', 'iPhone', 'PC (Windows)', 'Mac']) await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  await expect(page.getByText('카카오와 무관한 비공식 서비스').first()).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await axe(page)
  await page.getByRole('link', { name: '결산하러 가기' }).click()
  await expect(page.getByRole('button', { name: '대화 파일 고르기' })).toBeVisible()
  expect(errors).toEqual([])
})

test('파일이 안 보이면 지금 기기의 도움말로 가고, 틀렸으면 다른 기기로 옮긴다', async ({ page }, info) => {
  const phone = { mobile: 'android', iphone: 'iphone' }[info.project.name]
  const target = phone ? `${phone}-find` : 'windows'
  await page.goto('/')
  // 첫 화면의 버튼 근처와 내보내기 안내
  await expect(page.getByRole('link', { name: '파일이 안 보이나요?' })).toHaveCount(2)
  if (phone) await expect(page.getByRole('link', { name: '파일이 안 보이나요?' }).first()).toBeInViewport({ ratio: 1 })
  // 탭을 바꾸면 안내의 링크도 그 기기로 간다
  await page.getByRole('tab', { name: 'iPhone' }).click()
  await expect(page.getByRole('link', { name: '파일이 안 보이나요?' }).last()).toHaveAttribute('href', '/guide#iphone-find')

  await page.locator('input[type=file]').first().setInputFiles('tests/fixtures/not-a-chat.txt')
  await expect(page.getByRole('heading', { name: '대화 파일이 아닌 것 같아요' })).toBeVisible()
  const link = page.getByRole('link', { name: '파일이 안 보이나요?' }).first()
  // 데스크톱은 테스트를 돌리는 컴퓨터에 따라 Windows나 Mac이다
  if (phone) await expect(link).toHaveAttribute('href', `/guide#${target}`)
  await link.click()
  if (!phone) return expect(page).toHaveURL(/\/guide#(windows|mac)$/)
  await expect(page.getByRole('heading', { name: '파일이 안 보이나요?' }).nth(phone === 'android' ? 0 : 1)).toBeInViewport()
  const other = phone === 'android' ? 'iphone' : 'android'
  await page.locator(`#${target}`).getByRole('link', { name: '도움말 보기' }).click()
  await expect(page).toHaveURL(new RegExp(`#${other}-find$`))
})

test('iPhone에서는 파일 화면을 열기 전에 묻고, 고르지 않고 닫으면 다음 행동을 알려 준다(docs/adr/0024)', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'iphone', '다른 기기는 아래 테스트에서 본다')
  const sent: string[] = []
  await context.route('**/e', (route) => {
    sent.push(route.request().postData() ?? '')
    return route.fulfill({ status: 204 })
  })
  let choosers = 0
  page.on('filechooser', () => choosers++)
  await page.goto('/')
  const button = page.getByRole('button', { name: '대화 파일 고르기' })
  const before = page.getByRole('dialog', { name: '대화를 먼저 내보내셨나요?' })
  const after = page.getByRole('dialog', { name: '파일을 못 찾으셨나요?' })

  // 키보드로 열면 초점이 창 안으로 들어가고, Esc로 닫으면 누른 버튼으로 돌아온다
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(before).toBeVisible()
  await expect(before.getByRole('button', { name: '닫기' })).toBeFocused()
  await axe(page)
  expect(await before.textContent()).not.toMatch(/카카오톡|카톡|kakaotalk/i) // docs/adr/0017
  await page.keyboard.press('Escape')
  await expect(before).toBeHidden()
  await expect(button).toBeFocused()
  expect(choosers).toBe(0)

  // 내보내는 법으로 가면 iPhone 순서가 보인다
  await button.click()
  await before.getByRole('link', { name: '내보내는 법 보기' }).click()
  await expect(before).toBeHidden()
  await expect(page.locator('#export')).toBeInViewport()
  await expect(page.getByRole('tab', { name: 'iPhone' })).toHaveAttribute('aria-selected', 'true')

  // 파일이 있다고 하면 그 누름에서 바로 파일 화면이 열린다. 꺼낸 다음의 버튼은 묻지 않는다
  await button.click()
  await Promise.all([page.waitForEvent('filechooser'), before.getByRole('button', { name: '파일이 있어요. 고르기' }).click()])
  await expect(before).toBeHidden()
  await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '꺼낸 파일 고르기' }).click()])
  await expect(before).toBeHidden()

  // 고르지 않고 닫았다. 테스트용 WebKit은 창을 닫을 수 없어 브라우저가 내는 것과 같은 이벤트를 쓴다
  await page.locator('input[type=file]').dispatchEvent('cancel', { bubbles: true })
  await expect(after).toBeVisible()
  await expect(after.getByRole('listitem')).toHaveCount(3)
  await axe(page)
  expect(await after.textContent()).not.toMatch(/카카오톡|카톡|kakaotalk/i)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await expect(after.getByRole('link', { name: '파일 찾는 법 더 보기' })).toHaveAttribute('href', '/guide#iphone-find')
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), after.getByRole('button', { name: '다시 고르기' }).click()])
  await expect(after).toBeHidden()
  expect(sent).toEqual(['visit from_direct device_iphone', 'pick_cancel device_iphone']) // 새로 보내는 것이 없다
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, ''])

  // 실패 화면은 iPhone의 다음 행동을 말하고, 여기서도 닫으면 알려 준다
  await chooser.setFiles({ name: 'a.zip', mimeType: 'application/zip', buffer: Buffer.from('504b0506'.padEnd(44, '0'), 'hex') })
  await expect(page.getByRole('heading', { name: '압축 파일을 못 열었어요' })).toBeVisible()
  await expect(page.getByText('풀지 말고 그대로 골라 주세요')).toBeVisible()
  await page.evaluate(() => Promise.all(document.getAnimations().map((x) => x.finished))) // 도장이 나타나는 중에 재면 대비가 모자라게 나온다
  await axe(page)
  await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '다시 고르기' }).click()])
  await page.locator('input[type=file]').dispatchEvent('cancel', { bubbles: true })
  await expect(after.getByRole('link', { name: '내보내는 법 보기' })).toHaveAttribute('href', '/guide#iphone')
  await page.keyboard.press('Escape')
  await expect(after).toBeHidden()
})

test('iPhone이 아니거나 창을 모르는 옛 iPhone이면 누르자마자 파일 화면이 열린다', async ({ page }, info) => {
  // HTMLDialogElement가 없는 옛 Safari
  if (info.project.name === 'iphone') await page.addInitScript(() => Reflect.deleteProperty(window, 'HTMLDialogElement'))
  await page.goto('/')
  for (const name of ['대화 파일 고르기', '꺼낸 파일 고르기']) await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name }).click()])
  await page.locator('input[type=file]').dispatchEvent('cancel', { bubbles: true })
  await expect(page.locator('dialog', { hasText: '내보내는 법 보기' })).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('자바스크립트가 없어도 홈 본문이 보이고, 켰을 때와 글이 같다', async ({ page, browser, baseURL }) => {
  const read = (p: Page) => p.locator('#root main').evaluate((el) => el.textContent)
  await page.goto('/')
  await expect(page.getByRole('button', { name: '대화 파일 고르기' })).toBeVisible()
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false })
  const plain = await context.newPage()
  await plain.goto('/')
  await expect(plain.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await read(plain)).toBe(await read(page))
  await context.close()
})

test('안내의 톱니바퀴는 아이콘이고 이름으로 읽힌다', async ({ page }) => {
  for (const path of ['/', '/guide']) {
    await page.goto(path)
    // Android와 iPhone. 홈에서는 고르지 않은 탭이 숨어 있다
    const steps = page.getByRole('listitem', { includeHidden: true }).filter({ hasText: '→ 설정' })
    await expect(steps).toHaveCount(2)
    await expect(steps.getByRole('img', { name: '톱니바퀴', includeHidden: true })).toHaveCount(2)
    await expect(page.locator('body')).not.toContainText('(톱니바퀴)')
  }
})

test('구조화 데이터 블록은 CSP에 막히지 않고, FAQ는 화면과 같다', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { broken: string[] }
    w.broken = []
    document.addEventListener('securitypolicyviolation', (e) => w.broken.push(e.violatedDirective))
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: '대화 파일 고르기' })).toBeVisible()
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!)
  const asked = data['@graph'][1].mainEntity.map((x: { name: string; acceptedAnswer: { text: string } }) => [x.name, x.acceptedAnswer.text])
  const shown = await page.locator('main details').evaluateAll((all) => all.map((d) => [d.querySelector('summary')!.textContent, d.querySelector('p')!.textContent]))
  expect(shown).toEqual(asked)
  expect(await page.evaluate(() => (window as unknown as { broken: string[] }).broken)).toEqual([])
})

test('저장소 링크는 고정된 주소이고, 공유받은 결산의 주소나 Referer를 넘기지 않는다', async ({ page, context }) => {
  const REPO = 'https://github.com/jcmaker/talk-wrapped'
  const sent: Record<string, string>[] = []
  await context.route(`${REPO}*`, (route) => {
    sent.push({ url: route.request().url(), ...route.request().headers() })
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>repo</title>' })
  })
  // 공유 링크로 들어왔다가 첫 화면으로 온 사람
  await page.goto('/#r=1.AAAAinvalid')
  await page.getByRole('button', { name: '처음으로' }).click()
  await page.getByText('대화가 서버로 가나요?').click()
  const tryLink = async (name: string) => {
    const link = page.getByRole('link', { name })
    await expect(link).toHaveAttribute('href', REPO)
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    const [popup] = await Promise.all([context.waitForEvent('page'), link.click()])
    await popup.waitForLoadState()
    expect(await popup.evaluate(() => [document.referrer, window.opener])).toEqual(['', null])
    await popup.close()
  }
  await tryLink('코드로 직접 확인할 수 있습니다.')
  await tryLink('GitHub에서 소스 코드 보기')
  await page.goto('/guide')
  await tryLink('GitHub에서 소스 코드 보기')
  expect(sent.length).toBeGreaterThanOrEqual(3)
  for (const request of sent) {
    expect(request.url).toBe(REPO)
    expect(request.referer).toBeUndefined()
  }
})

test('공유 링크를 열면 정적 본문의 제목 글꼴을 부르지 않는다', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.prerendered')).toHaveCount(0) // 앱이 갈아 끼웠다
  const html = await (await page.request.get('/')).text()
  expect(html).toContain('<div class="prerendered">')
  const family = await page.evaluate(() => {
    const box = document.createElement('div')
    box.className = 'prerendered'
    box.innerHTML = '<p class="font-display">가</p>'
    document.body.append(box)
    return getComputedStyle(box.firstElementChild!).fontFamily
  })
  expect(family).toBe('sans-serif')
})

test('분석에 실패하면 고정된 원인 이름만 보낸다', async ({ page, context }) => {
  const events: string[] = []
  await context.route('**/e', (route) => {
    events.push(route.request().postData() ?? '')
    return route.fulfill({ status: 204 })
  })
  await page.goto('/')
  await page.locator('input[type=file]').first().setInputFiles('tests/fixtures/not-a-chat.txt')
  await expect(page.getByRole('heading', { name: '대화 파일이 아닌 것 같아요' })).toBeVisible()
  await expect.poll(() => events).toEqual([`visit from_direct ${deviceName()}`, 'analyze_fail format'])
})

test('유입 경로·기기·안내 열람·선택 취소는 고정된 이름으로만 나가고, 앞 페이지 주소와 User-Agent는 실리지 않는다', async ({ page, context, browserName, baseURL }) => {
  const bodies: string[] = []
  const referers: (string | undefined)[] = []
  await context.route('**/e', (route) => {
    bodies.push(route.request().postData() ?? '')
    referers.push(route.request().headers().referer)
    return route.fulfill({ status: 204 })
  })
  // 주소를 통째로 넘기는 앞 페이지. 배포된 주소를 검사할 때도 남의 서버로는 가지 않는다
  await context.route('https://news.hada.io/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: `<meta name="referrer" content="unsafe-url"><a href="${baseURL}/">go</a>` }))
  await page.goto('https://news.hada.io/secret-path?q=secret-query')
  await page.getByRole('link', { name: 'go' }).click()
  const button = page.getByRole('button', { name: '대화 파일 고르기' })
  await expect(button).toBeVisible()
  // 화면은 앞 페이지를 알고 있지만(WebKit은 출처까지만 준다)
  expect(await page.evaluate(() => document.referrer)).toContain(browserName === 'chromium' ? 'secret-query' : 'https://news.hada.io/')
  const visit = `visit from_geeknews ${deviceName()}`
  await expect.poll(() => bodies).toEqual([visit]) // 보내는 것은 이름뿐이다

  // 파일 선택 창을 그냥 닫는다. Chromium은 진짜 취소를, 나머지는 브라우저가 내는 것과 같은 이벤트를 쓴다
  if (browserName === 'chromium') {
    const cdp = await context.newCDPSession(page)
    await cdp.send('Page.setInterceptFileChooserDialog', { enabled: true, cancel: true })
    await button.click()
  } else await page.locator('input[type=file]').first().dispatchEvent('cancel', { bubbles: true })
  const cancel = `pick_cancel ${deviceName()}`
  await expect.poll(() => bodies).toEqual([visit, cancel])
  if (deviceName() === 'device_iphone') await page.getByRole('dialog').getByRole('button', { name: '닫기' }).click()

  await page.getByRole('link', { name: '모든 기기 안내와 자주 묻는 질문' }).click()
  await expect.poll(() => bodies).toEqual([visit, cancel, 'guide_open'])
  await page.getByRole('link', { name: '결산하러 가기' }).click()
  await expect.poll(() => bodies).toEqual([visit, cancel, 'guide_open', 'visit']) // 안내에서 온 것은 유입이 아니다
  expect(referers).toEqual([undefined, undefined, undefined, undefined])
  const ua = await page.evaluate(() => navigator.userAgent)
  expect(ua.split(/[ ;()]+/).filter((part) => part.length > 3 && bodies.join('\n').includes(part))).toEqual([])
  expect(bodies.join()).not.toMatch(/secret|hada|https?:/)
})

test('홍보 주소의 표시로 채널을 정하고 바로 지운다. 앞 페이지와 겹쳐 세지 않고, 모르는 표시는 버린다', async ({ browser, baseURL }) => {
  const device = deviceName()
  for (const [tag, visit] of [
    ['disquiet', `visit from_disquiet ${device}`],
    ['talk', `visit from_messenger${device === 'device_pc' ? '_pc' : ''} ${device}`],
    ['secret-name', `visit from_geeknews ${device}`], // 앞 페이지로 정한다
  ] as const) {
    const context = await browser.newContext({ baseURL })
    const bodies: string[] = []
    await context.route('**/e', (route) => {
      bodies.push(route.request().postData() ?? '')
      return route.fulfill({ status: 204 })
    })
    await context.route('https://news.hada.io/**', (route) => route.fulfill({ contentType: 'text/html', body: `<meta name="referrer" content="unsafe-url"><a href="${baseURL}/#from=${tag}">go</a>` }))
    const page = await context.newPage()
    await page.goto('https://news.hada.io/topic')
    await page.getByRole('link', { name: 'go' }).click()
    await expect(page.getByRole('button', { name: '대화 파일 고르기' })).toBeVisible()
    await expect.poll(() => bodies).toEqual([visit])
    expect(await page.evaluate(() => location.href)).toBe(`${baseURL}/`)
    await page.reload() // 다시 연 것은 유입이 아니다
    await expect.poll(() => bodies).toEqual([visit, 'visit'])
    // 열어 둔 창에 다시 넣어도 더 세지 않고 지운다
    await page.evaluate(() => void (location.hash = '#from=blog'))
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('')
    await expect(page.getByRole('button', { name: '대화 파일 고르기' })).toBeVisible()
    expect(bodies).toEqual([visit, 'visit'])
    // 공유 링크는 그대로 읽힌다
    await page.goto('/#r=1.AAAAinvalid')
    await expect(page.getByRole('button', { name: '처음으로' })).toBeVisible()
    expect(await page.evaluate(() => location.hash)).toBe('#r=1.AAAAinvalid')
    await context.close()
  }
})

test('분석 완료에는 이 페이지를 연 유입 경로가 붙고, 유입이 아닌 방문이면 없다고 적는다', async ({ page, context }) => {
  const bodies: string[] = []
  await context.route('**/e', (route) => {
    bodies.push(route.request().postData() ?? '')
    return route.fulfill({ status: 204 })
  })
  const analyze = async () => {
    const lines = Array.from({ length: 12 }, (_, i) => `2026년 4월 16일 오전 9:${10 + i}, ${['가나', '다라'][i % 2]} : 안녕`)
    await page.locator('input[type=file]').first().setInputFiles({ name: 'talk.txt', mimeType: 'text/plain', buffer: Buffer.from(`방 님과 카카오톡 대화\n저장한 날짜 : 2026년 12월 1일 오후 1:00\n\n${lines.join('\n')}`) })
    await expect.poll(() => bodies.at(-1)).toMatch(/^analyze_done /)
    return bodies.at(-1)!.split(' ').at(-1)
  }
  await page.goto('/#from=disquiet')
  expect(await analyze()).toBe('from_disquiet')
  await page.goBack() // 같은 페이지 안에서 처음 화면으로 와도 이어진다
  expect(await analyze()).toBe('from_disquiet')
  await page.goto('/')
  await page.reload()
  await expect.poll(() => bodies.at(-1)).toBe('visit')
  expect(await analyze()).toBe('from_none')
})

test('앱 안에서 다른 브라우저로 옮기면 분석은 원래 경로로 이어지고, 유입은 한 번만 센다', async ({ browser, baseURL }) => {
  const lines = Array.from({ length: 12 }, (_, i) => `2026년 4월 16일 오전 9:${10 + i}, ${['가나', '다라'][i % 2]} : 안녕`)
  const talk = { name: 'talk.txt', mimeType: 'text/plain', buffer: Buffer.from(`방 님과 카카오톡 대화\n저장한 날짜 : 2026년 12월 1일 오후 1:00\n\n${lines.join('\n')}`) }
  const bodies: string[] = []
  const open = async (userAgent?: string) => {
    const context = await browser.newContext({ baseURL, ...(userAgent && { userAgent }) })
    await context.route('**/e', (route) => {
      bodies.push(route.request().postData() ?? '')
      return route.fulfill({ status: 204 })
    })
    const page = await context.newPage()
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void (document.documentElement.dataset.copied = t) } })
    })
    return page
  }
  // 앱에서 들어온 주소, 넘기는 이름, 앱 안에서 센 유입
  for (const [ua, path, name, inflow] of [
    ['Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36;KAKAOTALK 2610000', '/', 'messenger', ['visit from_messenger device_android']],
    [IN_APP, '/', 'instagram', ['visit from_instagram device_iphone']],
    [IN_APP, '/#from=disquiet', 'disquiet', ['visit from_disquiet device_iphone']],
    [IN_APP, '/#r=1.AAAAinvalid', 'none', ['visit']], // 공유 링크로 들어온 사람은 유입이 아니다
  ] as const) {
    bodies.length = 0
    const app = await open(ua)
    await app.goto(path)
    if (path.startsWith('/#r=')) await app.getByRole('button', { name: '처음으로' }).click()
    if (ua !== IN_APP) await app.getByText('안 열리나요?').click()
    await app.getByRole('button', { name: '주소 복사' }).click()
    await expect(app.getByText('복사했습니다')).toBeVisible()
    const url = (await app.locator('html').getAttribute('data-copied'))!
    expect(url).toBe(`${new URL(baseURL!).origin}/#via=${name}`) // 결과나 이름은 실리지 않는다
    await app.context().close()

    const page = await open()
    await page.goto(url)
    await expect.poll(() => bodies).toEqual([...inflow, 'visit'])
    expect(await page.evaluate(() => location.href)).toBe(`${new URL(baseURL!).origin}/`)
    await page.locator('input[type=file]').first().setInputFiles(talk)
    await expect.poll(() => bodies.at(-1)).toBe(`analyze_done android people_2 messages_under_1000 from_${name}`)
    expect(bodies.filter((b) => b.startsWith('visit from_'))).toHaveLength(inflow[0] === 'visit' ? 0 : 1)
    await page.context().close()
  }
  // 목록에 없는 값은 버리고 여느 방문처럼 센다
  bodies.length = 0
  const page = await open()
  await page.goto('/#via=secret-name')
  await expect.poll(() => bodies).toEqual([`visit from_direct ${deviceName()}`])
  expect(await page.evaluate(() => location.hash)).toBe('')
  await page.context().close()
})

test('추적 거부를 켜면 안내 열람과 선택 취소도 세지 않고, 공유 링크로 들어온 방문에는 유입 경로가 없다', async ({ browser, baseURL }) => {
  const open = async (optOut: boolean) => {
    const context = await browser.newContext({ baseURL })
    const bodies: string[] = []
    await context.route('**/e', (route) => {
      bodies.push(route.request().postData() ?? '')
      return route.fulfill({ status: 204 })
    })
    if (optOut) await context.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }))
    return { context, bodies, page: await context.newPage() }
  }
  const off = await open(true)
  await off.page.goto('/')
  await off.page.locator('input[type=file]').first().dispatchEvent('cancel', { bubbles: true })
  await off.page.goto('/guide')
  await off.page.waitForLoadState('networkidle')
  expect(off.bodies).toEqual([])
  await off.context.close()

  const link = await open(false)
  await link.page.goto('/#r=1.AAAAinvalid')
  await link.page.getByRole('button', { name: '처음으로' }).click()
  await expect.poll(() => link.bodies).toEqual(['visit'])
  await link.context.close()
})

test('다른 앱 안에서도 저장이 막힐 수 있음을 알리고, 장 저장은 길게 누르기로 안내한다', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, userAgent: IN_APP, hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  await context.route('**/e', (route) => route.fulfill({ status: 204 }))
  const page = await context.newPage()
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined }))
  await page.goto('/')
  await expect(page.getByText('인스타그램 안에서는 파일 고르기가 안 될 수 있어요.')).toBeVisible()
  await page.getByRole('button', { name: '샘플로 체험하기' }).click()
  await page.getByRole('button', { name: '이 장 저장' }).click()
  const dialog = page.getByRole('dialog', { name: '이미지 저장' })
  await expect(dialog).toContainText('길게 눌러')
  await dialog.getByRole('button', { name: '닫기' }).click()
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByText('인스타그램 안에서는 이미지 저장이 안 될 수 있어요.')).toBeVisible()
  await context.close()
})
