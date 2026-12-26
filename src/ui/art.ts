/**
 * 시즌 장식의 단일 원천. 전부 손으로 좌표를 잡은 도형이며 그림 파일이 없다.
 * 화면은 SVG로(src/ui/Seasonal.tsx), 저장하는 그림은 canvas로(src/card/paint.ts) 같은 도형을 그린다.
 * 말씨는 사이트와 같다: 납작한 면, 곧은 모서리, 도장의 두 줄, 장부의 점선.
 */
export const INK = { snow: '#FFFFFF', cream: '#F3EDE1', pine: '#3F8A66', deep: '#2A6549', red: '#C94F3D', wine: '#900E26', gold: '#E3C078', apricot: '#F0B48A', shade: '#16172B' }
/** bg는 지금 판의 바탕색이다. 산이 해를 가리게 할 때 쓴다 */
type Color = keyof typeof INK | 'bg'
interface Shape { d: string; fill: Color; opacity?: number }
interface Put { art: string; x: number; y: number; scale: number }
export interface Art { w: number; h: number; parts: (Shape | Put)[] }

const dot = (x: number, y: number, r: number) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`
const shape = (fill: Color, d: string, opacity?: number): Shape => ({ fill, d, opacity })
const put = (art: string, x: number, y: number, scale: number): Put => ({ art, x, y, scale })
/** 가운데 (x, y)에서 반지름 r인 원 위의 점 count개 */
const ring = (x: number, y: number, r: number, count: number, size: number, turn = 0) =>
  Array.from({ length: count }, (_, i) => dot(x + r * Math.cos(((i + turn) / count) * Math.PI * 2), y + r * Math.sin(((i + turn) / count) * Math.PI * 2), size)).join('')
const star = (x: number, y: number, r: number) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const [a, l] = [(i / 10) * Math.PI * 2 - Math.PI / 2, i % 2 ? r * 0.48 : r]
    return `${(x + l * Math.cos(a)).toFixed(1)} ${(y + l * Math.sin(a)).toFixed(1)}`
  }).join('L')}z`
/** 매다는 줄. 장부의 점선이다 */
const string = (x: number, to: number, from = 0) => Array.from({ length: Math.floor((to - from) / 5) }, (_, i) => dot(x, from + i * 5 + 1.5, 1.1)).join('')
/** 나무 한 층과 그 아랫단에 쌓인 눈 */
const tier = (top: number, bottom: number, half: number, fill: Color): Shape[] => [
  shape(fill, `M60 ${top}L${60 + half} ${bottom}H${60 - half}z`),
  shape('snow', `M${60 - half - 3} ${bottom + 2}L${60 - half + 7} ${bottom - 11}q${half * 0.2} 11 ${half * 0.42} 2q${half * 0.24} 10 ${half * 0.5} 0q${half * 0.24} 11 ${half * 0.5} 1q${half * 0.2} 7 ${half * 0.58 - 14} -3L${60 + half + 3} ${bottom + 2}z`),
]
const tree = (fill: Color): Shape[] => [shape('wine', box(50, 158, 20, 22)), ...tier(82, 160, 54, fill), ...tier(50, 116, 42, fill), ...tier(20, 74, 29, fill)]

/** 겹친 산 두 줄. 뒤에 있는 것이 비치지 않게 바탕색을 먼저 깐다 */
const mountains = (back: string, front: string): Shape[] => [shape('bg', back), shape('bg', front), shape('shade', back, 0.3), shape('shade', front, 0.38)]

