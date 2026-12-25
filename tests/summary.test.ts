import { expect, test } from 'vitest'
import { page } from '../server/stats.ts'
import { recent, type Row, summary as parts } from '../server/summary.ts'

const summary = (...args: Parameters<typeof parts>) => Object.values(parts(...args)).join('\n')

const rows = (days: Record<string, Record<string, number>>): Row[] =>
  Object.entries(days).toSorted(([a], [b]) => (a < b ? 1 : -1)).flatMap(([day, o]) => Object.entries(o).map(([event, n]) => ({ day, event, n })))
const NONE = new Set<string>()
const BUSY = rows({
  '2026-12-25': { visit: 100, analyze_done: 40, 'visit:from_geeknews': 100, 'analyze_done:from_geeknews': 1 },
  '2027-01-07': { visit: 200, analyze_done: 40 },
  '2027-01-12': {
    visit: 300, 'visit:from_geeknews': 100, 'visit:from_messenger': 60, 'visit:from_threads': 19, 'visit:from_direct': 50, 'visit:device_android': 100, 'visit:device_iphone': 100,
    analyze_done: 60, 'analyze_done:from_geeknews': 30, 'analyze_done:from_messenger': 6, 'analyze_done:from_threads': 19, 'analyze_done:from_direct': 5,
    analyze_fail: 20, 'analyze_fail:format': 15, 'analyze_fail:file': 5, pick_cancel: 30, 'pick_cancel:device_android': 20, 'pick_cancel:device_iphone': 10,
    story_end: 90, 'story_end:file': 45, card_save: 30, slide_save: 5, link_create: 20, link_open: 54,
  },
})

test('비율마다 분자와 분모가 붙고, 나눠 세기 전 날짜는 그 비율에서만 빠진다', () => {
  const html = summary(BUSY, NONE, false, '2027-01-14')
  for (const has of [
    '방문 → 분석 완료</th><td>23%</td><td>140 ÷ 600',
    '내 파일 완주<br><small>2026-12-26부터</small></th><td>45%</td><td>45 ÷ 100', // 12월 25일의 40건은 뺀다
    '저장·링크 만들기</th><td>39%</td><td>55 ÷ 140',
    '링크 1개당 열람</th><td>2.7번</td><td>54 ÷ 20',
    '시도<br><small>2026-12-26부터</small></th><td>20%</td><td>30 ÷ 150',
    'Android: 취소 ÷ 방문<br><small>2026-12-26부터</small></th><td>20%</td><td>20 ÷ 100',
    '모르는 형식</th><td>75%</td><td>15 ÷ 20',
    'GeekNews<br><small>2026-12-26부터</small></th><td>44%</td><td>100 ÷ 229',
    '방문</th><td>+50%</td><td>200 → 300',
    '방문이 가장 많았던 날</th><td>2027-01-12</td><td>300',
    '테스트 날짜는 없습니다.',
  ]) expect(html).toContain(has)
  // 방문 19회인 Threads는 전환이 높아도 말하지 않는다
  expect(html.match(/<li>.*?<\/li>/g)).toEqual([
    '<li>방문 대비 분석 완료가 가장 높은 채널은 ‘GeekNews’, 30%입니다(30 ÷ 100, 2026-12-26부터).</li>',
    '<li>방문이 직전 7일보다 50% 늘었습니다(200 → 300).</li>',
    '<li>방문 대비 파일 선택 취소는 Android 쪽이 iPhone·iPad의 2.0배입니다(20 ÷ 100, 10 ÷ 100, 2026-12-26부터).</li>',
  ])
  expect(html).not.toMatch(/\d명/)
})

