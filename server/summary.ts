// /stats 맨 위의 요약. 저장된 합계만으로 정해진 규칙에 따라 계산한다. 이유는 docs/adr/0022
import type { DEVICES, REASONS, SOURCES } from '../src/events.ts'

export interface Row { day: string; event: string; n: number }

/** 유입 경로·기기·선택 취소·완주 갈래를 온전히 센 첫날. 그 전 날짜를 넣으면 비율이 틀어진다 */
export const SPLIT_FROM = '2026-12-26'
/** 분모가 이보다 작으면 비율을 말하지 않는다 */
export const ENOUGH = 20
const EARLY = '아직 적어서 판단하기 이릅니다'
export const HOLD = '보류'

export const SOURCE_NAMES: Record<(typeof SOURCES)[number], string> = {
  from_direct: '직접·알 수 없음',
  from_messenger: '메신저',
  from_messenger_pc: 'PC 메신저',
  from_instagram: '인스타그램',
  from_threads: 'Threads',
  from_search: '검색',
  from_blog: '블로그',
  from_geeknews: 'GeekNews',
  from_disquiet: '디스콰이엇',
  from_github: 'GitHub',
  from_other: '기타',
}
export const DEVICE_NAMES: Record<(typeof DEVICES)[number], string> = { device_android: 'Android', device_iphone: 'iPhone·iPad', device_pc: 'PC', device_other: '기타' }
export const REASON_NAMES: Record<(typeof REASONS)[number], string> = { format: '모르는 형식', file: '비었거나 깨진 파일', limit: '크기·시간 초과', crash: '예외' }

export const add = (rows: Row[], ...events: string[]) => rows.reduce((s, r) => s + (events.includes(r.event) ? r.n : 0), 0)
export const num = (n: number) => n.toLocaleString('ko-KR')
export const percent = (n: number, of: number) => (n > 0 && n / of < 0.01 ? '1% 미만' : `${Math.round((n / of) * 100)}%`)
export const over = (n: number, of: number) => `${num(n)} ÷ ${num(of)}`

export const shift = (day: string, by: number) => new Date(Date.parse(day) + by * 86_400_000).toISOString().slice(0, 10)
/** today를 포함한 최근 days일. days가 없으면 전부 */
export const recent = (rows: Row[], today: string, days?: number) => (days ? rows.filter((r) => r.day > shift(today, -days) && r.day <= today) : rows)

/** 나눠 센 숫자를 쓸 행과, 고른 기간보다 범위가 좁을 때 그 자리에 적을 말 */
export const splitOf = (rows: Row[]) => ({ split: rows.filter((r) => r.day >= SPLIT_FROM), scope: rows.some((r) => r.day < SPLIT_FROM) ? `${SPLIT_FROM}부터` : '' })
/** 이름 아래에 적는 범위 */
export const under = (scope: string) => (scope ? `<br><small>${scope}</small>` : '')

/** 최근 span일과 직전 span일. 견줄 수 없으면 why에 까닭이 있다. 화면의 모든 증감은 이것을 쓴다. splitOnly면 나눠 세기 시작한 날부터만 기록이 있는 것으로 본다 */
export function compare(all: Row[], testDays: ReadonlySet<string>, today: string, span: number, events: string[], splitOnly = false) {
  const start = shift(today, 1 - 2 * span)
  const first = all.reduce((min, r) => (r.day < min ? r.day : min), today)
  const now = add(recent(all, today, span), ...events)
  const before = add(recent(all, shift(today, -span), span), ...events)
  const by = Math.round(((now - before) / before) * 100)
  const why =
    first > start || (splitOnly && start < SPLIT_FROM) ? '직전 기간의 기록이 없습니다'
    : [...testDays].some((d) => d >= start && d <= today) ? '테스트 날짜가 끼어 견주지 않습니다'
    : before < ENOUGH ? HOLD : ''
  return { now, before, by, why, text: `${by > 0 ? '+' : by < 0 ? '−' : ''}${Math.abs(by)}%` }
}

/** 이름별 횟수를 많은 순으로. 0은 뺀다 */
const ranked = (rows: Row[], event: string, names: Record<string, string>) =>
  Object.entries(names).map(([key, name]) => ({ name, n: add(rows, `${event}:${key}`) })).filter((x) => x.n).toSorted((a, b) => b.n - a.n)