export const ART: Record<string, Art> = {
  tree: { w: 120, h: 180, parts: [...tree('deep')] },
  /** 꾸민 나무 */
  bigTree: {
    w: 120, h: 180,
    parts: [...tree('pine'), shape('red', dot(47, 96, 5.5) + dot(80, 138, 6.5) + dot(60, 54, 4.5)), shape('gold', dot(70, 94, 5) + dot(36, 140, 6) + dot(58, 136, 5)), shape('gold', star(60, 14, 15))],
  },
  /** 도장처럼 두 줄을 두른 방울 */
  ballRed: { w: 50, h: 58, parts: [shape('gold', box(19, 0, 12, 9)), shape('red', dot(25, 33, 24)), shape('cream', 'M2.2 26H47.8L48.7 30H1.3zM1.3 35H48.7L47.8 39H2.2z')] },
  ballGold: { w: 50, h: 58, parts: [shape('cream', box(19, 0, 12, 9)), shape('gold', dot(25, 33, 24)), shape('wine', ring(25, 33, 15, 10, 2.2) + star(25, 33, 8))] },
  ballPine: { w: 50, h: 58, parts: [shape('gold', box(19, 0, 12, 9)), shape('pine', dot(25, 33, 24)), shape('snow', star(25, 33, 14))] },
  bow: { w: 60, h: 40, parts: [shape('wine', 'M27 20L12 40H24L31 26L37 40H49L34 20z'), shape('red', 'M30 17L3 2V32zM30 17L57 2V32z'), shape('wine', 'M22 17L9 10V24zM38 17L51 10V24z'), shape('red', box(23, 10, 14, 14))] },
  hangSmall: { w: 130, h: 64, parts: [shape('cream', string(24, 24) + string(70, 8) + string(110, 30)), put('ballRed', 9, 23, 0.6), put('ballGold', 53, 8, 0.7), put('ballPine', 98, 30, 0.5)] },
  hangLarge: {
    w: 350, h: 300,
    parts: [shape('cream', string(52, 120) + string(150, 40) + string(238, 165) + string(312, 70)), put('ballRed', 0, 119, 2.1), put('ballGold', 110, 39, 1.6), put('ballPine', 194, 164, 1.8), put('ballRed', 282, 69, 1.2)],
  },
  /** 불꽃. 해에서 뻗는 빗살은 쓰지 않는다. 점으로만 터뜨린다 */
  burst: { w: 100, h: 100, parts: [shape('gold', ring(50, 50, 45, 14, 3) + ring(50, 50, 12, 6, 2.6)), shape('apricot', ring(50, 50, 33, 14, 3.6, 0.5)), shape('red', ring(50, 50, 22, 10, 3))] },
  burstCream: { w: 100, h: 100, parts: [shape('cream', ring(50, 50, 45, 12, 3.2)), shape('gold', ring(50, 50, 31, 12, 4, 0.5)), shape('cream', ring(50, 50, 16, 8, 2.8))] },
  fireSmall: { w: 130, h: 64, parts: [put('burst', 68, 0, 0.62), put('burstCream', 22, 20, 0.42), put('burstCream', 0, 4, 0.2)] },
  fireLarge: { w: 350, h: 300, parts: [put('burst', 130, 10, 2.1), put('burstCream', 20, 130, 1.5), put('burst', 10, 20, 0.7), put('burstCream', 250, 225, 0.7)] },
  /** 해는 작은 금빛이고 언제나 산이나 버튼이 아래쪽을 가린다. 붉은 원을 크게 띄우지 않는다(docs/adr/0026) */
  sun: { w: 200, h: 200, parts: [shape('apricot', ring(100, 100, 95, 32, 3.4)), shape('gold', dot(100, 100, 78))] },
  ridge: { w: 400, h: 160, parts: mountains('M0 160V92L58 50L104 84L188 18L262 86L318 46L400 98V160z', 'M0 160V122L82 90L150 128L244 82L330 126L400 100V160z') },
  /** 양끝이 땅으로 내려앉는 산. 판 가운데 따로 놓을 때 쓴다 */
  hill: { w: 400, h: 160, parts: mountains('M0 160L58 74L104 104L188 18L262 86L318 58L400 160z', 'M14 160L92 104L150 132L244 82L330 126L388 160z') },
  /** 첫 화면의 버튼 위로 뜨는 해 */
  sunrise: { w: 300, h: 110, parts: [put('sun', 62, 8, 0.98), ...mountains('M0 110L62 66L108 90L190 54L300 110z', 'M20 110L104 84L160 104L232 74L290 110z')] },
  forest: { w: 400, h: 160, parts: [shape('shade', [[-20, 70, 100], [38, 50, 76], [84, 84, 124], [150, 56, 80], [196, 74, 108], [252, 52, 72], [292, 92, 136], [362, 60, 90]].map(([x, w, h]) => [0, 0.27, 0.52].map((t, i) => `M${x! + w! / 2} ${160 - h! + h! * t}L${x! + w! / 2 + (w! / 2) * [0.56, 0.78, 1][i]!} ${160 - h! + h! * [0.42, 0.7, 1][i]!}H${x! + w! / 2 - (w! / 2) * [0.56, 0.78, 1][i]!}z`).join('')).join(''), 0.3)] },
  /** 나무를 뺀 연말의 둥근 눈 언덕 */
  dunes: { w: 400, h: 160, parts: [shape('shade', 'M0 160V84Q70 34 150 82T300 66T400 78V160z', 0.26), shape('shade', 'M0 160V116Q90 84 180 122T340 104T400 118V160z', 0.3)] },
  /** 전구 줄 */
  bulbs: { w: 260, h: 10, parts: [shape('cream', box(0, 4.4, 260, 1.2)), ...(['red', 'gold', 'pine'] as const).map((c, i) => shape(c, Array.from({ length: 7 }, (_, n) => dot(9 + i * 12.4 + n * 37.2, 5, 4)).join('')))] },
  ground: { w: 400, h: 20, parts: [shape('snow', 'M0 20V11Q40 0 92 8T190 9T286 5T400 12V20z')] },
  /** 결산 첫 장과 해 고르기에 세우는 한 장면. 이름은 시즌 이름 + Scene */
  christmasScene: { w: 260, h: 190, parts: [put('tree', 0, 66, 0.66), put('tree', 166, 48, 0.76), put('bigTree', 62, 0, 1.02), put('ground', 0, 177, 0.65)] },
yearendScene: { w: 260, h: 190, parts: [put('bulbs', 0, 0, 1), put('hangLarge', 28, 5, 0.56), put('ground', 0, 177, 0.65)] },
  newyearScene: { w: 260, h: 190, parts: [put('burst', 0, 0, 0.8), put('burstCream', 168, 14, 0.72), put('burst', 96, 6, 0.34), put('sun', 128, 88, 0.4), put('hill', 0, 86, 0.65)] },
}