test('표본이 적거나 비어 있으면 비율 대신 이르다고 적고, 직전 기간의 기록이 없으면 견주지 않는다', () => {
  const few = rows({ '2026-12-26': { visit: 12, 'visit:from_geeknews': 9, 'visit:device_android': 9, analyze_done: 3, 'analyze_done:from_geeknews': 3, pick_cancel: 2, 'pick_cancel:device_android': 2, link_create: 1, link_open: 5 } })
  for (const data of [few, []]) {
    const html = summary(data, new Set(['2026-12-25']), true, '2026-12-26', 7)
    expect(html).toContain('<li>채널별 전환은 아직 적어서 판단하기 이릅니다')
    expect(html).toContain('방문 → 분석 완료</th><td>보류</td>')
    expect(html).toContain('직전 기간의 기록이 없습니다')
    expect(html).toContain('테스트 날짜는 뺐습니다.')
    expect(html).not.toMatch(/<td>[+-]?\d+%|NaN|Infinity|undefined/)
  }
  const html = page(few, NONE, false, Date.parse('2026-12-26T03:00:00Z'))
  expect(html).toContain('<td>9</td><td>3</td><td><span class="hold">보류</span> <small>3 ÷ 9</small></td>')
})

test('기간을 고르면 오늘을 포함한 그 날수만 본다', () => {
  expect([...new Set(recent(BUSY, '2027-01-13', 7).map((r) => r.day))]).toEqual(['2027-01-12', '2027-01-07'])
  expect(recent(BUSY, '2027-01-14', 7).some((r) => r.day === '2027-01-07')).toBe(false)
  expect(recent(BUSY, '2027-01-14')).toHaveLength(BUSY.length)
  const html = page(BUSY, new Set(['2027-01-07']), false, Date.parse('2027-01-13T03:00:00Z'), 7)
  expect(html).toContain('요약: 최근 7일')
  expect(html).toContain('테스트 날짜(2027-01-07)가 들어 있습니다.')
  expect(html).toContain('<b aria-current="page">최근 7일</b><a href="?days=30">')
  expect(html).toContain('<a href="?format=csv&amp;days=7">')
  expect(html).not.toContain('<th>2026-12-25')
})

test('증감은 직전 기간이 온전하고 충분하고 테스트 날짜가 끼지 않을 때만 적는다', () => {
  const steady = (before: number, after: number) => rows(Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`2027-01-${String(i + 1).padStart(2, '0')}`, { visit: i < 7 ? before : after }])))
  const at = (data: Row[], tests = NONE, period: number | undefined = 7) => page(data, tests, false, Date.parse('2027-01-14T03:00:00Z'), period)
  expect(at(steady(10, 12))).toContain('+20% <small>직전 7일 70</small>')
  expect(at(steady(10, 5))).toContain('−50% <small>직전 7일 70</small>')
  const none = [at(steady(2, 9)), at(steady(10, 12), new Set(['2027-01-03'])), at(steady(10, 12).filter((r) => r.day > '2027-01-01')), page(steady(10, 12), NONE, false, Date.parse('2027-01-14T03:00:00Z'))]
  for (const html of none) expect(html).not.toContain('<small>직전')
})