/** 맨 위에 둘 문장, 테스트 날짜 안내, 접어 둘 계산표. all은 테스트 날짜를 뺄지 정한 뒤의 모든 날, days는 고른 기간. 없으면 전체를 보고 추이만 7일로 견준다 */
export function summary(all: Row[], testDays: ReadonlySet<string>, without: boolean, today: string, days?: number) {
  const rows = recent(all, today, days)
  const { split, scope } = splitOf(rows)
  /** 문장의 괄호 안에 붙이는 범위 */
  const from = scope && `, ${scope}`
  const sentences: string[] = []
  const line = (name: string, value: string, how: string) => `<tr><th>${name}</th><td>${value}</td><td>${how}</td></tr>`
  const rate = (name: string, n: number, of: number, range = '') => line(name + under(range), of < ENOUGH ? HOLD : percent(n, of), over(n, of))
  const group = (name: string, lines: string[]) => `<tr><th colspan="3">${name}</th></tr>\n${lines.join('\n')}`

  const span = days ?? 7
  const trend = (name: string, event: string) => {
    const { now, before, by, why, text } = compare(all, testDays, today, span, [event])
    const how = `${num(before)} → ${num(now)}`
    if (why) return line(name, why, before ? how : `최근 ${span}일 ${num(now)}`)
    if (event === 'visit' && Math.abs(by) >= 20) sentences.push(`방문이 직전 ${span}일보다 ${Math.abs(by)}% ${by > 0 ? '늘었습니다' : '줄었습니다'}(${how}).`)
    return line(name, text, how)
  }
  const trends = [trend('방문', 'visit'), trend('분석 완료', 'analyze_done')]
  const best = [...new Set(rows.map((r) => r.day))].map((day) => ({ day, n: add(rows.filter((r) => r.day === day), 'visit') })).toSorted((a, b) => b.n - a.n)[0]
  if (best?.n) trends.push(line('방문이 가장 많았던 날', best.day, `${num(best.n)}${testDays.has(best.day) ? ' (테스트 포함)' : ''}`))

  const cancel = add(split, 'pick_cancel')
  const tries = cancel + add(split, 'analyze_done', 'analyze_fail')
  const byDevice = Object.entries(DEVICE_NAMES).map(([key, name]) => ({ name, n: add(split, `pick_cancel:${key}`), of: add(split, `visit:${key}`) })).filter((x) => x.n || x.of)
  const [android, iphone] = [DEVICE_NAMES.device_android, DEVICE_NAMES.device_iphone].map((name) => byDevice.find((x) => x.name === name))
  if (android?.n && iphone?.n && android.n + iphone.n >= ENOUGH && Math.min(android.of, iphone.of) >= ENOUGH) {
    const [high, low] = android.n / android.of >= iphone.n / iphone.of ? [android, iphone] : [iphone, android]
    const times = high.n / high.of / (low.n / low.of)
    if (times >= 1.5) sentences.push(`방문 대비 파일 선택 취소는 ${high.name} 쪽이 ${low.name}의 ${times.toFixed(1)}배입니다(${over(high.n, high.of)}, ${over(low.n, low.of)}${from}).`)
  }
  if (tries >= ENOUGH && cancel / tries >= 0.2) sentences.push(`파일을 올리려던 시도의 ${percent(cancel, tries)}가 선택 취소로 끝났습니다(${over(cancel, tries)}${from}).`)

  const failed = add(rows, 'analyze_fail')
  const [reason] = ranked(rows, 'analyze_fail', REASON_NAMES)
  if (reason && failed >= ENOUGH && reason.n / failed >= 0.5) sentences.push(`분석 실패의 ${percent(reason.n, failed)}는 원인이 ‘${reason.name}’입니다(${over(reason.n, failed)}).`)

  const sources = ranked(split, 'visit', SOURCE_NAMES)
  const known = sources.reduce((s, x) => s + x.n, 0)
  if (known >= ENOUGH) sentences.push(`가장 많은 유입 경로는 ‘${sources[0]!.name}’, ${percent(sources[0]!.n, known)}입니다(${over(sources[0]!.n, known)}${from}).`)
  const devices = ranked(split, 'visit', DEVICE_NAMES)
  const seen = devices.reduce((s, x) => s + x.n, 0)

  // 채널별 전환은 표본이 모자라도 그렇다고 적는다. 경로를 모르는 것은 채널이 아니므로 뺀다
  const channels = Object.entries(SOURCE_NAMES)
    .filter(([key]) => key !== 'from_direct' && key !== 'from_other')
    .map(([key, name]) => ({ name, n: add(split, `analyze_done:${key}`), of: add(split, `visit:${key}`) }))
    .filter((x) => x.of >= ENOUGH)
    .toSorted((a, b) => b.n / b.of - a.n / a.of)
  const [top] = channels
  const channel = !top
    ? `채널별 전환은 ${EARLY}(${scope && `${scope} `}방문이 ${ENOUGH}회 이상인 채널이 없습니다).`
    : !top.n
      ? `${scope && `${scope} `}방문이 충분한 채널 가운데 분석까지 간 곳이 아직 없습니다.`
      : `${channels.length > 1 ? '방문 대비 분석 완료가 가장 높은 채널은' : '방문 대비 분석 완료를 말할 수 있는 채널은 하나,'} ‘${top.name}’, ${percent(top.n, top.of)}입니다(${over(top.n, top.of)}${from}).`

  const [links, opens] = [add(rows, 'link_create'), add(rows, 'link_open')]
  if (links >= ENOUGH) sentences.push(`링크 하나가 평균 ${(opens / links).toFixed(1)}번 열렸습니다(${over(opens, links)}).`)

  const done = add(rows, 'analyze_done')
  const tested = [...testDays].filter((d) => rows.some((r) => r.day === d))
  const test = without ? '테스트 날짜는 뺐습니다.' : tested.length ? `테스트 날짜(${tested.join(', ')})가 들어 있습니다.` : '테스트 날짜는 없습니다.'
  const callout = `<h2>요약: ${days ? `최근 ${days}일` : '전체 기간'}</h2>
<ul>${[channel, ...sentences.slice(0, 2)].map((s) => `<li>${s}</li>`).join('')}</ul>
<p class="note">‘${HOLD}’는 분모가 ${ENOUGH}보다 작아 ${EARLY.replace('이릅니다', '이르다는')} 뜻입니다.</p>`
  const table = `<table class="summary"><tr><th>항목</th><th>값</th><th>셈</th></tr>
${group('단계별 전환', [
    rate('방문 → 분석 완료', done, add(rows, 'visit')),
    rate('분석 완료 → 내 파일 완주', add(split, 'story_end:file'), add(split, 'analyze_done'), scope),
    rate('분석 완료 → 저장·링크 만들기', add(rows, 'card_save', 'slide_save', 'link_create'), done),
    line('링크 1개당 열람', links < ENOUGH ? HOLD : `${(opens / links).toFixed(1)}번`, over(opens, links)),
  ])}
${group('막힘', [
    rate('파일 선택 취소 ÷ 올리려던 시도', cancel, tries, scope),
    ...byDevice.map((x) => rate(`${x.name}: 취소 ÷ 방문`, x.n, x.of, scope)),
    reason ? rate(`가장 많은 실패 원인: ${reason.name}`, reason.n, failed) : line('가장 많은 실패 원인', '실패가 없습니다', '0'),
  ])}
${group('유입', [...sources.slice(0, 3).map((x) => rate(x.name, x.n, known, scope)), ...devices.map((x) => rate(`기기: ${x.name}`, x.n, seen, scope))])}
${group(`추이: 최근 ${span}일과 직전 ${span}일(오늘은 아직 끝나지 않았습니다)`, trends)}</table>
<p>‘올리려던 시도’는 선택 취소, 분석 완료, 분석 실패를 더한 것입니다. 저장과 링크 만들기에는 샘플이나 받은 링크에서 한 것도 들어 있어 100%를 넘을 수 있습니다.</p>
<p>지금은 알 수 없는 것: 사람 수, 유입 경로별 완주와 저장, 기기별 분석 완료와 실패. 이 조합은 저장하지 않습니다.</p>`
  return { callout, test, table }
}
