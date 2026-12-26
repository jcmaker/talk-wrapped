import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import type { DateStr, Slide, Visual as VisualModel } from '../core/types.ts'
import { active, stampWords } from '../season.ts'
import { Falling, Scene } from '../ui/Seasonal.tsx'
import { Stamp } from '../ui/Stamp.tsx'

type Of<T extends VisualModel['type']> = Extract<VisualModel, { type: T }>
type RoleRow = Of<'roles'>['rows'][number]

const n = (v: number) => v.toLocaleString('ko-KR')
const WEEKDAYS = [...'월화수목금토일']
/** 등장 동작 하나. 이름은 story.css의 키프레임 */
const move = (name: string, delay = 0, duration = 600): CSSProperties => ({ animation: `${name} ${duration}ms var(--ease-press) ${delay}ms both` })

/** Gasoek One의 글자 폭(em). 브라우저에서 잰 값이다 */
function em(text: string): number {
  let w = 0
  for (const c of text) w += /[.,]/.test(c) ? 0.3 : c === ' ' ? 0.27 : /[“”()]/.test(c) ? 0.54 : /[a-z]/.test(c) && !/[mw]/.test(c) ? 0.6 : /[0-9A-Z]/.test(c) && !/[MW]/.test(c) ? 0.7 : /[MWmw%]/.test(c) ? 0.98 : 0.9
  return w
}

/**
 * 글자가 폭을 꽉 채우되 정한 높이(cqh)를 넘지 않는 크기.
 * 한 줄이 maxEm보다 길면 줄바꿈될 것으로 보고 줄 수를 늘려 잡는다.
 */
function fit(text: string, height: number, { maxEm = 9, width = 100 } = {}): string {
  const widths = text.split('\n').map(em)
  const perLine = Math.max(1, Math.min(maxEm, Math.max(...widths)))
  const lines = widths.reduce((sum, w) => sum + Math.ceil(w / perLine), 0)
  return `min(${(width * 0.98) / perLine}cqw, ${height / (lines * 1.08)}cqh)`
}

function Title({ slide, height, width, className = '' }: { slide: Slide; height: number; width?: number; className?: string }) {
  return (
    <h2 className={`shrink-0 font-display leading-[1.08] whitespace-pre-line ${className}`} style={{ fontSize: fit(slide.title, height, { width }) }}>
      {slide.title}
    </h2>
  )
}

const Body = ({ slide, className = '' }: { slide: Slide; className?: string }) =>
  slide.body && <p className={`shrink-0 text-base leading-snug font-semibold text-balance ${className}`}>{slide.body}</p>

/** 0부터 세어 올라가는 숫자. 상태를 바꾸지 않고 글자만 갈아 끼운다 */
function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const p = Math.min(1, Math.max(0, now - start) / 1100)
      ref.current!.textContent = n(Math.round(value * (1 - (1 - p) ** 4)))
      if (p < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])
  return (
    <>
      <span ref={ref} aria-hidden="true">{n(value)}</span>
      <span className="sr-only">{n(value)}</span>
    </>
  )
}

/** 항목 ........ 값 */
const Leader = ({ left, right, className = '' }: { left: ReactNode; right: ReactNode; className?: string }) => (
  <div className={`flex items-baseline gap-2 ${className}`}>
    {left}
    <span className="ledger-leader" />
    {right}
  </div>
)

const Total = ({ label, slide, height, count }: { label: string; slide: Slide; height: number; count?: boolean }) => {
  const { value, unit } = slide.hero!
  return (
    <p className="ledger-total flex shrink-0 items-end justify-between gap-3 border-t-2 border-t-current pt-2 pb-1">
      <span className="pb-1 text-base font-bold whitespace-nowrap">{label}</span>
      <span className="font-display leading-none whitespace-nowrap" style={{ fontSize: fit(n(value) + unit, height, { width: 74 }) }}>
        {count ? <CountUp value={value} /> : n(value)}
        <span className="text-[0.5em]">{unit}</span>
      </span>
    </p>
  )
}

