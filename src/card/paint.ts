import { FONT_BODY, FONT_DISPLAY, TONES } from '../ui/tones.ts'
import { fitText, wrapText, WIDTH, type Measure, type Rect } from './layout.ts'

export type Palette = (typeof TONES)[keyof typeof TONES]
type Face = 'display' | 'body'
interface TextOptions { size: number; color: string; face?: Face; align?: 'left' | 'right' | 'center' }

const fontOf = (face: Face, size: number) => (face === 'display' ? `400 ${size}px ${FONT_DISPLAY}` : `700 ${size}px ${FONT_BODY}`)

/** 코드에 박힌 문구. 데이터에서 온 글자와 함께 필요한 글꼴 조각을 부른다 */
const FIXED = 'Talk Wrapped.com톡 연말결산완료총 메시지개많이적게외명번이나주고받음월화수목금토일시자ㅋㅎ0123456789%,.…×·+-'

/** unicode-range로 쪼개진 글꼴이라 실제로 쓸 글자를 넘겨야 조각이 온다. 실패하면 대체 글꼴로 그린다 */
export async function loadFonts(text: string) {
  const all = text + FIXED
  await Promise.allSettled([document.fonts.load('400 100px "Gasoek One"', all), document.fonts.load('700 40px "Pretendard Variable"', all)])
}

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

  /** 장부 줄 + 아래로 잘려 나가는 거대한 활자. 안전 영역 밖을 채우는 무늬라 옅게 깐다 */
  backdrop(word: string) {
    const { ctx, height, tone } = this
    for (let y = 46; y < height; y += 46) if (y < 250 || y > 1550) this.rect({ x: 0, y, w: WIDTH, h: 2 }, tone.fg, 0.22)
    for (const x of [64, 1012]) {
      this.rect({ x, y: 0, w: 2, h: 250 }, tone.fg, 0.22)
      this.rect({ x, y: 1552, w: 2, h: height - 1552 }, tone.fg, 0.22)
    }
    const size = Math.floor((100 * WIDTH * 1.14) / this.measure('display')(word, 100))
    ctx.globalAlpha = 0.26
    this.text(word, WIDTH / 2, 1656, { size, color: tone.fg, face: 'display', align: 'center' })
    ctx.globalAlpha = 1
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
    for (const [i, word] of ['결산', '완료'].entries()) this.fit(word, { x: -R * 0.62, y: -R * 0.57 + i * R * 0.6, w: R * 1.24, h: R * 0.54 }, { max: 200, min: 10, color: tone.accent, align: 'center' })
    ctx.restore()
  }

  toBlob(): Promise<Blob> {
    return new Promise((resolve, reject) => this.canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas-blob'))), 'image/png'))
  }
}
