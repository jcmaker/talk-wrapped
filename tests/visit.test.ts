import { afterEach, expect, test, vi } from 'vitest'
import { cancelled, deviceOf, handedOrigin, sourceOf, taggedSource, visit } from '../src/visit.ts'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const SAFARI = `${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; SM-S931N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'

afterEach(() => vi.unstubAllGlobals())

test.each([
  ['', SAFARI, 'from_direct'],
  // 인앱 브라우저는 Referer가 비어도 이름으로 안다
  ['', `${ANDROID};KAKAOTALK 2410550`, 'from_messenger'],
  ['', `${ANDROID} Line/15.9.0/IAB`, 'from_messenger'],
  ['', `${IPHONE} Mobile/15E148 Instagram 385.0.0.30.76`, 'from_instagram'],
  ['', `${IPHONE} Mobile/15E148 Barcelona 400.0.0.1`, 'from_threads'],
  ['', `${ANDROID.replace('SM-S931N', 'SM-S931N; wv')} Barcelona 400.0`, 'from_threads'],
  ['', `${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/515.0.0.40.108]`, 'from_other'],
  ['', `${IPHONE} Mobile/15E148 NAVER(inapp; search; 2000; 12.12.51; 16PRO)`, 'from_other'],
  // 아는 앞 페이지가 앱 이름보다 먼저다
  ['https://m.search.naver.com/search.naver?query=비밀', `${IPHONE} Mobile/15E148 NAVER(inapp; search; 2000)`, 'from_search'],
  ['https://news.hada.io/topic?id=1', `${ANDROID};KAKAOTALK 2410550`, 'from_geeknews'],
  ['https://l.instagram.com/?u=x', ANDROID, 'from_instagram'],
  ['https://l.threads.com/', ANDROID, 'from_threads'],
  ['https://www.threads.net/@a', MAC, 'from_threads'],
  ['https://disquiet.io/', MAC, 'from_disquiet'],
  ['https://www.google.com/', MAC, 'from_search'],
  ['https://www.google.co.kr/', MAC, 'from_search'],
  ['https://www.google.com.au/', MAC, 'from_search'],
  ['https://www.bing.com/', MAC, 'from_search'],
  ['https://search.daum.net/search?q=x', MAC, 'from_search'],
  ['android-app://com.google.android.googlequicksearchbox/', ANDROID, 'from_search'],
  ['android-app://com.kakao.talk/', ANDROID, 'from_messenger'],
  ['https://m.blog.naver.com/x/1', ANDROID, 'from_blog'],
  ['https://someone.tistory.com/1', MAC, 'from_blog'],
  ['https://velog.io/@a/b', MAC, 'from_blog'],
  // 이름만 비슷하거나 목록에 없는 곳
  ['https://google.com.evil.example/', MAC, 'from_other'],
  ['https://docs.google.com/', MAC, 'from_other'],
  ['https://notinstagram.com/', MAC, 'from_other'],
  ['https://github.com/', MAC, 'from_github'],
  ['https://gist.github.com/', MAC, 'from_other'],
  ['엉뚱한 값', MAC, 'from_other'],
])('유입 경로: %s', (referrer, ua, source) => {
  expect(sourceOf(referrer, ua)).toBe(source)
})

test.each([
  [ANDROID, 5, 'device_android'],
  [SAFARI, 5, 'device_iphone'],
  [MAC, 5, 'device_iphone'], // iPadOS
  [MAC, 0, 'device_pc'],
  ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10, 'device_pc'],
  ['Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)', 0, 'device_pc'],
  ['Mozilla/5.0 (PlayStation; PlayStation 5/2.26)', 0, 'device_other'],
  ['', 0, 'device_other'],
])('방문 기기: %s (터치 %i)', (ua, touch, device) => {
  expect(deviceOf(ua, touch)).toBe(device)
})

test('홍보 표시는 목록에 있는 것만 받고, 톡방 주소는 PC에서 열면 따로 센다', () => {
  for (const name of ['instagram', 'threads', 'geeknews', 'disquiet', 'blog', 'github']) expect(taggedSource(name, 'device_pc')).toBe(`from_${name}`)
  expect(['device_android', 'device_iphone', 'device_other', 'device_pc'].map((d) => taggedSource('talk', d as 'device_pc'))).toEqual(['from_messenger', 'from_messenger', 'from_messenger', 'from_messenger_pc'])
  for (const bad of ['', 'TALK', 'talk&x=1', 'search', 'direct', '김민준', 'constructor', '__proto__']) expect(taggedSource(bad, 'device_pc'), bad).toBeNull()
})

test('넘겨받은 유입 경로는 목록에 있는 이름만 쓴다', () => {
  for (const name of ['messenger', 'messenger_pc', 'instagram', 'direct', 'none']) expect(handedOrigin(name)).toBe(`from_${name}`)
  for (const bad of ['', 'talk', 'from_messenger', 'messenger ', '김민준', 'constructor']) expect(handedOrigin(bad), bad).toBeNull()
})

test('사이트 안에서 옮겨 온 방문에는 구간을 붙이지 않는다', () => {
  vi.stubGlobal('navigator', { userAgent: ANDROID, maxTouchPoints: 5 })
  vi.stubGlobal('location', { hostname: 'talkwrapped.com' })
  vi.stubGlobal('document', { referrer: 'https://talkwrapped.com/guide' })
  expect(visit()).toBe('visit')
  vi.stubGlobal('document', { referrer: '' })
  expect(visit()).toBe('visit from_direct device_android')
  expect(cancelled()).toBe('pick_cancel device_android')
})
