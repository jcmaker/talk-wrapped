import { active, LOOKS, stampWords } from '../season.ts'
import { ART, FALL, INK, type Art } from '../ui/art.ts'
import { FONT_BODY, FONT_DISPLAY, TONES } from '../ui/tones.ts'
import { fitText, wrapText, WIDTH, type Measure, type Rect } from './layout.ts'

export type Palette = (typeof TONES)[keyof typeof TONES]
type Face = 'display' | 'body'
interface TextOptions { size: number; color: string; face?: Face; align?: 'left' | 'right' | 'center' }

const fontOf = (face: Face, size: number) => (face === 'display' ? `400 ${size}px ${FONT_DISPLAY}` : `700 ${size}px ${FONT_BODY}`)

export class Painter {
  readonly canvas = document.createElement('canvas')
  readonly ctx: CanvasRenderingContext2D
  constructor(readonly height: number, readonly tone: Palette) {
    this.canvas.width = WIDTH
    this.canvas.height = height
    const ctx = this.canvas.getContext('2d')
    if (!ctx) throw new Error('canvas-2d')
    this.ctx = ctx
    this.rect({ x: 0, y: 0, w: WIDTH, h: height }, tone.bg)
  }

  measure = (face: Face): Measure => (text, size) => {
    this.ctx.font = fontOf(face, size)
    return this.ctx.measureText(text).width
  }

  /** y는 한글 글자가 실제로 칠해지는 윗선. 글꼴마다 다른 여백을 신경 쓰지 않게 한다 */
  text(text: string, x: number, y: number, { size, color, face = 'body', align = 'left' }: TextOptions) {
    const { ctx } = this
    ctx.font = fontOf(face, size)
    ctx.textAlign = align
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = color
    ctx.fillText(text, x, y + ctx.measureText('가').actualBoundingBoxAscent)
  }

  /** 칠해지는 한글의 높이 */
  inkHeight(size: number, face: Face = 'body') {
    this.ctx.font = fontOf(face, size)
    const m = this.ctx.measureText('가')
    return m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  }

  /** 상자 너비·높이에 맞춰 가장 크게. 세로 가운데 또는 아래에 붙인다. 그린 너비를 돌려준다 */
  fit(text: string, r: Rect, { max, min, color, face = 'display', align = 'left', valign = 'middle' }: Omit<TextOptions, 'size'> & { max: number; min: number; valign?: 'middle' | 'bottom' }) {
    const cap = Math.min(max, Math.floor((100 * r.h) / this.inkHeight(100, face)))
    const f = fitText(this.measure(face), text, r.w, cap, Math.min(min, cap))
    const free = r.h - this.inkHeight(f.size, face)
    const x = align === 'left' ? r.x : align === 'right' ? r.x + r.w : r.x + r.w / 2
    this.text(f.text, x, r.y + (valign === 'middle' ? free / 2 : free), { size: f.size, color, face, align })
    return this.measure(face)(f.text, f.size)
  }

  wrap(text: string, size: number, width: number, maxLines: number, face: Face = 'body') {
    return wrapText(this.measure(face), text, size, width, maxLines)
  }

  rect(r: Rect, color: string, alpha = 1) {
    this.ctx.globalAlpha = alpha
    this.ctx.fillStyle = color
    this.ctx.fillRect(r.x, r.y, r.w, r.h)
    this.ctx.globalAlpha = 1
  }

  /** 항목 ........ 값 */
  leader(x1: number, x2: number, y: number, color: string) {
    for (let x = x1; x < x2 - 4; x += 12) this.rect({ x, y, w: 4, h: 4 }, color, 0.6)
  }

  /** 합계 아래 두 줄. 높이 16 */
  doubleRule(x: number, y: number, w: number, color: string) {
    this.rect({ x, y, w, h: 5 }, color)
    this.rect({ x, y: y + 11, w, h: 5 }, color)
  }

  /** 시즌 장식 하나. (x, y)는 왼쪽 위, w는 너비 */
  art(name: string, x: number, y: number, w: number) {
    this.draw(ART[name]!, x, y, w)
  }

