import { useRef, type ReactNode } from 'react'
import { Button } from '../ui/Button.tsx'
import { Stamp } from '../ui/Stamp.tsx'
import { toneStyle } from '../ui/tones.ts'
import { ExportGuide } from './ExportGuide.tsx'
import { InAppNotice } from './InAppNotice.tsx'
import { PrivacyDialog } from './PrivacyDialog.tsx'
import { detectInApp } from './inApp.ts'
import { useFilePicker } from './useFilePicker.tsx'

export interface LandingProps {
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

export default function Landing({ onFiles, onSample }: LandingProps) {
  const { picker, open } = useFilePicker(onFiles)
  const privacy = useRef<HTMLDialogElement>(null)
  const inApp = detectInApp(navigator.userAgent)

  return (
    <>
      {picker}
      <main>
        <section style={toneStyle('blue')} className={`${PLATE} flex min-h-[calc(100svh-1.5rem)] flex-col pb-5 lg:pb-12`}>
          {inApp && <InAppNotice app={inApp} />}
          <p className="flex items-baseline gap-2 pt-4 text-sm font-bold lg:pt-8 lg:text-base">
            Talk Wrapped
            <span aria-hidden="true" className="ledger-leader" />
            우리 톡방 연말결산
          </p>
          <div className="flex grow flex-col lg:grid lg:grid-cols-[1fr_22rem] lg:items-end lg:gap-12">
            <h1 className="my-auto pt-3 font-display lg:my-0 lg:pt-0">
              <span className="block font-sans text-xl leading-none font-extrabold lg:text-4xl">올해 우리</span>{' '}
              <span className={`block leading-[0.98] whitespace-nowrap lg:text-[min(26vw,39svh)] ${inApp ? 'text-[min(51vw,15svh)]' : 'text-[min(51vw,24svh)]'}`}>
                <span className="block">톡방</span> <span className="block lg:ml-[0.55em]">결산</span>
              </span>
            </h1>
            <div className="pt-3">
              <p className="text-lg leading-snug font-bold lg:text-2xl">카톡 대화 파일을 넣으면, 누가 제일 떠들었는지 장부로 나옵니다.</p>
              <div className="mt-4 grid gap-2 lg:mt-8">
                <Button look="accent" className="min-h-14 text-lg" onClick={open}>
                  대화 파일 고르기
                </Button>
                <Button look="line" onClick={onSample}>
                  샘플로 체험하기
                </Button>
              </div>
              <p className="mt-3 font-bold">내 대화는 기기 밖으로 나가지 않아요</p>
              <a href="#export" className="inline-flex min-h-12 items-center underline underline-offset-4">
                파일이 아직 없다면, 꺼내는 법
              </a>
            </div>
          </div>
        </section>

        <section aria-labelledby="preview" className="lg:grid lg:grid-cols-12">
          <div style={toneStyle('pink')} className={`${PLATE} overflow-hidden pt-10 pb-8 lg:col-span-12 lg:pt-16`}>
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
            <h3 className="mt-4 text-lg font-bold">올해 가장 긴 웃음</h3>
            <Row label="도윤">ㅋ 47연타</Row>
          </div>
          <div style={toneStyle('mint')} className={`${PLATE} py-10 lg:col-span-7 lg:py-14`}>
            <h3 className="text-lg font-bold">가장 시끄러운 시각</h3>
            <p className="mt-2 flex items-end gap-3 font-display leading-[0.85]">
              <span className="font-sans text-3xl leading-none font-extrabold whitespace-nowrap lg:text-6xl">새벽</span>
              <span className="text-[42vw] whitespace-nowrap text-accent lg:text-[22vw]">2시</span>
            </p>
            <p className="mt-6 text-lg">다들 내일 출근한다더니.</p>
          </div>
          <div style={toneStyle('red')} className={`${PLATE} flex flex-col py-10 lg:col-span-5 lg:py-14`}>
            <h3 className="text-lg font-bold">한 사람에 칭호 하나</h3>
            <p className="my-auto py-4 font-display text-[29vw] leading-none whitespace-nowrap lg:text-[12vw]">칼답왕</p>
            <Row label="서연">보통 38초 만에 답장</Row>
            <Row label="지호">새벽 지킴이</Row>
            <Row label="하은">톡방 소설가</Row>
          </div>
        </section>

        <section id="export" aria-labelledby="export-title" style={toneStyle('lilac')} className={`${PLATE} py-12 lg:grid lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-24`}>
          <div>
            <h2 id="export-title" className="font-display text-[17vw] leading-[0.95] lg:text-[7.5vw]">
              파일
              <br />
              꺼내는 법
            </h2>
            <p className="mt-4 mb-6 text-lg">카카오톡에서 결산할 톡방을 열고 따라오세요.</p>
          </div>
          <div>
            <ExportGuide />
            <Button className="mt-6 min-h-14 w-full text-lg" onClick={open}>
              꺼낸 파일 고르기
            </Button>
          </div>
        </section>

        <section aria-labelledby="trust" style={toneStyle('night')} className={`${PLATE} py-12 lg:grid lg:grid-cols-[7fr_5fr] lg:gap-16 lg:py-24`}>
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
              '대화를 서버로 보내는 기능 자체가 없습니다. 서버는 방문과 기능 사용 횟수만 셉니다.',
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
      </main>
      <footer style={toneStyle('night')} className={`${PLATE} pb-[max(2rem,env(safe-area-inset-bottom))] text-sm lg:flex lg:items-center lg:justify-between`}>
        <p>카카오와 무관한 비공식 서비스입니다. 카카오톡은 주식회사 카카오의 상표입니다.</p>
        <button type="button" onClick={() => privacy.current?.showModal()} className="min-h-12 shrink-0 font-bold underline underline-offset-4">
          개인정보 처리 안내
        </button>
      </footer>
      <PrivacyDialog ref={privacy} />
    </>
  )
}