function Bars({ rows }: Of<'bars'>) {
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ol className="flex min-h-0 flex-1 flex-col justify-between gap-1">
      {rows.map((r, i) => (
        <li key={i} className="flex min-h-0 flex-col" style={{ flexGrow: i ? 1 : 1.9 }}>
          <div className="flex items-baseline justify-between gap-3 leading-tight">
            <span className={`truncate ${i ? 'text-base font-bold' : 'font-display text-2xl'}`}>{r.label}</span>
            <span className="shrink-0 text-base font-bold tabular-nums">{r.display}</span>
          </div>
          <div className={`-ml-4 min-h-1.5 flex-1 origin-left ${i ? 'bg-fg' : 'bg-accent'}`} style={{ width: `calc((100% + 1rem) * ${Math.max(0.01, r.value / max)})`, ...move('grow-x', i * 70, 700) }} />
        </li>
      ))}
    </ol>
  )
}

/** 둘의 몫을 화면 높이로 나눈다 */
function Balance({ rows }: Of<'bars'>) {
  return (
    <ul className="-mx-4 flex min-h-0 flex-1 flex-col">
      {rows.map((r, i) => (
        <li
          key={i}
          className={`flex min-h-[24%] flex-col justify-between overflow-hidden px-4 py-3 ${i ? 'items-end bg-fg text-right text-bg' : 'bg-accent text-on-accent'}`}
          style={{ flex: `${Math.max(1, r.value)} 1 0`, ...move(i ? 'from-right' : 'from-left') }}
        >
          <span className="font-display leading-none" style={{ fontSize: fit(r.label, 11, { width: 92 }) }}>{r.label}</span>
          <span className="text-lg leading-tight font-bold">{r.display}</span>
        </li>
      ))}
    </ul>
  )
}

function Calendar({ from, heat, peak }: Of<'calendar'>) {
  const start = Date.parse(`${from}T00:00:00Z`)
  const first = new Date(start)
  const days = heat.map((h, i) => {
    const d = new Date(start + i * 86_400_000)
    return { h, day: d.getUTCDate(), row: (d.getUTCFullYear() - first.getUTCFullYear()) * 12 + d.getUTCMonth() - first.getUTCMonth(), date: d.toISOString().slice(0, 10) as DateStr }
  })
  const rows = (days.at(-1)?.row ?? 0) + 1
  // 석 달 이하면 한 달을 열흘씩 세 줄로 접어 점을 키운다
  const few = rows <= 3
  const height = few ? 84 : 21
  const at = (d: { row: number; day: number }) => {
    const line = few ? Math.min(2, Math.floor((d.day - 1) / 10)) : 0
    return { cx: few ? 50 + (d.day - 1 - line * 10) * 27 : 36 + (d.day - 1) * 9.8, cy: d.row * height + (few ? 14 + line * 26 : 10.5) }
  }
  const [, month, day] = peak.split('-').map(Number)
  return (
    <svg role="img" aria-label={`하루를 점 하나로 찍은 달력. 가장 큰 점은 ${month}월 ${day}일`} viewBox={`0 0 340 ${rows * height}`} className="min-h-0 w-full flex-1 overflow-visible">
      {Array.from({ length: rows }, (_, r) => (
        <text key={r} x="0" y={r * height + (few ? 19 : 15)} fontSize="13" fontWeight="700" fill="currentColor">{((first.getUTCMonth() + r) % 12) + 1}월</text>
      ))}
      {days.map((d) => (
        <circle
          key={d.date}
          {...at(d)}
          r={(d.date === peak ? (few ? 5.6 : 10) : [0.8, 1.8, 2.7, 3.6, 4.5][d.h]!) * (few ? 2.4 : 1)}
          className={d.date === peak ? 'fill-accent stroke-bg stroke-[2.5]' : 'fill-fg'}
          style={{ transformBox: 'fill-box', transformOrigin: 'center', ...move('ink', d.date === peak ? 900 : d.row * 45 + d.day * 6, d.date === peak ? 500 : 350) }}
        />
      ))}
    </svg>
  )
}

function Columns({ bars, highlight }: Of<'columns'>) {
  const max = Math.max(...bars.map((b) => b.value), 1)
  const top = bars[highlight]
  return (
    <figure aria-label={`기간별 메시지 수. ${top?.label}에 ${n(top?.value ?? 0)}개`} className="flex min-h-0 flex-1 flex-col gap-1">
      <div className="flex min-h-0 flex-1 items-end gap-[3px] border-b-4 border-fg">
        {bars.map((b, i) => (
          <div key={b.label} className={`flex-1 origin-bottom ${i === highlight ? 'bg-accent' : 'bg-fg'}`} style={{ height: `${Math.max(1, (b.value / max) * 100)}%`, ...move('grow-y', i * 25) }} />
        ))}
      </div>
      <div className="flex justify-between text-base font-bold">
        <span>{bars[0]?.label}</span>
        <span>{bars.at(-1)?.label}</span>
      </div>
    </figure>
  )
}

