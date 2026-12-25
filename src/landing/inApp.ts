export type InApp = 'kakaotalk' | 'instagram' | 'facebook' | 'line' | 'naver' | 'other'
export type Device = 'android' | 'iphone' | 'windows' | 'mac'

const IN_APP: [InApp, RegExp][] = [
  ['kakaotalk', /KAKAOTALK/i],
  ['instagram', /Instagram/],
  ['facebook', /FBAN|FBAV/],
  ['line', /\bLine\//],
  ['naver', /NAVER\(inapp/],
  // 이름을 모르는 앱. Android 웹뷰는 `; wv)`를 달고, iOS 웹뷰에는 Safari가 없다
  ['other', /; wv\)|\((?:iPhone|iPad|iPod)(?!.*Safari\/)/],
]

/** 메신저·SNS 앱 안에서 열린 브라우저인지. 아니면 null */
export function detectInApp(ua: string): InApp | null {
  return IN_APP.find(([, re]) => re.test(ua))?.[0] ?? null
}

/** 카카오톡 인앱 브라우저에서 기본 브라우저로 여는 주소 */
export const kakaoExternalUrl = (href: string) => `kakaotalk://web/openExternal?url=${encodeURIComponent(href)}`

/** 내보내기 안내의 기본 탭. iPad는 Mac인 척하므로 터치 지원 여부로 가른다 */
export function guessDevice(ua: string, maxTouchPoints: number): Device {
  if (/Android/i.test(ua)) return 'android'
  if (/iPhone|iPad|iPod/.test(ua)) return 'iphone'
  if (/Macintosh/.test(ua)) return maxTouchPoints > 1 ? 'iphone' : 'mac'
  return 'windows'
}

export const FILE_HELP = '파일이 안 보이나요?'
/** 안내 페이지에서 그 기기의 "파일이 안 보이나요?" 위치. PC는 저장할 때 위치를 고르므로 순서로 보낸다 */
export const fileHelpHref = (device: Device) => `/guide#${device}${device === 'android' || device === 'iphone' ? '-find' : ''}`
/** 지금 접속한 기기 */
export const thisDevice = () => guessDevice(navigator.userAgent, navigator.maxTouchPoints)
