import { systemNames } from './common.ts'
import type { Row } from './common.ts'

/** 본문 첫 줄의 "무엇 : " — 잘려 나온 이름의 뒷부분일 수도, 사람이 쓴 글일 수도 있다 */
const HEAD = /^(?=[^\n]*\p{L})([^\n]{1,40}?) :(?= |\n|$)/u
/** 이름일 리 없는 흔한 항목 이름 */
const LABEL = /^(?:공지|시간|장소|일시|날짜|제목|준비물|회비|금액|계좌|링크|주소|문의|참고|예약|인원|비용|대상|내용|메뉴|오전|오후|\P{L}+)$/u

/** 이보다 긴 것은 이름으로 보지 않는다 */
export const MAX_NAME = 100

/** text가 "아는 이름 + sep"로 시작하면 그 가운데 가장 긴 이름 */
export function knownName(text: string, known: Set<string>, sep: string): string | undefined {
  if (!known.size) return undefined
  const head = text.slice(0, MAX_NAME + sep.length)
  for (let at = head.lastIndexOf(sep); at > 0; at = head.lastIndexOf(sep, at - 1)) if (known.has(head.slice(0, at))) return head.slice(0, at)
  return undefined
}

/**
 * 모바일 내보내기는 "이름 : 본문"이라, 이름에 " : "가 들면 어디까지가 이름인지 파일만으로는 확정할 수 없다.
 * 확인된 이름(known)은 그대로 맞추고, 한 이름의 모든 메시지에 같은 꼴이 되풀이되면 이름의 일부로 되돌린다.
 * 짐작했거나 끝내 모르는 메시지 수를 돌려준다. 이름 가리기는 이 짐작을 믿지 않는다(share/anonymize.ts).
 */
export function restoreNames(rows: Row[], known: Set<string>): { rows: Row[]; unsure: number } {
  let unsure = 0
  const move = (row: Row, name: string) => {
    row.text = row.text.slice(name.length - row.name.length)
    row.name = name
  }
  const groupBy = (list: Row[], key: (r: Row) => string | null) => {
    const groups = new Map<string, Row[]>()
    for (const row of list) {
      const k = key(row)
      if (k === null) continue
      const g = groups.get(k)
      if (g) g.push(row)
      else groups.set(k, [row])
    }
    return groups
  }

  /** 시스템 문구처럼 보이는 줄 → 거기 나온 이름 */
  const system = new Map<Row, string>()
  // 이름을 되돌릴 때마다 길어지고 MAX_NAME에서 멈추므로 한 줄을 다시 보는 횟수에 끝이 있다
  const todo = [...groupBy(rows, (r) => (known.has(r.name) ? null : r.name))]
  for (let next = todo.pop(); next; next = todo.pop()) {
    const [name, group] = next
    const heads = new Map<Row, string>()
    let talk = 0
    for (const row of group) {
      const full = `${name} : ${row.text.slice(0, 2001)}` // systemNames는 2000자까지만 본다
      const sure = knownName(full, known, ' :')
      if (sure && sure.length > name.length) {
        move(row, sure)
        continue
      }
      const names = systemNames(full)
      if (names) {
        system.set(row, names[0]!)
        continue
      }
      talk++
      const head = HEAD.exec(row.text)?.[1]
      if (head && !LABEL.test(head) && name.length + head.length + 3 <= MAX_NAME) heads.set(row, head)
    }
    const found = heads.size
    const byHead = groupBy(group, (r) => heads.get(r) ?? null)
    const always = found > 0 && found === talk
    if (always && found >= 2 && byHead.size * 2 <= found) {
      unsure += found
      for (const [head, g] of byHead) {
        for (const row of g) move(row, `${name} : ${head}`)
        todo.push([`${name} : ${head}`, g])
      }
    } else if (always) unsure += found
    else for (const g of byHead.values()) if (g.length >= 3) unsure += g.length
  }
  if (!system.size) return { rows, unsure }
  // "팀장 : 가람님이 나갔습니다."는 그 이름이 확인됐을 때만 시스템 줄이다
  const names = new Set([...known, ...rows.map((r) => r.name)])
  return { rows: rows.filter((r) => !names.has(system.get(r) ?? '')), unsure }
}
