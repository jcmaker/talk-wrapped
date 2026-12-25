import { GitHubMark, StepText } from '../ui/icons.tsx'
import { SourceLink } from '../ui/SourceLink.tsx'
import { SOURCE_NOTE } from './faq.ts'
import { GUIDES } from './guides.ts'
import { FILE_HELP, fileHelpHref, type Device } from './inApp.ts'

/** 휴대폰에서 파일을 못 찾을 때. 근거와 확인 수준은 docs/adr/0020. 메신저 이름이 들어가므로 홈에는 쓰지 않는다 */
const FIND: Partial<Record<Device, { other: Device; tips: [when: string, how: string][] }>> = {
  android: {
    other: 'iphone',
    tips: [
      ['기본으로 저장되는 곳', '보통 내장 저장공간 → Documents → KakaoTalk → Chats → ‘KakaoTalk_Chats_날짜’ 폴더 안의 ‘KakaoTalkChats.txt’입니다. Documents에 없으면 내장 저장공간 바로 아래의 KakaoTalk 폴더를 보세요. 저장이 끝난 화면에 위치가 나오면 그곳이 맞습니다.'],
      ['파일 선택 창에서', '검색(돋보기)에 ‘KakaoTalkChats’를 넣으세요. 검색이 없거나 안 나오면 메뉴(≡)에서 휴대폰 이름이나 내장 저장공간을 고른 뒤 위 폴더를 차례로 여세요. ‘최근’이나 ‘다운로드’에는 없을 수 있습니다.'],
      ['삼성 갤럭시', '‘내 파일’ 앱 → 내장 저장공간에서 같은 폴더를 찾아 파일이 있는지 먼저 볼 수 있습니다. 파일 선택 창에 ‘내 파일’이 보이면 그쪽으로 들어가도 됩니다.'],
      ['같은 이름이 여러 개', '내보낼 때마다 폴더가 새로 생기고 파일 이름은 같습니다. 날짜가 가장 최근인 것을 고르세요. 사진은 고르지 않아도 됩니다.'],
      ['‘텍스트만 보내기’를 눌렀다면', '위 폴더에는 없습니다. 파일은 보낸 앱에 있습니다. 메일이면 첨부 파일을 다운로드한 뒤 ‘다운로드’ 폴더에서, 드라이브면 드라이브에서 고르세요.'],
      ['PC에서 올리려면', '‘텍스트만 보내기’로 내 메일에 보내고, PC에서 첨부 파일을 받아 PC 브라우저로 talkwrapped.com을 여세요.'],
    ],
  },
  iphone: {
    other: 'android',
    tips: [
      ['저장한 곳', '첨부 파일은 ‘파일 앱에 저장’을 누를 때 고른 폴더에 있습니다. 기억나지 않으면 ‘나의 iPhone’과 ‘iCloud Drive’, 그 안의 ‘다운로드’ 폴더를 차례로 봐 주세요.'],
      ['파일 선택 창에서', '‘파일 선택’이 나오면 누르고, ‘둘러보기’에서 저장한 폴더를 여세요. ‘최근 항목’은 최근에 연 파일을 보여 주므로 방금 저장한 파일은 없을 수 있습니다.'],
      ['파일 이름과 종류', '‘Kakaotalk_Chat_톡방 이름’ 같은 이름의 압축 파일(.zip)일 수 있습니다. .txt여도 그대로 고르면 됩니다. 앱 버전마다 다를 수 있으니 메일에 보이는 첨부 파일 이름으로 찾아 주세요.'],
      ['‘파일 앱에 저장’이 안 보인다면', 'iPhone의 Mail 앱에서 첨부 파일을 길게 눌렀을 때 나오는 메뉴입니다. 다른 메일 앱이면 첨부 파일을 연 뒤 공유 버튼에 ‘파일에 저장’이 있는지 봐 주세요.'],
      ['메일을 쓸 수 없다면', '메일 계정이 설정되지 않았다면 Mail 앱에 계정을 추가한 뒤 다시 보내 보세요. 메일을 쓰지 않으려면 ‘모든 메시지 도큐멘트로 저장하기’를 누르면 iPhone에 압축 파일로 저장됩니다. ‘나의 iPhone’에 카카오톡 폴더가 보이면 그 안의 .zip을 풀지 말고 골라 보세요. 이 폴더는 저희가 실제 기기에서 확인하지 못해 없을 수도 있습니다. 사진과 동영상까지 들어 있어 500MB를 넘으면 열 수 없습니다.'],
      ['PC에서 올리려면', 'PC에서 그 메일을 열어 첨부 파일을 받고, PC 브라우저로 talkwrapped.com을 여세요.'],
    ],
  },
}

