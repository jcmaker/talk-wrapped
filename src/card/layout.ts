import { yearWord, type Report, type Slide } from '../core/types.ts'
import { AWARDS } from '../core/awards.ts'

/** canvas를 모르는 순수 계산: 무엇을(cardModel) 어디에(layout*) 얼마나 크게(fitText·wrapText) */

export type Ratio = '9:16' | '1:1'
export interface Rect { x: number; y: number; w: number; h: number }

export const WIDTH = 1080
export const HEIGHT: Record<Ratio, number> = { '9:16': 1920, '1:1': 1080 }
/** 중요한 내용이 들어갈 수 있는 영역. 9:16은 인스타 스토리의 위·아래 UI와 링크 스티커 자리를 비운다 */
export const SAFE: Record<Ratio, Rect> = {
  '9:16': { x: 65, y: 270, w: 950, h: 1270 },
  '1:1': { x: 65, y: 65, w: 950, h: 950 },
}

// ── 글자 맞춤 ───────────────────────────────────────────────
/** 글자 크기 size로 그렸을 때의 너비 */
export type Measure = (text: string, size: number) => number

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' })
/** 이모지·조합 문자가 쪼개지지 않는 글자 단위 */
const chars = (text: string) => Array.from(segmenter.segment(text), (s) => s.segment)

export function ellipsize(text: string, fits: (t: string) => boolean): string {
  if (fits(text)) return text
  const cs = chars(text)
  while (cs.length > 1) {
    cs.pop()
    const t = `${cs.join('').trimEnd()}…`
    if (fits(t)) return t
  }
  return '…'
}

/** 너비에 맞을 때까지 줄이고, min보다 작아져야 하면 말줄임한다 */
export function fitText(measure: Measure, text: string, width: number, max: number, min: number): { text: string; size: number } {
  const size = Math.min(max, Math.floor((max * width) / Math.max(1, measure(text, max))))
  if (size >= min) return { text, size }
  return { text: ellipsize(text, (t) => measure(t, min) <= width), size: min }
}

/** 띄어쓰기에서 줄을 바꾸고, 한 단어가 너무 길면 글자에서 바꾼다. 넘치는 마지막 줄은 말줄임 */
export function wrapText(measure: Measure, text: string, size: number, width: number, maxLines: number): string[] {
  const fits = (t: string) => measure(t, size) <= width
  const lines: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      const joined = line ? `${line} ${word}` : word
      if (fits(joined)) {
        line = joined
        continue
      }
      if (line) lines.push(line)
      line = ''
      for (const c of chars(word)) {
        if (line && !fits(line + c)) {
          lines.push(line)
          line = ''
        }
        line += c
      }
    }
    lines.push(line)
  }
  if (lines.length <= maxLines) return lines
  return [...lines.slice(0, maxLines - 1), ellipsize(`${lines[maxLines - 1]}…`, fits)]
}

// ── 카드에 담을 내용 ─────────────────────────────────────────
export interface Cell {
  label: string
  big: string
  sub: string
  words?: { text: string; count: string }[]
  duo?: { a: string; b: string; share: number }
}
export interface CardModel {
  title: string
  /** 배경의 잘린 활자 */
  year: string
  heading: string
  period: string
  total: string
  cells: Cell[]
  /** 0~1 막대. 하루 한 칸, 기간이 길면 한 달 한 칸 */
  heat: number[]
  heatLabel: string
}

