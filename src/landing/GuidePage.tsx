import { GitHubMark, StepText } from '../ui/icons.tsx'
import { SourceLink } from '../ui/SourceLink.tsx'
import { SOURCE_NOTE } from './faq.ts'
import { GUIDES } from './guides.ts'

const FAQ = [
  ['대화를 내보내면 상대방에게 알림이 가나요?', '카카오 공식 도움말에는 알림이 가는지 적혀 있지 않아, 저희도 단정하지 않습니다. Talk Wrapped는 톡방에 아무것도 보내지 않습니다.'],
  ['사진과 동영상도 필요한가요?', '필요 없습니다. 텍스트만 내보낸 파일이면 충분합니다. 사진과 동영상은 개수만 셉니다.'],
  ['‘채팅방 저장소’를 골라야 하나요?', '아니요. 그건 톡클라우드를 구독해야 쓸 수 있는 저장 기능입니다. 텍스트 파일로 내보내면 됩니다.'],
  ['카카오톡 안에서 이 사이트를 열었는데 파일이 안 골라져요.', '첫 화면 위쪽의 ‘다른 브라우저로 열기’를 눌러 주세요. Chrome이나 Safari에서 talkwrapped.com을 직접 열어도 됩니다.'],
  ['내보낸 파일이 서버로 올라가나요?', '아니요. 파일은 브라우저 안에서만 읽습니다. 서버는 방문이나 분석 완료 같은 이벤트의 이름별 횟수만 셉니다.'],
] as const

const PLATE = 'bg-bg px-5 text-fg lg:px-12'
const CTA = 'inline-flex min-h-14 w-full items-center justify-center bg-accent px-5 py-3 text-lg font-bold text-on-accent sm:w-auto'

/** 내보내기 안내 페이지(/guide). 빌드 때 HTML로만 그린다. 브라우저에서는 스크립트가 돌지 않는다 */
export function GuidePage() {
  return (
    <>
      <header className={`tone-blue ${PLATE} pt-4 pb-10 lg:pt-8 lg:pb-16`}>
        <p className="flex items-center justify-between gap-4 text-sm font-bold">
          <a href="/" className="inline-flex min-h-12 items-center underline underline-offset-4">
            Talk Wrapped 첫 화면
          </a>
          <span>카카오와 무관한 비공식 서비스</span>
        </p>
        <h1 className="mt-6 font-display text-[13vw] leading-[1.02] lg:text-[6.5vw]">
          카카오톡 대화 <br />
          내보내는 법
        </h1>
        <p className="mt-5 max-w-3xl text-lg">카카오톡에서 내보낸 대화 파일을 지원합니다. 쓰는 기기를 고르고 세 단계만 따라오세요. 메뉴 이름은 카카오 고객센터 도움말을 따랐습니다.</p>
        <nav aria-label="기기 고르기" className="mt-5 grid max-w-3xl grid-cols-4 border-2 border-fg text-center">
          {GUIDES.map((g) => (
            <a key={g.id} href={`#${g.id}`} className="flex min-h-12 items-center justify-center font-bold underline underline-offset-4">
              {g.label}
            </a>
          ))}
        </nav>
      </header>
      <main>
        <div className="lg:grid lg:grid-cols-2">
          {GUIDES.map((g, i) => (
            <section key={g.id} id={g.id} aria-labelledby={`${g.id}-title`} className={`${['tone-mint', 'tone-pink', 'tone-lilac', 'tone-red'][i]} ${PLATE} py-10`}>
              <h2 id={`${g.id}-title`} className="font-display text-5xl leading-none lg:text-7xl">
                {g.id === 'windows' ? 'PC (Windows)' : g.label}
              </h2>
              <ol className="mt-5">
                {g.steps.map((step, n) => (
                  <li key={step} className="flex items-center gap-4 border-b-2 border-dotted border-fg py-3">
                    <span aria-hidden="true" className="w-10 shrink-0 font-display text-5xl leading-none">
                      {n + 1}
                    </span>
                    <span className="text-lg font-bold"><StepText>{step}</StepText></span>
                  </li>
                ))}
              </ol>
              <p className="mt-4">{g.note}</p>
            </section>
          ))}
        </div>
        <section className={`tone-blue ${PLATE} py-10 lg:py-16`}>
          <h2 className="font-display text-5xl leading-none lg:text-7xl">파일을 꺼냈다면</h2>
          <p className="my-5 text-lg">첫 화면에서 파일을 고르면 바로 결산합니다. 앱 버전에 따라 메뉴 이름이 조금 다를 수 있습니다.</p>
          <a href="/" className={CTA}>
            결산하러 가기
          </a>
        </section>
        <section aria-labelledby="guide-faq" className={`tone-night ${PLATE} py-10 lg:py-16`}>
          <h2 id="guide-faq" className="font-display text-5xl leading-none lg:text-7xl">
            자주 묻는 질문
          </h2>
          <dl className="mt-5 max-w-4xl">
            {FAQ.map(([q, a]) => (
              <div key={q} className="border-b-2 border-dotted border-fg py-4">
                <dt className="text-lg font-bold">{q}</dt>
                <dd className="mt-1">
                  {a}
                  {q === FAQ.at(-1)![0] && (
                    <>
                      {' '}
                      <SourceLink>{SOURCE_NOTE}</SourceLink>
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm">
            절차 출처:{' '}
            <a href="https://cs.kakao.com/helps_html/1073209354?locale=ko" rel="noreferrer" className="inline-flex min-h-12 items-center underline underline-offset-4">
              카카오 고객센터 ‘대화 내용을 저장하고 싶어요’
            </a>{' '}
            (2026년 12월 25일 확인)
          </p>
        </section>
      </main>
      <footer className={`tone-night ${PLATE} pb-[max(2rem,env(safe-area-inset-bottom))] text-sm`}>
        <p>카카오와 무관한 비공식 서비스입니다. 카카오톡은 주식회사 카카오의 상표입니다.</p>
        <SourceLink className="-ml-3 inline-flex size-12 items-center justify-center">
          <GitHubMark />
        </SourceLink>
      </footer>
    </>
  )
}
