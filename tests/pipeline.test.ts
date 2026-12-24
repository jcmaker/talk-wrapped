import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { buildReport, chatInfo } from '../src/core/aggregate/index.ts'
import { parseFiles } from '../src/core/parse/index.ts'
import { sampleChat } from '../src/core/sample.ts'
import type { Report } from '../src/core/types.ts'
import { anonymize } from '../src/share/anonymize.ts'
import { makeShareLink, readShareLink } from '../src/share/link.ts'

const load = (name: string) => parseFiles([{ name, bytes: new Uint8Array(readFileSync(new URL(`fixtures/${name}`, import.meta.url))) }])
const reopen = (r: Report) => readShareLink(new URL(makeShareLink(r, 'https://a.b')).hash)
const noQuote = (r: Report): Report => ({ ...r, records: { ...r.records, longest: r.records.longest && { ...r.records.longest, quote: null } } })

test.each(['mac.csv', 'windows.txt', 'android.txt', 'ios.txt'])('%s: 파일 → 리포트 → 링크 → 같은 리포트', (name) => {
  const chat = load(name)
  expect(chatInfo(chat).years.map((y) => [y.year, y.count])).toEqual([[2026, 70], [2025, 6]])
  for (const year of [2026, 2025, null]) {
    const r = buildReport(chat, year)!
    expect(reopen(r)).toEqual({ report: noQuote(r) })
    expect(reopen(anonymize(r))).toEqual({ report: anonymize(r) })
  }
})

test('샘플 톡방도 링크로 왕복한다', () => {
  const r = buildReport(sampleChat(), 2026)!
  expect(reopen(r)).toEqual({ report: noQuote(r) })
  console.log('샘플 링크 길이', makeShareLink(r, 'https://talk-wrapped.up.railway.app').length)
})