function Clock({ hours, weekdays }: Of<'clock'>) {
  const max = Math.max(...hours, 1)
  const peak = hours.indexOf(Math.max(...hours))
  const weekMax = Math.max(...weekdays, 1)
  return (
    <>
      <svg role="img" aria-label={`24시간 시계. ${peak}시가 메시지 ${n(hours[peak]!)}개로 가장 길다`} viewBox="-50 -50 100 100" className="min-h-0 w-full flex-1">
        {hours.map((v, h) => (
          <g key={h} transform={`rotate(${h * 15})`}>
            <rect x="-2.1" y={-22 - (v / max) * 28} width="4.2" height={(v / max) * 28 + 0.8} className={h === peak ? 'fill-accent' : 'fill-fg'} />
          </g>
        ))}
        {[0, 6, 12, 18].map((h) => (
          <text key={h} x={Math.sin((h * Math.PI) / 12) * 16} y={-Math.cos((h * Math.PI) / 12) * 16.5 + 1.9} textAnchor="middle" fontSize="5.4" fontWeight="700" fill="currentColor">{h}</text>
        ))}
        <g style={move('sweep', 100, 1100)}>
          <path d="M-1.4 2 L0 -12 L1.4 2Z" transform={`rotate(${peak * 15})`} className="fill-accent" />
        </g>
        <circle r="2.4" className="fill-accent" />
      </svg>
      <figure aria-label={`요일별 메시지 수. ${WEEKDAYS.map((d, i) => `${d} ${n(weekdays[i]!)}개`).join(', ')}`} className="grid h-[13cqh] shrink-0 grid-cols-7 gap-1.5">
        {weekdays.map((v, i) => (
          <div key={i} aria-hidden="true" className="flex min-h-0 flex-col justify-end text-center">
            <div className={v === weekMax ? 'bg-accent' : 'bg-fg'} style={{ height: `${(v / weekMax) * 100}%` }} />
            <span className="pt-0.5 text-base leading-tight font-bold">{WEEKDAYS[i]}</span>
          </div>
        ))}
      </figure>
    </>
  )
}

/** 순위별 글자 크기 상한(cqh). 빈도가 비슷한 방에서도 크기 대비가 남는다 */
const WORD_CAPS = [27, 11, 9, 8, 6.5, 6.5, 5, 5, 4.5, 4.5]

/** 줄을 채워 보며 화면에 다 들어가는 단어까지만 고른다. 폭은 가장 길쭉한 화면(높이의 절반)으로 잡는다 */
function packWords(words: Of<'words'>['words']) {
  const max = words[0]?.count || 1
  const sized = words.map((w, i) => ({ ...w, size: i ? Math.min(WORD_CAPS[i] ?? 4.5, Math.max(4.5, (w.count / max) ** 0.6 * 17)) : 27 }))
  let height = 0
  let line = 0
  let left = 0
  const fits = sized.findIndex((w) => {
    const size = Math.min(w.size, 47 / em(w.text))
    const width = size * em(w.text) + 3
    if (width > left) {
      height += line
      line = 0
      left = 50
    }
    left -= width
    line = Math.max(line, size)
    return height + line > 62
  })
  return fits < 0 ? sized : sized.slice(0, fits)
}

function Words({ words }: Of<'words'>) {
  return (
    <ol className="flex min-h-0 flex-1 flex-wrap content-between items-center justify-between gap-x-4 overflow-hidden">
      {packWords(words).map((w, i) => (
        <li
          key={i}
          className={`max-w-full font-display leading-none ${i ? '' : 'w-full text-accent'}`}
          style={{ fontSize: i ? `min(${95 / em(w.text)}cqw, ${w.size}cqh)` : fit(w.text, 27), ...move('press', i * 70, 350) }}
        >
          {w.text}
          <span className="sr-only"> {n(w.count)}번</span>
        </li>
      ))}
    </ol>
  )
}

