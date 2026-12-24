import type { Slide, Visual } from '../core/types.ts'
import { SITE_HOST } from '../site.ts'
import { TONES } from '../ui/tones.ts'
import { HEIGHT, layoutSlide, SLIDE, type Rect } from './layout.ts'
import { loadFonts, Painter } from './paint.ts'

export async function renderSlide(slide: Slide): Promise<Blob> {
  await loadFonts(JSON.stringify(slide))
  const p = new Painter(HEIGHT['9:16'], TONES[slide.tone])
  const { fg } = p.tone
  p.backdrop('결산')

  const size = [124, 108, 94, 82, 72, 62].find((s) => {
    const lines = p.wrap(slide.title, s, 950, 99, 'display').length
    return lines <= SLIDE.titleLines && lines * s * SLIDE.titleLine <= SLIDE.titleMaxH
  }) ?? 62
  const title = p.wrap(slide.title, size, 950, SLIDE.titleLines, 'display')
  const body = slide.body ? p.wrap(slide.body, SLIDE.bodySize, 950, SLIDE.bodyLines) : []
  const at = layoutSlide(title.length * size * SLIDE.titleLine, body.length * SLIDE.bodyLine, !!slide.hero, slide.visual.type !== 'none')

  p.fit(slide.kicker, { ...at.kicker, h: 40 }, { max: 36, min: 26, color: fg, face: 'body' })
  p.rect({ ...at.kicker, y: at.kicker.y + at.kicker.h - 6, h: 6 }, fg)
  title.forEach((t, i) => p.text(t, at.title.x, at.title.y + i * size * SLIDE.titleLine, { size, color: fg, face: 'display' }))
  if (slide.hero) {
    const unitSize = 72
    const unitW = p.measure('display')(slide.hero.unit, unitSize) + 20
    const box: Rect = { ...at.hero!, w: at.hero!.w - unitW, h: at.hero!.h - 34 }
    const w = p.fit(slide.hero.value.toLocaleString('ko-KR'), box, { max: 420, min: 60, color: fg, valign: 'bottom' })
    p.text(slide.hero.unit, box.x + w + 20, box.y + box.h - p.inkHeight(unitSize, 'display'), { size: unitSize, color: fg, face: 'display' })
    p.doubleRule(at.hero!.x, at.hero!.y + at.hero!.h - 16, at.hero!.w, fg)
  }
  body.forEach((t, i) => p.text(t, at.body.x, at.body.y + i * SLIDE.bodyLine + 8, { size: SLIDE.bodySize, color: fg }))
  if (at.visual) {
    p.ctx.save()
    p.ctx.beginPath()
    p.ctx.rect(at.visual.x, at.visual.y, at.visual.w, at.visual.h)
    p.ctx.clip()
    drawVisual(p, slide.visual, at.visual)
    p.ctx.restore()
  }
  p.rect({ ...at.foot, h: 6 }, fg)
  p.text('Talk Wrapped', at.foot.x, at.foot.y + 20, { size: 34, color: fg })
  p.text(SITE_HOST, at.foot.x + at.foot.w, at.foot.y + 20, { size: 34, color: fg, align: 'right' })
  return p.toBlob()
}

/** 상자를 n줄로 나눈다. 줄이 적어도 한 줄이 maxH보다 커지지 않는다 */
const split = (r: Rect, count: number, maxH: number): Rect[] => {
  const h = Math.min(maxH, r.h / Math.max(1, count))
  return Array.from({ length: count }, (_, i) => ({ ...r, y: r.y + i * h, h }))
}

function drawColumns(p: Painter, r: Rect, bars: { label: string; value: number }[], highlight: number) {
  const { fg, accent } = p.tone
  const top = Math.max(1, ...bars.map((b) => b.value))
  const step = r.w / Math.max(1, bars.length)
  const size = 28
  const every = Math.max(1, Math.ceil((Math.max(0, ...bars.map((b) => p.measure('body')(b.label, size))) + 8) / step))
  const base = r.y + r.h - size - 16
  bars.forEach((b, i) => {
    const h = Math.max(4, ((base - r.y) * b.value) / top)
    p.rect({ x: r.x + i * step + step * 0.08, y: base - h, w: step * 0.84, h }, i === highlight ? accent : fg)
    if (i % every === 0) p.text(b.label, r.x + (i + 0.5) * step, base + 12, { size, color: fg, align: 'center' })
  })
}

