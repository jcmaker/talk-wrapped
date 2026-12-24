import { zipSync } from 'fflate'
import { expect, test } from 'vitest'
import { buildReport } from '../src/core/aggregate/index.ts'
import { parseFiles } from '../src/core/parse/index.ts'

// 일부러 계산을 오래 걸리게 만든 파일. 고치기 전에는 제곱으로 늘거나 스택이 넘쳤다.
// 고친 뒤에는 모두 0.5초 안에 끝난다. 느린 CI에서 흔들리지 않게 한도를 크게 두고, 크기는 예전 코드면 한도를 크게 넘도록 잡았다.
const LIMIT = 5000
const parse = (lines: string[]) =>
  parseFiles([{ name: 'a.txt', bytes: new TextEncoder().encode(`방 님과 카카오톡 대화\n저장한 날짜 : 2026년 12월 1일 오후 1:00\n\n${lines.join('\n')}`) }])
const at = '2026년 1월 1일 오전 9:00, '
const many = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i))
const within = <T>(f: () => T): T => {
  const start = performance.now()
  const out = f()
  expect(performance.now() - start).toBeLessThan(LIMIT)
  return out
}

test('사람도 멘션도 많은 파일', () => {
  const r = within(() => buildReport(parse(many(40_000, (i) => `${at}사용자${i} : @사용자${i + 1} @없는사람 등산`)), null)!)
  expect(r.words).toEqual([{ text: '등산', count: 40_000 }])
})
test('모두가 여러 지표에서 두드러진 파일(칭호 배분)', () => {
  const r = within(() => buildReport(parse(many(20_000, (i) => `${at}사용자${i} : ${'ㅋ'.repeat(12)}${'ㅠ'.repeat(6)}?????!!!!!`)), null)!)
  expect(new Set(r.members.slice(0, 12).map((m) => m.award.id)).size).toBeGreaterThan(2)
})
test('" : "가 끝없이 이어지는 본문', () => {
  const chat = within(() => parse(many(2, () => `${at}가 : ${'b : '.repeat(500_000)}끝`)))
  expect(chat.messages).toHaveLength(2)
  expect(chat.users[0]!.length).toBeLessThanOrEqual(100)
})
test('가짜 날짜선이 되풀이되는 본문', () => {
  const chat = within(() => parse([`${at}가 : 안녕`, ...many(12_000, () => `${' '.repeat(500)}\n2026년 1월 2일 금요일`)]))
  expect(chat.messages).toHaveLength(1)
})
test('콜론이 든 이름을 끝없이 초대하는 파일', () => {
  const chat = within(() => parse(many(30_000, (i) => `${at}가님이 나 : ${i}님을 초대했습니다.\n${at}나 : ${i} : 안녕`)))
  expect(chat.users).toHaveLength(30_000)
})
test('사람마다 시스템 문구처럼 보이는 줄이 있는 파일', () => {
  const chat = within(() => parse(many(30_000, (i) => `${at}가${i} : 나님이 나갔습니다.`)))
  expect(chat.messages).toHaveLength(30_000)
})
test('겹치는 분할 파일이 아주 많은 압축 파일', () => {
  const enc = new TextEncoder()
  const head = '방 님과 카카오톡 대화\n저장한 날짜 : 2026년 12월 1일 오후 1:00\n\n'
  // 앞줄은 모든 파일에 똑같이 있고 뒷줄은 파일마다 다르다
  const files = Object.fromEntries(Array.from({ length: 12_000 }, (_, i) => [`t${i}.txt`, enc.encode(`${head}${at}가 : 안녕\n2026년 1월 1일 오전 10:00, 나 : ${i}번`)]))
  const zip = zipSync(files, { level: 0 })
  const chat = within(() => parseFiles([{ name: 'a.zip', bytes: zip }]))
  expect(chat.messages).toHaveLength(12_001)
})
