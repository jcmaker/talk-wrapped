import { useEffect, useRef } from 'react'
import type { ParseErrorCode } from '../core/types.ts'
import type { ShareErrorCode } from '../share/link.ts'
import { Button } from '../ui/Button.tsx'
import { Stamp } from '../ui/Stamp.tsx'
import { toneStyle } from '../ui/tones.ts'
import { ExportGuide } from './ExportGuide.tsx'
import { InAppNotice } from './InAppNotice.tsx'
import { detectInApp, FILE_HELP, fileHelpHref, thisDevice } from './inApp.ts'
import { useFilePicker } from './useFilePicker.tsx'

export interface ErrorScreenProps {
  code: ParseErrorCode | ShareErrorCode | 'crash' | 'too-slow'
  onFiles: (files: File[]) => void
  onHome: () => void
}

const COPY: Record<ErrorScreenProps['code'], { title: string; why: string; next: string }> = {
  empty: {
    title: '빈 파일이에요',
    why: '파일 안에 글자가 하나도 없습니다. 저장이 끝나기 전에 끊겼을 수 있어요.',
    next: '메신저에서 다시 내보낸 파일을 골라 주세요.',
  },
  'unknown-format': {
    title: '대화 파일이 아닌 것 같아요',
    why: '메신저가 내보낸 형식을 찾지 못했습니다. 다른 파일이거나, 편집하면서 형식이 바뀌었을 수 있어요.',
    next: '아래 순서로 다시 내보낸 뒤, 고치지 않은 파일을 골라 주세요.',
  },
  'no-messages': {
    title: '적을 대화가 없어요',
    why: '대화 파일은 맞는데 사람이 보낸 메시지가 없습니다. 입장과 퇴장 기록만 있을 때도 그렇습니다.',
    next: '대화가 오간 톡방의 파일을 골라 주세요.',
  },
  'bad-zip': {
    title: '압축 파일을 못 열었어요',
    why: 'zip이 손상됐거나 안에 대화 파일이 없습니다.',
    next: '압축을 직접 풀어 .txt나 .csv 파일을 골라 주세요. 여러 개면 모두 고르면 됩니다.',
  },
  'mixed-files': {
    title: '장부가 섞였어요',
    why: '서로 다른 톡방이나 다른 기기에서 내보낸 파일이 함께 들어 있습니다. 섞어서 세면 숫자가 틀어져서 멈췄어요.',
    next: '한 톡방을 한 기기에서 내보낸 파일만 골라 주세요. 나뉜 파일은 모두 골라도 됩니다.',
  },
  'too-large': {
    title: '장부가 너무 두꺼워요',
    why: '한 번에 처리할 수 있는 크기를 넘었습니다.',
    next: '한 톡방의 파일만 골랐는지 확인하고, 사진과 동영상을 빼고 텍스트만 다시 내보내 주세요.',
  },
  'too-slow': {
    title: '계산이 끝나지 않아요',
    why: '파일이 이 기기에 너무 크거나, 일부러 계산이 오래 걸리게 만든 파일일 수 있어서 멈췄습니다. 대화는 어디에도 전송되지 않았습니다.',
    next: '직접 내보낸 파일이 맞는지 확인하고, 맞다면 PC에서 열어 보세요.',
  },
  crash: {
    title: '계산하다 멈췄어요',
    why: '예상하지 못한 문제가 생겼습니다. 기기의 메모리가 모자랄 때도 그렇습니다. 대화는 어디에도 전송되지 않았습니다.',
    next: '다른 탭을 닫고 다시 골라 주세요. 또 멈추면 PC에서 열어 보세요.',
  },
  'link-broken': {
    title: '링크가 잘렸거나 손상됐어요',
    why: '결산 내용은 주소 안에 통째로 들어 있어서, 끝이 조금만 잘려도 열 수 없습니다.',
    next: '보낸 사람에게 링크 전체를 다시 받아 주세요.',
  },
  'link-version': {
    title: '이 링크는 읽을 수 없는 판이에요',
    why: '지금 열린 페이지와 다른 버전에서 만든 링크입니다.',
    next: '새로고침해 보고, 그래도 안 되면 새 링크를 부탁해 주세요.',
  },
}

