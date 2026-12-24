import { toneStyle } from '../ui/tones.ts'

export interface LoadingProps {
  phase: 'read' | 'parse' | 'count'
  /** 0~1 */
  ratio: number
}

const PHASES = [
  { id: 'read', row: '파일 펼치기', now: '파일을 펼치는 중' },
  { id: 'parse', row: '장부에 옮겨 적기', now: '한 줄씩 장부에 옮기는 중' },
  { id: 'count', row: '합계 맞추기', now: '합계를 맞추는 중' },
] as const

export function Loading({ phase, ratio }: LoadingProps) {
  const at = PHASES.findIndex((p) => p.id === phase)
  const percent = Math.round(((at + ratio) / PHASES.length) * 100)
  const now = PHASES[at]!.now

  return (
    <main style={toneStyle('blue')} className="flex min-h-svh flex-col bg-bg px-5 py-8 text-fg lg:grid lg:grid-cols-[7fr_5fr] lg:items-end lg:gap-16 lg:p-12">
      <div className="my-auto lg:my-0">
        <h1 className="text-lg font-bold lg:text-2xl">
          <output>{now}</output>
        </h1>
        <progress className="sr-only" aria-label="결산 진행률" max={100} value={percent} />
        <div aria-hidden="true" className="ledger-total mt-2 flex items-end pb-2 font-display leading-[0.9] tabular-nums">
          <span className="text-[45vw] lg:text-[25vw]">{percent}</span>
          <span className="text-4xl lg:text-7xl">%</span>
        </div>
      </div>
      <div>
        <ol className="text-lg font-bold">
          {PHASES.map((p, i) => {
            const done = i < at ? 1 : i === at ? ratio : 0
            return (
              <li key={p.id} className="flex min-h-12 items-center gap-3">
                <span>{p.row}</span>
                <span aria-hidden="true" className="relative h-1.5 grow border-b-2 border-dotted border-fg">
                  <span className="absolute inset-x-0 top-0 -bottom-0.5 origin-left bg-accent transition-transform" style={{ transform: `scaleX(${done})` }} />
                </span>
                <span>{i < at ? '완료' : i === at ? '정산 중' : '대기'}</span>
              </li>
            )
          })}
        </ol>
        <p className="mt-4">이 기기 안에서만 계산합니다. 창을 닫지 말아 주세요.</p>
      </div>
    </main>
  )
}
