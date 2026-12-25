import { expect, test } from 'vitest'
import { GUIDES } from '../src/landing/guides.ts'
import { detectInApp, fileHelpHref, guessDevice, kakaoExternalUrl } from '../src/landing/inApp.ts'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; SM-S931N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'

test.each([
  [`${IPHONE} Mobile/15E148 KAKAOTALK 25.5.0`, 'kakaotalk'],
  [`${ANDROID};KAKAOTALK 2410550`, 'kakaotalk'],
  [`${IPHONE} Mobile/15E148 Instagram 385.0.0.30.76`, 'instagram'],
  [`${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/515.0.0.40.108]`, 'facebook'],
  [`${ANDROID} Line/15.9.0/IAB`, 'line'],
  [`${IPHONE} Mobile/15E148 NAVER(inapp; search; 2000; 12.12.51; 16PRO)`, 'naver'],
  [`${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`, null],
  [`${ANDROID.replace('SM-S931N', 'SM-S931N; wv')} Barcelona 400.0`, 'other'],
  [`${IPHONE} Mobile/15E148 SomeApp/1.0`, 'other'],
  [`${IPHONE} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`, null],
  [ANDROID, null],
  [MAC, null],
  [WINDOWS, null],
])('인앱 브라우저 감지: %s', (ua, app) => {
  expect(detectInApp(ua)).toBe(app)
})

test('카카오톡 외부 열기 주소는 해시와 쿼리까지 보존한다', () => {
  const href = 'https://example.com/?a=1&b=2#r=가나+/='
  const url = kakaoExternalUrl(href)
  expect(url).toMatch(/^kakaotalk:\/\/web\/openExternal\?url=[^&#]+$/)
  expect(decodeURIComponent(url.split('url=')[1]!)).toBe(href)
})

test.each([
  [ANDROID, 5, 'android'],
  [IPHONE, 5, 'iphone'],
  [MAC, 5, 'iphone'], // iPadOS
  [MAC, 0, 'mac'],
  [WINDOWS, 10, 'windows'],
])('기기 추정: %s (터치 %i)', (ua, touch, device) => {
  expect(guessDevice(ua, touch)).toBe(device)
})

test('파일 찾기 도움말은 휴대폰이면 그 기기의 도움말로, PC면 순서로 보낸다', () => {
  expect(GUIDES.map((g) => fileHelpHref(g.id))).toEqual(['/guide#android-find', '/guide#iphone-find', '/guide#windows', '/guide#mac'])
})

test('홈에도 나오는 안내에는 메신저 이름이 없다(docs/adr/0017)', () => {
  expect(JSON.stringify(GUIDES)).not.toMatch(/카카오톡|카톡|kakaotalk/i)
})