/** 대화처럼 좌우로 엇갈리는 말버릇 */
function Sayings({ rows }: { rows: RoleRow[] }) {
  return (
    <ul className="flex min-h-0 flex-1 flex-col justify-evenly">
      {rows.map((r, i) => (
        <li key={i} className={`flex flex-col ${i % 2 ? 'items-end text-right' : ''}`} style={move(i % 2 ? 'from-right' : 'from-left', i * 90)}>
          <span className={`font-display leading-none whitespace-nowrap ${i % 2 ? '' : 'text-accent'}`} style={{ fontSize: fit(r.role, Math.min(15, 40 / rows.length), { maxEm: 99 }) }}>{r.role}</span>
          <span className="max-w-full truncate pt-0.5 text-base leading-tight font-semibold">{r.name} · {r.detail}</span>
        </li>
      ))}
    </ul>
  )
}

/** 폭을 가로지르는 띠지 */
function Bands({ rows }: { rows: RoleRow[] }) {
  const look = ['bg-fg text-bg', 'bg-accent text-on-accent', 'border-y-4 border-fg']
  return (
    <ul className="-mx-4 flex min-h-0 flex-1 flex-col gap-2 overflow-x-clip">
      {rows.map((r, i) => (
        <li key={i} className={`flex min-h-0 flex-1 flex-col justify-between px-4 py-2 ${look[i % 3]}`} style={move(i % 2 ? 'from-right' : 'from-left', i * 140, 500)}>
          <div className="flex justify-between text-base leading-tight font-bold">
            <span>{r.role}</span>
            <span>{r.detail}</span>
          </div>
          <span className={`font-display leading-none ${i % 2 ? 'text-right' : ''}`} style={{ fontSize: fit(r.name, 11, { width: 95 }) }}>{r.name}</span>
        </li>
      ))}
    </ul>
  )
}

function Ledger({ rows }: { rows: RoleRow[] }) {
  return (
    <ul className="flex min-h-0 flex-1 flex-col justify-evenly">
      {rows.map((r, i) => (
        <li key={i}>
          {r.detail && <span className="block text-base leading-tight font-semibold">{r.role}</span>}
          <Leader
            className="font-display text-[min(9cqw,4.7cqh)] leading-tight"
            left={<span className="max-w-[62%] truncate">{r.detail ? r.name : r.role}</span>}
            right={<span className="shrink-0">{r.detail || r.name}</span>}
          />
        </li>
      ))}
    </ul>
  )
}

/** 기간처럼 값이 긴 줄은 본문 글꼴로 */
const Facts = ({ rows }: { rows: RoleRow[] }) => (
  <ul className="shrink-0">
    {rows.map((r, i) => (
      <li key={i}>
        <Leader className="py-0.5 text-base font-bold" left={<span className="shrink-0">{r.role}</span>} right={<span>{r.name}{r.detail && ` · ${r.detail}`}</span>} />
      </li>
    ))}
  </ul>
)

/** 하루에 한 획, 닷새면 正 하나 */
const STROKES = ['M2 3H22', 'M12 3V21', 'M12 11H20', 'M6 10V21', 'M1 21H23']
function Tally({ days }: { days: number }) {
  const total = Math.min(days, 366)
  const marks = Math.ceil(total / 5)
  const cols = Math.max(4, Math.ceil(Math.sqrt(marks * 1.4)))
  const rows = Math.ceil(marks / cols)
  return (
    <svg role="img" aria-label={`바를 정 자로 센 ${n(days)}일`} viewBox={`0 0 ${cols * 30} ${rows * 30}`} preserveAspectRatio="xMidYMid meet" className="min-h-0 w-full flex-1 fill-none stroke-fg stroke-[3.4]">
      {Array.from({ length: marks }, (_, i) => (
        <g key={i} transform={`translate(${(i % cols) * 30 + 3} ${Math.floor(i / cols) * 30 + 3})`}>
          <path d={STROKES.slice(0, Math.min(5, total - i * 5)).join('')} className={i === marks - 1 ? 'stroke-accent' : ''} style={{ transformBox: 'fill-box', transformOrigin: 'center', ...move('press', i * (900 / marks), 250) }} />
        </g>
      ))}
    </svg>
  )
}

