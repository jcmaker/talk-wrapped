import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { StepText } from '../ui/icons.tsx'
import { GUIDES } from './guides.ts'
import { FILE_HELP, fileHelpHref, thisDevice } from './inApp.ts'

/** 기기별 내보내기 안내. 제목은 쓰는 쪽에서 붙인다 */
export function ExportGuide() {
  const [device, setDevice] = useState(thisDevice)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const uid = useId()

  const onKeyDown = (e: KeyboardEvent) => {
    const now = GUIDES.findIndex((g) => g.id === device)
    const last = GUIDES.length - 1
    const next = { ArrowRight: now === last ? 0 : now + 1, ArrowLeft: now === 0 ? last : now - 1, Home: 0, End: last }[e.key]
    if (next === undefined) return
    e.preventDefault()
    setDevice(GUIDES[next]!.id)
    tabs.current[next]?.focus()
  }

  return (
    <div>
      <div role="tablist" aria-label="내보낼 기기" className="grid grid-cols-4 border-b-4 border-fg">
        {GUIDES.map((g, i) => (
          <button
            key={g.id}
            ref={(el) => {
              tabs.current[i] = el
            }}
            type="button"
            role="tab"
            id={`${uid}-tab-${g.id}`}
            aria-controls={`${uid}-panel-${g.id}`}
            aria-selected={g.id === device}
            tabIndex={g.id === device ? 0 : -1}
            onClick={() => setDevice(g.id)}
            onKeyDown={onKeyDown}
            className="min-h-12 font-bold aria-selected:bg-fg aria-selected:text-bg"
          >
            {g.label}
          </button>
        ))}
      </div>
      {GUIDES.map((g) => (
        <div key={g.id} role="tabpanel" id={`${uid}-panel-${g.id}`} aria-labelledby={`${uid}-tab-${g.id}`} hidden={g.id !== device}>
          <ol>
            {g.steps.map((step, i) => (
              <li key={step} className="flex items-center gap-4 border-b-2 border-dotted border-fg py-2">
                <span aria-hidden="true" className="w-10 shrink-0 font-display text-5xl leading-none">
                  {i + 1}
                </span>
                <span className="text-lg font-bold"><StepText>{step}</StepText></span>
              </li>
            ))}
          </ol>
          <p className="mt-4">{g.note}</p>
        </div>
      ))}
      <p className="mt-2 text-sm">앱 버전에 따라 메뉴 이름이 조금 다를 수 있습니다.</p>
      <p className="flex flex-wrap gap-x-5">
        <a href={fileHelpHref(device)} className="inline-flex min-h-12 items-center font-bold underline underline-offset-4">
          {FILE_HELP}
        </a>
        <a href="/guide" className="inline-flex min-h-12 items-center font-bold underline underline-offset-4">
          모든 기기 안내와 자주 묻는 질문
        </a>
      </p>
    </div>
  )
}
