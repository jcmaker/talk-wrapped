import { Component, lazy, type ReactNode, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { type ChatInfo, type Report, type Slide, TIME_LIMIT, type WorkerRequest, type WorkerResponse } from './core/types.ts'
import { analyzed, failed, track } from './events.ts'
import { loadContentFonts, showContentFonts } from './fonts.ts'
import { ErrorScreen, type ErrorScreenProps } from './landing/ErrorScreen.tsx'
import Landing from './landing/Landing.tsx'
import { Loading, type LoadingProps } from './landing/Loading.tsx'
import { YearPicker } from './landing/YearPicker.tsx'
import { anonymize } from './share/anonymize.ts'
import { readShareLink } from './share/link.ts'
import { seasonOf } from './season.ts'
import { applySeason, toneStyle } from './ui/tones.ts'
import { cameFrom, takeTag, visit } from './visit.ts'

const loadStory = () => Promise.all([import('./story/Story.tsx'), import('./story/deck.ts')])
const loadResult = () => import('./card/Result.tsx')
const loadSaveSlide = () => import('./card/saveSlide.ts')
const loadSample = () => Promise.all([import('./core/sample.ts'), import('./core/aggregate/index.ts')])
const Result = lazy(loadResult)
const StoryView = lazy(async () => {
  const [{ default: Story }, { buildDeck }] = await loadStory()
  return {
    default: function StoryView({ report, ...rest }: { report: Report; shared: boolean; onDone: () => void; onExit: () => void; onSaveSlide: (s: Slide) => void }) {
      const deck = useMemo(() => buildDeck(report), [report])
      return <Story deck={deck} {...rest} />
    },
  }
})

/** 창을 연 때의 시기. 보는 도중에는 바뀌지 않는다 */
const season = seasonOf(Date.now())
applySeason(season.id)

type View =
  | { at: 'landing' | 'story' | 'result' }
  | ({ at: 'loading' } & LoadingProps)
  | { at: 'years'; info: ChatInfo }
  | { at: 'error'; code: ErrorScreenProps['code'] }

type Source = 'file' | 'sample' | 'link'
interface Loaded {
  report: Report
  source: Source
}

function fromHash(): { view: View; loaded: Loaded | null } {
  const shared = readShareLink(location.hash)
  if (!shared) return { view: { at: 'landing' }, loaded: null }
  if ('error' in shared) return { view: { at: 'error', code: shared.error }, loaded: null }
  return { view: { at: 'story' }, loaded: { report: shared.report, source: 'link' } }
}

const restart = () => location.assign('/')
const leaveLanding = () => {
  if (history.state !== 'in') history.pushState('in', '', '/')
}

/** 어떤 예외든 흰 화면 대신 안내로 끝낸다 */
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    return this.state.failed ? <ErrorScreen code="crash" onFiles={restart} onHome={restart} /> : this.props.children
  }
}

