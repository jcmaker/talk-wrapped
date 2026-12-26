import { useId } from 'react'
import { active, LOOKS, type SeasonId } from '../season.ts'
import { ART, FALL, INK, type Art as Drawing } from './art.ts'

// 장식은 모두 스크린리더에 숨기고, 누를 수 없고, 자리를 차지하지 않는다(absolute).

function Parts({ parts }: { parts: Drawing['parts'] }) {
  return parts.map((p, i) =>
    'art' in p ? (
      <g key={i} transform={`translate(${p.x} ${p.y}) scale(${p.scale})`}><Parts parts={ART[p.art]!.parts} /></g>
    ) : (
      <path key={i} d={p.d} fill={p.fill === 'bg' ? 'var(--bg)' : INK[p.fill]} fillOpacity={p.opacity} fillRule="evenodd" />
    ),
  )
}

export function Art({ name, className, fit = 'xMidYMid meet' }: { name: string; className?: string; fit?: string }) {
  const { w, h, parts } = ART[name]!
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio={fit} className={`pointer-events-none ${className}`}>
      <Parts parts={parts} />
    </svg>
  )
}

/** 눈이나 색종이. 한 겹을 통째로 내리기만 하므로 가볍다. 움직임 줄이기를 켜면 그 자리에 멈춘다(index.css) */
export function Falling({ season, className = '' }: { season: SeasonId; className?: string }) {
  const id = useId()
  const look = LOOKS[season]
  if (!look) return null
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute -z-10 overflow-hidden ${className}`}>
      <svg className="season-fall absolute inset-x-0 -top-60 h-[calc(100%+15rem)] w-full">
        <pattern id={id} width="240" height="240" patternUnits="userSpaceOnUse"><Parts parts={FALL[look.winter ? 'snow' : 'confetti']} /></pattern>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </span>
  )
}

/** 첫 화면 머리줄에 매단 방울 또는 불꽃 */
export function Hanging({ season }: { season: SeasonId }) {
  const look = LOOKS[season]
  if (!look) return null
  const kind = look.winter ? 'hang' : 'fire'
  return (
    <>
      <Art name={`${kind}Small`} fit="xMaxYMin meet" className="absolute top-full right-0 -z-10 mt-0.5 h-[6.8svh] w-32 lg:hidden" />
      <Art name={`${kind}Large`} fit="xMaxYMin meet" className="absolute top-full right-0 -z-10 hidden h-[36svh] w-88 lg:block" />
    </>
  )
}

/** 큰 제목에 쌓인 눈. 좌표는 Gasoek One "톡방", "결산"의 글자 윗선을 재서 맞췄다. 글자가 바뀌면 다시 재야 한다 */
const EDGES = [
  [[45, 830, 104], [900, 1125, 115], [1175, 1405, 115], [1435, 1700, 104]],
  [[35, 525, 113], [580, 845, 104], [1035, 1300, 122], [1435, 1700, 104]],
] as const
const drift = ([a, b, y]: readonly [number, number, number], i: number) => {
  const w = b - a
  return `M${a - 14} ${y + 6}Q${a - 18} ${y - 34} ${a + w * 0.16} ${y - 44}T${a + w * 0.46} ${y - 62 - (i % 2) * 10}T${a + w * 0.8} ${y - 40}Q${b + 18} ${y - 34} ${b + 14} ${y + 8}q-14 34 -34 2q-20 -10 -${w * 0.16} 6q-22 44 -48 0q-${w * 0.1} -14 -${w * 0.2} 2q-18 26 -38 -2L${a + 46} ${y + 6}q-22 40 -60 0z`
}
export function SnowOnTitle({ season, line }: { season: SeasonId; line: 0 | 1 }) {
  if (!LOOKS[season]?.winter) return null
  return (
    <svg aria-hidden="true" viewBox="0 0 1764 980" className="pointer-events-none absolute top-0 left-0 h-[0.98em] w-[1.764em] overflow-visible">
      <path d={EDGES[line].map(drift).join('')} fill={INK.snow} stroke="var(--bg)" strokeWidth="16" strokeLinejoin="round" paintOrder="stroke" />
    </svg>
  )
}

/** 첫 화면 아래쪽에 깔리는 먼 숲, 눈 언덕, 산. 바탕보다 어두운 색이라 위에 놓인 글자의 대비를 떨어뜨리지 않는다 */
export function Horizon({ season }: { season: SeasonId }) {
  const look = LOOKS[season]
  if (!look) return null
  return (
    <>
      <Art name={look.trees ? 'forest' : look.winter ? 'dunes' : 'ridge'} fit="xMidYMax slice" className="absolute inset-x-0 bottom-0 -z-20 h-[44%] w-full" />
      {look.winter && <Art name="ground" fit="none" className="absolute inset-x-0 bottom-0 -z-10 h-4 w-full" />}
    </>
  )
}

/** 주 버튼의 장식. 겨울에는 선물 리본, 새해에는 버튼 뒤에서 뜨는 해. relative인 상자 안에 둔다 */
export function OnButton({ season }: { season: SeasonId }) {
  const look = LOOKS[season]
  if (!look) return null
  if (!look.winter) return <Art name="sunrise" className="absolute right-0 bottom-full -z-10 h-10" />
  return (
    <span aria-hidden="true" className="absolute inset-y-0 right-7 w-3 bg-[#c94f3d]">
      <Art name="bow" className="absolute -top-3.5 left-1/2 w-12 max-w-none -translate-x-1/2" />
    </span>
  )
}

/** 결산 첫 장과 해 고르기의 한 장면 */
export const Scene = ({ className, fit = 'xMinYMax meet' }: { className: string; fit?: string }) => (active === 'usual' ? null : <Art name={`${active}Scene`} fit={fit} className={className} />)
