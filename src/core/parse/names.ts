import { systemNames } from './common.ts'
import type { Row } from './common.ts'

/** 본문 첫 줄의 "무엇 : " — 잘려 나온 이름의 뒷부분일 수도, 사람이 쓴 글일 수도 있다 */
const HEAD = /^(?=[^\n]*\p{L})([^\n]{1,40}?) :(?= |\n|$)/u
/** 이름일 리 없는 흔한 항목 이름 */
const LABEL = /^(?:공지|시간|장소|일시|날짜|제목|준비물|회비|금액|계좌|링크|주소|문의|참고|예약|인원|비용|대상|내용|메뉴|오전|오후|\P{L}+)$/u

/**
 * 모바일 내보내기는 "이름 : 본문"이라, 이름에 " : "가 들면 어디까지가 이름인지 파일만으로는 확정할 수 없다.
 * 확인된 이름(known)은 그대로 맞추고, 한 이름의 모든 메시지에 같은 꼴이 되풀이되면 이름의 일부로 되돌린다.
 * 짐작했거나 끝내 모르는 메시지 수를 돌려준다. 이름 가리기는 이 짐작을 믿지 않는다(share/anonymize.ts).
 */
export function restoreNames(rows: Row[], known: string[]): { rows: Row[]; unsure: number } {
  const dropped = new Set<Row>()
  let unsure = 0
  const move = (row: Row, name: string) => {
    row.text = `${row.name} : ${row.text}`.slice(name.length + 3)
    row.name = name
  }

  const visit = (name: string, group: Row[]) => {
    const talk: { row: Row; head: string | null }[] = []
    const system: Row[] = []
    for (const row of group) {
      const full = `${name} : ${row.text}`
      const sure = known.find((k) => full.startsWith(`${k} :`) && k.length > name.length)
      if (sure) move(row, sure)
      else if (systemNames(full)) system.push(row)
      else {
        const head = HEAD.exec(row.text)?.[1] ?? null
        talk.push({ row, head: head && LABEL.test(head) ? null : head })
      }
    }
    const heads = new Map<string, Row[]>()
    for (const { row, head } of talk) {
      if (!head) continue
      const g = heads.get(head)
      if (g) g.push(row)
      else heads.set(head, [row])
    }
    const found = [...heads.values()].reduce((n, g) => n + g.length, 0)
    const always = found > 0 && found === talk.length
    if (always && found >= 2 && heads.size * 2 <= found) {
      unsure += found
      for (const [head, g] of heads) {
        for (const row of g) move(row, `${name} : ${head}`)
        visit(`${name} : ${head}`, g)
      }
    } else if (always) unsure += found
    else for (const g of heads.values()) if (g.length >= 3) unsure += g.length
    // "팀장 : 가람님이 나갔습니다."는 그 이름이 확인됐을 때만 시스템 줄이다
    if (!system.length) return
    const names = new Set([...known, ...rows.map((r) => r.name)])
    for (const row of system) if (names.has(systemNames(`${name} : ${row.text}`)![0]!)) dropped.add(row)
  }

  const groups = new Map<string, Row[]>()
  for (const row of rows) {
    if (known.includes(row.name)) continue
    const g = groups.get(row.name)
    if (g) g.push(row)
    else groups.set(row.name, [row])
  }
  for (const [name, group] of groups) visit(name, group)
  return { rows: dropped.size ? rows.filter((r) => !dropped.has(r)) : rows, unsure }
}
