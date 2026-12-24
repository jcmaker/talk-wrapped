import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import type { Slide } from '../core/types.ts'
import { Button } from '../ui/Button.tsx'
import { toneStyle } from '../ui/tones.ts'
import { Page } from './Visual.tsx'
import './story.css'

export interface StoryProps {
  deck: Slide[]
  /** 남이 보낸 링크로 연 결산인지. 모든 장에 표시한다 */
  shared: boolean
  /** 마지막 장을 넘겼을 때 */
  onDone: () => void
  /** 닫기 */
  onExit: () => void
  /** 지금 보고 있는 장을 이미지로 저장 */
  onSaveSlide: (slide: Slide) => void
}

const TAP_MS = 300
const SWIPE_PX = 40

/** 읽을 줄이 많을수록 길게, 6~9초 */
function readingTime({ visual }: Slide): number {
  const rows = 'rows' in visual ? visual.rows.length : 3
  return Math.min(9000, 6000 + rows * 400)
}

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" className="fill-none stroke-current stroke-[3]"><path d={d} /></svg>
)
const iconButton = 'grid size-12 shrink-0 place-items-center active:translate-y-0.5'

export default function Story({ deck, shared, onDone, onExit, onSaveSlide }: StoryProps) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [held, setHeld] = useState(false)
  const [hidden, setHidden] = useState(() => document.hidden)
  const stage = useRef<HTMLElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const timer = useRef<Animation>(null)
  const press = useRef<{ x: number; y: number; at: number } | null>(null)
  const slide = deck[index]
  const running = !paused && !held && !hidden

  function go(to: number) {
    if (to >= deck.length) onDone()
    else if (to < 0) {
      if (timer.current) timer.current.currentTime = 0
    } else setIndex(to)
  }

  // 진행 바 애니메이션이 곧 타이머다. 바가 다 차는 순간 다음 장으로 넘어간다
  const playIfRunning = useEffectEvent(() => running && timer.current!.play())
  const onBarFull = useEffectEvent(() => go(index + 1))
  useEffect(() => {
    if (!slide) return
    const animation = bar.current!.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: readingTime(slide), fill: 'both' })
    animation.pause()
    animation.onfinish = () => onBarFull()
    timer.current = animation
    playIfRunning()
    return () => animation.cancel()
  }, [slide])
  useEffect(() => {
    if (running) timer.current?.play()
    else timer.current?.pause()
  }, [running])

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'ArrowRight') go(index + 1)
    else if (e.key === 'ArrowLeft') go(index - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(deck.length - 1)
    else if (e.key === 'Escape') onExit()
    // 버튼에 초점이 있으면 스페이스는 그 버튼의 것이다
    else if (e.key === ' ' && !(e.target as Element).closest('button')) setPaused((p) => !p)
    else return
    e.preventDefault()
  })
  // 화면이 보이면 곧바로 입력을 받는다. useEffect면 느린 기기에서 첫 입력이 사라진다
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => onKey(e)
    const visibility = () => setHidden(document.hidden)
    addEventListener('keydown', key)
    document.addEventListener('visibilitychange', visibility)
    stage.current?.focus()
    return () => {
      removeEventListener('keydown', key)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])

  function onPointerDown(e: PointerEvent) {
    if (!e.isPrimary || e.button || (e.target as Element).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    press.current = { x: e.clientX, y: e.clientY, at: e.timeStamp }
    setHeld(true)
  }
  function onPointerUp(e: PointerEvent) {
    const start = press.current
    if (!start || !e.isPrimary) return
    release()
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) go(index + (dx < 0 ? 1 : -1))
    else if (e.timeStamp - start.at < TAP_MS && Math.hypot(dx, dy) < 10) {
      const { left, width } = stage.current!.getBoundingClientRect()
      go(index + (e.clientX < left + width / 3 ? -1 : 1))
    }
  }
  function release() {
    press.current = null
    setHeld(false)
  }

  if (!slide) return null
  return (
    <div
      className="story fixed inset-0 flex justify-center overflow-hidden bg-bg text-fg"
      style={toneStyle(slide.tone)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      <section
        ref={stage}
        tabIndex={-1}
        aria-roledescription="스토리"
        aria-label="Talk Wrapped"
        className="flex h-dvh w-full max-w-[max(56dvh,24.5rem)] flex-col overflow-hidden border-fg px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] outline-none sm:border-x-[6px] sm:border-double"
      >
        <div aria-hidden="true" className="flex shrink-0 gap-1">
          {deck.map((s, i) => (
            <span key={i} className="relative h-1 flex-1 overflow-hidden">
              <span className="absolute inset-0 bg-fg opacity-35" />
              {i <= index && <span key={s === slide ? 'now' : 'past'} ref={s === slide ? bar : undefined} className="absolute inset-0 origin-left bg-fg" />}
            </span>
          ))}
        </div>
        <header className="flex shrink-0 items-center">
          <div className="min-w-0 flex-1 leading-tight font-bold">
            <p className="truncate text-base">{slide.kicker}</p>
            {shared && <p className="truncate text-sm">공유받은 결산</p>}
          </div>
          <button type="button" className={iconButton} aria-label={paused ? '재생' : '일시정지'} onClick={() => setPaused(!paused)}>
            <Icon d={paused ? 'M7 4v16l12-8z' : 'M8 4v16M16 4v16'} />
          </button>
          <button type="button" className={`${iconButton} -mr-3`} aria-label="닫기" onClick={onExit}>
            <Icon d="M5 5l14 14M19 5L5 19" />
          </button>
        </header>

        {shared && index === 0 && (
          <p className="shrink-0 border-y-2 border-fg py-1.5 text-sm leading-snug font-bold">링크를 만든 사람이 적은 내용이에요. 실제 대화인지는 확인할 수 없어요.</p>
        )}
        <div className="min-h-0 flex-1 [container-type:size]">
          <article key={index} className="flex h-full flex-col gap-[2.2cqh] pt-1">
            <Page slide={slide} />
          </article>
        </div>
        <p aria-live="polite" className="sr-only">{`${deck.length}장 중 ${index + 1}장. ${slide.title.replaceAll('\n', ' ')}. ${slide.body}`}</p>

        <footer className="mt-3 flex shrink-0 items-center justify-between">
          <button type="button" className={`${iconButton} -ml-3`} aria-label="이전 장" onClick={() => go(index - 1)}>
            <Icon d="M15 4l-8 8 8 8" />
          </button>
          <Button
            look="line"
            onClick={() => {
              setPaused(true)
              onSaveSlide(slide)
            }}
          >
            이 장 저장
          </Button>
          <button type="button" className={`${iconButton} -mr-3`} aria-label="다음 장" onClick={() => go(index + 1)}>
            <Icon d="M9 4l8 8-8 8" />
          </button>
        </footer>
      </section>
    </div>
  )
}
