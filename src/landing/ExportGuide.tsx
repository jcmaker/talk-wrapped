import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { guessDevice, type Device } from './inApp.ts'

const GUIDES: { id: Device; label: string; steps: string[]; note: string }[] = [
  {
    id: 'android',
    label: 'Android',
    steps: ['채팅방 오른쪽 위 ≡ 메뉴', '설정(톱니바퀴)', '대화 내용 내보내기', '‘텍스트 메시지만 보내기’', '내 파일·드라이브·메일 등으로 저장'],
    note: '.txt 파일로 저장됩니다.',
  },
  {
    id: 'iphone',
    label: 'iPhone',
    steps: ['채팅방 오른쪽 위 ≡ 메뉴', '설정(톱니바퀴)', '대화 내용 내보내기', '‘텍스트 메시지만 보내기’', '‘파일에 저장’'],
    note: '.txt 파일로 저장됩니다. 긴 대화는 여러 개로 나뉘니 모두 골라 주세요. zip으로 받았다면 풀지 말고 그대로 올려도 됩니다.',
  },
  {
    id: 'windows',
    label: 'PC',
    steps: ['채팅방 ≡ 메뉴', '대화 내용', '대화 내보내기'],
    note: '채팅방에서 Ctrl+S를 눌러도 됩니다. .txt 파일로 저장됩니다.',
  },
  {
    id: 'mac',
    label: 'Mac',
    steps: ['채팅방 ≡ 메뉴', '채팅방 설정', '대화 내용 관리', '대화 내용 저장'],
    note: '.csv 파일로 저장됩니다. 엑셀로 열어 다시 저장하면 날짜가 깨질 수 있으니 받은 그대로 올려 주세요.',
  },
]

/** 기기별 내보내기 안내. 제목은 쓰는 쪽에서 붙인다 */
export function ExportGuide() {
  const [device, setDevice] = useState(() => guessDevice(navigator.userAgent, navigator.maxTouchPoints))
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
                <span className="text-lg font-bold">{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4">{g.note}</p>
        </div>
      ))}
      <p className="mt-2 text-sm">앱 버전에 따라 메뉴 이름이 조금 다를 수 있습니다.</p>
    </div>
  )
}
