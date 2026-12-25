// /stats 화면. 서버가 그리는 표 한 장이다. 브라우저용 번들(src/)에서는 부르지 않는다.
import type { DEVICES, ENDS, SOURCES } from '../src/events.ts'

export interface Row { day: string; event: string; n: number }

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

const SOURCE_NAMES: Record<(typeof SOURCES)[number], string> = {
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
const DEVICE_NAMES: Record<(typeof DEVICES)[number], string> = { device_android: 'Android', device_iphone: 'iPhone·iPad', device_pc: 'PC', device_other: '기타' }

const END_NAMES: Record<(typeof ENDS)[number], string> = { file: '내 파일', sample: '샘플', link: '링크' }
/** 완주를 셋으로 나눠 센 첫 온전한 날. 그 전의 분석까지 분모에 넣으면 비율이 낮게 나온다 */
const SPLIT_FROM = '2026-12-26'

/** rows는 최근 날짜부터. without이면 테스트 날짜를 이미 뺀 것이다 */
export function page(rows: Row[], testDays: ReadonlySet<string>, without: boolean, now: number): string {
  const add = (part: Row[], events: string[]) => part.reduce((s, r) => s + (events.includes(r.event) ? r.n : 0), 0)
  const count = (part: Row[], events: string[]) => add(part, events).toLocaleString('ko-KR')
  const ends = (part: Row[]) => {
    const done = add(part, ['analyze_done'])
    const ratio = done ? `${Math.round((add(part, ['story_end:file']) / done) * 100)}%` : '-'
    return [['story_end'], ...Object.keys(END_NAMES).map((x) => [`story_end:${x}`]), ['analyze_done']].map((e) => `<td>${count(part, e)}</td>`).join('') + `<td>${ratio}</td>`
  }
  const cells = (part: Row[]) => COLUMNS.map(([, events]) => `<td>${count(part, events)}</td>`).join('')
  const split = (names: Record<string, string>, events: string[]) => Object.entries(names).map(([key, name]) => `<tr><th>${name}</th>${events.map((e) => `<td>${count(rows, [`${e}:${key}`])}</td>`).join('')}</tr>`).join('\n')
  const days = [...new Set(rows.map((r) => r.day))]
  const since = rows.filter((r) => r.day >= SPLIT_FROM)
  const q = without ? '&amp;test=0' : ''
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Talk Wrapped 통계</title><link rel="stylesheet" href="?format=css">
<h1>Talk Wrapped 통계</h1>
<p>고유 사용자 수가 아니라 횟수입니다. 하루는 한국 시간 기준입니다.<br>조회 시각 ${kst(now).slice(0, 19).replace('T', ' ')} (KST)</p>
<ul>${COLUMNS.map(([, events, name]) => (name ? `<li>${name} <b>${count(rows, events)}</b></li>` : '')).join('')}</ul>
${testDays.size ? `<p>${without ? `테스트 날짜(${[...testDays].join(', ')})를 뺀 숫자입니다. <a href="?">모두 보기</a>` : '<a href="?test=0">테스트 날짜 빼고 보기</a>'}</p>` : ''}
<table><tr><th>날짜</th>${COLUMNS.map(([name]) => `<th>${name}</th>`).join('')}</tr>
${days.map((d) => `<tr><th>${d}${testDays.has(d) ? '<br><small>테스트 포함</small>' : ''}</th>${cells(rows.filter((r) => r.day === d))}</tr>`).join('\n')}
<tr><th>합계</th>${cells(rows)}</tr></table>
<table><tr><th>날짜</th><th>완주</th>${Object.values(END_NAMES).map((name) => `<th>${name}</th>`).join('')}<th>분석</th><th>완주율</th></tr>
${days.filter((d) => d >= SPLIT_FROM).map((d) => `<tr><th>${d}</th>${ends(since.filter((r) => r.day === d))}</tr>`).join('\n')}
<tr><th>합계</th>${ends(since)}</tr></table>
<p>완주율은 내 파일 완주 ÷ 분석 완료입니다. 완주를 나눠 센 ${SPLIT_FROM}부터 보여 줍니다.</p>
<table><tr><th>유입 경로</th><th>방문</th></tr>
${split(SOURCE_NAMES, ['visit'])}</table>
<table><tr><th>기기</th><th>방문</th><th>파일 선택 취소</th></tr>
${split(DEVICE_NAMES, ['visit', 'pick_cancel'])}</table>
<p>공유 링크로 들어왔거나, 사이트 안에서 옮겨 왔거나, 다시 연 방문, 구간을 세기 전의 방문은 위 두 표에 없습니다.</p>
<p><a href="?format=csv${q}">CSV</a> · <a href="?format=json${q}">JSON</a></p></html>`
}

/** CSP가 인라인 스타일을 막아서 따로 준다 */
export const css = `body{font:16px/1.6 system-ui,sans-serif;max-width:44rem;margin:auto;padding:1rem;word-break:keep-all}
h1{font-size:1.25rem}ul{padding-left:1.25rem}
table{width:100%;border-collapse:collapse;margin-bottom:1.5rem;font-size:.875rem}
th,td{padding:.4rem .15rem;border-bottom:1px solid #bbb;text-align:right;white-space:nowrap}
th:first-child{text-align:left}
@media(max-width:30rem){table{font-size:.75rem}}`
