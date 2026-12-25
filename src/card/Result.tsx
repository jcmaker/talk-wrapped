import { useEffect, useMemo, useRef, useState } from 'react'
import type { Report, ToneId } from '../core/types.ts'
import { track } from '../events.ts'
import { makeShareLink } from '../share/link.ts'
import { NAMES } from '../landing/InAppNotice.tsx'
import { detectInApp, kakaoExternalUrl } from '../landing/inApp.ts'
import { handoffUrl } from '../visit.ts'
import { shareOrigin } from '../site.ts'
import { Button } from '../ui/Button.tsx'
import { TONES, toneStyle } from '../ui/tones.ts'
import { cardModel, cardSummary, HEIGHT, WIDTH, type Ratio } from './layout.ts'
import { renderCard } from './renderCard.ts'
import { canShareImage, downloadImage, isKakao, shareImage } from './shareImage.ts'

export interface ResultProps {
  /** 이름 가리기가 이미 반영된 리포트 */
  report: Report
  source: 'file' | 'sample' | 'link'
  /** source가 'link'이고 report.anonymous면 되돌릴 수 없으므로 토글을 숨긴다 */
  onAnonymousChange: (on: boolean) => void
  onReplay: () => void
  onHome: () => void
}

const HOME = { link: '내 톡방도 해보기', sample: '내 톡방으로 해보기', file: '다른 톡방 결산하기' }
const RATIOS: { id: Ratio; name: string }[] = [
  { id: '9:16', name: '스토리 9:16' },
  { id: '1:1', name: '정사각 1:1' },
]
const FOCUS = 'has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-fg'

const tryLink = (report: Report) => {
  try {
    return makeShareLink(report, shareOrigin())
  } catch {
    return null
  }
}

interface Card { report: Report; tone: ToneId; ratio: Ratio; file: File; url: string }

