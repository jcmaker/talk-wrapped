import type { Slide } from '../core/types.ts'

export interface StoryProps {
  deck: Slide[]
  /** 마지막 장을 넘겼을 때 */
  onDone: () => void
  /** 닫기 */
  onExit: () => void
  /** 지금 보고 있는 장을 이미지로 저장 */
  onSaveSlide: (slide: Slide) => void
}

export default function Story(_props: StoryProps) {
  return null
}
