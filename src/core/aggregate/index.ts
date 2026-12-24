import { cut } from '../text.ts'
import type { ChatInfo, DateStr, Member, Message, OnProgress, ParsedChat, Report } from '../types.ts'
import { assignAwards, type Stats } from './award.ts'
import { analyzeWords } from './words.ts'

const DAY = 86_400_000
/** 이만큼 조용하면 대화가 끊긴 것으로 본다 */
const SILENCE = 6 * 3_600_000
const MIN_REPLIES = 5
const PROGRESS_EVERY = 5000

const dayOf = (t: number) => Math.floor(t / DAY)
const dateStr = (day: number): DateStr => new Date(day * DAY).toISOString().slice(0, 10)
const monthOf = (day: number) => {
  const d = new Date(day * DAY)
  return d.getUTCFullYear() * 12 + d.getUTCMonth()
}
const count = (text: string, re: RegExp) => text.match(re)?.length ?? 0

export function chatInfo(chat: ParsedChat): ChatInfo {
  const users = new Set<number>()
  const years = new Map<number, number>()
  let total = 0
  for (const m of chat.messages) {
    if (m.kind === 'deleted') continue
    total++
    users.add(m.user)
    const y = new Date(m.t).getUTCFullYear()
    years.set(y, (years.get(y) ?? 0) + 1)
  }
  return {
    title: chat.title,
    format: chat.format,
    total,
    users: users.size,
    years: [...years].map(([year, count]) => ({ year, count })).toSorted((a, b) => b.year - a.year),
    notes: chat.notes ?? {},
  }
}

/** year가 null이면 전체 기간. 해당 기간에 메시지가 없으면 null */
export function buildReport(chat: ParsedChat, year: number | null, onProgress?: OnProgress): Report | null {
  const msgs = chat.messages.filter((m) => m.kind !== 'deleted' && (year === null || new Date(m.t).getUTCFullYear() === year))
  const first = msgs[0]
  const last = msgs.at(-1)
  if (!first || !last) return null

  // 메시지를 두 번(수치, 단어) 훑는다
  let done = 0
  const tick = () => {
    if (++done % PROGRESS_EVERY === 0) onProgress?.(done / (msgs.length * 2 + 1))
  }

  const stats = new Map<number, Stats>()
  const replies = new Map<number, number[]>()
  const perDay = new Map<number, number>()
  const hours = Array<number>(24).fill(0)
  const weekdays = Array<number>(7).fill(0)
  const pairs = new Map<number, number>()
  const width = chat.users.length
  let laugh: { user: number; length: number } | null = null
  let longest: { user: number; length: number; text: string } | null = null
  let silence: { from: number; to: number } | null = null
  let run = 0
  let prev: Message | null = null

  for (const m of msgs) {
    let s = stats.get(m.user)
    if (!s) stats.set(m.user, (s = emptyStats(m.user, chat.users[m.user] ?? '')))

    const date = new Date(m.t)
    const day = dayOf(m.t)
    const hour = date.getUTCHours()
    const weekday = (date.getUTCDay() + 6) % 7
    hours[hour]!++
    weekdays[weekday]!++
    perDay.set(day, (perDay.get(day) ?? 0) + 1)

    s.messages++
    if (s.lastDay !== day) s.days++
    s.lastDay = day
    if (hour < 5) s.night++
    else if (hour < 9) s.early++
    if (hour === 12 || hour === 13) s.lunch++
    if (weekday >= 5) s.weekend++

    if (m.kind === 'photo') s.photos += m.count
    else if (m.kind === 'video') s.videos += m.count
    else if (m.kind === 'emoticon') s.emoticons += m.count
    else if (m.kind === 'text') {
      s.links += count(m.text, /https?:\/\/\S/gi)
      // 주소 속 물음표나 길이는 말버릇이 아니다
      const said = m.text.replace(/https?:\/\/\S+/gi, '').trim()
      if (said) {
        s.texts++
        s.chars += [...said].length
        s.questions += count(said, /[??]/g)
        s.exclaims += count(said, /[!!]/g)
        s.cries += count(said, /[ㅠㅜ]/g)
        for (const [r] of said.matchAll(/ㅋ+|ㅎ+/g)) {
          s.laughs += r.length
          if (r.length > (laugh?.length ?? 0)) laugh = { user: m.user, length: r.length }
        }
      }
      if (m.text.length > (longest?.length ?? 0)) {
        const length = [...m.text].length
        if (length > (longest?.length ?? 0)) longest = { user: m.user, length, text: m.text }
      }
    }

    const gap = prev ? m.t - prev.t : 0
    if (prev && (!silence || gap > silence.to - silence.from)) silence = { from: prev.t, to: m.t }
    if (prev && gap >= SILENCE) {
      s.starts++
      stats.get(prev.user)!.closes++
    } else if (prev && prev.user !== m.user) {
      // 초가 없는 형식에서 같은 분에 온 답장은 0~60초 사이 어딘가이므로 가운데인 30초로 본다.
      // (1분 이상 차이는 앞뒤 오차가 상쇄되어 그대로 쓴다.) 초가 있는 형식의 0초는 "1초 안"이라 1초다.
      const sec = gap / 1000 || (chat.format === 'mac-csv' ? 1 : 30)
      const list = replies.get(m.user)
      if (list) list.push(sec)
      else replies.set(m.user, [sec])
      const key = Math.min(prev.user, m.user) * width + Math.max(prev.user, m.user)
      pairs.set(key, (pairs.get(key) ?? 0) + 1)
    }
    run = prev?.user === m.user && gap < SILENCE ? run + 1 : 1
    if (run > s.burst) s.burst = run
    prev = m
    tick()
  }

  const { words, signatures } = analyzeWords(msgs, chat.users, tick)

  const ranked = [...stats.values()].toSorted((a, b) => b.messages - a.messages || (a.name < b.name ? -1 : a.name > b.name ? 1 : a.user - b.user))
  for (const s of ranked) {
    s.replySec = median(replies.get(s.user) ?? [])
    s.word = signatures.get(s.user) ?? null
  }
  const awards = assignAwards(ranked)
  const members = ranked.map((s, i): Member => ({
    name: s.name, messages: s.messages, days: s.days, laughs: s.laughs, cries: s.cries,
    photos: s.photos, videos: s.videos, emoticons: s.emoticons, links: s.links,
    night: s.night, early: s.early, starts: s.starts, closes: s.closes,
    replySec: s.replySec, word: s.word, award: awards[i]!,
  }))
  const index = new Map(ranked.map((s, i) => [s.user, i]))
  const total = (key: 'photos' | 'videos' | 'emoticons' | 'links' | 'laughs' | 'cries') => members.reduce((sum, m) => sum + m[key], 0)

  onProgress?.(1)
  return {
    title: chat.title ?? '',
    anonymous: false,
    year,
    from: dateStr(dayOf(first.t)),
    to: dateStr(dayOf(last.t)),
    totals: {
      messages: msgs.length, members: members.length, days: perDay.size,
      photos: total('photos'), videos: total('videos'), emoticons: total('emoticons'),
      links: total('links'), laughs: total('laughs'), cries: total('cries'),
    },
    members,
    ...calendar(perDay),
    hours,
    weekdays,
    words,
    longestLaugh: laugh && { member: index.get(laugh.user)!, length: laugh.length },
    records: {
      streak: streak([...perDay.keys()]),
      silence: silence && {
        from: dateStr(dayOf(silence.from)),
        to: dateStr(dayOf(silence.to)),
        hours: Math.floor((silence.to - silence.from) / 3_600_000),
      },
      longest: longest && {
        member: index.get(longest.user)!,
        length: longest.length,
        quote: cut(longest.text, 120),
      },
    },
    pairs: [...pairs]
      .map(([key, count]) => {
        const [x, y] = [index.get(Math.floor(key / width))!, index.get(key % width)!]
        return { a: Math.min(x, y), b: Math.max(x, y), count }
      })
      .toSorted((p, q) => q.count - p.count || p.a - q.a || p.b - q.b)
      .slice(0, 3),
  }
}