export default function Result({ report, source, onAnonymousChange, onReplay, onHome }: ResultProps) {
  const [tone, setTone] = useState<ToneId>('blue')
  const [ratio, setRatio] = useState<Ratio>('9:16')
  const [card, setCard] = useState<Card | null>(null)
  const [failed, setFailed] = useState(false)
  const [status, setStatus] = useState('')
  const [linkOpen, setLinkOpen] = useState(false)

  // 클릭하자마자 공유할 수 있게 PNG를 미리 만든다. 늦게 끝난 예전 렌더는 버린다
  useEffect(() => {
    let live = true
    renderCard(report, tone, ratio).then(
      (blob) => {
        if (!live) return
        setFailed(false)
        const file = new File([blob], `talk-wrapped-${report.year ?? 'all'}-${ratio.replace(':', 'x')}.png`, { type: 'image/png' })
        setCard({ report, tone, ratio, file, url: URL.createObjectURL(file) })
      },
      () => {
        if (!live) return
        // 앞 카드를 남겨 두면 이름을 가린 뒤에도 이름이 보인다
        setCard(null)
        setFailed(true)
        setStatus('카드를 그리지 못했어요. 색이나 비율을 바꿔 다시 시도해 주세요.')
      },
    )
    return () => {
      live = false
    }
  }, [report, tone, ratio])
  useEffect(() => () => {
    if (card) URL.revokeObjectURL(card.url)
  }, [card])

  const summary = useMemo(() => cardSummary(cardModel(report)), [report])
  const file = card?.report === report && card.tone === tone && card.ratio === ratio ? card.file : null
  const kakao = isKakao()
  const inApp = detectInApp(navigator.userAgent)
  const canHide = !(source === 'link' && report.anonymous)

  const save = () => {
    if (!file) return
    downloadImage(file)
    track('card_save')
    setStatus(inApp ? '저장되지 않았다면 카드를 길게 눌러 저장해 주세요.' : '이미지를 저장했어요.')
  }
  const share = async () => {
    if (!file) return
    try {
      const outcome = await shareImage(file)
      if (outcome !== 'cancelled') track('card_save')
      setStatus(outcome === 'shared' ? '공유했어요.' : outcome === 'downloaded' ? '공유 창을 열지 못해 이미지로 저장했어요.' : '')
    } catch {
      setStatus('공유 창을 열지 못했어요. 카드를 길게 눌러 저장해 주세요.')
    }
  }
  // 결과를 담지 않은 첫 화면만 연다. 결과째 옮기려면 링크 확인 창을 거친다
  const openExternal = () => location.assign(kakaoExternalUrl(handoffUrl(shareOrigin())))

  const home = (
    <Button look={source === 'link' ? 'accent' : 'line'} className={`w-full ${source === 'link' ? 'min-h-16 font-display text-3xl! font-normal' : ''}`} onClick={onHome}>
      {HOME[source]}
    </Button>
  )

  return (
    <main style={toneStyle(tone)} className="min-h-dvh bg-bg text-fg">
      <div className="mx-auto grid max-w-5xl gap-8 px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-14 lg:pt-12">
        <section aria-label="카드 미리보기" className="lg:sticky lg:top-12 lg:self-start">
          <h1 className="mb-5 font-display text-4xl leading-tight lg:text-5xl">결산 카드가 나왔어요</h1>
          {source === 'link' && (
            <p className="mb-5 border-y-2 border-fg py-2">
              <strong>공유받은 결산</strong> · 링크를 만든 사람이 적은 내용이에요. 실제 대화인지는 확인할 수 없어요.
            </p>
          )}
          <div className={`mx-auto grid place-items-center border-3 border-fg lg:mx-0 ${ratio === '9:16' ? 'aspect-9/16 w-[min(100%,20rem)] lg:w-[min(100%,calc((100dvh-13rem)*9/16))]' : 'aspect-square w-full max-w-md'}`}>
            {card ? (
              <img src={card.url} alt={summary} width={WIDTH} height={HEIGHT[card.ratio]} className="size-full object-contain" />
            ) : (
              <p className="font-bold">{failed ? '그리지 못한 카드' : '카드 그리는 중'}</p>
            )}
          </div>
        </section>

        <div className="grid content-start gap-7">
          {source === 'link' && home}

          <div className="grid gap-3">
            {kakao && (
              <div className="grid gap-3 border-3 border-fg p-4">
                <p className="font-bold">카카오톡 안에서는 바로 저장할 수 없어요. 카드를 길게 눌러 저장하세요. 다른 브라우저는 첫 화면부터 열려요. 이 결과를 그대로 옮기려면 ‘링크 복사’에서 열 수 있어요.</p>
                <Button look="solid" onClick={openExternal}>다른 브라우저로 열기</Button>
              </div>
            )}
            {inApp && !kakao && (
              <p className="border-3 border-fg p-4 font-bold">{NAMES[inApp]} 안에서는 이미지 저장이 안 될 수 있어요. 안 되면 카드를 길게 눌러 저장하거나, ‘링크 복사’로 만든 링크를 Chrome이나 Safari에서 열어 주세요.</p>
            )}
            <div className="flex flex-wrap gap-3 *:flex-1 *:whitespace-nowrap">
              {card && canShareImage(card.file) && <Button look="solid" disabled={!file} onClick={share}>공유하기</Button>}
              {!kakao && <Button look="solid" disabled={!file} onClick={save}>이미지 저장</Button>}
              <Button look="line" onClick={() => setLinkOpen(true)}>링크 복사</Button>
            </div>
            <output className="block min-h-6 font-bold">{status}</output>
          </div>

          <fieldset>
            <legend className="mb-2 font-bold">비율</legend>
            <div className="grid grid-cols-2 border-2 border-fg">
              {RATIOS.map((r) => (
                <label key={r.id} className={`grid min-h-12 cursor-pointer place-items-center font-bold ${FOCUS} ${ratio === r.id ? 'bg-fg text-bg' : ''}`}>
                  <input type="radio" name="ratio" className="sr-only" checked={ratio === r.id} onChange={() => setRatio(r.id)} />
                  {r.name}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 font-bold">색</legend>
            <div className="grid grid-cols-6 border-2 border-fg">
              {(Object.keys(TONES) as ToneId[]).map((id) => (
                <label key={id} style={toneStyle(id)} className={`relative grid min-h-14 cursor-pointer place-items-center bg-bg text-fg ${FOCUS} has-focus-visible:z-10`}>
                  <input type="radio" name="tone" className="sr-only" checked={tone === id} onChange={() => setTone(id)} />
                  <span className="sr-only">{TONES[id].name}</span>
                  <span aria-hidden="true" className={tone === id ? 'grid size-8 place-items-center bg-fg font-bold text-bg' : 'size-4 bg-accent'}>{tone === id && '✓'}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {canHide && <HideNames on={report.anonymous} onChange={onAnonymousChange} />}

          <section>
            <h2 className="mb-2 text-lg font-bold">인스타 스토리에 올리는 법</h2>
            <ol className="list-decimal space-y-1 pl-5 leading-relaxed">
              <li>9:16 카드를 저장하거나, 공유하기에서 Instagram을 고르세요.</li>
              <li>올릴 곳으로 스토리를 선택하세요.</li>
              <li>링크 스티커를 카드 아래 빈자리에 놓고, 복사한 링크를 붙이세요.</li>
            </ol>
          </section>

          <div className="grid gap-3">
            <Button look="line" onClick={onReplay}>처음부터 다시 보기</Button>
            {source !== 'link' && home}
          </div>
        </div>
      </div>
      {linkOpen && (
        <LinkDialog
          report={report}
          kakao={kakao}
          onAnonymousChange={canHide ? onAnonymousChange : null}
          onClose={(copied) => {
            setLinkOpen(false)
            setStatus(copied ? '링크를 복사했어요.' : '')
          }}
        />
      )}
    </main>
  )
}

function HideNames({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <div>
      <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-12 w-full items-center justify-between gap-4 text-left font-bold">
        이름 가리기
        <span aria-hidden="true" className={`flex h-8 w-14 shrink-0 border-2 border-fg p-1 ${on ? 'justify-end bg-fg' : ''}`}>
          <span className={`w-5 ${on ? 'bg-bg' : 'bg-fg'}`} />
        </span>
      </button>
      <p className="text-sm">켜면 단어도 이름으로 보기 어려운 흔한 말만 남기고, 가장 긴 메시지의 원문은 지워요.</p>
    </div>
  )
}

function LinkDialog({ report, kakao, onAnonymousChange, onClose }: { report: Report; kakao: boolean; onAnonymousChange: ((on: boolean) => void) | null; onClose: (copied: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const copied = useRef(false)
  /** 자동으로 복사하지 못해 직접 복사하도록 보여 줄 링크 */
  const [manual, setManual] = useState('')
  const [failed, setFailed] = useState(false)
  const names = report.members.map((m) => m.name)

  useEffect(() => {
    // 정리 때 close()를 부르면 StrictMode의 이중 실행이 onClose로 이어져 바로 닫힌다. DOM에서 빠지면 저절로 닫힌다
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  /** 확인하고 버튼을 누를 때에만 링크를 만든다 */
  const create = () => {
    const link = tryLink(report)
    setFailed(!link)
    return link
  }
  const openHere = () => {
    const link = create()
    if (!link) return
    track('link_create')
    location.assign(kakaoExternalUrl(link))
  }
  const copy = async () => {
    const link = create()
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      copied.current = true
      track('link_create')
      dialog.current?.close()
    } catch {
      if (!manual) track('link_create') // 직접 복사할 링크를 보여 준다
      setManual(link)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="link-title"
      onClose={() => onClose(copied.current)}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(100%-2rem,30rem)] overflow-y-auto border-3 border-fg bg-bg p-6 text-fg backdrop:bg-ink/80"
    >
      <h2 id="link-title" className="font-display text-3xl leading-tight">링크를 보내기 전에</h2>
      <dl className="mt-4 divide-y-2 divide-fg border-y-2 border-fg *:py-3 [&_dt]:font-bold">
        {report.title && <div><dt>톡방 이름</dt><dd>{report.title}</dd></div>}
        <div><dt>참여자 이름</dt><dd>{names.slice(0, 12).join(', ')}{names.length > 12 && ` 외 ${names.length - 12}명`}</dd></div>
        <div><dt>숫자 통계</dt><dd>메시지 수, 날짜, 시간대, 웃음과 사진 수</dd></div>
        <div><dt>자주 쓴 단어와 칭호</dt><dd>{[...new Set([...report.words, ...report.members.flatMap((m) => m.word ?? [])].map((w) => w.text))].slice(0, 20).join(', ') || '단어 없음'}, 사람별 칭호</dd></div>
        <div><dt>담기지 않는 것</dt><dd>대화 원문</dd></div>
      </dl>
      {onAnonymousChange && <div className="mt-3"><HideNames on={report.anonymous} onChange={(on) => { setManual(''); onAnonymousChange(on) }} /></div>}
      <p className="mt-3 leading-relaxed">단어에 사람 이름이 섞이지 않았는지 확인하세요. 링크를 가진 사람은 누구나 볼 수 있고, 한번 보낸 링크는 회수할 수 없어요.</p>
      <output className="mt-3 block font-bold">
        {failed ? '링크를 만들지 못했어요.' : manual && '자동으로 복사하지 못했어요. 아래 링크를 직접 복사하세요.'}
      </output>
      {manual && (
        <textarea readOnly aria-label="공유 링크" value={manual} rows={4} onFocus={(e) => e.currentTarget.select()} className="mt-2 w-full border-2 border-fg bg-bg p-3 text-base break-all" />
      )}
      <div className="mt-4 flex gap-3 *:flex-1">
        <Button look="line" onClick={() => dialog.current?.close()}>닫기</Button>
        <Button look="solid" onClick={copy}>링크 복사</Button>
      </div>
      {kakao && <Button look="line" className="mt-3 w-full" onClick={openHere}>이 결과를 다른 브라우저로 열기</Button>}
    </dialog>
  )
}