test('그래프는 테스트 날짜에 빗금, 오늘에 점선을 두고 빈 날도 자리를 남긴다', () => {
  const data = rows({ '2026-12-25': { visit: 47, analyze_done: 9 }, '2026-12-28': { visit: 8 } })
  const html = page(data, new Set(['2026-12-25']), false, Date.parse('2026-12-28T03:00:00Z'))
  expect(html.match(/<rect class="[va] test" fill="url\(#test-[va]\)" x="12.5%"/g)).toHaveLength(2)
  expect(html.match(/<rect class="v now" x="87.5%"/g)).toHaveLength(1)
  for (const has of ['>12/26</text>', '>12/27</text>', '>테스트</text>', '>오늘</text>', '가장 큰 값은 12/25의 47회']) expect(html).toContain(has)
  expect(html).not.toMatch(/ style=|<style|<script|NaN|Infinity|undefined/)
  const without = page(rows({ '2026-12-24': { visit: 3 }, '2026-12-28': { visit: 8 } }), new Set(['2026-12-25']), true, Date.parse('2026-12-28T03:00:00Z'))
  expect(without).toContain('>뺀 날</text><text x="30%" y="208">-</text>') // 0회로 읽히지 않는다
  const empty = page([], NONE, false, Date.parse('2026-12-28T03:00:00Z'))
  expect(empty).toContain('기록이 없습니다')
  expect(empty).not.toMatch(/class="chart|NaN|Infinity|undefined/)
})

test('유입 경로는 방문이 많은 순이고, 0회인 경로는 접어 둔다', () => {
  const html = page(BUSY, NONE, false, Date.parse('2027-01-14T03:00:00Z'))
  const table = html.split('<table class="sources">')[1]!.split('</table>')[0]!
  expect([...table.matchAll(/<tr><th>(.*?)<\/th><td class="bar">/g)].map((m) => m[1])).toEqual(['GeekNews', '메신저', '직접·알 수 없음', 'Threads'])
  expect(table).toContain('<td>30% <small>30 ÷ 100</small></td>')
  expect(table).toContain('보류</span> <small>19 ÷ 19</small>')
  expect(html).toContain('0회인 경로 7개</summary>')
})

test('같은 화면의 같은 이름은 같은 숫자다. 범위가 다르면 그 자리에 적는다', () => {
  const data = rows({
    '2026-12-25': { visit: 47, analyze_done: 9, analyze_fail: 2, 'analyze_fail:format': 2, card_save: 6 },
    '2026-12-26': { visit: 40, 'visit:from_messenger': 30, analyze_done: 21, analyze_fail: 1, 'analyze_fail:file': 1, story_end: 12, 'story_end:file': 12, pick_cancel: 3, 'pick_cancel:device_pc': 3, link_create: 4 },
  })
  const at = Date.parse('2026-12-26T03:00:00Z')
  const html = page(data, new Set(['2026-12-25']), false, at)
  const from = '<br><small>2026-12-26부터</small>'
  for (const has of [
    '<dt>방문</dt><dd><b>87</b>', '<tr><th>방문</th><td class="bar">', '<td>87</td><td></td>',
    '<dt>분석 완료</dt><dd><b>30</b>', '<td>30</td><td>34% <small>30 ÷ 87</small></td>', '<th>방문 → 분석 완료</th><td>34%</td><td>30 ÷ 87</td>',
    '<dt>저장·링크 만들기</dt><dd><b>10</b>', '<td>10</td><td>33% <small>10 ÷ 30</small></td>', '<th>분석 완료 → 저장·링크 만들기</th><td>33%</td><td>10 ÷ 30</td>',
    '<dt>내 파일 완주</dt><dd><b>12</b></dd><dd class="note"><small>2026-12-26부터</small>', `<th>내 파일 완주${from}</th>`, '<td>12</td><td>57% <small>12 ÷ 21</small></td>', `<th>분석 완료 → 내 파일 완주${from}</th><td>57%</td><td>12 ÷ 21</td>`,
    `<th>올리려던 시도${from}</th>`, `<th>파일 고르기 취소${from}</th>`, '<h2>유입 경로 <small>2026-12-26부터</small></h2>', '(30 ÷ 30, 2026-12-26부터)',
    '<tr><th>합계</th><td></td><td>3</td>', // 실패는 처음부터 원인을 나눠 세서 일별 표의 합계와 같다
  ]) expect(html, has).toContain(has)
  // 모두 나눠 센 날이면 범위를 적을 일이 없다
  const only = page(data.filter((r) => r.day > '2026-12-25'), NONE, false, at)
  expect(only.split('<h2>원래 숫자</h2>')[0]).not.toContain('2026-12-26부터')
})

test('테스트 날짜가 낀 기간의 증감은 문장과 표에서도 말하지 않는다', () => {
  const data = rows({ '2027-01-01': { visit: 100 }, '2027-01-14': { visit: 30 } })
  for (const html of [summary(data, new Set(['2027-01-02']), false, '2027-01-14', 7), page(data, new Set(['2027-01-02']), false, Date.parse('2027-01-14T03:00:00Z'), 7)]) {
    expect(html).toContain('테스트 날짜가 끼어 견주지 않습니다')
    expect(html).not.toContain('줄었습니다')
  }
  expect(summary(data, NONE, false, '2027-01-14', 7)).toContain('방문이 직전 7일보다 70% 줄었습니다(100 → 30).')
})
