// /stats 화면. 서버가 HTML과 SVG를 그리고 스크립트는 없다. 브라우저용 번들(src/)에서는 부르지 않는다.
import type { ENDS } from '../src/events.ts'
import { add, DEVICE_NAMES, ENOUGH, HOLD, num, over, percent, REASON_NAMES, recent, type Row, shift, SOURCE_NAMES, SPLIT_FROM, summary } from './summary.ts'

/** 고를 수 있는 기간(일). 없으면 전체 */
export const PERIODS = [7, 30] as const

/** 한국 시간의 날짜와 시각 */
export const kst = (now: number) => new Date(now + 9 * 3600_000).toISOString()
/** 개발 중 시험한 날. 환경 변수 STATS_TEST_DAYS="2026-12-25,2026-12-26". 저장된 숫자는 건드리지 않는다 */
export const parseTestDays = (s = '') => new Set(s.split(',').map((d) => d.trim()).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)))

export function sum(rows: Row[]) {
  const total: Record<string, number> = {}
  for (const { event, n } of rows) total[event] = (total[event] ?? 0) + n
  return total
}

/** 일별 표의 칸. 이름과 더할 이벤트 */
const COLUMNS: [string, string[]][] = [
  ['방문', ['visit']],
  ['샘플', ['sample_start']],
  ['안내', ['guide_open']],
  ['취소', ['pick_cancel']],
  ['분석', ['analyze_done']],
  ['실패', ['analyze_fail']],
  ['완주', ['story_end']],
  ['저장', ['card_save', 'slide_save']],
  ['링크', ['link_create']],
  ['열람', ['link_open']],
]
const SHARED = ['card_save', 'slide_save', 'link_create']
const END_NAMES: Record<(typeof ENDS)[number], string> = { file: '내 파일', sample: '샘플', link: '링크' }

/** 표 칸에 넣는 가로 막대. 같은 값이 옆 칸에 숫자로 있어서 읽어 주지 않는다. CSP가 style 속성을 막아 길이는 SVG 속성으로 준다 */
const bars = (max: number, ...values: ['v' | 'a' | 'etc', number][]) =>
  `<td class="bar"><svg height="${values.length * 9 - 1}" aria-hidden="true">${values.map(([kind, n], i) => `<rect class="${kind}" y="${i * 9}" width="${max ? (n / max) * 100 : 0}%" height="${values.length > 1 ? 8 : 10}"/>`).join('')}</svg></td>`

/** 비율과 셈. 분모가 작으면 비율 대신 보류를 적고 셈은 그대로 보인다 */
const share = (n: number, of: number) => `<td>${of ? `${of < ENOUGH ? `<span class="hold">${HOLD}</span>` : percent(n, of)} <small>${over(n, of)}</small>` : '-'}</td>`

/** 막대에 숫자를 하나하나 붙일 수 있는 날수. 넘으면 가장 큰 값만 적는다 */
const LABELED = 10
// ponytail: 전체 보기도 최근 30일까지만 그린다. 더 긴 추이가 필요해지면 주 단위로 묶는다
const MAX_DAYS = 30

