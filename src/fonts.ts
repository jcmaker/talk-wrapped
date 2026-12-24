import gasoek from '../node_modules/@fontsource/gasoek-one/files/gasoek-one-korean-400-normal.woff2?url'
import pretendard from '../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2?url'

/**
 * 랜딩은 잘게 쪼갠 글꼴(unicode-range)로 빨리 그린다. 쪼갠 글꼴은 화면에 나온 글자에 따라 다른 파일을 부르므로,
 * 대화에서 나온 글자는 통짜 글꼴 두 개로만 그린다. 무엇이 적혀 있든 요청은 같다.
 */
const FACES = [
  { family: 'Gasoek Full', url: gasoek, weight: '400' },
  { family: 'Pretendard Full', url: pretendard, weight: '45 920' },
]
/** 느린 회선에서 이만큼 기다린 뒤에는 기기 글꼴로 먼저 보여 준다. 받는 대로 바뀐다 */
const PATIENCE = 4000

const loading = new Map<string, Promise<void>>()
/** 두 글꼴을 받는다. 실패해도 예외는 없고, 다음에 부를 때 못 받은 것만 다시 받는다. CSS의 @font-face는 한 번 실패하면 다시 받지 않아서 직접 만든다 */
export const loadContentFonts = () =>
  Promise.all(
    FACES.map(({ family, url, weight }) => {
      const known = loading.get(family)
      if (known) return known
      const face = new FontFace(family, `url(${url})`, { weight })
      const got = face.load().then(
        () => void document.fonts.add(face),
        () => void loading.delete(family),
      )
      loading.set(family, got)
      return got
    }),
  )

/** 대화에서 나온 글자를 그리기 전에 부른다. 화면 글꼴을 통짜로 바꾸고(src/index.css) 받을 때까지 기다린다 */
export async function showContentFonts(): Promise<void> {
  document.documentElement.classList.add('content-fonts')
  await Promise.race([loadContentFonts(), new Promise((r) => setTimeout(r, PATIENCE))])
}