const n = (v: number) => v.toLocaleString('ko-KR')
const short = (name: string, max: number) => ellipsize(name, (t) => chars(t).length <= max)
const dots = (d: string) => d.replaceAll('-', '.')
const monthDay = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`
const span = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1

const MAX_CELLS = 7

/** 앞에 있을수록 큰 칸에 들어간다. 데이터가 없으면 빠지고 뒤의 후보가 올라온다. 원문(quote)은 읽지 않는다 */
export function cardModel(r: Report): CardModel {
  const { totals, members, records } = r
  const top = members[0]
  const pair = r.pairs[0]
  const [pa, pb] = [members[pair?.a ?? -1], members[pair?.b ?? -1]]
  const isDuo = totals.members === 2 && members.length === 2
  const fun = members.find((m) => ['owl', 'replier', 'starter'].includes(m.award.id))
  const owl = members.toSorted((a, b) => b.night - a.night)[0]
  const hour = r.hours.indexOf(Math.max(...r.hours))
  const weekday = r.weekdays.indexOf(Math.max(...r.weekdays))

  const ours = r.year ? `${yearWord(r.year)}의` : '우리의'

  const candidates: (Cell | false | undefined)[] = [
    top && totals.members > 1
      ? { label: '수다왕', big: top.name, sub: `${n(top.messages)}개 · 전체의 ${Math.round((top.messages / Math.max(1, totals.messages)) * 100)}%` }
      : top && { label: AWARDS[top.award.id].title, big: top.name, sub: AWARDS[top.award.id].reason(top.award.value) },
    r.words.length > 0 && {
      label: `${ours} 단어`,
      big: '',
      sub: '',
      words: r.words.slice(0, 3).map((w) => ({ text: w.text, count: n(w.count) })),
    },
    { label: '가장 불탄 날', big: monthDay(r.peak.date), sub: `${r.year ? '' : `${r.peak.date.slice(0, 4)}년 · `}하루 ${n(r.peak.messages)}개` },
    { label: '대화한 날', big: `${n(totals.days)}일`, sub: `${n(span(r.from, r.to))}일 중` },
    totals.laughs > 0 && { label: '웃음 총량', big: n(totals.laughs), sub: 'ㅋ과 ㅎ을 센 글자 수' },
    isDuo
      ? { label: '', big: '', sub: '', duo: { a: members[0]!.name, b: members[1]!.name, share: members[0]!.messages / Math.max(1, members[0]!.messages + members[1]!.messages) } }
      : pa && pb && { label: `${ours} 단짝`, big: `${short(pa.name, 5)} × ${short(pb.name, 5)}`, sub: `핑퐁 ${n(pair!.count)}번` },
    fun
      ? { label: AWARDS[fun.award.id].title, big: fun.name, sub: AWARDS[fun.award.id].reason(fun.award.value) }
      : owl && owl.night > 0 && { label: '새벽 최다 출몰', big: owl.name, sub: `새벽 메시지 ${n(owl.night)}개` },
    records.streak.days > 1 && { label: '연속 대화', big: `${n(records.streak.days)}일`, sub: '하루도 안 쉬고' },
    { label: '가장 붐빈 시간', big: `${hour}시`, sub: '하루 중 톡이 가장 많은 때' },
    { label: '가장 붐빈 요일', big: `${'월화수목금토일'[weekday]}요일`, sub: '일주일 중 1위' },
    totals.photos > 0 && { label: '주고받은 사진', big: `${n(totals.photos)}장`, sub: '앨범 한 권' },
  ]
  const cells = candidates.filter((c): c is Cell => !!c).slice(0, MAX_CELLS)
  // 이름이 둘 들어가는 칸은 언제나 넓은 자리(BENTO의 6번째 또는 마지막)에 둔다
  const two = cells.findIndex((c) => c.duo ?? c.label.endsWith('단짝'))
  if (two >= 0) cells.splice(Math.min(5, cells.length - 1), 0, ...cells.splice(two, 1))
  const heat = r.heat.length > 0 ? r.heat.map((v) => v / 4) : r.months.map((v) => v / Math.max(1, ...r.months))
  return {
    title: r.title || '우리 톡방',
    year: r.year ? String(r.year) : '결산',
    heading: r.year ? `${r.year}년 결산` : '전체 기간 결산',
    period: `${dots(r.from)} - ${dots(r.to)}`,
    total: n(totals.messages),
    cells,
    heat,
    heatLabel: r.heat.length > 0 ? '날마다 나눈 톡' : '달마다 나눈 톡',
  }
}

export const cardSummary = (m: CardModel) =>
  [
    `${m.title} ${m.heading} 카드. 총 메시지 ${m.total}개.`,
    ...m.cells.map((c) => {
      if (c.words) return `${c.label}: ${c.words.map((w) => w.text).join(', ')}.`
      if (c.duo) return `${c.duo.a} ${Math.round(c.duo.share * 100)}%, ${c.duo.b} ${100 - Math.round(c.duo.share * 100)}%.`
      return `${c.label}: ${c.big} (${c.sub}).`
    }),
  ].join(' ')

// ── 카드 배치 ───────────────────────────────────────────────
/** 12x12 격자 위의 [x, y, w, h]. 칸 수마다 빈틈없이 채우는 비대칭 배치. cardModel은 항상 5칸 이상을 준다 */
const BENTO: Record<number, [number, number, number, number][]> = {
  5: [[0, 0, 7, 5], [7, 0, 5, 7], [7, 7, 5, 5], [0, 5, 7, 4], [0, 9, 7, 3]],
  6: [[0, 0, 7, 5], [7, 0, 5, 7], [7, 7, 5, 5], [0, 5, 3, 4], [3, 5, 4, 4], [0, 9, 7, 3]],
  7: [[0, 0, 7, 4.4], [7, 0, 5, 7], [7, 7, 5, 5], [0, 4.4, 3, 3], [3, 4.4, 4, 3], [0, 7.4, 7, 2.3], [0, 9.7, 7, 2.3]],
}

export interface CardLayout {
  head: Rect
  title: Rect
  stamp: Rect
  hero: Rect
  cells: Rect[]
  heat: Rect
}

export function layoutCard(ratio: Ratio, count: number): CardLayout {
  const { x, y, w, h } = SAFE[ratio]
  const tall = ratio === '9:16'
  const headH = tall ? 58 : 46
  const titleH = tall ? 176 : 122
  const heroH = tall ? 276 : 200
  const heatH = tall ? 84 : 48
  const gap = tall ? 22 : 12
  const line = 3 // 테두리 반 두께. 바깥 획도 안전 영역 안에 둔다
  const titleY = y + headH + gap
  const heroY = titleY + titleH + gap
  const top = heroY + heroH + gap + line
  const heatY = y + h - heatH
  const grid = { x: x + line, w: w - line * 2, h: heatY - gap - line - top }
  return {
    head: { x, y, w, h: headH },
    title: { x, y: titleY, w: w - titleH - gap, h: titleH },
    stamp: { x: x + w - titleH, y: titleY, w: titleH, h: titleH },
    hero: { x, y: heroY, w, h: heroH },
    cells: BENTO[count]!.map(([cx, cy, cw, ch]) => ({
      x: grid.x + (cx / 12) * grid.w,
      y: top + (cy / 12) * grid.h,
      w: (cw / 12) * grid.w,
      h: (ch / 12) * grid.h,
    })),
    heat: { x, y: heatY, w, h: heatH },
  }
}

/** 저장·공유하는 이미지에는 대화 원문을 넣지 않는다. 화면에서만 보이고 이미지에는 숫자만 남는다 */
export const withoutQuote = (slide: Slide): Slide => (slide.visual.type === 'quote' ? { ...slide, visual: { type: 'none' } } : slide)

// ── 슬라이드 배치 ────────────────────────────────────────────
export const SLIDE = { kickerH: 60, footH: 58, titleLine: 1.12, bodySize: 42, bodyLine: 60, titleLines: 3, titleMaxH: 278, bodyLines: 4, heroH: 210 }

/** 위에서부터 쌓고, 남는 자리를 visual이 모두 갖는다. visual이 없으면 숫자와 본문을 바닥에 붙여 포스터처럼 가운데를 비운다 */
export function layoutSlide(titleH: number, bodyH: number, hasHero: boolean, hasVisual: boolean) {
  const { x, y, w, h } = SAFE['9:16']
  const foot: Rect = { x, y: y + h - SLIDE.footH, w, h: SLIDE.footH }
  const end = foot.y - 28
  const kicker: Rect = { x, y, w, h: SLIDE.kickerH }
  const title: Rect = { x, y: kicker.y + kicker.h + 32, w, h: titleH }
  let at = title.y + titleH + 28
  if (!hasVisual) at = Math.max(at, end - bodyH - (hasHero ? SLIDE.heroH + 28 : 0))
  let hero: Rect | null = null
  if (hasHero) {
    hero = { x, y: at, w, h: SLIDE.heroH }
    at += hero.h + 28
  }
  const body: Rect = { x, y: at, w, h: bodyH }
  at += bodyH + 28
  const visual: Rect | null = hasVisual ? { x, y: at, w, h: end - at } : null
  return { kicker, title, hero, body, visual, foot }
}