const emptyStats = (user: number, name: string): Stats => ({
  user, name, messages: 0, days: 0, laughs: 0, cries: 0, photos: 0, videos: 0, emoticons: 0, links: 0,
  night: 0, early: 0, starts: 0, closes: 0, replySec: null, word: null,
  lastDay: -1, texts: 0, chars: 0, questions: 0, exclaims: 0, weekend: 0, lunch: 0, burst: 0,
})

function median(xs: number[]): number | null {
  if (xs.length < MIN_REPLIES) return null
  const s = xs.toSorted((a, b) => a - b)
  const mid = s.length >> 1
  return Math.round(s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2)
}

/** 날짜순으로 채워진 하루별 메시지 수 → peak, heat, months */
function calendar(perDay: Map<number, number>): Pick<Report, 'peak' | 'heat' | 'months'> {
  const days = [...perDay]
  const start = days[0]![0]
  const span = days.at(-1)![0] - start + 1

  let peak = days[0]!
  for (const d of days) if (d[1] > peak[1]) peak = d

  // 대화가 있던 날들 중 몇 등인지(누적 비율)로 1~4를 나눈다. 폭발한 하루가 있어도 나머지가 뭉개지지 않고, 최고의 날은 언제나 4다
  const sorted = days.map((d) => d[1]).toSorted((a, b) => a - b)
  const rank = new Map(sorted.map((n, i) => [n, i + 1])) // 같은 수면 마지막 순위
  const heat = span > 366 ? [] : Array.from({ length: span }, (_, i) => {
    const n = perDay.get(start + i)
    return n ? Math.ceil((4 * rank.get(n)!) / sorted.length) : 0
  })

  const months: number[] = []
  const firstMonth = monthOf(start)
  for (let m = firstMonth; m <= monthOf(start + span - 1); m++) months.push(0)
  for (const [day, n] of days) months[monthOf(day) - firstMonth]! += n

  return { peak: { date: dateStr(peak[0]), messages: peak[1] }, heat, months }
}

function streak(days: number[]): Report['records']['streak'] {
  let best = { end: days[0]!, days: 1 }
  let run = 1
  for (let i = 1; i < days.length; i++) {
    run = days[i] === days[i - 1]! + 1 ? run + 1 : 1
    if (run > best.days) best = { end: days[i]!, days: run }
  }
  return { from: dateStr(best.end - best.days + 1), to: dateStr(best.end), days: best.days }
}
