import type { Report, ToneId } from '../core/types.ts'
import { loadContentFonts } from '../fonts.ts'
import { SITE_HOST } from '../site.ts'
import { TONES } from '../ui/tones.ts'
import { cardModel, HEIGHT, layoutCard, type Cell, type Ratio, type Rect } from './layout.ts'
import { Painter } from './paint.ts'

/** 칸 순서대로의 색. 반전·강조·민무늬의 대비로 크기 차이를 더 벌린다 */
const FILLS = ['invert', 'accent', 'plain', 'plain', 'plain', 'invert', 'plain'] as const

export async function renderCard(report: Report, tone: ToneId, ratio: Ratio): Promise<Blob> {
  const model = cardModel(report)
  await loadContentFonts()
  const p = new Painter(HEIGHT[ratio], TONES[tone])
  const { bg, fg, accent, onAccent } = p.tone
  const at = layoutCard(ratio, model.cells.length)
  const tall = ratio === '9:16'
  const small = tall ? 32 : 28

  if (tall) p.backdrop(model.year)
  else p.edge()

  // 머리줄
  const brand = tall ? 42 : 32
  p.text('Talk Wrapped', at.head.x, at.head.y, { size: brand, color: fg })
  p.text(SITE_HOST, at.head.x + at.head.w, at.head.y + p.inkHeight(brand) - p.inkHeight(small), { size: small, color: fg, align: 'right' })
  p.rect({ ...at.head, y: at.head.y + at.head.h - 6, h: 6 }, fg)

  // 톡방 이름 + 도장
  const headingH = small + 14
  p.text(model.heading, at.title.x, at.title.y + 4, { size: small + 4, color: fg })
  p.text(model.period, at.title.x + p.measure('body')(model.heading, small + 4) + 24, at.title.y + 6, { size: small, color: fg })
  p.fit(model.title, { ...at.title, y: at.title.y + headingH, h: at.title.h - headingH }, { max: tall ? 118 : 84, min: tall ? 60 : 48, color: fg })
  p.stamp(at.stamp)

  // 합계
  const h = at.hero
  p.rect({ ...h, h: 3 }, fg)
  // 정사각은 높이가 모자라 '총 메시지'를 숫자 위 대신 오른쪽에 둔다
  const above = tall ? small + 8 : 0
  const sideW = tall ? small * 3.2 : small * 5
  const number: Rect = { x: h.x, y: h.y + 18 + above, w: h.w - sideW, h: h.h - 54 - above }
  const drawn = p.fit(model.total, number, { max: 400, min: 40, color: fg, valign: 'bottom' })
  p.text('총 메시지', tall ? h.x : h.x + drawn + 18, h.y + 18, { size: small, color: fg })
  p.text('개', h.x + drawn + 16, number.y + number.h - p.inkHeight(small * 2, 'display'), { size: small * 2, color: fg, face: 'display' })
  p.doubleRule(h.x, h.y + h.h - 16, h.w, fg)

  // 칸
  model.cells.forEach((cell, i) => {
    const r = at.cells[i]!
    const kind = FILLS[i]!
    const ink = kind === 'invert' ? bg : kind === 'accent' ? onAccent : fg
    p.rect(r, kind === 'invert' ? fg : kind === 'accent' ? accent : bg)
    p.ctx.save()
    p.ctx.beginPath()
    p.ctx.rect(r.x, r.y, r.w, r.h)
    p.ctx.clip()
    drawCell(p, cell, r, ink, small)
    p.ctx.restore()
  })
  p.ctx.strokeStyle = fg
  p.ctx.lineWidth = 6
  for (const r of at.cells) p.ctx.strokeRect(r.x, r.y, r.w, r.h)

  drawHeat(p, at.heat, model.heat, model.heatLabel, small - 4)
  return p.toBlob()
}

