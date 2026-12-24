// /stats 화면. 서버가 HTML과 SVG를 그린다. 브라우저용 번들(src/)에서는 부르지 않는다.
// CSP가 인라인 스타일·스크립트와 폼 전송을 막으므로 CSS와 스크립트는 같은 주소의 ?format=css, ?format=js로 준다. 둘 다 비밀번호 뒤에 있다.
import { readdirSync } from 'node:fs'
import { FORMATS, MESSAGES, PEOPLE } from '../src/events.ts'

export interface Row { day: string; event: string; n: number }
export type Range = { key: 'all' | '7' | '30' | 'custom'; from: string; to: string }

const DAY = 86_400_000
export const shift = (day: string, by: number) => new Date(Date.parse(day) + by * DAY).toISOString().slice(0, 10)
/** 한국 시간의 날짜와 시각 */
export const kst = (now: number) => new Date(now + 9 * 3600_000).toISOString()
const isDay = (s: string | null): s is string => !!s && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s)

/** 합계에서 뺄 날짜. 환경 변수 STATS_TEST_DAYS="2026-12-25,2026-12-26". 저장된 숫자는 건드리지 않는다 */
export const parseTestDays = (s = '') => new Set(s.split(',').map((d) => d.trim()).filter(isDay))

/** 주소의 days=7|30 또는 from·to. 둘 다 끝 날짜를 포함한다. 잘못된 값은 전체로 본다 */
export function readRange(q: URLSearchParams, first: string, today: string): Range {
  const days = q.get('days')
  if (days === '7' || days === '30') return { key: days, from: shift(today, 1 - Number(days)), to: today }
  const [a, b] = [q.get('from'), q.get('to')]
  if (!isDay(a) && !isDay(b)) return { key: 'all', from: first, to: today }
  const [from, to] = [isDay(a) ? a : first, isDay(b) ? b : today].toSorted() as [string, string]
  return { key: 'custom', from, to }
}

export const pick = (rows: Row[], { from, to }: Pick<Range, 'from' | 'to'>, skip: ReadonlySet<string>) => rows.filter((r) => r.day >= from && r.day <= to && !skip.has(r.day))
export function sum(rows: Row[]) {
  const total: Record<string, number> = {}
  for (const { event, n } of rows) total[event] = (total[event] ?? 0) + n
  return total
}

/** 화면에 보이는 지표. 여러 이벤트를 더한 것은 여기서만 정한다 */
const METRICS = {
  visit: { name: '방문', events: ['visit'], means: '첫 화면이 보인 횟수. 페이지를 한 번 여는 동안 한 번' },
  analyze: { name: '분석 완료', events: ['analyze_done'], means: '올린 파일의 결산이 나온 횟수' },
  finish: { name: '스토리 완주', events: ['story_end'], means: '스토리를 끝까지 넘긴 횟수(샘플·공유 링크로 본 것 포함)' },
  save: { name: '카드·장 저장', events: ['card_save', 'slide_save'], means: '이미지를 저장하거나 공유한 횟수' },
  create: { name: '링크 만들기', events: ['link_create'], means: '공유 링크를 복사한 횟수' },
  open: { name: '링크 열람', events: ['link_open'], means: '공유 링크로 결산이 열린 횟수' },
  sample: { name: '샘플 체험', events: ['sample_start'], means: '샘플 결산을 시작한 횟수' },
} as const
type Metric = keyof typeof METRICS
export const of = (total: Record<string, number>, m: Metric) => METRICS[m].events.reduce((s, e) => s + (total[e] ?? 0), 0)

