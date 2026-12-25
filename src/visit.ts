import type { Cancelled, DEVICES, SOURCES, Visit } from './events.ts'
import { detectInApp, guessDevice } from './landing/inApp.ts'

type Source = (typeof SOURCES)[number]
type Device = (typeof DEVICES)[number]

/** 앞 페이지의 호스트 → 구간. Android 앱은 Referer에 `android-app://패키지`를 준다 */
const HOSTS: [Source, RegExp][] = [
  ['from_messenger', /^(open\.kakao\.com|com\.kakao\.talk|jp\.naver\.line\.android|t\.me|web\.telegram\.org|org\.telegram\.messenger)$/],
  ['from_threads', /(^|\.)threads\.(net|com)$|^com\.instagram\.barcelona$/],
  ['from_instagram', /(^|\.)instagram\.com$|^com\.instagram\.android$/],
  ['from_geeknews', /^news\.hada\.io$/],
  ['from_disquiet', /(^|\.)disquiet\.io$/],
  ['from_blog', /^(m\.)?blog\.naver\.com$|(^|\.)(tistory\.com|velog\.io|brunch\.co\.kr|medium\.com|blogspot\.com|wordpress\.com)$/],
  ['from_search', /^(www\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$|^com\.google\.android\.googlequicksearchbox$|^(m\.)?search\.(naver\.com|daum\.net)$|^((www|cn)\.)?bing\.com$|^duckduckgo\.com$|(^|\.)search\.yahoo\.(com|co\.jp)$/],
]

const hostOf = (referrer: string) => {
  try {
    return new URL(referrer).hostname
  } catch {
    return ''
  }
}

/** 어디서 왔는지. 아는 앞 페이지가 있으면 그것을, 없으면 인앱 브라우저의 이름을 본다 */
export function sourceOf(referrer: string, ua: string): Source {
  const host = hostOf(referrer)
  const known = HOSTS.find(([, re]) => re.test(host))
  if (known) return known[0]
  if (/Barcelona/.test(ua)) return 'from_threads' // Threads 앱. 이름 모르는 웹뷰로 잡히므로 먼저 본다
  const app = detectInApp(ua)
  if (app === 'kakaotalk' || app === 'line') return 'from_messenger'
  if (app === 'instagram') return 'from_instagram'
  return app || referrer ? 'from_other' : 'from_direct'
}

/** iPad는 iPhone과 함께 센다. PC는 Windows·Mac·Linux·ChromeOS다 */
export function deviceOf(ua: string, maxTouchPoints: number): Device {
  const device = guessDevice(ua, maxTouchPoints)
  if (device === 'android' || device === 'iphone') return `device_${device}`
  return /Windows|Macintosh|X11|Linux|CrOS/.test(ua) ? 'device_pc' : 'device_other'
}
const here = () => deviceOf(navigator.userAgent, navigator.maxTouchPoints)

/** 첫 화면 방문. 사이트 안에서 옮겨 온 것은 유입이 아니므로 구간 없이 횟수만 센다 */
export function visit(): Visit {
  if (document.referrer && hostOf(document.referrer) === location.hostname) return 'visit'
  return `visit ${sourceOf(document.referrer, navigator.userAgent)} ${here()}`
}

export const cancelled = (): Cancelled => `pick_cancel ${here()}`
