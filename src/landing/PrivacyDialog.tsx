import type { RefObject } from 'react'
import { Button } from '../ui/Button.tsx'

const ITEMS = [
  ['세는 것', '방문과 기능 사용 횟수만 익명으로 셉니다. 대화 내용·이름·파일은 보내지 않습니다.'],
  ['세는 목록', '첫 화면 방문, 안내 페이지 열람, 파일 선택 취소, 샘플 시작, 분석 완료, 분석 실패, 스토리 끝까지 보기(내 파일·샘플·공유 링크로 나눔), 카드 저장, 장 저장, 링크 만들기, 링크 열기의 하루 합계입니다. 분석 완료에는 파일 형식(Mac·Windows·Android·iPhone), 인원 구간(2명 이하, 3~9명, 10명 이상), 메시지 수 구간(1천·1만·10만 단위), 아래의 유입 경로만, 분석 실패에는 고정된 원인 이름 네 가지(형식, 파일, 크기·시간, 멈춤) 중 하나만 붙습니다.'],
  ['유입 경로와 기기', '방문에는 유입 경로(직접, 메신저, PC 메신저, 인스타그램, Threads, 검색, 블로그, GeekNews, 디스콰이엇, GitHub, 기타)와 기기 종류(Android, iPhone·iPad, PC, 기타)를, 분석 완료에는 유입 경로를(없으면 없음), 파일 선택 취소에는 기기 종류를 붙입니다. 브라우저 안에서 앞 페이지 주소, 브라우저 정보, 저희가 홍보 주소 끝에 붙인 표시(#from=), 앱 안에서 다른 브라우저로 옮길 때 넘긴 표시(#via=)를 보고 이 이름으로 바꾼 뒤 이름만 보내며, 서로 묶지 않고 따로 더합니다.'],
  ['세지 않는 것', '쿠키, 기기나 사람을 알아보는 값, 외부 분석 도구를 쓰지 않습니다. 앞 페이지의 주소와 검색어, 브라우저 정보(User-Agent) 원문도 이 횟수에 담지 않습니다. 브라우저에서 추적 거부(DNT·GPC)를 켜면 횟수도 보내지 않습니다.'],
  ['대화 파일', '이 기기의 브라우저 메모리에서만 처리합니다. 결산이 만들어지면 원문은 바로 내려놓고, 이름과 통계, 화면에 보여 줄 가장 긴 메시지의 앞부분만 남깁니다. 창을 닫으면 이것도 사라집니다.'],
  ['글꼴', '대화 글자는 누구나 똑같이 받는 글꼴 파일 두 개로만 그립니다. 어떤 글자가 적혀 있는지 글꼴 요청으로 드러나지 않습니다.'],
  ['공유 링크', '직접 만들 때만 생깁니다. 이름과 통계가 주소의 # 뒤에 담기며, 이 부분은 서버로 전송되지 않습니다. 다만 링크를 가진 사람은 누구나 내용을 볼 수 있고, 연 사람의 방문 기록에도 주소가 남습니다. 메신저 안에서 다른 브라우저로 열 때도 직접 확인하기 전에는 결과를 주소에 담지 않습니다.'],
  ['접속 기록', '페이지를 내려 주는 업체(Railway, Cloudflare)에는 일반 웹서버처럼 IP 주소 등의 접속 기록이 남을 수 있습니다.'],
  ['부탁', '결과에는 톡방 사람들의 이름이 나옵니다. 동의를 받고 공유해 주세요.'],
] as const

/** ref.current.showModal()로 연다 */
export function PrivacyDialog({ ref }: { ref: RefObject<HTMLDialogElement | null> }) {
  return (
    <dialog
      ref={ref}
      aria-labelledby="privacy-title"
      className="tone-blue m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overscroll-contain border-4 border-fg bg-bg p-5 text-fg backdrop:bg-ink/80 sm:p-8"
    >
      {/* 닫기가 맨 위에 있어야 열 때 초점 때문에 아래로 밀려 내려가지 않는다 */}
      <div className="ledger-total flex items-center justify-between gap-3 pb-3">
        <h2 id="privacy-title" className="text-2xl font-extrabold sm:text-3xl">
          개인정보 처리 안내
        </h2>
        <Button className="shrink-0" onClick={() => ref.current?.close()}>
          닫기
        </Button>
      </div>
      <dl>
        {ITEMS.map(([term, desc]) => (
          <div key={term} className="border-b-2 border-dotted border-fg py-3 sm:grid sm:grid-cols-[7rem_1fr]">
            <dt className="font-bold">{term}</dt>
            <dd>{desc}</dd>
          </div>
        ))}
      </dl>
    </dialog>
  )
}