/** iPhone에서 내보낸 사람의 다음 행동. 첨부 파일이 zip인지 .txt인지는 앱 버전마다 다를 수 있어 둘 다 적는다(docs/adr/0024) */
const IPHONE_NEXT: Partial<Record<ErrorScreenProps['code'], string>> = {
  empty: '메일로 받은 파일이면 첨부 파일을 길게 눌러 ‘파일 앱에 저장’을 다시 한 뒤 골라 주세요. 그래도 같으면 메신저에서 다시 내보내 주세요.',
  'unknown-format': '메신저에서 내보낸 파일이 맞는지 봐 주세요. 압축 파일(.zip)이든 .txt든 고치지 않고 그대로 고르면 됩니다. 아니라면 아래 순서로 다시 내보내 주세요.',
  'bad-zip': '메일로 받은 파일이면 첨부 파일을 다시 저장해, 풀지 말고 그대로 골라 주세요. 그래도 안 되면 파일 앱에서 압축 파일을 눌러 풀고, 생긴 폴더 안의 .txt를 모두 골라 주세요.',
  'too-large': '한 톡방의 파일만 골랐는지 확인하고, 사진과 동영상이 없는 ‘텍스트 메시지만 보내기’로 다시 내보내 주세요.',
}

export function ErrorScreen({ code, onFiles, onHome }: ErrorScreenProps) {
  const { title, why } = COPY[code]
  const next = (thisDevice() === 'iphone' && IPHONE_NEXT[code]) || COPY[code].next
  const isLink = code === 'link-broken' || code === 'link-version'
  const inApp = detectInApp(navigator.userAgent)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])

  return (
    <main style={toneStyle('red')} className="min-h-svh bg-bg px-5 py-8 text-fg lg:grid lg:grid-cols-[7fr_5fr] lg:items-start lg:gap-16 lg:p-12">
      {inApp && !isLink && (
        <div className="mb-6 lg:col-span-2">
          <InAppNotice app={inApp} />
        </div>
      )}
      <div>
        <Stamp text={isLink ? '무효' : '반려'} className="w-28! text-5xl! lg:w-36! lg:text-6xl!" />
        <h1 ref={heading} tabIndex={-1} className="mt-6 font-display text-[16vw] leading-[1.02] outline-none lg:text-[8.5vw]">
          {title}
        </h1>
      </div>
      <div className="mt-6 lg:mt-0 lg:self-end">
        <p className="border-t-2 border-dotted border-fg py-4 text-lg">{why}</p>
        <p className="border-t-2 border-dotted border-fg py-4 text-lg font-bold">{next}</p>
        {isLink ? (
          <Button className="mt-2 min-h-14 w-full text-lg" onClick={onHome}>
            처음으로
          </Button>
        ) : (
          <Repick onFiles={onFiles} onHome={onHome} />
        )}
      </div>
      {code === 'unknown-format' && (
        <section aria-labelledby="guide-title" className="mt-12 lg:col-span-2 lg:grid lg:grid-cols-subgrid">
          <h2 id="guide-title" className="mb-4 font-display text-[13vw] leading-none lg:text-[6vw]">
            파일 꺼내는 법
          </h2>
          <ExportGuide />
        </section>
      )}
    </main>
  )
}

function Repick({ onFiles, onHome }: Omit<ErrorScreenProps, 'code'>) {
  const { picker, open } = useFilePicker(onFiles)
  return (
    <div className="mt-2 grid gap-2">
      {picker}
      <Button className="min-h-14 text-lg" onClick={open}>
        다시 고르기
      </Button>
      <a href={fileHelpHref(thisDevice())} className="inline-flex min-h-12 items-center justify-self-start font-bold underline underline-offset-4">
        {FILE_HELP}
      </a>
      <Button look="line" onClick={onHome}>
        처음으로
      </Button>
    </div>
  )
}
