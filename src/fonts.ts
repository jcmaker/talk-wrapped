/**
 * 랜딩은 잘게 쪼갠 글꼴(unicode-range)로 빨리 그린다. 쪼갠 글꼴은 화면에 나온 글자에 따라 다른 파일을 부르므로,
 * 대화에서 나온 글자는 통짜 글꼴 두 개로만 그린다. 무엇이 적혀 있든 요청은 같다.
 */
const FACES = ['400 100px "Gasoek Full"', '700 40px "Pretendard Full"']
/** 느린 회선에서 이만큼 기다린 뒤에는 기기 글꼴로 먼저 보여 준다. 받는 대로 바뀐다 */
const PATIENCE = 4000

let loading: Promise<unknown> | undefined
export const loadContentFonts = () => (loading ??= Promise.allSettled(FACES.map((face) => document.fonts.load(face, '가'))))

/** 대화에서 나온 글자를 그리기 전에 부른다. 화면 글꼴을 통짜로 바꾸고(src/index.css) 받을 때까지 기다린다 */
export async function showContentFonts(): Promise<void> {
  document.documentElement.classList.add('content-fonts')
  await Promise.race([loadContentFonts(), new Promise((r) => setTimeout(r, PATIENCE))])
}
