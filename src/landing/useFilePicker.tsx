import { useEffect, useRef, useState } from 'react'
import { track } from '../events.ts'
import { toneStyle } from '../ui/tones.ts'
import { cancelled } from '../visit.ts'
import { AfterCancel, BeforePick } from './IphoneHelp.tsx'
import { thisDevice } from './inApp.ts'

// Android 파일 선택기는 accept가 좁으면 txt/csv를 회색으로 막기도 해서 넉넉하게 적는다.
const ACCEPT = '.txt,.csv,.zip,text/plain,text/csv,application/zip,application/x-zip-compressed'

/**
 * 파일 고르기 + 페이지 전체 드롭. picker를 화면에 한 번 그리고, 버튼에서 open()을 부른다.
 * iPhone·iPad에서만 askFirst()가 파일 화면을 열기 전에 먼저 묻고, 고르지 않고 닫으면 다음 행동을 알려 준다(docs/adr/0024)
 */
export function useFilePicker(onFiles: (files: File[]) => void, exportHref = '/guide#iphone') {
  const input = useRef<HTMLInputElement>(null)
  const before = useRef<HTMLDialogElement>(null)
  const after = useRef<HTMLDialogElement>(null)
  // <dialog>를 모르는 옛 브라우저에서는 창을 그리지 않고 바로 파일 화면을 연다
  const [guided] = useState(() => typeof HTMLDialogElement === 'function' && thisDevice() === 'iphone')
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const over = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      setDragging(true)
    }
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setDragging(false) // 창 밖으로 나갔다
    }
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      setDragging(false)
      const files = [...e.dataTransfer.files]
      if (files.length) onFiles(files)
    }
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
    }
  }, [onFiles])

  // 고르지 않고 닫은 횟수. 이 이벤트를 모르는 옛 브라우저에서는 세지 못한다(docs/adr/0021)
  useEffect(() => {
    const el = input.current
    const cancel = () => {
      track(cancelled())
      after.current?.showModal()
    }
    el?.addEventListener('cancel', cancel)
    return () => el?.removeEventListener('cancel', cancel)
  }, [])

  const open = () => {
    before.current?.close()
    after.current?.close()
    input.current?.click()
  }
  const askFirst = () => (before.current ? before.current.showModal() : open())

  const picker = (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        aria-label="대화 파일"
        className="hidden"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = '' // 같은 파일을 다시 골라도 change가 나게
          if (files.length) onFiles(files)
        }}
      />
      {guided && (
        <>
          <BeforePick ref={before} onPick={open} exportHref={exportHref} />
          <AfterCancel ref={after} onPick={open} exportHref={exportHref} />
        </>
      )}
      {dragging && (
        <div style={toneStyle('mint')} className="pointer-events-none fixed inset-0 z-50 flex flex-col justify-end border-[12px] border-double border-fg bg-bg p-6 text-fg lg:p-12">
          <p className="font-display text-[22vw] leading-[0.95] lg:text-[17vw]">접수처</p>
          <p className="ledger-total mt-4 pb-3 text-xl font-bold">여기에 놓으면 바로 결산합니다</p>
        </div>
      )}
    </>
  )
  return { picker, open, askFirst }
}