/** 일별 세로 막대. 가로는 %, 세로는 px라 화면이 좁아도 글자가 줄지 않는다 */
function daily(rows: Row[], from: string, today: string, testDays: ReadonlySet<string>, without: boolean): string {
  const days: { day: string; visit: number; done: number; test: boolean }[] = []
  for (let day = from; day <= today; day = shift(day, 1)) {
    const part = rows.filter((r) => r.day === day)
    days.push({ day, visit: add(part, 'visit'), done: add(part, 'analyze_done'), test: testDays.has(day) })
  }
  const max = Math.max(...days.flatMap((d) => [d.visit, d.done]))
  if (!max) return '<p>고른 기간에 방문과 분석 완료 기록이 없습니다.</p>'
  // 눈금은 1·2·5의 배수로 넷까지
  const unit = 10 ** Math.floor(Math.log10(Math.max(max / 4, 1)))
  const step = [1, 2, 5, 10].map((k) => k * unit).find((k) => k * 4 >= max)!
  const ticks = Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
  const [top, base] = [16, 160]
  const y = (n: number) => base - (n / ticks.at(-1)!) * (base - top)
  const few = days.length <= LABELED
  const height = few ? 228 : 194
  const slot = 100 / days.length
  const short = (day: string) => `${Number(day.slice(5, 7))}/${Number(day.slice(8))}`
  const peak = days.find((d) => Math.max(d.visit, d.done) === max)!
  const columns = days.map(({ day, visit, done, test }, i) => {
    const mid = slot * (i + 0.5)
    const now = day === today
    const text = (at: number, s: string | number) => `<text x="${mid}%" y="${at}">${s}</text>`
    const bar = (kind: 'v' | 'a', n: number) => {
      if (!n) return ''
      const w = days.length <= 7 ? 16 : 12
      const place = few ? `x="${mid}%" width="${w}" transform="translate(${kind === 'v' ? -w - 1 : 1})"` : `x="${mid - (kind === 'v' ? slot * 0.4 : 0)}%" width="${slot * 0.36}%"`
      return `<rect class="${kind}${test ? ' test' : ''}${now ? ' now' : ''}"${test ? ` fill="url(#test-${kind})"` : ''} ${place} y="${y(n)}" height="${base - y(n)}"/>`
    }
    // 날짜가 많으면 오늘부터 닷새마다 적는다
    const mark = now ? '오늘' : test && !testDays.has(shift(day, -1)) ? (without ? '뺀 날' : '테스트') : ''
    const label = (n: number) => (test && without ? '-' : num(n))
    return [
      bar('v', visit),
      bar('a', done),
      few || (days.length - 1 - i) % 5 === 0 ? text(base + 16, short(day)) : '',
      mark && text(base + 30, mark),
      few ? text(base + 48, label(visit)) + text(base + 64, label(done)) : day === peak.day ? text(y(max) - 4, num(max)) : '',
    ].join('')
  })
  const key = (name: string, attrs: string) => `<li><svg width="12" height="12" aria-hidden="true"><rect x="1" y="1" width="10" height="10" ${attrs}/></svg> ${name}</li>`
  return `<ul class="key">${key('방문', 'class="v"')}${key('분석 완료', 'class="a"')}${!without && days.some((d) => d.test) ? key('빗금: 테스트 날짜', 'class="v test" fill="url(#test-v)"') : ''}${key('점선: 오늘(아직 끝나지 않음)', 'class="v now"')}</ul>
<div class="chart${few ? ' few' : ''}" role="img" aria-label="${short(from)}부터 ${short(today)}까지 날마다의 방문과 분석 완료 막대. 가장 큰 값은 ${short(peak.day)}의 ${num(max)}회. 날짜별 숫자는 아래 ‘일별 표’에 있습니다.">
<svg class="axis" height="${height}">${ticks.map((t) => `<text x="100%" y="${y(t) + 4}">${num(t)}</text>`).join('')}${few ? `<text x="100%" y="${base + 48}">방문</text><text x="100%" y="${base + 64}">분석</text>` : ''}</svg>
<svg class="plot" height="${height}"><defs>${(['v', 'a'] as const).map((k) => `<pattern id="test-${k}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="${k}" width="2.5" height="5"/></pattern>`).join('')}</defs>
${ticks.map((t) => `<line x2="100%" y1="${y(t)}" y2="${y(t)}"/>`).join('')}
${columns.join('\n')}</svg></div>`
}

/** all은 최근 날짜부터, 고른 기간 밖까지(직전 기간과 견주려고). without이면 테스트 날짜를 이미 뺀 것이다 */
export function page(all: Row[], testDays: ReadonlySet<string>, without: boolean, now: number, period?: number): string {
  const today = kst(now).slice(0, 10)
  const rows = recent(all, today, period)
  const count = (part: Row[], events: string[]) => num(add(part, ...events))
  const cells = (part: Row[]) => COLUMNS.map(([, events]) => `<td>${count(part, events)}</td>`).join('')
  const ratio = (n: number, of: number) => `<td>${of < ENOUGH ? HOLD : percent(n, of)}</td>`
  const ends = (part: Row[]) =>
    [['story_end'], ...Object.keys(END_NAMES).map((x) => [`story_end:${x}`]), ['analyze_done']].map((e) => `<td>${count(part, e)}</td>`).join('') +
    ratio(add(part, 'story_end:file'), add(part, 'analyze_done'))
  const days = [...new Set(rows.map((r) => r.day))]
  const since = rows.filter((r) => r.day >= SPLIT_FROM)
  const older = days.some((d) => d < SPLIT_FROM)
  /** 지금 보기에서 하나만 바꾼 주소 */
  const link = (name: string, to: { format?: string; test?: boolean; days?: number | undefined }) => {
    const { format, test, days: d } = { test: without, days: period, ...to }
    return `<a href="?${[format && `format=${format}`, test && 'test=0', d && `days=${d}`].filter(Boolean).join('&amp;')}">${name}</a>`
  }
  const choices = [undefined, ...PERIODS].map((d) => {
    const name = d ? `최근 ${d}일` : '전체'
    return d === period ? `<b aria-current="page">${name}</b>` : link(name, { days: d })
  })
  const { callout, test, table } = summary(all, testDays, without, today, period)

  // 증감은 두 기간이 온전히 기록되고, 테스트 날짜가 끼지 않고, 직전 값이 충분할 때만 적는다
  const first = all.reduce((min, r) => (r.day < min ? r.day : min), today)
  const change = (events: string[], recorded: string) => {
    const start = period && shift(today, 1 - 2 * period)
    if (!start || recorded > start || [...testDays].some((d) => d >= start && d <= today)) return ''
    const before = add(recent(all, shift(today, -period), period), ...events)
    if (before < ENOUGH) return ''
    const by = Math.round(((add(rows, ...events) - before) / before) * 100)
    return `<dd class="note">${by > 0 ? '+' : by < 0 ? '−' : ''}${Math.abs(by)}% <small>직전 ${period}일 ${num(before)}</small></dd>`
  }
  const tile = (name: string, part: Row[], events: string[], recorded = first) =>
    `<div><dt>${name}</dt><dd><b>${count(part, events)}</b></dd>${part === since && older ? `<dd class="note"><small>${SPLIT_FROM}부터</small></dd>` : change(events, recorded)}</div>`
  const tiles = [
    tile('방문', rows, ['visit']),
    tile('분석 완료', rows, ['analyze_done']),
    tile('내 파일 완주', since, ['story_end:file'], first > SPLIT_FROM ? first : SPLIT_FROM),
    tile('저장·링크 만들기', rows, SHARED),
  ].join('\n')

  // 단계마다 같은 기간을 봐야 견줄 수 있어서 모두 나눠 세기 시작한 날부터 센다
  const [visit, done, cancel, failed] = ['visit', 'analyze_done', 'pick_cancel', 'analyze_fail'].map((e) => add(since, e)) as [number, number, number, number]
  const tries = cancel + done + failed
  const steps: [string, number, number?][] = [
    ['방문', visit],
    ['올리려던 시도', tries],
    ['분석 완료', done, visit],
    ['내 파일 완주', add(since, 'story_end:file'), done],
    ['저장·링크 만들기', add(since, ...SHARED), done],
  ]
  const most = Math.max(...steps.map(([, n]) => n))
  const split = (event: string, names: Record<string, string>) => Object.entries(names).map(([key, name]) => ({ key, name, n: add(since, `${event}:${key}`) }))
  const cancels = split('pick_cancel', DEVICE_NAMES).map((x) => ({ ...x, of: add(since, `visit:${x.key}`) })).filter((x) => x.n || x.of)
  const mostCancel = Math.max(...cancels.map((x) => x.n))
  const reasons = split('analyze_fail', REASON_NAMES)
  const mostReason = Math.max(...reasons.map((x) => x.n))

  const sources = split('visit', SOURCE_NAMES).map((x) => ({ ...x, done: add(since, `analyze_done:${x.key}`) })).toSorted((a, b) => b.n - a.n || b.done - a.done)
  const seen = sources.filter((x) => x.n || x.done)
  const silent = sources.filter((x) => !x.n && !x.done)
  const mostSource = Math.max(0, ...seen.flatMap((x) => [x.n, x.done]))
  const from = period && shift(today, 1 - period) > first ? shift(today, 1 - period) : first
  const start = shift(today, 1 - MAX_DAYS) > from ? shift(today, 1 - MAX_DAYS) : from
  const splitNote = older ? `나눠 세기 시작한 ${SPLIT_FROM}부터의 숫자입니다. ` : ''

  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Talk Wrapped 통계</title><link rel="stylesheet" href="?format=css">
<main><header><h1>Talk Wrapped 통계</h1><nav aria-label="기간">${choices.join('')}</nav></header>
<p class="note">고유 사용자 수가 아니라 횟수입니다. 하루는 한국 시간 기준입니다. 조회 시각 ${kst(now).slice(0, 19).replace('T', ' ')} (KST)<br>${without && testDays.size ? `테스트 날짜(${[...testDays].join(', ')})를 뺀 숫자입니다.` : test}${without || days.some((d) => testDays.has(d)) ? ` ${without ? link('모두 보기', { test: false }) : link('테스트 날짜 빼고 보기', { test: true })}` : ''}</p>
<section class="callout">${callout}</section>
<dl class="tiles">
${tiles}</dl>
${tiles.includes('직전') ? `<p class="note">증감은 직전 ${period}일과 견준 것입니다. 오늘은 아직 끝나지 않았습니다.</p>` : ''}
<h2>일별 추이${start > from ? `: 최근 ${MAX_DAYS}일` : ''}</h2>
${daily(rows, start, today, testDays, without)}
<div class="pair"><section><h2>단계별 횟수</h2>
<table><tr><th>단계</th><td></td><th>횟수</th><th>비율</th></tr>
${steps.map(([name, n, of]) => `<tr><th>${name}</th>${bars(most, [name === '방문' ? 'v' : name === '분석 완료' ? 'a' : 'etc', n])}<td>${num(n)}</td>${of === undefined ? '<td></td>' : share(n, of)}</tr>`).join('\n')}</table>
<p class="note">같은 사람을 따라간 퍼널이 아니라 단계마다 따로 센 횟수입니다. ${splitNote && `${splitNote}그래서 맨 위 숫자보다 작습니다. `}분석 완료는 방문으로, 그 아래 둘은 분석 완료로 나눴습니다. ‘올리려던 시도’는 선택 취소, 분석 완료, 분석 실패를 더한 것입니다. 저장·링크에는 샘플이나 받은 링크에서 한 것도 들어 있어 100%를 넘을 수 있습니다.</p></section>
<section><h2>막힘</h2>
<table><tr><th>파일 고르기 취소</th><td></td><th>횟수</th><th>방문 대비</th></tr>
${cancels.map((x) => `<tr><th>${x.name}</th>${bars(mostCancel, ['etc', x.n])}<td>${num(x.n)}</td>${share(x.n, x.of)}</tr>`).join('\n')}
<tr><th>합계</th><td></td><td>${num(cancel)}</td><td></td></tr></table>
<table><tr><th>분석 실패 원인</th><td></td><th>횟수</th><th>실패 중</th></tr>
${reasons.map((x) => `<tr><th>${x.name}</th>${bars(mostReason, ['etc', x.n])}<td>${num(x.n)}</td>${share(x.n, failed)}</tr>`).join('\n')}
<tr><th>합계</th><td></td><td>${num(failed)}</td><td></td></tr></table>
<p class="note">${splitNote}취소한 뒤 다시 고른 것도 취소로 셉니다.</p></section></div>
<h2>유입 경로</h2>
${seen.length ? `<table class="sources"><tr><th>경로</th><td></td><th>방문</th><th>분석 완료</th><th>방문 대비</th></tr>
${seen.map((x) => `<tr><th>${x.name}</th>${bars(mostSource, ['v', x.n], ['a', x.done])}<td>${num(x.n)}</td><td>${num(x.done)}</td>${share(x.done, x.n)}</tr>`).join('\n')}
<tr><th>경로 없음</th><td></td><td>-</td><td>${count(since, ['analyze_done:from_none'])}</td><td>-</td></tr></table>` : '<p>고른 기간에 유입 경로 기록이 없습니다.</p>'}
<p class="note">${splitNote}연한 막대는 방문, 진한 막대는 분석 완료입니다.</p>
${silent.length ? `<details><summary>방문과 분석이 0회인 경로 ${silent.length}개</summary><p>${silent.map((x) => x.name).join(', ')}</p></details>` : ''}
<details><summary>‘경로 없음’과 채널별 비율 읽는 법</summary><p>‘경로 없음’은 공유 링크로 들어왔거나, 안내 페이지에서 돌아왔거나, 페이지를 다시 연 뒤의 분석입니다. 앱 안의 안내로 다른 브라우저에 옮겨 연 사람의 분석은 원래 경로에 들어갑니다. 앱 자체의 메뉴로 옮기면 ‘직접·알 수 없음’에 들어갑니다. 그래서 채널별 비율은 실제보다 조금 낮을 수 있습니다.</p></details>
<h2>원래 숫자</h2>
<details><summary>일별 표</summary><div class="scroll" tabindex="0" role="region" aria-label="일별 표"><table><tr><th>날짜</th>${COLUMNS.map(([name]) => `<th>${name}</th>`).join('')}</tr>
${days.map((d) => `<tr><th>${d}${testDays.has(d) ? '<br><small>테스트 포함</small>' : ''}</th>${cells(rows.filter((r) => r.day === d))}</tr>`).join('\n')}
<tr><th>합계</th>${cells(rows)}</tr></table></div></details>
<details><summary>완주 구분 표</summary><table><tr><th>날짜</th><th>완주</th>${Object.values(END_NAMES).map((name) => `<th>${name}</th>`).join('')}<th>분석</th><th>완주율</th></tr>
${days.filter((d) => d >= SPLIT_FROM).map((d) => `<tr><th>${d}</th>${ends(since.filter((r) => r.day === d))}</tr>`).join('\n')}
<tr><th>합계</th>${ends(since)}</tr></table>
<p class="note">나눠 세기 시작한 ${SPLIT_FROM}부터의 숫자입니다. 완주율은 내 파일 완주 ÷ 분석 완료입니다.</p></details>
<details><summary>요약 계산표</summary>${table}</details>
<p>${link('CSV', { format: 'csv' })} · ${link('JSON', { format: 'json' })}</p></main></html>`
}

