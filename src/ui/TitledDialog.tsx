import { type ReactNode, type RefObject, useId } from 'react'
import { Button } from './Button.tsx'

/** 제목과 닫기가 있는 창. ref.current.showModal()로 연다. Esc로도 닫히고, 닫으면 초점이 누른 버튼으로 돌아간다 */
export function TitledDialog({ ref, title, children }: { ref: RefObject<HTMLDialogElement | null>; title: string; children: ReactNode }) {
  const id = useId()
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className="tone-blue m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overscroll-contain border-4 border-fg bg-bg p-5 text-fg backdrop:bg-ink/80 sm:p-8"
    >
      {/* 닫기가 맨 위에 있어야 열 때 초점 때문에 아래로 밀려 내려가지 않는다 */}
      <div className="ledger-total flex items-center justify-between gap-3 pb-3">
        <h2 id={id} className="text-2xl font-extrabold sm:text-3xl">
          {title}
        </h2>
        <Button className="shrink-0" onClick={() => ref.current?.close()}>
          닫기
        </Button>
      </div>
      {children}
    </dialog>
  )
}