/** 흩날리는 것 한 칸(240×240). 이어 붙여 아래로 흘린다 */
export const FALL: Record<'snow' | 'confetti', Shape[]> = {
  snow: [
    shape('snow', [[20, 30, 3.5], [74, 92, 2.5], [128, 18, 4.5], [196, 60, 3], [222, 142, 4], [44, 168, 4.5], [104, 204, 3], [160, 128, 2.5], [180, 216, 3.5], [10, 224, 2.5]].map(([x, y, r]) => dot(x!, y!, r!)).join('')),
    // 여섯 갈래 눈 결정 둘
    shape('snow', [[92, 52, 11], [206, 186, 9]].map(([x, y, r]) => [0, 60, 120].map((a) => {
      const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]
      const [px, py] = [-s * 1.4, c * 1.4]
      return `M${x! + c * r! + px} ${y! + s * r! + py}L${x! - c * r! + px} ${y! - s * r! + py}L${x! - c * r! - px} ${y! - s * r! - py}L${x! + c * r! - px} ${y! + s * r! - py}z`
    }).join('')).join('')),
  ],
  confetti: [
    shape('gold', 'M20 24l10 5l-4 8l-10 -5zM150 60l12 0l0 6l-12 0zM60 190l5 -10l7 4l-5 10zM214 168l10 6l-4 6l-10 -6z'),
    shape('apricot', 'M96 40l5 11l-7 3l-5 -11zM200 30l11 -4l3 7l-11 4zM30 118l12 3l-2 7l-12 -3zM130 214l12 -2l1 7l-12 2z'),
    shape('cream', `${dot(60, 78, 3.5)}${dot(178, 118, 4)}${dot(108, 146, 3)}${dot(230, 84, 3)}${dot(12, 216, 3.5)}`),
  ],
}