/** CSP가 인라인 스타일을 막아서 따로 준다. 방문은 연한 파랑, 분석 완료는 대표색 #3141A4, 나머지는 회색이다 */
export const css = `body{font:.9375rem/1.55 system-ui,sans-serif;color:#16172b;max-width:56rem;margin:auto;padding:1rem;word-break:keep-all;font-variant-numeric:tabular-nums}
h1{font-size:1.25rem;margin:0}h2{font-size:1rem;margin:1.75rem 0 .5rem}p{margin:.5rem 0}a{color:#3141a4}
header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0 1rem}
nav{display:flex;gap:1rem}nav>*{padding:.6rem 0}nav b{border-bottom:2px solid #3141a4}
.note,small{color:#555a6e;font-size:.8125rem;font-weight:400}
.callout{border-left:3px solid #3141a4;padding-left:.875rem;margin:1rem 0}.callout h2{margin:0}
.callout ul{padding-left:1.1rem;margin:.35rem 0}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:0 1rem;border:solid #d5d8e2;border-width:1px 0;margin:1.25rem 0 .5rem}
.tiles div{padding:.75rem 0}dt{font-size:.875rem}dd{margin:0}dd b{font-size:1.75rem;line-height:1.25}
.v:not(.test){fill:#7b86c4}.a:not(.test){fill:#3141a4}.etc{fill:#7b7f91}
.v.test,.v.now{stroke:#7b86c4}.a.test,.a.now{stroke:#3141a4}
.now{stroke-dasharray:3 2}.now:not(.test){fill-opacity:.15}
.key{display:flex;flex-wrap:wrap;gap:.1rem 1rem;list-style:none;padding:0;margin:0;font-size:.8125rem}.key svg{vertical-align:-1px}
.chart{display:flex;gap:6px;padding-right:.5rem}.few{max-width:38rem}
.axis{flex:0 0 2rem}.plot{flex:1;min-width:0;overflow:visible}
.chart text{font-size:11px;fill:#555a6e;text-anchor:middle}.axis text{text-anchor:end}line{stroke:#d5d8e2}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:0 2.5rem}.pair section{min-width:0}
table{width:100%;border-collapse:collapse;margin-bottom:.75rem;font-size:.875rem}
th,td{padding:.4rem .2rem;border-bottom:1px solid #d5d8e2;text-align:right;white-space:nowrap}
tr:first-child th{color:#555a6e;font-weight:400}th{font-weight:600}th:first-child{text-align:left}
.bar{width:40%;padding:.4rem .5rem}.bar svg{display:block;width:100%}
.hold{border:1px solid #7b7f91;padding:0 .25rem;font-size:.75rem;color:#555a6e}
summary{padding:.5rem 0;cursor:pointer}.scroll{overflow-x:auto}
.summary th,.summary td{white-space:normal}.summary td:last-child{white-space:nowrap}
@media(max-width:44rem){.tiles{grid-template-columns:1fr 1fr}.pair{grid-template-columns:1fr}}
@media(max-width:30rem){body{padding:.75rem}table{font-size:.8125rem}small{font-size:.75rem}.bar{width:26%;padding:.4rem .25rem}.scroll table{font-size:.75rem}.scroll th,.scroll td{padding:.4rem .08rem}}`
