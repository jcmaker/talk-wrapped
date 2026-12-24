export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled'

/** 카카오톡 인앱 브라우저는 blob 다운로드를 지원하지 않는다 */
export const isKakao = () => /KAKAOTALK/i.test(navigator.userAgent)

export const canShareImage = (file: File) => navigator.canShare?.({ files: [file] }) ?? false

export function downloadImage(file: File) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  // 저장이 시작되기 전에 해제하면 Safari가 빈 파일을 받는다
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}

/**
 * 클릭 직후 바로 불러야 한다(transient activation). 늦어서 거절되면 다운로드로 대신한다.
 * 카카오톡 안에서는 다운로드도 안 되므로 예외를 던져 화면이 길게 누르기를 안내하게 한다.
 */
export async function shareImage(file: File): Promise<ShareOutcome> {
  if (canShareImage(file)) {
    try {
      await navigator.share({ files: [file] }) // text/url을 섞으면 일부 앱이 이미지를 버린다
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
    }
  }
  if (isKakao()) throw new Error('kakao-download')
  downloadImage(file)
  return 'downloaded'
}