function drawVisual(p: Painter, v: Visual, r: Rect) {
  const { fg, bg, accent } = p.tone
  switch (v.type) {
    case 'none':
      return
    case 'bars': {
      const rows = v.rows.slice(0, Math.max(1, Math.floor(r.h / 92)))
      const top = Math.max(1, ...rows.map((b) => b.value))
      split(r, rows.length, 150).forEach((box, i) => {
        const row = rows[i]!
        const valueW = p.measure('body')(row.display, 36)
        p.fit(row.label, { ...box, y: box.y + 6, w: box.w - valueW - 24, h: 38 }, { max: 40, min: 32, color: fg, face: 'body' })
        p.text(row.display, box.x + box.w, box.y + 8, { size: 36, color: fg, align: 'right' })
        p.rect({ x: box.x, y: box.y + 54, w: Math.max(6, (box.w * row.value) / top), h: Math.max(8, box.h - 72) }, i === 0 ? accent : fg)
      })
      return
    }
    case 'calendar': {
      if (v.heat.length === 0) return
      const lead = (new Date(`${v.from}T00:00:00Z`).getUTCDay() + 6) % 7
      const weeks = Math.ceil((lead + v.heat.length) / 7)
      const gap = 24
      const sizeFor = (bands: number) => Math.min(r.w / Math.ceil(weeks / bands), (r.h - gap * (bands - 1)) / (7 * bands), 80)
      const bands = [1, 2, 3, 4].reduce((best, b) => (sizeFor(b) > sizeFor(best) ? b : best), 1)
      const size = sizeFor(bands)
      const perBand = Math.ceil(weeks / bands)
      const peak = Math.round((Date.parse(v.peak) - Date.parse(v.from)) / 86_400_000)
      let mark = null as Rect | null
      v.heat.forEach((level, i) => {
        const week = Math.floor((lead + i) / 7)
        const box = { x: r.x + (week % perBand) * size, y: r.y + Math.floor(week / perBand) * (size * 7 + gap) + ((lead + i) % 7) * size, w: size * 0.86, h: size * 0.86 }
        p.rect(box, fg, [0.14, 0.35, 0.55, 0.78, 1][level] ?? 1)
        if (i === peak) mark = box
      })
      if (mark) {
        const grow = (by: number): Rect => ({ x: mark!.x - size * by, y: mark!.y - size * by, w: mark!.w + size * by * 2, h: mark!.h + size * by * 2 })
        p.rect(grow(0.42), bg)
        p.rect(grow(0.26), accent)
      }
      return
    }
    case 'columns':
      return drawColumns(p, r, v.bars, v.highlight)
    case 'clock': {
      const half = Math.min(380, (r.h - 36) / 2)
      drawColumns(p, { ...r, h: half }, v.hours.map((value, i) => ({ label: `${i}시`, value })), v.hours.indexOf(Math.max(...v.hours)))
      drawColumns(p, { ...r, y: r.y + half + 36, h: half }, v.weekdays.map((value, i) => ({ label: '월화수목금토일'[i]!, value })), v.weekdays.indexOf(Math.max(...v.weekdays)))
      return
    }
    case 'words': {
      const words = v.words.slice(0, Math.max(1, Math.min(6, Math.floor(r.h / 70))))
      const weights = words.map((_, i) => 1.8 - i * 0.2)
      const unit = Math.min(130, r.h / weights.reduce((a, b) => a + b, 0))
      let y = r.y
      words.forEach((w, i) => {
        const h = unit * weights[i]!
        const count = `${w.count.toLocaleString('ko-KR')}번`
        const countW = p.measure('body')(count, 36)
        const wordW = p.fit(w.text, { ...r, y: y + 8, w: r.w - countW - 60, h: h - 18 }, { max: 200, min: 36, color: i === 0 ? accent : fg })
        p.leader(r.x + wordW + 18, r.x + r.w - countW - 14, y + h / 2 + 10, fg)
        p.text(count, r.x + r.w, y + h / 2 - 18, { size: 36, color: fg, align: 'right' })
        y += h
      })
      return
    }
    case 'roles':
    case 'awards': {
      const all = v.type === 'roles' ? v.rows.map((x) => ({ tag: x.role, name: x.name, note: x.detail })) : v.rows.map((x) => ({ tag: x.title, name: x.name, note: x.reason }))
      const room = Math.max(1, Math.floor((r.h - 50) / 92))
      const rows = all.slice(0, room)
      const more = (v.type === 'awards' ? v.more : 0) + all.length - rows.length
      split({ ...r, h: r.h - (more > 0 ? 50 : 0) }, rows.length, 210).forEach((box, i) => {
        const row = rows[i]!
        const inner = { ...box, y: box.y + 12, h: box.h - 27 }
        const tagW = Math.min(box.w * 0.4, p.measure('display')(row.tag, 58))
        p.fit(row.tag, { ...inner, w: tagW }, { max: 58, min: 28, color: accent })
        const right = { ...inner, x: box.x + tagW + 40, w: box.w - tagW - 40 }
        const noteH = row.note ? Math.min(40, inner.h * 0.38) : -8 // 설명이 없으면 이름이 칸 전체를 쓴다
        p.fit(row.name, { ...right, h: inner.h - noteH - 8 }, { max: 56, min: 30, color: fg, face: 'body', align: 'right' })
        if (row.note) p.fit(row.note, { ...right, y: right.y + right.h - noteH, h: noteH }, { max: 32, min: 24, color: fg, face: 'body', align: 'right' })
        p.rect({ ...box, y: box.y + box.h - 3, h: 3 }, fg)
      })
      if (more > 0) p.text(`외 ${more}명`, r.x + r.w, r.y + r.h - 38, { size: 32, color: fg, align: 'right' })
      return
    }
    case 'laugh': {
      const holds = (s: number) => Math.floor(r.w / p.measure('display')('ㅋ', s)) * Math.floor(r.h / (s * 0.95))
      const size = [240, 190, 150, 120, 96, 76].find((s) => holds(s) >= v.length) ?? 60
      const w = p.measure('display')('ㅋ', size)
      const cols = Math.floor(r.w / w)
      const rows = Math.floor(r.h / (size * 0.95))
      const count = Math.min(v.length, cols * rows)
      for (let i = 0; i < count; i++) p.text('ㅋ', r.x + (i % cols) * w, r.y + Math.floor(i / cols) * size * 0.95, { size, color: i === count - 1 ? accent : fg, face: 'display' })
      return
    }
    case 'pair': {
      const h = Math.min(280, (r.h - 90) / 2)
      const names = [{ ...r, h }, { ...r, y: r.y + h + 90, h }]
      p.rect(names[0]!, fg)
      p.rect(names[1]!, accent)
      ;[v.a, v.b].forEach((name, i) => p.fit(name, { ...names[i]!, x: r.x + 36, y: names[i]!.y + 20, w: r.w - 72, h: h - 40 }, { max: 170, min: 48, color: i === 0 ? bg : p.tone.onAccent }))
      p.fit(`${v.count.toLocaleString('ko-KR')}번 주고받음`, { ...r, y: r.y + h + 18, h: 54 }, { max: 52, min: 30, color: fg, align: 'center' })
      return
    }
    case 'quote': {
      const room = (s: number) => Math.max(1, Math.floor(r.h / (s * 1.5)))
      const size = [76, 64, 54].find((s) => p.wrap(v.text, s, r.w - 60, 99).length <= room(s)) ?? 44
      const lines = p.wrap(v.text, size, r.w - 60, room(size))
      p.rect({ ...r, w: 10, h: lines.length * size * 1.5 }, accent)
      lines.forEach((t, i) => p.text(t, r.x + 44, r.y + (i + 0.17) * size * 1.5, { size, color: fg }))
    }
  }
}
