// 빌드 때만 돈다(vite.config.ts). 자바스크립트 없이도 읽히는 본문과 구조화 데이터를 만든다.
import { renderToStaticMarkup } from 'react-dom/server'
import { answer, FAQ } from './landing/faq.ts'
import { GuidePage } from './landing/GuidePage.tsx'
import Landing from './landing/Landing.tsx'
import type { Season } from './season.ts'

const nothing = () => {}
/** 빌드한 날에 따라 달라지지 않게 정적 본문은 언제나 평상시 문구다. 시즌 문구는 앱이 뜨면서 바꾼다 */
const USUAL: Season = { id: 'usual', focus: null, sampleYear: 0 }
/** 브라우저가 그리는 것과 같은 컴포넌트를 쓰므로 크롤러와 사람이 보는 글이 같다 */
export const home = () => renderToStaticMarkup(
  <div className="prerendered">
    <Landing season={USUAL} onFiles={nothing} onSample={nothing} />
  </div>,
)
export const guide = () => renderToStaticMarkup(<GuidePage />)

export function jsonLd(site: string): string {
  const graph = [
    {
      '@type': 'WebApplication',
      name: 'Talk Wrapped',
      alternateName: '우리 톡방 결산',
      url: `${site}/`,
      description: '메신저에서 내보낸 대화 파일로 톡방을 결산합니다. 분석은 브라우저 안에서만 합니다.',
      applicationCategory: 'EntertainmentApplication',
      operatingSystem: 'Any',
      browserRequirements: 'JavaScript 필요',
      inLanguage: 'ko',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQ.map((item) => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: answer(item) } })),
    },
  ]
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c')
}