function LaughWall({ length }: Of<'laugh'>) {
  // ponytail: 활자는 150개까지만 쌓는다. 실제 길이는 본문과 대체 텍스트가 말한다
  const count = Math.max(1, Math.min(length, 150))
  const cols = Math.ceil(Math.sqrt(count * 1.1))
  const rows = Math.ceil(count / cols)
  return (
    <figure aria-label={`가장 긴 웃음, ㅋ ${n(length)}번 연속`} className="-mx-4 min-h-0 flex-1 overflow-hidden [container-type:size]">
      <div aria-hidden="true" className="flex h-full flex-wrap-reverse content-start">
        {Array.from({ length: count }, (_, i) => (
          <span
            key={i}
            className={`grid place-items-center font-display leading-none ${i % 7 === 3 ? 'text-fg' : 'text-accent'}`}
            style={{ width: `${100 / cols}%`, height: `${100 / rows}%`, fontSize: `min(${112 / cols}cqw, ${138 / rows}cqh)`, ...move('drop', i * (1000 / count), 450) }}
          >
            ㅋ
          </span>
        ))}
      </div>
    </figure>
  )
}

/** 원고지. 칸에 다 못 담은 뒷부분은 자른다 */
function Manuscript({ text }: { text: string }) {
  const chars = Array.from(new Intl.Segmenter('ko').segment(text), (s) => s.segment)
  return (
    <figure className="min-h-0 flex-1 [container-type:size]">
      {text && <figcaption className="sr-only">{text}</figcaption>}
      <div aria-hidden="true" className="grid h-[round(down,100cqh,11cqw)] auto-rows-[11cqw] grid-cols-10 gap-x-px overflow-hidden border-y-2 border-accent">
        {Array.from({ length: 200 }, (_, i) => (
          <span key={i} className="mb-[1cqw] grid place-items-center overflow-hidden border border-accent text-[min(6cqw,1.6rem)] leading-none font-bold whitespace-pre" style={chars[i] ? move('press', i * 14, 160) : undefined}>
            {chars[i]}
          </span>
        ))}
      </div>
    </figure>
  )
}

/** 두 이름이 ㄱ·ㄴ 자로 맞물린다 */
function Pair({ a, b, count }: Of<'pair'>) {
  const name = { maxEm: 8, width: 90 }
  return (
    <div className="relative -mx-4 min-h-0 flex-1 overflow-hidden">
      <div className="absolute inset-0 flex flex-col justify-between bg-accent p-4 text-on-accent [clip-path:polygon(0_0,100%_0,100%_36%,50%_36%,50%_64%,0_64%)]" style={move('from-left', 100, 700)}>
        <span className="font-display leading-none" style={{ fontSize: fit(a, 15, name) }}>{a}</span>
      </div>
      <div className="absolute inset-0 flex flex-col justify-end bg-fg p-4 text-right text-bg [clip-path:polygon(100%_36%,100%_100%,0_100%,0_64%,50%_64%,50%_36%)]" style={move('from-right', 100, 700)}>
        <span className="font-display leading-none" style={{ fontSize: fit(b, 15, name) }}>{b}</span>
      </div>
      <span className="absolute top-[44%] left-0 w-1/2 px-4 font-display text-[min(8cqw,5cqh)] leading-none text-on-accent">{n(count)}번</span>
      <span className="absolute top-[44%] right-0 w-1/2 px-4 text-right font-display text-[min(8cqw,5cqh)] leading-none text-bg">주고받음</span>
    </div>
  )
}

