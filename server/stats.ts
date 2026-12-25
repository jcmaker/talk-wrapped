// /stats 화면. 서버가 그리는 표 한 장이다. 브라우저용 번들(src/)에서는 부르지 않는다.
import type { ENDS } from '../src/events.ts'
import { add, DEVICE_NAMES, ENOUGH, HOLD, recent, type Row, SOURCE_NAMES, SPLIT_FROM, summary } from './summary.ts'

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

/** 표의 칸. 이름, 더할 이벤트, 맨 위 누적에 쓰는 이름 */
const COLUMNS: [string, string[], string?][] = [
  ['방문', ['visit'], '방문'],
  ['샘플', ['sample_start']],
  ['안내', ['guide_open'], '안내 페이지 열람'],
  ['취소', ['pick_cancel'], '파일 선택 취소'],
  ['분석', ['analyze_done'], '분석 완료'],
  ['실패', ['analyze_fail'], '분석 실패'],
  ['완주', ['story_end']],
  ['저장', ['card_save', 'slide_save'], '카드·장 저장'],
  ['링크', ['link_create'], '링크 만들기'],
  ['열람', ['link_open'], '링크 열람'],
]


const END_NAMES: Record<(typeof ENDS)[number], string> = { file: '내 파일', sample: '샘플', link: '링크' }

/** all은 최근 날짜부터, 고른 기간 밖까지(직전 기간과 견주려고). without이면 테스트 날짜를 이미 뺀 것이다 */
export function page(all: Row[], testDays: ReadonlySet<string>, without: boolean, now: number, period?: number): string {
  const today = kst(now).slice(0, 10)
  const rows = recent(all, today, period)
  const count = (part: Row[], events: string[]) => add(part, ...events).toLocaleString('ko-KR')
  const cells = (part: Row[]) => COLUMNS.map(([, events]) => `<td>${count(part, events)}</td>`).join('')
  const ratio = (n: number, of: number) => `<td>${of < ENOUGH ? HOLD : `${Math.round((n / of) * 100)}%`}</td>`
  const ends = (part: Row[]) =>
    [['story_end'], ...Object.keys(END_NAMES).map((x) => [`story_end:${x}`]), ['analyze_done']].map((e) => `<td>${count(part, e)}</td>`).join('') +
    ratio(add(part, 'story_end:file'), add(part, 'analyze_done'))
  const days = [...new Set(rows.map((r) => r.day))]
  const since = rows.filter((r) => r.day >= SPLIT_FROM)
  /** 지금 보기에서 하나만 바꾼 주소 */
  const link = (name: string, to: { format?: string; test?: boolean; days?: number | undefined }) => {
    const { format, test, days: d } = { test: without, days: period, ...to }
    return `<a href="?${[format && `format=${format}`, test && 'test=0', d && `days=${d}`].filter(Boolean).join('&amp;')}">${name}</a>`
  }
  const choices = [undefined, ...PERIODS].map((d) => {
    const name = d ? `최근 ${d}일` : '전체'
    return d === period ? `<b>${name}</b>` : link(name, { days: d })
  })
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Talk Wrapped 통계</title><link rel="stylesheet" href="?format=css">
<h1>Talk Wrapped 통계</h1>
<p>고유 사용자 수가 아니라 횟수입니다. 하루는 한국 시간 기준입니다.<br>조회 시각 ${kst(now).slice(0, 19).replace('T', ' ')} (KST)</p>
<p>${choices.join(' · ')}</p>
${testDays.size ? `<p>${without ? `테스트 날짜(${[...testDays].join(', ')})를 뺀 숫자입니다. ${link('모두 보기', { test: false })}` : link('테스트 날짜 빼고 보기', { test: true })}</p>` : ''}
${summary(all, testDays, without, today, period)}
<h2>숫자</h2>
<ul>${COLUMNS.map(([, events, name]) => (name ? `<li>${name} <b>${count(rows, events)}</b></li>` : '')).join('')}</ul>
<table><tr><th>날짜</th>${COLUMNS.map(([name]) => `<th>${name}</th>`).join('')}</tr>
${days.map((d) => `<tr><th>${d}${testDays.has(d) ? '<br><small>테스트 포함</small>' : ''}</th>${cells(rows.filter((r) => r.day === d))}</tr>`).join('\n')}
<tr><th>합계</th>${cells(rows)}</tr></table>
<p>아래 세 표는 나눠 세기 시작한 ${SPLIT_FROM}부터의 숫자입니다.</p>
<table><tr><th>날짜</th><th>완주</th>${Object.values(END_NAMES).map((name) => `<th>${name}</th>`).join('')}<th>분석</th><th>완주율</th></tr>
${days.filter((d) => d >= SPLIT_FROM).map((d) => `<tr><th>${d}</th>${ends(since.filter((r) => r.day === d))}</tr>`).join('\n')}
<tr><th>합계</th>${ends(since)}</tr></table>
<p>완주율은 내 파일 완주 ÷ 분석 완료입니다.</p>
<table><tr><th>유입 경로</th><th>방문</th><th>분석 완료</th><th>방문 대비</th></tr>
${Object.entries(SOURCE_NAMES).map(([key, name]) => `<tr><th>${name}</th><td>${count(since, [`visit:${key}`])}</td><td>${count(since, [`analyze_done:${key}`])}</td>${ratio(add(since, `analyze_done:${key}`), add(since, `visit:${key}`))}</tr>`).join('\n')}
<tr><th>경로 없음</th><td>-</td><td>${count(since, ['analyze_done:from_none'])}</td><td>-</td></tr></table>
<p>‘경로 없음’은 공유 링크로 들어왔거나, 안내 페이지에서 돌아왔거나, 페이지를 다시 연 뒤의 분석입니다. 앱 안의 안내로 다른 브라우저에 옮겨 연 사람의 분석은 원래 경로에 들어갑니다. 앱 자체의 메뉴로 옮기면 ‘직접·알 수 없음’에 들어갑니다. 그래서 채널별 비율은 실제보다 조금 낮을 수 있습니다.</p>
<table><tr><th>기기</th><th>방문</th><th>파일 선택 취소</th></tr>
${Object.entries(DEVICE_NAMES).map(([key, name]) => `<tr><th>${name}</th><td>${count(since, [`visit:${key}`])}</td><td>${count(since, [`pick_cancel:${key}`])}</td></tr>`).join('\n')}</table>
<p>${link('CSV', { format: 'csv' })} · ${link('JSON', { format: 'json' })}</p></html>`
}

/** CSP가 인라인 스타일을 막아서 따로 준다 */
export const css = `body{font:16px/1.6 system-ui,sans-serif;max-width:44rem;margin:auto;padding:1rem;word-break:keep-all}
h1{font-size:1.25rem}h2{font-size:1.1rem}ul{padding-left:1.25rem}
table{width:100%;border-collapse:collapse;margin-bottom:1.5rem;font-size:.875rem}
th,td{padding:.4rem .15rem;border-bottom:1px solid #bbb;text-align:right;white-space:nowrap}
th:first-child{text-align:left}
.summary th,.summary td{white-space:normal}.summary td:last-child{white-space:nowrap}
@media(max-width:30rem){body{padding:1rem .75rem}table{font-size:.75rem}th,td{padding:.4rem .08rem}}`