function Main() {
  const [initial] = useState(fromHash)
  const [view, setView] = useState<View>(initial.view)
  const [loaded, setLoaded] = useState(initial.loaded)
  const [anonymous, setAnonymous] = useState(false)
  const [notice, setNotice] = useState('')
  const worker = useRef<Worker | null>(null)
  const visited = useRef(false)
  const finished = useRef<Loaded | null>(null)
  const limit = useRef(0)
  const leaving = useRef(new AbortController())
  const [fonts, setFonts] = useState(false)

  /** Worker를 없앤다. 원문은 Worker 메모리에만 있으므로 함께 사라진다 */
  const dropWorker = useCallback(() => {
    clearTimeout(limit.current)
    worker.current?.terminate()
    worker.current = null
  }, [])

  /** 올린 파일의 결산이 끝나지 못했다 */
  const fail = useCallback((code: Parameters<typeof failed>[0]) => {
    dropWorker()
    track(failed(code))
    setView({ at: 'error', code })
  }, [dropWorker])

  const ask = useCallback((w: Worker, msg: WorkerRequest) => {
    clearTimeout(limit.current)
    limit.current = window.setTimeout(() => fail('too-slow'), TIME_LIMIT)
    w.postMessage(msg)
  }, [fail])

  const getWorker = useCallback(() => {
    if (worker.current) return worker.current
    const w = new Worker(new URL('./core/worker.ts', import.meta.url), { type: 'module' })
    let info: ChatInfo
    w.addEventListener('message', ({ data }: MessageEvent<WorkerResponse>) => {
      if (worker.current !== w) return
      if (data.type === 'progress') return setView({ at: 'loading', phase: data.phase, ratio: data.ratio })
      clearTimeout(limit.current)
      if (data.type === 'error') fail(data.code)
      else if (data.type === 'report') {
        dropWorker() // 연도까지 정해졌으니 원문이 더는 필요 없다
        track(analyzed(info, cameFrom()))
        setLoaded({ report: data.report, source: 'file' })
        setView({ at: 'story' })
      } else {
        info = data.info
        if (info.years.length === 1 && !Object.keys(info.notes).length) ask(w, { type: 'report', year: info.years[0]!.year })
        else setView({ at: 'years', info })
      }
    })
    w.addEventListener('error', () => {
      if (worker.current === w) fail('crash')
    })
    worker.current = w
    return w
  }, [ask, dropWorker, fail])

  /** 원문을 쥔 Worker까지 버리고 처음 화면으로 */
  const reset = useCallback(() => {
    dropWorker()
    leaving.current.abort()
    leaving.current = new AbortController()
    finished.current = null
    setLoaded(null)
    setAnonymous(false)
    setView({ at: 'landing' })
  }, [dropWorker])

  useEffect(() => {
    // 결과 화면에서 "뒤로"를 누르면 사이트를 떠나지 않고 처음 화면으로 온다
    const sync = () => {
      takeTag() // 열어 둔 창에 홍보 주소를 다시 넣은 경우. 이미 센 방문이므로 주소창에서만 지운다
      const next = fromHash()
      reset()
      setLoaded(next.loaded)
      setView(next.view)
    }
    addEventListener('popstate', sync)
    // 통짜 글꼴은 첫 화면이 다 뜨자마자 받는다. WebKit은 이 파일을 풀 때 화면을 잠깐 멈추므로 진행률이 도는 중과 겹치지 않게 앞당긴다
    const early = () => void document.fonts.ready.then(loadContentFonts)
    if (document.readyState === 'complete') early()
    else addEventListener('load', early, { once: true })
    // 첫 화면이 뜬 뒤 나머지 코드를 받아 둔다. 이후에는 네트워크가 끊겨도 분석이 된다
    const warm = setTimeout(() => {
      if (history.state !== 'in') getWorker() // 이미 파일을 골랐으면 필요할 때 만든다
      void Promise.allSettled([loadContentFonts(), loadStory(), loadResult(), loadSaveSlide(), loadSample()])
    }, 1500)
    return () => {
      removeEventListener('popstate', sync)
      removeEventListener('load', early)
      clearTimeout(warm)
    }
  }, [getWorker, reset])

  // 페이지를 한 번 여는 동안 랜딩은 한 번만 센다. 공유 링크로 들어온 사람은 link_open이 세므로 유입 경로를 붙이지 않는다
  useEffect(() => {
    if (view.at !== 'landing' || visited.current) return
    visited.current = true
    track(initial.view.at === 'landing' ? visit() : 'visit')
  }, [view.at, initial])
  useEffect(() => {
    if (loaded?.source === 'link') track('link_open')
  }, [loaded])

  // 대화에서 나온 글자를 그릴 일이 생기면 그리기 전에 글꼴을 바꾼다
  useLayoutEffect(() => {
    if (view.at !== 'landing' && view.at !== 'error') void showContentFonts().then(() => setFonts(true))
  }, [view.at])

  // 화면이 바뀔 때마다 맨 위로
  useEffect(() => {
    scrollTo(0, 0)
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- 값이 아니라 전환 자체가 방아쇠다
  }, [view.at])

  const goHome = () => {
    if (history.state === 'in') history.back()
    else {
      history.replaceState(null, '', '/')
      reset()
    }
  }
  const openFiles = (files: File[]) => {
    if (files.length === 0) return
    leaveLanding()
    setLoaded(null)
    setView({ at: 'loading', phase: 'read', ratio: 0 })
    ask(getWorker(), { type: 'load', files })
  }
  const openSample = async () => {
    track('sample_start')
    leaveLanding()
    setView({ at: 'loading', phase: 'count', ratio: 0.5 })
    try {
      const [{ sampleChat }, { buildReport }] = await loadSample()
      setLoaded({ report: buildReport(sampleChat(season.sampleYear), season.focus)!, source: 'sample' })
      setView({ at: 'story' })
    } catch {
      setView({ at: 'error', code: 'crash' })
    }
  }

  const hideNames = (on: boolean) => {
    // 가리는 동안 쓰이지 않는 원문 인용은 지운다. 다시 켜도 돌아오지 않는다.
    // 새 객체로 바꾸면 React가 앞 상태를 한동안 쥐고 있으므로 그 자리에서 지운다
    const longest = loaded?.report.records.longest
    // oxlint-disable-next-line react/immutability
    if (on && longest) longest.quote = null
    setAnonymous(on)
  }

  const report = useMemo(() => loaded && (anonymous ? anonymize(loaded.report) : loaded.report), [loaded, anonymous])

  if (view.at === 'loading') return <Loading phase={view.phase} ratio={view.ratio} />
  if (view.at === 'error') return <ErrorScreen code={view.code} onFiles={openFiles} onHome={goHome} />
  if (!fonts && (view.at === 'years' || loaded)) return <Loading phase="count" ratio={1} />
  if (view.at === 'years') return <YearPicker focus={season.focus} info={view.info} onPick={(year) => ask(getWorker(), { type: 'report', year })} onBack={goHome} />
  if (!loaded || !report || view.at === 'landing') return <Landing season={season} onFiles={openFiles} onSample={() => void openSample()} />
  return (
    <Suspense fallback={<Loading phase="count" ratio={1} />}>
      {view.at === 'story' && notice && (
        <output style={toneStyle('night')} className="fixed inset-x-4 bottom-20 z-10 mx-auto block max-w-sm bg-bg p-4 text-center font-bold text-fg">{notice}</output>
      )}
      {view.at === 'story' ? (
        <StoryView
          report={report}
          shared={loaded.source === 'link'}
          onDone={() => {
            // 다시 보기는 세지 않는다
            if (finished.current !== loaded) track(`story_end ${loaded.source}`)
            finished.current = loaded
            setView({ at: 'result' })
          }}
          onExit={() => setView({ at: 'result' })}
          onSaveSlide={(slide) => {
            setNotice('')
            const left = leaving.current.signal
            loadSaveSlide()
              .then((m) => m.saveSlide(slide, left))
              .catch(() => setNotice('이미지를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.'))
          }}
        />
      ) : (
        <Result report={report} source={loaded.source} onAnonymousChange={hideNames} onReplay={() => setView({ at: 'story' })} onHome={goHome} />
      )}
    </Suspense>
  )
}

export function App() {
  return (
    <Boundary>
      <Main />
    </Boundary>
  )
}
