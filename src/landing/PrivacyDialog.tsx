import type { RefObject } from 'react'
import { Button } from '../ui/Button.tsx'
import { toneStyle } from '../ui/tones.ts'

const ITEMS = [
  ['수집하는 정보', '없습니다. 쿠키도, 분석 도구도 쓰지 않습니다.'],
  ['대화 파일', '이 기기의 브라우저 메모리에서만 처리합니다. 창을 닫으면 사라집니다.'],
  ['공유 링크', '직접 만들 때만 생깁니다. 이름과 통계가 주소의 # 뒤에 담기며, 이 부분은 서버로 전송되지 않습니다. 다만 링크를 받은 사람은 내용을 볼 수 있습니다.'],
  ['접속 기록', '페이지를 내려 주는 호스팅 업체(Railway)에는 일반 웹서버처럼 IP 주소 등의 접속 기록이 남을 수 있습니다.'],
  ['부탁', '결과에는 톡방 사람들의 이름이 나옵니다. 동의를 받고 공유해 주세요.'],
] as const

/** ref.current.showModal()로 연다 */
export function PrivacyDialog({ ref }: { ref: RefObject<HTMLDialogElement | null> }) {
  return (
    <dialog
      ref={ref}
      aria-labelledby="privacy-title"
      style={toneStyle('blue')}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overscroll-contain border-4 border-fg bg-bg p-5 text-fg backdrop:bg-[#14122B]/80 sm:p-8"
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
