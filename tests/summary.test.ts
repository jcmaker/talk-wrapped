import { expect, test } from 'vitest'
import { page } from '../server/stats.ts'
import { recent, type Row, summary } from '../server/summary.ts'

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
    '내 파일 완주 *</th><td>45%</td><td>45 ÷ 100', // 12월 25일의 40건은 뺀다
    '저장·링크 만들기</th><td>39%</td><td>55 ÷ 140',
    '링크 1개당 열람</th><td>2.7번</td><td>54 ÷ 20',
    '시도 *</th><td>20%</td><td>30 ÷ 150',
    'Android: 취소 ÷ 방문 *</th><td>20%</td><td>20 ÷ 100',
    '모르는 형식 *</th><td>75%</td><td>15 ÷ 20',
    'GeekNews *</th><td>44%</td><td>100 ÷ 229',
    '방문</th><td>+50%</td><td>200 → 300',
    '방문이 가장 많았던 날</th><td>2027-01-12</td><td>300',
    '테스트 날짜는 없습니다.',
  ]) expect(html).toContain(has)
  // 방문 19회인 Threads는 전환이 높아도 말하지 않는다
  expect(html.match(/<li>.*?<\/li>/g)).toEqual([
    '<li>방문 대비 분석 완료가 가장 높은 채널은 ‘GeekNews’, 30%입니다(30 ÷ 100).</li>',
    '<li>방문이 직전 7일보다 50% 늘었습니다(200 → 300).</li>',
    '<li>방문 대비 파일 선택 취소는 Android 쪽이 iPhone·iPad의 2.0배입니다(20 ÷ 100, 10 ÷ 100).</li>',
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
  expect(html).toContain('<th>GeekNews</th><td>9</td><td>3</td><td>보류</td>')
})

test('기간을 고르면 오늘을 포함한 그 날수만 본다', () => {
  expect([...new Set(recent(BUSY, '2027-01-13', 7).map((r) => r.day))]).toEqual(['2027-01-12', '2027-01-07'])
  expect(recent(BUSY, '2027-01-14', 7).some((r) => r.day === '2027-01-07')).toBe(false)
  expect(recent(BUSY, '2027-01-14')).toHaveLength(BUSY.length)
  const html = page(BUSY, new Set(['2027-01-07']), false, Date.parse('2027-01-13T03:00:00Z'), 7)
  expect(html).toContain('요약: 최근 7일')
  expect(html).toContain('테스트 날짜(2027-01-07)가 들어 있습니다.')
  expect(html).toContain('<b>최근 7일</b> · <a href="?days=30">')
  expect(html).toContain('<a href="?format=csv&amp;days=7">')
  expect(html).not.toContain('<th>2026-12-25')
})
