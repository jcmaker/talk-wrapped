import { useState } from 'react'
import { Button } from '../ui/Button.tsx'
import { handoffUrl } from '../visit.ts'
import { kakaoExternalUrl, type InApp } from './inApp.ts'

export const NAMES: Record<InApp, string> = { kakaotalk: '카카오톡', instagram: '인스타그램', facebook: '페이스북', line: '라인', naver: '네이버 앱', other: '이 앱' }

function Manual() {
  const [copied, setCopied] = useState<boolean | null>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(handoffUrl())
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  return (
    <>
      <p className="mt-1 text-sm">화면 오른쪽 위나 아래의 메뉴에서 ‘다른 브라우저로 열기’를 고르세요. 주소를 복사해 붙여 넣어도 됩니다.</p>
      <button type="button" onClick={copy} className="min-h-12 font-bold underline underline-offset-4">
        주소 복사
      </button>
      <output className="ml-3 text-sm">
        {copied === true && '복사했습니다'}
        {copied === false && '복사가 막혀 있어요. 아래 주소를 길게 눌러 주세요.'}
      </output>
      {copied === false && (
        <input readOnly value={handoffUrl()} aria-label="이 페이지 주소" onFocus={(e) => e.target.select()} className="block min-h-12 w-full border-2 border-on-accent px-3 text-base" />
      )}
    </>
  )
}

/** 인앱 브라우저는 파일 선택이 막히는 일이 있어 밖으로 안내한다 */
export function InAppNotice({ app }: { app: InApp }) {
  return (
    <aside aria-label="브라우저 안내" className="-mx-5 bg-accent px-5 py-3 text-on-accent lg:-mx-12 lg:px-12">
      <p className="text-sm font-bold">{NAMES[app]} 안에서는 파일 고르기가 안 될 수 있어요.</p>
      {app === 'kakaotalk' ? (
        <>
          <Button className="mt-2 w-full bg-on-accent! text-accent! sm:w-auto" onClick={() => location.assign(kakaoExternalUrl(handoffUrl()))}>
            다른 브라우저로 열기
          </Button>
          <details>
            <summary className="flex min-h-12 cursor-pointer items-center text-sm underline underline-offset-4">안 열리나요?</summary>
            <Manual />
          </details>
        </>
      ) : (
        <Manual />
      )}
    </aside>
  )
}