export interface Bucket { from: string; to: string; total: Record<string, number>; test: boolean }
/** 빈 날을 0으로 채운다. 62일을 넘으면 7일씩, 53주를 넘으면 한 달씩 묶는다 */
export function buckets(rows: Row[], { from, to }: Pick<Range, 'from' | 'to'>, testDays: ReadonlySet<string>): { unit: '하루' | '7일' | '한 달'; list: Bucket[] } {
  const span = (Date.parse(to) - Date.parse(from)) / DAY + 1
  const unit = span <= 62 ? '하루' : span <= 371 ? '7일' : '한 달'
  const byDay = new Map<string, Row[]>()
  for (const r of rows) byDay.set(r.day, [...(byDay.get(r.day) ?? []), r])
  const list: Bucket[] = []
  let group: Row[] = []
  for (let day = from, i = 0; day <= to; day = shift(day, 1), i++) {
    if (!i || unit === '하루' || (unit === '7일' ? i % 7 === 0 : day.endsWith('-01'))) {
      group = []
      list.push({ from: day, to: day, total: {}, test: false })
    }
    const b = list.at(-1)!
    group.push(...(byDay.get(day) ?? []))
    b.to = day
    b.test ||= testDays.has(day)
    b.total = sum(group)
  }
  return { unit, list }
}

const n = (v: number) => v.toLocaleString('ko-KR')
const percent = (part: number, whole: number) => (whole ? `${((part / whole) * 100).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%` : '–')
const dots = (day: string) => day.replaceAll('-', '.')
const short = (day: string) => `${Number(day.slice(5, 7))}.${Number(day.slice(8))}`

/** 0부터 시작하는 깔끔한 눈금의 끝 */
export function ceil(max: number): number {
  if (max <= 4) return 4
  const unit = 10 ** Math.floor(Math.log10(max))
  return [1, 2, 4, 5, 10].map((k) => k * unit).find((v) => v >= max)!
}

function chart(metric: Metric, { list, unit }: ReturnType<typeof buckets>): string {
  const [W, H, L, T, B] = [360, 132, 48, 16, 20]
  const values = list.map((b) => of(b.total, metric))
  const top = ceil(Math.max(...values) * 1.15) // 최고값 숫자가 눈금선에 걸리지 않게
  const slot = (W - L) / list.length
  const w = Math.min(24, Math.max(1, slot - 2))
  const y = (v: number) => T + (H - T - B) * (1 - v / top)
  const peak = values.indexOf(Math.max(...values))
  const label = (b: Bucket) => (b.from === b.to ? dots(b.from) : `${dots(b.from)}–${dots(b.to)}`)
  const bars = list.map((b, i) => {
    const x = L + slot * i
    const [v, mid] = [values[i]!, x + slot / 2]
    const r = Math.min(3, w / 2, H - B - y(v))
    const bar = v ? `<path class="${b.test ? 'bar test' : 'bar'}" d="M${mid - w / 2} ${H - B}V${y(v) + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${H - B}z"/>` : ''
    return `<g><title>${label(b)} · ${METRICS[metric].name} ${n(v)}회${b.test ? ' · 테스트 날짜 포함' : ''}</title><rect class="hit" x="${x}" y="${T}" width="${slot}" height="${H - T - B}"/>${bar}</g>`
  })
  const anchor = (at: number) => (at < L + 24 ? 'start' : at > W - 24 ? 'end' : 'middle')
  const px = L + slot * (peak + 0.5)
  const ends = list.length > 1 ? [`<text x="${L}" y="${H - 5}">${short(list[0]!.from)}</text>`, `<text x="${W}" y="${H - 5}" text-anchor="end">${short(list.at(-1)!.to)}</text>`] : [`<text x="${px}" y="${H - 5}" text-anchor="middle">${short(list[0]!.from)}</text>`]
  return `<figure><figcaption><b>${METRICS[metric].name}</b> <span>${n(values.reduce((a, b) => a + b, 0))}회</span></figcaption>
<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${METRICS[metric].name} ${unit} 단위 막대. 가장 많은 때 ${label(list[peak]!)} ${n(values[peak]!)}회">
<path class="grid" d="M${L} ${y(top)}H${W}M${L} ${y(top / 2)}H${W}"/><path class="base" d="M${L} ${H - B}H${W}"/>
${[0, top / 2, top].map((v) => `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${n(v)}</text>`).join('')}
${bars.join('')}
${values[peak] ? `<text class="peak" x="${px}" y="${y(values[peak]!) - 4}" text-anchor="${anchor(px)}">${n(values[peak]!)}</text>` : ''}${ends.join('')}
</svg></figure>`
}

