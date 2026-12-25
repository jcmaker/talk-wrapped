import type { Slide } from '../core/types.ts'
import { track } from '../events.ts'
import { toneStyle } from '../ui/tones.ts'
import { renderSlide } from './renderSlide.ts'
import { downloadImage, isInApp, shareImage } from './shareImage.ts'

/** 슬라이드 한 장을 9:16 PNG로 만들어 공유 시트 또는 다운로드로 넘긴다. 결산을 떠나면 left가 끊긴다 */
export async function saveSlide(slide: Slide, left: AbortSignal): Promise<void> {
  const file = new File([await renderSlide(slide)], `talk-wrapped-${slide.id}.png`, { type: 'image/png' })
  if (!matchMedia('(pointer: coarse)').matches) {
    downloadImage(file)
    return track('slide_save')
  }
  try {
    if ((await shareImage(file)) !== 'cancelled') track('slide_save')
  } catch (e) {
    if (!isInApp()) throw e
    if (!left.aborted) showLongPress(left, file, `${slide.kicker}. ${slide.title}`)
  }
}

/** 앱 안의 브라우저에서는 확실한 저장 방법이 길게 누르기뿐이라 이미지를 화면에 띄운다 */
function showLongPress(left: AbortSignal, file: File, alt: string) {
  const dialog = document.createElement('dialog')
  dialog.className = 'm-auto max-h-dvh w-full max-w-sm bg-bg p-4 text-center font-bold text-fg backdrop:bg-ink/80'
  for (const [name, value] of Object.entries(toneStyle('night'))) dialog.style.setProperty(name, value)
  dialog.setAttribute('aria-label', '이미지 저장')
  const guide = document.createElement('p')
  guide.textContent = '이미지를 길게 눌러 저장하세요'
  const img = document.createElement('img')
  img.src = URL.createObjectURL(file)
  img.alt = alt
  img.className = 'mx-auto my-3 max-h-[70dvh]'
  const close = document.createElement('button')
  close.type = 'button'
  close.textContent = '닫기'
  close.className = 'min-h-12 w-full bg-fg text-bg'
  const shut = () => dialog.close()
  close.addEventListener('click', shut)
  left.addEventListener('abort', shut)
  dialog.addEventListener('close', () => {
    left.removeEventListener('abort', shut)
    URL.revokeObjectURL(img.src)
    dialog.remove()
  })
  // 스토리의 키보드·탭 넘기기로 새지 않게 한다
  for (const type of ['keydown', 'click', 'pointerdown', 'pointerup']) dialog.addEventListener(type, (e) => e.stopPropagation())
  dialog.append(guide, img, close)
  document.body.append(dialog)
  dialog.showModal()
}
