import { AWARDS } from '../core/awards.ts'
import type { AwardId, Report } from '../core/types.ts'
import { PLAIN } from './plainWords.ts'

/** 0→A … 25→Z, 26→AA */
function letters(i: number): string {
  return (i >= 26 ? letters(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26))
}

/** anonymize()가 만드는 이름인가. 가렸다는 링크가 다른 글자를 싣고 오지 못하게 한다 */
export const isAlias = (name: string, award: AwardId) => new RegExp(`^${AWARDS[award].title} [A-Z]{1,3}$`).test(name)

/** 이름에서 단어로 새어 나올 수 있는 조각들: "김민지(회사)" → 김민지, 민지, 회사 */
function nameParts(name: string): string[] {
  const parts = name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((p) => p.length >= 2)
  return parts.flatMap((p) => (/^[가-힣]{3,4}$/.test(p) ? [p, p.slice(1), p.slice(-2)] : [p]))
}

/**
 * 이름을 "수다왕 A"처럼 바꾸고 방 이름·인용문을 지운다. 단어는 이름일 리 없는 흔한 말만 남긴다.
 * 파서가 이름을 잘못 잘랐거나 톡방에 없는 사람 이름이 단어에 올라와도 여기서 막힌다.
 */
export function anonymize(report: Report): Report {
  if (report.anonymous) return report
  const parts = report.members.flatMap((m) => nameParts(m.name))
  const safe = (text: string) => PLAIN.has(text) && !parts.some((p) => text.toLowerCase().includes(p) || p.includes(text.toLowerCase()))
  const { longest } = report.records
  return {
    ...report,
    title: '',
    anonymous: true,
    members: report.members.map((m, i) => ({
      ...m,
      name: `${AWARDS[m.award.id].title} ${letters(i)}`,
      word: m.word && safe(m.word.text) ? m.word : null,
    })),
    words: report.words.filter((w) => safe(w.text)),
    records: { ...report.records, longest: longest && { ...longest, quote: null } },
  }
}