  private draw({ w: own, parts }: Pick<Art, 'w' | 'parts'>, x: number, y: number, w: number) {
    const { ctx } = this
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w / own, w / own)
    for (const p of parts) {
      if ('art' in p) this.art(p.art, p.x, p.y, ART[p.art]!.w * p.scale)
      else {
        ctx.globalAlpha = p.opacity ?? 1
        ctx.fillStyle = p.fill === 'bg' ? this.tone.bg : INK[p.fill]
        const path = new Path2D(p.d)
        ctx.fill(path, 'evenodd') // oxlint-disable-line unicorn/no-array-fill-with-reference-type -- 배열이 아니라 canvas다
      }
    }
    ctx.restore()
  }

  /** 전구 줄. 화면의 점선과 같은 순서로 켠다 */
  private bulbs(y: number) {
    this.rect({ x: 0, y: y - 1, w: WIDTH, h: 3 }, this.tone.fg, 0.7)
    for (let x = 30, i = 0; x < WIDTH; x += 51, i++) {
      this.ctx.fillStyle = [INK.red, INK.gold, INK.pine][i % 3]!
      this.ctx.beginPath()
      this.ctx.arc(x, y, 11, 0, Math.PI * 2)
      this.ctx.fill()
    }
  }

  /** 정사각 카드는 가장자리가 좁아 맨 위 한 줄만 꾸민다 */
  edge() {
    const look = LOOKS[active]
    if (look?.winter) this.bulbs(28)
    else if (look) for (let i = 0; i < 9; i++) this.art(i % 2 ? 'burst' : 'burstCream', 22 + i * 120, 8, 44)
  }

  /** 장부 줄 + 아래로 잘려 나가는 거대한 활자. 안전 영역 밖을 채우는 무늬라 옅게 깐다 */
  backdrop(word: string) {
    const { ctx, height, tone } = this
    for (let y = 46; y < height; y += 46) if (y < 250 || y > 1550) this.rect({ x: 0, y, w: WIDTH, h: 2 }, tone.fg, 0.22)
    for (const x of [64, 1012]) {
      this.rect({ x, y: 0, w: 2, h: 250 }, tone.fg, 0.22)
      this.rect({ x, y: 1552, w: 2, h: height - 1552 }, tone.fg, 0.22)
    }
    // 시즌에는 큰 글자 대신 풍경을 놓는다. 둘을 겹치면 탁해진다
    const look = LOOKS[active]
    if (look && !look.winter) {
      this.art('burstCream', 70, 66, 130)
      this.art('burst', 780, 24, 220)
      this.art('burst', 330, 34, 90)
      this.art('burstCream', 560, 120, 110)
      this.art('sun', 607, 1690, 200)
      this.art('ridge', 0, 1560, WIDTH)
    } else if (look) {
      this.bulbs(40)
      this.art('ballRed', 110, 62, 118)
      this.art('ballGold', 300, 52, 86)
      this.art('ballPine', 660, 54, 96)
      this.art('ballRed', 850, 50, 130)
      if (!look.trees) {
        this.art('dunes', 0, 1500, WIDTH)
        for (let x = 0; x < WIDTH; x += 270) this.draw({ w: 240, parts: FALL.snow }, x, 1590, 270)
      } else for (const [name, x, w] of [['tree', -10, 150], ['tree', 320, 120], ['tree', 610, 130], ['tree', 945, 150], ['bigTree', 130, 200], ['bigTree', 735, 215]] as const) this.art(name, x, 1890 - w * 1.5, w)
      this.art('ground', 0, 1872, WIDTH)
    } else {
      const size = Math.floor((100 * WIDTH * 1.14) / this.measure('display')(word, 100))
      ctx.globalAlpha = 0.26
      this.text(word, WIDTH / 2, 1656, { size, color: tone.fg, face: 'display', align: 'center' })
      ctx.globalAlpha = 1
    }
  }

  stamp(r: Rect) {
    const { ctx, tone } = this
    const R = r.w / 2
    ctx.save()
    ctx.translate(r.x + R, r.y + R)
    ctx.rotate((-11 * Math.PI) / 180)
    ctx.strokeStyle = tone.accent
    for (const [radius, width] of [[R - 4, 7], [R - 15, 3]] as const) {
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.stroke()
    }
    // 이 활자는 작으면 뭉개진다. 두 줄로 나눠 최대한 키운다
    for (const [i, word] of stampWords().entries()) this.fit(word, { x: -R * 0.62, y: -R * 0.57 + i * R * 0.6, w: R * 1.24, h: R * 0.54 }, { max: 200, min: 10, color: tone.accent, align: 'center' })
    ctx.restore()
  }

  toBlob(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      // Chromium은 toBlob을 프레임 사이 쉬는 틈에 돌린다. 화면이 멈춰 있으면 틈이 오지 않아 6~7초를 기다리므로 프레임을 계속 부른다
      let frame = requestAnimationFrame(function beat() {
        frame = requestAnimationFrame(beat)
      })
      this.canvas.toBlob((b) => {
        cancelAnimationFrame(frame)
        if (b) resolve(b)
        else reject(new Error('canvas-blob'))
      }, 'image/png')
    })
  }
}
