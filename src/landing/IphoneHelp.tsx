import type { RefObject } from 'react'
import { Button } from '../ui/Button.tsx'
import { TitledDialog } from '../ui/TitledDialog.tsx'
import { fileHelpHref } from './inApp.ts'

interface Props {
  ref: RefObject<HTMLDialogElement | null>
  /** 파일 화면을 연다. 버튼을 누른 그 자리에서 불러야 iPhone이 막지 않는다 */
  onPick: () => void
  /** 내보내는 순서가 있는 곳 */
  exportHref: string
}

const LINK = 'flex w-fit min-h-12 items-center font-bold underline underline-offset-4'

function ExportLink({ ref, exportHref, className }: Omit<Props, 'onPick'> & { className: string }) {
  return (
    <a href={exportHref} onClick={() => ref.current?.close()} className={className}>
      내보내는 법 보기
    </a>
  )
}

/** iPhone에서 파일 화면을 열기 전에 묻는다. 홈에도 뜨므로 메신저 이름을 적지 않고, 확인하지 못한 것은 단정하지 않는다(docs/adr/0024) */
export function BeforePick({ ref, onPick, exportHref }: Props) {
  return (
    <TitledDialog ref={ref} title="대화를 먼저 내보내셨나요?">
      <p className="py-4 text-lg">메신저에서 대화를 내보내 이 기기에 저장해야 고를 파일이 생깁니다.</p>
      <ExportLink ref={ref} exportHref={exportHref} className="flex min-h-12 items-center justify-center border-2 border-fg px-5 py-3 text-center font-bold" />
      <p className="mt-5 border-t-2 border-dotted border-fg py-4">파일 화면이 열리면 ‘둘러보기’에서 저장한 폴더를 여세요. 압축 파일(.zip)이든 .txt든 그대로 고르면 됩니다.</p>
      <Button look="accent" className="min-h-14 w-full text-lg" onClick={onPick}>
        파일이 있어요. 고르기
      </Button>
    </TitledDialog>
  )
}

/** 고르지 않고 닫은 뒤. 어디서 막혔는지에 따라 다음 행동을 준다 */
export function AfterCancel({ ref, onPick, exportHref }: Props) {
  return (
    <TitledDialog ref={ref} title="파일을 못 찾으셨나요?">
      <ul>
        <li className="border-b-2 border-dotted border-fg pt-3">
          <strong className="block text-lg">아직 내보내지 않았어요</strong>
          메신저에서 먼저 내보내야 고를 파일이 생깁니다.
          <ExportLink ref={ref} exportHref={exportHref} className={LINK} />
        </li>
        <li className="border-b-2 border-dotted border-fg py-3">
          <strong className="block text-lg">메일로 보냈어요</strong>
          보내기만 해서는 파일 앱에 없을 수 있습니다. 받은 메일의 첨부 파일을 길게 눌러 ‘파일 앱에 저장’을 먼저 해 주세요.
        </li>
        <li className="border-b-2 border-dotted border-fg pt-3">
          <strong className="block text-lg">저장했는데 안 보여요</strong>
          ‘둘러보기’에서 ‘나의 iPhone’과 ‘iCloud Drive’, 그 안의 ‘다운로드’ 폴더를 차례로 봐 주세요. 압축 파일(.zip)일 수도 있고 .txt일 수도 있습니다.
          <a href={fileHelpHref('iphone')} className={LINK}>
            파일 찾는 법 더 보기
          </a>
        </li>
      </ul>
      <Button look="accent" className="mt-5 min-h-14 w-full text-lg" onClick={onPick}>
        다시 고르기
      </Button>
    </TitledDialog>
  )
}