const FAQ = [
  ['대화를 내보내면 상대방에게 알림이 가나요?', '카카오 공식 도움말에는 알림이 가는지 적혀 있지 않아, 저희도 단정하지 않습니다. Talk Wrapped는 톡방에 아무것도 보내지 않습니다.'],
  ['사진과 동영상도 필요한가요?', '필요 없습니다. 사진과 동영상은 개수만 셉니다. Android에서 저장하면 사진이 함께 나오지만 .txt 하나만 고르면 됩니다.'],
  ['‘채팅방 저장소’를 골라야 하나요?', '아니요. 그건 톡클라우드를 구독해야 쓸 수 있는 저장 기능입니다. 텍스트 파일로 내보내면 됩니다.'],
  ['카카오톡 안에서 이 사이트를 열었는데 파일이 안 골라져요.', '첫 화면 위쪽의 ‘다른 브라우저로 열기’를 눌러 주세요. Chrome이나 Safari에서 talkwrapped.com을 직접 열어도 됩니다.'],
  ['내보낸 파일이 서버로 올라가나요?', '아니요. 파일은 브라우저 안에서만 읽습니다. 서버는 방문이나 분석 완료 같은 정해진 이름의 횟수만 셉니다.'],
] as const

const PLATE = 'bg-bg px-5 text-fg lg:px-12'
const CTA = 'inline-flex min-h-14 w-full items-center justify-center bg-accent px-5 py-3 text-lg font-bold text-on-accent sm:w-auto'

/** 내보내기 안내 페이지(/guide). 빌드 때 HTML로만 그린다. 브라우저에서는 열린 횟수를 세는 스크립트(src/guide.ts)만 돈다.
 * 첫 화면으로 가는 링크는 같은 출처에만 Referer를 준다. 없으면 안내에서 온 사람이 직접 방문으로 세어진다 */
export function GuidePage() {
  return (
    <>
      <header className={`tone-blue ${PLATE} pt-4 pb-10 lg:pt-8 lg:pb-16`}>
        <p className="flex items-center justify-between gap-4 text-sm font-bold">
          <a href="/" referrerPolicy="same-origin" className="inline-flex min-h-12 items-center underline underline-offset-4">
            Talk Wrapped 첫 화면
          </a>
          <span>카카오와 무관한 비공식 서비스</span>
        </p>
        <h1 className="mt-6 font-display text-[13vw] leading-[1.02] lg:text-[6.5vw]">
          카카오톡 대화 <br />
          내보내는 법
        </h1>
        <p className="mt-5 max-w-3xl text-lg">카카오톡에서 내보낸 대화 파일을 지원합니다. 쓰는 기기를 고르고 순서대로 따라오세요. 카카오톡 메뉴 이름은 카카오 고객센터 도움말을 따랐습니다.</p>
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
              <FindFile device={g.id} />
            </section>
          ))}
        </div>
        <section className={`tone-blue ${PLATE} py-10 lg:py-16`}>
          <h2 className="font-display text-5xl leading-none lg:text-7xl">파일을 꺼냈다면</h2>
          <p className="my-5 text-lg">첫 화면에서 파일을 고르면 바로 결산합니다. 앱 버전에 따라 메뉴 이름이 조금 다를 수 있습니다.</p>
          <a href="/" referrerPolicy="same-origin" className={CTA}>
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
            (2026년 12월 25일 확인). iPhone에서 저장하고 찾는 법은 Apple의{' '}
            <a href="https://support.apple.com/ko-kr/guide/iphone/iph7fe7a50a7/ios" rel="noreferrer" className="inline-flex min-h-12 items-center underline underline-offset-4">
              첨부 파일 다운로드하기
            </a>
            와{' '}
            <a href="https://support.apple.com/ko-kr/102570" rel="noreferrer" className="inline-flex min-h-12 items-center underline underline-offset-4">
              파일 찾기
            </a>{' '}
            도움말을 따랐습니다. 저장되는 폴더와 파일 이름은 공식 도움말에 없어 공개된 자료를 대조해 적었습니다. 앱 버전에 따라 다를 수 있습니다.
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

function FindFile({ device }: { device: Device }) {
  const find = FIND[device]
  if (!find) return null
  return (
    <section id={fileHelpHref(device).split('#')[1]} aria-labelledby={`${device}-find-title`} className="mt-8 border-t-4 border-fg pt-5">
      <h3 id={`${device}-find-title`} className="text-2xl font-bold">
        {FILE_HELP}
      </h3>
      <ul className="mt-2">
        {find.tips.map(([when, how]) => (
          <li key={when} className="border-b-2 border-dotted border-fg py-3">
            <strong className="block">{when}</strong>
            {how}
          </li>
        ))}
      </ul>
      <a href={fileHelpHref(find.other)} className="inline-flex min-h-12 items-center font-bold underline underline-offset-4">
        {GUIDES.find((g) => g.id === find.other)!.label} 도움말 보기
      </a>
    </section>
  )
}