/** 가로 막대. CSP 때문에 style 속성을 쓸 수 없어 폭은 SVG 속성으로 준다 */
const meter = (part: number, whole: number) => `<svg class="meter" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="track" width="100" height="10"/><rect class="bar" width="${whole ? (part / whole) * 100 : 0}" height="10"/></svg>`

function flow(total: Record<string, number>): string {
  const steps = [
    ['방문', of(total, 'visit')],
    ['분석 완료', of(total, 'analyze')],
    ['스토리 완주', of(total, 'finish')],
    ['저장·공유', of(total, 'save') + of(total, 'create')],
  ] as const
  const most = Math.max(...steps.map((s) => s[1]))
  return `<ol class="flow">${steps
    .map(([name, v], i) => `<li><div><b>${name}</b><span>${n(v)}회</span></div>${meter(v, most)}<p>${i ? `방문 대비 ${percent(v, steps[0][1])} · 앞 단계 대비 ${percent(v, steps[i - 1]![1])}` : '기준'}</p></li>`)
    .join('')}</ol>`
}

const NAMES: Record<string, string> = {
  mac: 'Mac', windows: 'Windows', android: 'Android', ios: 'iPhone',
  people_2: '2명 이하', 'people_3-9': '3~9명', 'people_10+': '10명 이상',
  messages_under_1000: '1천 개 미만', 'messages_1000-9999': '1천~1만 개 미만', 'messages_10000-99999': '1만~10만 개 미만', 'messages_100000+': '10만 개 이상',
}
function split(title: string, keys: readonly string[], total: Record<string, number>): string {
  const values = keys.map((k) => total[`analyze_done:${k}`] ?? 0)
  const all = values.reduce((a, b) => a + b, 0)
  return `<section class="split"><h3>${title}</h3><ul>${keys.map((k, i) => `<li><div><b>${NAMES[k]}</b><span>${n(values[i]!)}회 · ${percent(values[i]!, all)}</span></div>${meter(values[i]!, all)}</li>`).join('')}</ul></section>`
}

