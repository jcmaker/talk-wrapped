import type { Award, AwardId, Member } from '../types.ts'

/** 한 사람의 누적치. 뒤쪽은 칭호를 정할 때만 쓰는 값 */
export interface Stats extends Omit<Member, 'award'> {
  user: number
  lastDay: number
  texts: number
  chars: number
  questions: number
  exclaims: number
  weekend: number
  lunch: number
  burst: number
}

/** 말한 글이 이만큼은 있어야 평균 길이를 말버릇으로 본다 */
const MIN_TEXTS = 5
const average = (s: Stats) => (s.texts < MIN_TEXTS ? 0 : Math.round(s.chars / s.texts))

/** 칭호, 근거 값, 자랑할 만한 최솟값. 클수록 좋은 지표들 */
const MORE: [AwardId, (s: Stats) => number, number][] = [
  ['laugher', (s) => s.laughs, 10],
  ['crier', (s) => s.cries, 5],
  ['photographer', (s) => s.photos, 3],
  ['director', (s) => s.videos, 2],
  ['emoticon', (s) => s.emoticons, 3],
  ['curator', (s) => s.links, 3],
  ['starter', (s) => s.starts, 2],
  ['closer', (s) => s.closes, 2],
  ['owl', (s) => s.night, 5],
  ['early', (s) => s.early, 5],
  ['novelist', average, 20],
  ['curious', (s) => s.questions, 5],
  ['exclaimer', (s) => s.exclaims, 5],
  ['regular', (s) => s.days, 5],
  ['weekender', (s) => s.weekend, 5],
  ['lunch', (s) => s.lunch, 5],
  ['signature', (s) => s.word?.count ?? 0, 3],
  ['burst', (s) => s.burst, 4],
]
/** 작을수록 좋은 지표들과 그 최댓값 */
const LESS: [AwardId, (s: Stats) => number, number][] = [
  ['replier', (s) => s.replySec ?? 0, 300],
  ['haiku', average, 10],
]

/** 스토리에서도 "이 방의 1등"으로 부르는 칭호. 수다왕까지 포함한 진짜 1등(동점 포함)만 받는다 */
const CROWNS = new Set<AwardId>(['laugher', 'crier', 'starter', 'closer', 'owl', 'early', 'regular', 'replier'])

/**
 * members는 메시지 수 내림차순. 1등은 수다왕이고, 나머지에서 지표별 1등을 먼저,
 * 그다음 방 평균 대비 두드러진 순서로 겹치지 않게 나눠 준다. 칭호가 바닥나면 다시 돌려 쓰되, 왕관(CROWNS)은 돌려 쓰지 않는다.
 */
export function assignAwards(members: Stats[]): Award[] {
  const rest = members.slice(1)
  const candidates: { user: number; id: AwardId; value: number; lead: boolean; lift: number }[] = []
  const collect = (id: AwardId, value: (s: Stats) => number, ok: (v: number) => boolean, lift: (v: number, mean: number) => number) => {
    // 평균은 1등까지 포함한 방 전체, 기록이 없는 사람(0)도 포함한다. 길이·답장 시간만 기록이 있는 사람끼리
    const all = members.map(value).filter((v) => v > 0 || (id !== 'novelist' && id !== 'haiku' && id !== 'replier'))
    const mean = all.reduce((a, b) => a + b, 0) / all.length
    const best = members.map(value).filter(ok).reduce((top, v) => Math.max(top, lift(v, mean)), 0)
    const mine = rest
      .map((s) => ({ user: s.user, id, value: value(s) }))
      .filter((c) => ok(c.value))
      .map((c) => ({ ...c, lead: false, lift: lift(c.value, mean) }))
      .filter((c) => !CROWNS.has(id) || c.lift === best)
      .toSorted((a, b) => b.lift - a.lift) // 동점은 members 순서 그대로(안정 정렬)
    if (mine[0]) mine[0].lead = true
    candidates.push(...mine)
  }
  for (const [id, value, min] of MORE) collect(id, value, (v) => v >= min, (v, mean) => v / mean)
  for (const [id, value, max] of LESS) collect(id, value, (v) => v > 0 && v <= max, (v, mean) => mean / v)
  candidates.sort((a, b) => Number(b.lead) - Number(a.lead) || b.lift - a.lift)

  const given = new Map<number, Award>()
  // 한 바퀴에 칭호 하나씩, 줄 선 순서대로 준다. 칭호마다 줄을 따로 세워 두고 맨 앞만 비교한다
  const lines = new Map<AwardId, number[]>()
  candidates.forEach(({ id }, i) => {
    const line = lines.get(id)
    if (line) line.push(i)
    else lines.set(id, [i])
  })
  for (const line of lines.values()) line.reverse() // 맨 앞을 pop으로 꺼낸다
  const taken = (i: number | undefined) => i !== undefined && given.has(candidates[i]!.user)
  for (let before = -1; before < given.size; ) {
    before = given.size
    const left = new Set(lines.values())
    while (left.size) {
      let next: number[] | null = null
      for (const line of left) {
        while (taken(line.at(-1))) line.pop()
        if (!line.length) left.delete(line)
        else if (!next || line.at(-1)! < next.at(-1)!) next = line
      }
      if (!next) break
      const { user, id, value } = candidates[next.pop()!]!
      given.set(user, { id, value })
      left.delete(next)
    }
  }
  return members.map((s, i) => (i === 0 ? { id: 'chatter', value: s.messages } : given.get(s.user) ?? { id: 'presence', value: s.messages }))
}
