import { useRef, type ReactNode } from 'react'
import { copyOf, type Season } from '../season.ts'
import { Button } from '../ui/Button.tsx'
import { GitHubMark } from '../ui/icons.tsx'
import { Art, Falling, Hanging, Horizon, SnowOnTitle } from '../ui/Seasonal.tsx'
import { SourceLink } from '../ui/SourceLink.tsx'
import { Stamp } from '../ui/Stamp.tsx'
import { ExportGuide } from './ExportGuide.tsx'
import { FAQ, SOURCE_NOTE } from './faq.ts'
import { InAppNotice } from './InAppNotice.tsx'
import { PrivacyDialog } from './PrivacyDialog.tsx'
import { detectInApp, FILE_HELP, fileHelpHref, thisDevice } from './inApp.ts'
import { useFilePicker } from './useFilePicker.tsx'

export interface LandingProps {
  season: Season
  onFiles: (files: File[]) => void
  onSample: () => void
}

const PLATE = 'bg-bg px-5 text-fg lg:px-12'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex items-baseline gap-2 text-lg font-bold">
      <span>{label}</span>
      <span aria-hidden="true" className="ledger-leader" />
      <span className="tabular-nums">{children}</span>
    </p>
  )
}

export default function Landing({ season, onFiles, onSample }: LandingProps) {
  const { picker, open, askFirst } = useFilePicker(onFiles, '#export')
  const privacy = useRef<HTMLDialogElement>(null)
  const inApp = detectInApp(navigator.userAgent)
  const copy = copyOf(season)

  return (
    <>
      {picker}
      <main>
        <section className={`tone-blue ${PLATE} relative isolate flex min-h-[calc(100svh-1.5rem)] flex-col pb-5 lg:pb-12`}>
          {inApp && <InAppNotice app={inApp} />}
          <Horizon season={season.id} />
          <p className="relative flex items-baseline gap-2 pt-4 text-sm font-bold lg:pt-8 lg:text-base">
            Talk Wrapped
            <span aria-hidden="true" className="ledger-leader" />
            {copy.tagline}
            <Hanging season={season.id} />
          </p>
          <div className="flex grow flex-col lg:grid lg:grid-cols-[1fr_22rem] lg:items-end lg:gap-12">
            <h1 className="my-auto pt-3 font-display lg:my-0 lg:pt-0">
              <span className="block font-sans text-xl leading-none font-extrabold lg:text-4xl">
                {copy.lead}{' '}
                {/* 위아래 여백을 빼서 줄 높이를 늘리지 않는다. 시즌이 바뀌어도 배치는 그대로여야 한다 */}
                {copy.tag && <span className="-my-2 ml-1.5 inline-block border-4 border-double border-accent px-1.5 py-0.5 align-middle text-sm leading-none text-accent lg:-my-3 lg:ml-2 lg:border-6 lg:px-3 lg:py-1.5 lg:text-xl">{copy.tag}</span>}
              </span>{' '}
              <span className={`relative isolate block leading-[0.98] whitespace-nowrap lg:text-[min(26vw,39svh)] ${inApp ? 'text-[min(51vw,15svh)]' : 'text-[min(51vw,24svh)]'}`}>
                {season.id === 'newyear' && <Art name="sun" className="absolute top-[0.2em] left-[0.02em] -z-20 size-[1.72em] lg:left-[0.3em]" />}
                <Falling season={season.id} className="inset-y-0 -inset-x-5 lg:-left-12" />
                <span className="relative block">{copy.title[0]}<SnowOnTitle season={season.id} line={0} /></span>{' '}
                <span className="relative block lg:ml-[0.55em]">{copy.title[1]}<SnowOnTitle season={season.id} line={1} /></span>
              </span>
            </h1>
            <div className="pt-3">
              <p className="text-lg leading-snug font-bold lg:text-2xl">{copy.pitch}</p>
              <div className="mt-4 grid gap-2 lg:mt-8">
                <Button look="accent" className="relative min-h-14 text-lg" onClick={askFirst}>
                  대화 파일 고르기
                  {season.id === 'yearend' && (
                    <span aria-hidden="true" className="absolute inset-y-0 right-7 w-3 bg-[#c94f3d]">
                      <Art name="bow" className="absolute -top-3.5 left-1/2 w-12 max-w-none -translate-x-1/2" />
                    </span>
                  )}
                </Button>
                <Button look="line" onClick={onSample}>
                  샘플로 체험하기
                </Button>
              </div>
              <p className="mt-3 font-bold">내 대화는 기기 밖으로 나가지 않아요</p>
              <p className="flex justify-between gap-x-4 lg:justify-start">
                <a href="#export" className="inline-flex min-h-12 items-center underline underline-offset-4">
                  파일 꺼내는 법
                </a>
                <a href={fileHelpHref(thisDevice())} className="inline-flex min-h-12 items-center underline underline-offset-4">
                  {FILE_HELP}
                </a>
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="preview" className="lg:grid lg:grid-cols-12">
          <div className={`tone-pink ${PLATE} overflow-hidden pt-10 pb-8 lg:col-span-12 lg:pt-16`}>
            <div className="lg:flex lg:items-baseline lg:justify-between">
              <h2 id="preview" className="font-display text-[17vw] leading-[0.95] lg:text-[7.5vw]">
                이런 걸 <br className="lg:hidden" />
                적습니다
              </h2>
              <p className="mt-2 text-sm">이름과 숫자는 지어낸 견본입니다.</p>
            </div>
            <p aria-hidden="true" className="mt-8 font-display text-[44vw] leading-[0.9] whitespace-nowrap text-accent lg:text-[25vw]">
              ㅋㅋㅋㅋㅋㅋ
            </p>
            <h3 className="mt-4 text-lg font-bold">{copy.laugh}</h3>
            <Row label="도윤">ㅋ 47연타</Row>
          </div>
          <div className={`tone-mint ${PLATE} py-10 lg:col-span-7 lg:py-14`}>
            <h3 className="text-lg font-bold">가장 시끄러운 시각</h3>
            <p className="mt-2 flex items-end gap-3 font-display leading-[0.85]">
              <span className="font-sans text-3xl leading-none font-extrabold whitespace-nowrap lg:text-6xl">새벽</span>
              <span className="text-[42vw] whitespace-nowrap text-accent lg:text-[22vw]">2시</span>
            </p>
            <p className="mt-6 text-lg">다들 내일 출근한다더니.</p>
          </div>
          <div className={`tone-red ${PLATE} flex flex-col py-10 lg:col-span-5 lg:py-14`}>
            <h3 className="text-lg font-bold">한 사람에 칭호 하나</h3>
            <p className="my-auto py-4 font-display text-[29vw] leading-none whitespace-nowrap lg:text-[12vw]">칼답왕</p>
            <Row label="서연">보통 38초 만에 답장</Row>
            <Row label="지호">새벽 지킴이</Row>
            <Row label="하은">톡방 소설가</Row>
          </div>
        </section>

        <section aria-labelledby="how" className={`tone-blue ${PLATE} py-12 lg:grid lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-24`}>
          <div>
            <h2 id="how" className="font-display text-[17vw] leading-[0.95] lg:text-[7.5vw]">
              세 단계면
              <br />
              결산 끝
            </h2>
            <p className="mt-6 text-lg">{copy.about}</p>
            <p className="mt-4 mb-6 text-lg">톡방 사람 모두에게 칭호를 하나씩 붙이고, 마지막에 결산 카드를 한 장 만듭니다. 카드는 이미지로 저장하고, 결과는 링크로 보낼 수 있습니다.</p>
          </div>
          <ol className="lg:self-end">
            {['메신저에서 대화를 파일로 내보냅니다', '이 화면에서 그 파일을 고릅니다', '결산을 넘겨 보고 카드로 저장합니다'].map((step, i) => (
              <li key={step} className="flex items-center gap-4 border-b-2 border-dotted border-fg py-3">
                <span aria-hidden="true" className="w-10 shrink-0 font-display text-5xl leading-none">
                  {i + 1}
                </span>
                <span className="text-lg font-bold">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section id="export" aria-labelledby="export-title" className={`tone-lilac ${PLATE} py-12 lg:grid lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-24`}>
          <div>
            <h2 id="export-title" className="font-display text-[17vw] leading-[0.95] lg:text-[7.5vw]">
              파일
              <br />
              꺼내는 법
            </h2>
            <p className="mt-4 mb-6 text-lg">결산할 톡방을 열고 따라오세요.</p>
          </div>
          <div>
            <ExportGuide />
            <Button className="mt-6 min-h-14 w-full text-lg" onClick={open}>
              꺼낸 파일 고르기
            </Button>
          </div>
        </section>

        <section aria-labelledby="trust" className={`tone-night ${PLATE} py-12 lg:grid lg:grid-cols-[7fr_5fr] lg:gap-16 lg:py-24`}>
          <div className="relative">
            <h2 id="trust" className="text-lg font-bold lg:text-2xl">
              서버로 보낸 대화
            </h2>
            <p className="ledger-total font-display text-[52vw] leading-none lg:text-[27vw]">0건</p>
            <Stamp text={'반출\n금지'} className="absolute -top-9 right-0 lg:-top-20 w-28! whitespace-pre-line text-4xl! lg:w-44! lg:text-6xl!" />
          </div>
          <ul className="mt-8 text-lg lg:mt-0 lg:self-end">
            {[
              '분석은 이 브라우저 안에서만 합니다.',
              '대화를 서버로 보내는 기능 자체가 없습니다. 서버는 방문, 분석 완료 같은 이벤트의 이름별 횟수만 셉니다.',
              '대화 파일을 읽는 코드는 어디로도 연결하지 못하고, 페이지도 다른 사이트로는 연결하지 못하게 브라우저에 막아 두었습니다. (CSP connect-src)',
              '페이지를 열어 둔 채 비행기 모드로 바꿔도 분석됩니다. 직접 해 보셔도 좋습니다.',
              '창을 닫으면 사라집니다.',
            ].map((fact) => (
              <li key={fact} className="border-b-2 border-dotted border-fg py-3">
                {fact}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="faq" className={`tone-mint ${PLATE} py-12 lg:grid lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-24`}>
          <h2 id="faq" className="mb-6 font-display text-[17vw] leading-[0.95] lg:text-[7.5vw]">
            자주
            <br />
            묻는 질문
          </h2>
          <div className="lg:self-end">
            {FAQ.map(({ q, a, source }) => (
              <details key={q} className="border-b-2 border-dotted border-fg">
                <summary className="min-h-12 cursor-pointer py-3 text-lg font-bold">{q}</summary>
                <p className="pb-4">
                  {a}
                  {source && (
                    <>
                      {' '}
                      <SourceLink>{SOURCE_NOTE}</SourceLink>
                    </>
                  )}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className={`tone-night ${PLATE} pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] text-sm lg:flex lg:items-center lg:justify-between`}>
        <p>카카오와 무관한 비공식 서비스입니다.</p>
        <div className="flex shrink-0 gap-3">
          <button type="button" onClick={() => privacy.current?.showModal()} className="min-h-12 font-bold underline underline-offset-4">
            개인정보 처리 안내
          </button>
          <SourceLink className="inline-flex size-12 items-center justify-center">
            <GitHubMark />
          </SourceLink>
        </div>
      </footer>
      <PrivacyDialog ref={privacy} />
    </>
  )
}