function Awards({ rows }: Of<'awards'>) {
  if (rows.length <= 3) {
    return (
      <ul className="flex min-h-0 flex-1 flex-col gap-3">
        {rows.map((r, i) => (
          <li key={i} className="flex min-h-0 flex-1 flex-col justify-center border-4 border-double border-fg px-3 text-center">
            <span className="text-lg leading-tight font-bold">{r.name}</span>
            <span className="py-2 font-display leading-none text-accent" style={{ fontSize: fit(r.title, 36 / rows.length, { width: 88 }) }}>{r.title}</span>
            <span className="text-base leading-tight font-semibold">{r.reason}</span>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <ul className="flex min-h-0 flex-1 flex-col justify-between border-t-4 border-fg pt-1">
      {rows.map((r, i) => (
        <li key={i} className="leading-tight">
          <Leader className="leading-tight" left={<span className="max-w-[50%] truncate text-lg leading-tight font-bold">{r.name}</span>} right={<span className="shrink-0 font-display leading-none" style={{ fontSize: `min(8cqw, ${40 / rows.length}cqh)` }}>{r.title}</span>} />
          <span className="block text-right text-sm leading-tight font-semibold">{r.reason}</span>
        </li>
      ))}
    </ul>
  )
}

/** 한 장의 조판. 장마다 구도가 다르다 */
export function Page({ slide }: { slide: Slide }) {
  const { visual: v, hero } = slide
  switch (slide.id) {
    case 'opening':
      return (
        <>
          <Title slide={slide} height={36} />
          <div className="relative isolate flex min-h-0 flex-1 items-center justify-end">
            <Falling season={active} className="inset-y-0 -inset-x-4" />
            <Scene className="absolute inset-y-0 left-0 h-full w-[64%]" />
            <Stamp text={stampWords().join('\n')} className={`${active === 'usual' ? '' : 'bg-bg'} mr-4 w-[min(7.5rem,16cqh)]! text-[min(2.3rem,4.9cqh)]!`} />
          </div>
          {v.type === 'roles' && <Facts rows={v.rows} />}
          <Total label="합계" slide={slide} height={13} />
          <Body slide={slide} />
        </>
      )
    case 'chatter':
      return (
        <>
          <Title slide={slide} height={34} />
          {v.type === 'bars' && (v.rows.length === 2 ? <Balance {...v} /> : <Bars {...v} />)}
          <Body slide={slide} />
        </>
      )
    case 'peak':
      return (
        <>
          {v.type === 'calendar' && <Calendar {...v} />}
          {v.type === 'columns' && <Columns {...v} />}
          <Title slide={slide} height={33} />
          <Total label="그날 하루" slide={slide} height={10} />
          <Body slide={slide} />
        </>
      )
    case 'clock':
      return (
        <>
          <Title slide={slide} height={29} className="text-center" />
          {v.type === 'clock' && <Clock {...v} />}
          <Body slide={slide} className="text-center" />
        </>
      )
    case 'words':
      return (
        <>
          {v.type === 'words' && <Words {...v} />}
          <div className="shrink-0 border-t-4 border-fg pt-3">
            <Title slide={slide} height={15} />
          </div>
          <Body slide={slide} />
        </>
      )
    case 'signature':
      return (
        <>
          <Title slide={slide} height={24} className="text-right" />
          {v.type === 'roles' && <Sayings rows={v.rows} />}
          <Body slide={slide} className="border-t-2 border-fg pt-2" />
        </>
      )
    case 'laugh':
      return (
        <>
          {v.type === 'laugh' ? <LaughWall {...v} /> : <div className="flex-1" />}
          <Title slide={slide} height={27} />
          <Body slide={slide} />
        </>
      )
    case 'media':
      return (
        <>
          <Title slide={slide} height={29} />
          {v.type === 'roles' && <Ledger rows={v.rows} />}
          <Total label="합계" slide={slide} height={14} count />
          <Body slide={slide} className="text-right" />
        </>
      )
    case 'dynamics':
      return (
        <>
          {v.type === 'roles' && <Bands rows={v.rows} />}
          <Title slide={slide} height={30} />
          <Body slide={slide} />
        </>
      )
    case 'records': {
      const steady = v.type === 'roles' && v.rows[0]?.role === '최장 연속'
      return (
        <>
          {hero && (
            <p aria-hidden="true" className="shrink-0 text-center font-display leading-[0.95] text-accent" style={{ fontSize: fit(n(hero.value) + hero.unit, 25) }}>{n(hero.value)}{hero.unit}</p>
          )}
          {steady && hero ? <Tally days={hero.value} /> : <div aria-hidden="true" className="my-auto border-b-[10px] border-dotted border-fg" />}
          <Title slide={slide} height={23} className="text-center" />
          {steady && <Facts rows={v.rows} />}
          <Body slide={slide} className="text-center" />
        </>
      )
    }
    case 'longest':
      return (
        <>
          <Title slide={slide} height={32} />
          <Manuscript text={v.type === 'quote' ? v.text : ''} />
          <div className="flex shrink-0 items-end justify-between gap-3">
            <Body slide={slide} />
            {hero && <span className="ledger-total font-display text-[min(11cqw,7cqh)] leading-tight whitespace-nowrap"><CountUp value={hero.value} />{hero.unit}</span>}
          </div>
        </>
      )
    case 'chemistry':
      return (
        <>
          {v.type === 'pair' && <Pair {...v} />}
          <Title slide={slide} height={22} className="text-center" />
          <Body slide={slide} className="text-center" />
        </>
      )
    case 'awards':
      return (
        <>
          <div className="flex shrink-0 items-center justify-between">
            <Title slide={slide} height={20} width={70} />
            <Stamp text="수여" className="shrink-0" />
          </div>
          {v.type === 'awards' && <Awards {...v} />}
        </>
      )
  }
}