export function page(rows: Row[], q: URLSearchParams, testDays: ReadonlySet<string>, now: number): string {
  const at = kst(now)
  const today = at.slice(0, 10)
  const withTest = q.get('test') === '1'
  const skip = withTest ? new Set<string>() : testDays
  const first = rows.reduce((a, r) => (r.day < a && !skip.has(r.day) ? r.day : a), today)
  const range = readRange(q, first, today)
  const all = sum(pick(rows, { from: first, to: today }, skip))
  const week = sum(pick(rows, { from: shift(today, -6), to: today }, skip))
  const month = sum(pick(rows, { from: shift(today, -29), to: today }, skip))
  const chosen = pick(rows, range, skip)
  const total = sum(chosen)
  // 시작일보다 앞은 어차피 비어 있다. 직접 아주 넓게 지정해도 그만큼 그리지 않는다
  const drawn = { from: range.from < first ? (range.to < first ? range.to : first) : range.from, to: range.to > today ? (range.from > today ? range.from : today) : range.to }
  const parts = buckets(chosen, drawn, testDays)

  const period: Record<string, string> = range.key === 'custom' ? { from: range.from, to: range.to } : range.key === 'all' ? {} : { days: range.key }
  const link = (params: Record<string, string>) => `?${new URLSearchParams({ ...params, ...(withTest && !('test' in params) && { test: '1' }) })}`.replace(/&/g, '&amp;')
  const tab = (key: Range['key'], name: string, params: Record<string, string>) => `<a href="${link(params)}"${range.key === key ? ' aria-current="true"' : ''}>${name}</a>`
  const file = (format: string) => `<a class="button" href="${link({ ...period, format, test: withTest ? '1' : '0' })}" download="talk-wrapped-stats-${range.from}_${range.to}.${format}">${format.toUpperCase()} 내려받기</a>`
  const tests = [...testDays].toSorted().map(dots).join(', ')
  const testNote = !tests ? '' : withTest ? `테스트 날짜(${tests})를 <b>넣은</b> 숫자입니다. <a href="${link({ ...period, test: '0' })}">빼고 보기</a>` : `테스트 날짜(${tests})를 뺀 숫자입니다. <a href="${link({ ...period, test: '1' })}">넣고 보기</a>`
  const COLS = ['visit', 'analyze', 'finish', 'save', 'create', 'open'] as const

  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Talk Wrapped 통계</title>
<link rel="stylesheet" href="?format=css"><script src="?format=js" defer></script></head>
<body><header><h1>Talk Wrapped 통계</h1><p>talkwrapped.com · ${dots(first)}부터 ${dots(today)}까지 · 사람 수가 아니라 횟수</p>${testNote && `<p class="note">${testNote}</p>`}</header>
<main>
<section aria-label="누적"><dl class="hero">${(['visit', 'analyze', 'save', 'create', 'open'] as const)
    .map((m) => `<div><dt>${METRICS[m].name}</dt><dd><strong>${n(of(all, m))}</strong><span>최근 7일 <b>${n(of(week, m))}</b></span><span>30일 <b>${n(of(month, m))}</b></span></dd></div>`)
    .join('')}</dl></section>
<nav aria-label="기간"><div class="tabs">${tab('all', '전체', {})}${tab('7', '최근 7일', { days: '7' })}${tab('30', '최근 30일', { days: '30' })}</div>
<div class="custom"${range.key === 'custom' ? ' data-on' : ''}><input type="date" id="from" aria-label="시작일" value="${range.from}" max="${today}"><span>–</span><input type="date" id="to" aria-label="끝일" value="${range.to}" max="${today}"><button type="button" id="go">적용</button></div></nav>
<p class="period">아래는 <b>${dots(range.from)} – ${dots(range.to)}</b>의 숫자입니다.</p>
<section><h2>추이</h2><p class="hint">막대 하나는 ${parts.unit}입니다. 가장 높은 막대에만 숫자를 적었습니다.${withTest && tests ? ' 흐린 막대에는 테스트 날짜가 들어 있습니다.' : ''}</p><div class="charts">${(['visit', 'analyze', 'save', 'open'] as const).map((m) => chart(m, parts)).join('')}</div></section>
<section><h2>방문에서 공유까지</h2><p class="hint">같은 사람을 따라간 비율이 아니라 횟수끼리 나눈 값입니다. 완주와 저장·공유에는 샘플과 공유 링크로 본 것도 들어가 100%를 넘을 수 있습니다.</p>${flow(total)}</section>
<section><h2>어떤 대화를 분석했나</h2><p class="hint">분석 완료 ${n(of(total, 'analyze'))}회를 세 가지로 따로 나눈 것입니다.</p><div class="splits">${split('내보낸 기기', FORMATS, total)}${split('톡방 인원', PEOPLE, total)}${split('메시지 수', MESSAGES, total)}</div></section>
<section><h2>숫자로 보기</h2><details><summary>${parts.unit} 단위 표 펼치기</summary><table><thead><tr><th scope="col">날짜</th>${['방문', '분석', '완주', '저장', '링크', '열람'].map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${parts.list
    .toReversed()
    .map((b) => `<tr><th scope="row">${parts.unit === '하루' ? dots(b.from).slice(2) : `${dots(b.from).slice(2)}~`}</th>${COLS.map((m) => `<td>${n(of(b.total, m))}</td>`).join('')}</tr>`)
    .join('')}</tbody><tfoot><tr><th scope="row">합계</th>${COLS.map((m) => `<td>${n(of(total, m))}</td>`).join('')}</tr></tfoot></table></details><p class="files">${file('csv')}${file('json')}</p></section>
</main>
<footer><h2>이 숫자의 기준</h2><dl>
<div><dt>조회 시각</dt><dd>${dots(today)} ${at.slice(11, 19)} (KST)</dd></div>
<div><dt>집계 기준</dt><dd>한국 시간(KST, UTC+9) 0시부터 24시까지를 하루로 셉니다. 오늘은 조회 시각까지입니다. 첫 기록은 ${dots(first)}입니다.</dd></div>
<div><dt>표시 기간</dt><dd>${dots(range.from)} – ${dots(range.to)}. 맨 위 숫자는 기간 선택과 상관없이 전체 누적입니다. 최근 7일·30일은 오늘을 포함합니다.</dd></div>
${tests && `<div><dt>테스트 날짜</dt><dd>${tests}. 개발 중 시험한 횟수가 섞인 날이라 ${withTest ? '원래는 빼지만 지금은 <b>넣었습니다</b>' : '모든 숫자에서 뺐습니다'}.</dd></div>`}
<div><dt>세는 것</dt><dd>고유 사용자 수가 아니라 <b>횟수</b>입니다. 쿠키·IP·식별자를 쓰지 않아 같은 사람이 여러 번 써도 구분하지 못합니다. 추적 거부(DNT·GPC)를 켠 브라우저는 세지 않습니다.</dd></div>
${Object.values(METRICS).map((m) => `<div><dt>${m.name}</dt><dd>${m.means}</dd></div>`).join('')}
</dl></footer></body></html>`
}

/** 서비스와 같은 글꼴 파일을 쓴다. 파일 이름의 해시는 빌드마다 달라서 찾아서 적는다. 없으면 기기 글꼴로 나온다 */
function fontFaces(dir: string): string {
  try {
    const files = readdirSync(dir)
    const face = (family: string, weight: string, name: RegExp) => {
      const file = files.find((f) => name.test(f))
      return file ? `@font-face{font-family:'${family}';font-weight:${weight};font-display:swap;src:url('/assets/${file}') format('woff2')}` : ''
    }
    return face('Gasoek Full', '400', /^gasoek-one-korean-400-normal-[\w-]+\.woff2$/) + face('Pretendard Full', '45 920', /^PretendardVariable-[\w-]+\.woff2$/)
  } catch {
    return ''
  }
}

// 색은 src/ui/tones.ts의 blue(바탕·글자·강조)와 night(바닥글)를 베껴 쓴다
export const css = (assets: string) => `${fontFaces(assets)}
:root{--bg:#3141A4;--fg:#F3EDE1;--accent:#EFAFC6;--ink:#16172B;--line:rgb(243 237 225/.35)}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--fg);font:500 16px/1.55 'Pretendard Full',-apple-system,'Apple SD Gothic Neo',sans-serif;word-break:keep-all;overflow-wrap:anywhere;-webkit-text-size-adjust:100%}
header,main{max-width:68rem;margin:auto;padding:1.25rem 1.25rem 0}
main{padding-bottom:2.5rem}
h1{font:400 2rem/1.15 'Gasoek Full','Pretendard Full',sans-serif}h2{font-size:1.5rem;font-weight:800;line-height:1.25}h3{font-size:1rem;font-weight:800}
a{color:inherit;text-underline-offset:4px}
:focus-visible{outline:3px solid var(--fg);outline-offset:3px}
header p{margin-top:.35rem}
.note{border:2px solid var(--accent);padding:.5rem .75rem;margin-top:.75rem}
.note a{white-space:nowrap}
main>section{margin-top:2.25rem}main>section:first-child{margin-top:.5rem}
.hint{margin-top:.35rem;max-width:44rem}
dl,ol,ul{list-style:none;padding:0}
.hero{display:grid;grid-template-columns:1fr 1fr;border-top:3px solid var(--fg);border-bottom:6px double var(--fg)}
.hero div{padding:.75rem 0;border-top:2px dotted var(--line)}
.hero div:first-child{grid-column:1/-1;border-top:0}
.hero dt{font-weight:700}
.hero dd{display:flex;flex-direction:column}
.hero strong{font-size:2.5rem;line-height:1.1;font-weight:800;letter-spacing:-.02em}
.hero div:first-child strong{font-size:4.25rem}
.hero span{font-size:.9375rem}
nav{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:2rem}
.tabs{display:flex;flex:1 1 20rem;border:2px solid var(--fg)}
.tabs a{flex:1;min-height:44px;display:grid;place-items:center;font-weight:700;text-decoration:none;white-space:nowrap}
.tabs a+a{border-left:2px solid var(--fg)}
.tabs a[aria-current]{background:var(--fg);color:var(--ink)}
.custom{display:grid;grid-template-columns:1fr auto 1fr;flex:1 1 20rem;min-width:0;gap:.35rem;align-items:center}
.custom button{grid-column:1/-1}
.custom input{width:100%;min-width:0;height:48px;font:inherit;font-size:16px;color:var(--fg);background:transparent;border:2px solid var(--line);padding:0 .4rem;border-radius:0;color-scheme:dark;-webkit-appearance:none}
.custom[data-on] input{border-color:var(--fg)}
button,.button{min-height:48px;padding:0 1rem;font:inherit;font-weight:700;color:var(--fg);background:none;border:2px solid var(--fg);border-radius:0;cursor:pointer;white-space:nowrap}
.button{display:grid;place-items:center;text-decoration:none;flex:1}
.period{margin-top:.75rem}
.charts,.splits{display:grid;gap:1.75rem;margin-top:1rem}
figcaption{display:flex;justify-content:space-between;border-bottom:2px dotted var(--line);padding-bottom:.25rem;margin-bottom:.25rem}
svg{display:block;width:100%;height:auto}
svg text{fill:var(--fg);font-size:12px;font-variant-numeric:tabular-nums}
svg .peak{font-weight:800;font-size:13px;stroke:var(--bg);stroke-width:4;paint-order:stroke}
.grid{stroke:var(--line);stroke-width:.5}.base{stroke:var(--fg);stroke-width:1}
.bar{fill:var(--accent)}.bar.test{opacity:.45}.hit{fill:transparent}g:hover .hit{fill:rgb(243 237 225/.14)}
.track{fill:rgb(243 237 225/.16)}
svg.meter{height:10px;margin-top:.3rem}
.flow,.split ul{display:grid;gap:.9rem;margin-top:.9rem}
.flow div,.split li div{display:flex;justify-content:space-between;gap:1rem}
.flow span{font-weight:800}.flow p{margin-top:.2rem;font-size:.9375rem}
summary{min-height:44px;display:flex;align-items:center;font-weight:700;cursor:pointer;text-decoration:underline;text-underline-offset:4px}
table{width:100%;border-collapse:collapse;font-size:.8125rem;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
th,td{padding:.4rem .15rem;text-align:right;border-bottom:1px solid var(--line);overflow-wrap:normal}
th:first-child{text-align:left;white-space:nowrap}tbody th{font-weight:500}
tfoot th,tfoot td{font-weight:800;border-bottom:6px double var(--fg)}
.files{display:flex;gap:.75rem;margin-top:1rem;max-width:26rem}
footer{background:var(--ink)}
footer>*{max-width:68rem;margin:auto;padding:1.5rem 1.25rem 0}
footer dl{padding:.75rem 1.25rem 2.5rem}
footer dl div{padding:.5rem 0;border-bottom:1px solid var(--line)}
footer dt{font-weight:800}
@media(min-width:48rem){
.custom{grid-template-columns:1fr auto 1fr auto}.custom button{grid-column:auto}
header,main{padding-left:2rem;padding-right:2rem}footer>*,footer dl{padding-left:2rem;padding-right:2rem}
h1{font-size:2.5rem}
.hero{grid-template-columns:1.5fr repeat(4,1fr);align-items:end}
.hero div,.hero div:first-child{grid-column:auto;border-top:0;padding:1rem 1rem 1rem 0}
.charts{grid-template-columns:1fr 1fr;gap:2rem 2.5rem}
.splits{grid-template-columns:repeat(3,1fr);gap:2.5rem}
.flow{grid-template-columns:repeat(4,1fr);gap:1.5rem}
table{font-size:1rem;letter-spacing:0}
footer dl div{display:grid;grid-template-columns:8rem 1fr}
}`

/** 날짜 두 칸으로 기간을 정한다. CSP가 폼 전송을 막아서 주소를 직접 바꾼다 */
export const js = `document.getElementById('go').addEventListener('click', () => {
  const q = new URLSearchParams()
  for (const id of ['from', 'to']) q.set(id, document.getElementById(id).value)
  if (new URLSearchParams(location.search).get('test') === '1') q.set('test', '1')
  location.search = q
})
`