function drawCell(p: Painter, cell: Cell, r: Rect, color: string, small: number) {
  const pad = r.h < 130 ? 16 : 24
  const box: Rect = { x: r.x + pad + 2, y: r.y + pad, w: r.w - pad * 2 - 4, h: r.h - pad * 2 }
  const label = { size: small, color }

  if (cell.duo) {
    const pct = Math.round(cell.duo.share * 100)
    const barH = Math.max(14, box.h - small * 1.35)
    const half = box.w / 2 - 12
    const row: Rect = { ...box, w: half, h: box.h - barH - 8 }
    const wide = p.measure('display')('100%', small) + 12
    p.fit(`${pct}%`, { ...row, w: wide }, { max: small, min: 20, color })
    p.fit(cell.duo.a, { ...row, x: row.x + wide, w: half - wide }, { max: small, min: 26, color, face: 'body' })
    p.fit(`${100 - pct}%`, { ...row, x: box.x + box.w - wide, w: wide }, { max: small, min: 20, color, align: 'right' })
    p.fit(cell.duo.b, { ...row, x: box.x + box.w - half, w: half - wide }, { max: small, min: 26, color, face: 'body', align: 'right' })
    const bar: Rect = { ...box, y: box.y + box.h - barH, h: barH }
    p.rect(bar, color, 0.25)
    p.rect({ ...bar, w: bar.w * cell.duo.share }, color)
    return
  }

  if (cell.words) {
    p.text(cell.label, box.x, box.y, label)
    const top = box.y + small + 16
    const weights = [1.35, 1, 0.8].slice(0, cell.words.length)
    const unit = (box.y + box.h - top) / weights.reduce((a, b) => a + b, 0)
    let y = top
    cell.words.forEach((w, i) => {
      const row: Rect = { x: box.x, y: y + 8, w: box.w, h: unit * weights[i]! - 16 }
      y += unit * weights[i]!
      const countW = p.measure('body')(w.count, small)
      const wordW = p.fit(w.text, { ...row, w: row.w - countW - 20 }, { max: [96, 70, 56][i]!, min: 34, color })
      const mid = row.y + row.h / 2
      p.leader(row.x + wordW + 14, row.x + row.w - countW - 8, mid + small * 0.3, color)
      p.text(w.count, row.x + row.w, mid - p.inkHeight(small) / 2, { ...label, align: 'right' })
    })
    return
  }

  // 낮고 넓은 칸은 장부 한 줄처럼: 왼쪽에 항목, 오른쪽에 값
  if (r.h < 130 && r.w > 400) {
    const left = Math.min(box.w * 0.48, Math.max(p.measure('body')(cell.label, small), p.measure('body')(cell.sub, small - 4)))
    const lineH = (box.h - 10) / 2
    p.fit(cell.label, { ...box, w: left, h: lineH }, { max: small, min: 20, color, face: 'body' })
    p.fit(cell.sub, { ...box, y: box.y + lineH + 10, w: left, h: lineH }, { max: small - 4, min: 20, color, face: 'body' })
    p.fit(cell.big, { ...box, x: box.x + left + 24, w: box.w - left - 24 }, { max: 76, min: 28, color, align: 'right' })
    return
  }

  p.fit(cell.label, { ...box, h: small }, { max: small, min: 20, color, face: 'body' })
  // 넓은 칸은 설명을 머리줄 오른쪽으로 올려 이름을 키우고, 작은 칸은 설명을 뺀다
  const wide = r.w > 400
  if (wide) p.fit(cell.sub, { ...box, x: box.x + box.w * 0.35, w: box.w * 0.65, h: small }, { max: small, min: 20, color, face: 'body', align: 'right' })
  const subH = wide || r.h < 190 ? 0 : small + 8
  if (subH) p.fit(cell.sub, { ...box, y: box.y + box.h - small, h: small }, { max: small, min: 22, color, face: 'body' })
  p.fit(cell.big, { ...box, y: box.y + small + 12, h: box.h - small - 12 - subH - (subH && 6) }, { max: 170, min: 40, color, valign: 'bottom' })
}

function drawHeat(p: Painter, r: Rect, heat: number[], label: string, size: number) {
  const { fg } = p.tone
  p.text(label, r.x, r.y + 2, { size, color: fg })
  const labelW = p.measure('body')(label, size) + 24
  const bar: Rect = { x: r.x + labelW, y: r.y, w: r.w - labelW, h: r.h }
  const step = bar.w / heat.length
  heat.forEach((v, i) => {
    const h = Math.max(3, bar.h * v)
    p.rect({ x: bar.x + i * step, y: bar.y + bar.h - h, w: Math.max(1.5, step * (step > 8 ? 0.8 : 0.72)), h }, fg)
  })
}
