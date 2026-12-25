import { type Cancelled, type DEVICES, ORIGINS, type SOURCES, type Visit } from './events.ts'
import { detectInApp, guessDevice } from './landing/inApp.ts'

type Source = (typeof SOURCES)[number]
type Origin = (typeof ORIGINS)[number]
type Device = (typeof DEVICES)[number]

/** 앞 페이지의 호스트 → 구간. Android 앱은 Referer에 `android-app://패키지`를 준다 */
const HOSTS: [Source, RegExp][] = [
  ['from_messenger', /^(open\.kakao\.com|com\.kakao\.talk|jp\.naver\.line\.android|t\.me|web\.telegram\.org|org\.telegram\.messenger)$/],
  ['from_threads', /(^|\.)threads\.(net|com)$|^com\.instagram\.barcelona$/],
  ['from_instagram', /(^|\.)instagram\.com$|^com\.instagram\.android$/],
  ['from_geeknews', /^news\.hada\.io$/],
  ['from_disquiet', /(^|\.)disquiet\.io$/],
  ['from_github', /^github\.com$/],
  ['from_blog', /^(m\.)?blog\.naver\.com$|(^|\.)(tistory\.com|velog\.io|brunch\.co\.kr|medium\.com|blogspot\.com|wordpress\.com)$/],
  ['from_search', /^(www\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$|^com\.google\.android\.googlequicksearchbox$|^(m\.)?search\.(naver\.com|daum\.net)$|^((www|cn)\.)?bing\.com$|^duckduckgo\.com$|(^|\.)search\.yahoo\.(com|co\.jp)$/],
]

/** 홍보 주소 끝의 표시 `/#from=…` → 구간. 채널별 주소는 docs/operations.md */
const TAGS = new Map<string, Source>([
  ['talk', 'from_messenger'],
  ['instagram', 'from_instagram'],
  ['threads', 'from_threads'],
  ['geeknews', 'from_geeknews'],
  ['disquiet', 'from_disquiet'],
  ['blog', 'from_blog'],
  ['github', 'from_github'],
])
let tag = ''
/** 인앱 브라우저가 `/#via=…`로 넘겨준 유입 경로. 방문은 그쪽에서 이미 셌다 */
let via = ''
/** 이 페이지의 유입 경로. 분석 완료에 붙인다. 메모리에만 있으므로 페이지를 떠나면 사라진다 */
let origin: Origin = 'from_none'
export const cameFrom = () => origin

/** 주소의 표시를 읽고 바로 지운다. 주소창의 주소를 다시 공유해도 채널이 따라가지 않는다. 공유 링크(#r=)는 건드리지 않는다 */
export function takeTag() {
  const [, kind, value = ''] = /^#(from|via)=(.*)$/.exec(location.hash) ?? []
  if (!kind) return
  if (kind === 'from') tag = value
  else via = value
  history.replaceState(history.state, '', location.pathname + location.search)
}

/** 다른 브라우저로 옮겨 갈 때 여는 주소. 첫 화면 주소에 유입 경로 이름만 붙인다. 지금 주소를 쓰지 않으므로 결과(#r=)는 실리지 않는다 */
export const handoffUrl = (site = location.origin) => `${site}/#via=${origin.slice('from_'.length)}`
/** 넘겨받은 이름. 목록에 없으면 null */
export const handedOrigin = (value: string): Origin | null => ORIGINS.find((o) => o === `from_${value}`) ?? null

/** 목록에 없는 표시면 null. 톡방에 올린 주소를 PC에서 열면 따로 센다. PC 메신저는 앞 페이지도 앱 이름도 주지 않아 이 표시로만 안다 */
export function taggedSource(value: string, device: Device): Source | null {
  if (value === 'talk' && device === 'device_pc') return 'from_messenger_pc'
  return TAGS.get(value) ?? null
}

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

/** 첫 화면 방문. 주소의 표시가 있으면 그것만 본다. 사이트 안에서 옮겨 왔거나, 인앱 브라우저에서 넘어왔거나, 다시 연 것은 유입이 아니므로 구간 없이 횟수만 센다 */
export function visit(): Visit {
  const handed = handedOrigin(via)
  if (handed) {
    origin = handed // 분석 완료에만 쓴다. 방문의 유입 경로로 또 더하면 한 사람이 두 번 세어진다
    return 'visit'
  }
  const device = here()
  const tagged = taggedSource(tag, device)
  if (tagged) return `visit ${(origin = tagged)} ${device}`
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  if (entry?.type === 'reload' || entry?.type === 'back_forward') return 'visit'
  if (document.referrer && hostOf(document.referrer) === location.hostname) return 'visit'
  return `visit ${(origin = sourceOf(document.referrer, navigator.userAgent))} ${device}`
}

export const cancelled = (): Cancelled => `pick_cancel ${here()}`
