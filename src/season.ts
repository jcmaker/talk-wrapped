/**
 * 시기의 단일 원천. 시기에 따라 바뀌는 것은 이 파일에 있는 것이 전부다: 첫 화면의 문구, 판 색 둘, 도장과 작은 표의 인사, 장식(src/ui/art.ts), 먼저 권하는 해.
 * 결산 내용의 글자(연도, 제목)는 시기를 보지 않고 결산이 다루는 해만 따른다. 링크와 그림은 시기가 지나도 남기 때문이다.
 */
export type SeasonId = 'usual' | 'yearend' | 'newyear'

export interface Season {
  id: SeasonId
  /** 해 고르기에서 먼저 권하는 해. null이면 전체 기간 */
  focus: number | null
  /** 샘플 톡방의 해. 마지막으로 열린 연말 결산의 해 */
  sampleYear: number
}

/** 한국 시간으로 12월은 연말, 1월은 새해, 나머지는 평상시 */
export function seasonOf(now: number): Season {
  const kst = new Date(now + 9 * 3_600_000)
  const year = kst.getUTCFullYear()
  const month = kst.getUTCMonth() + 1
  if (month === 12) return { id: 'yearend', focus: year, sampleYear: year }
  if (month === 1) return { id: 'newyear', focus: year - 1, sampleYear: year - 1 }
  return { id: 'usual', focus: null, sampleYear: year - 1 }
}

interface Plate { bg: string; fg: string; accent: string; onAccent: string }
interface Look {
  /** 첫 화면, 결산 첫 장, 카드의 판. 평상시의 파랑 자리 */
  main: Plate & { name: string }
  /** 첫 화면 바로 아래 판. 평상시의 분홍 자리 */
  strip: Plate
  /** 도장. 두 글자씩 두 줄 */
  stamp: [string, string]
}
const INK = '#16172B'
const CREAM = '#F3EDE1'
/** 시안 비교용. a는 파란 바탕 유지, b는 바탕까지 시즌 색. 하나로 정하면 없앤다 */
const PLAN_B = import.meta.env.VITE_SEASON_PLAN === 'b'

export const LOOKS: Record<Exclude<SeasonId, 'usual'>, Look> = {
  yearend: {
    main: { name: PLAN_B ? '전나무 초록' : '파랑', bg: PLAN_B ? '#1E4D3B' : '#3141A4', fg: CREAM, accent: '#E3C078', onAccent: INK },
    strip: { bg: '#FFFFFF', fg: INK, accent: '#A63129', onAccent: CREAM },
    stamp: ['메리', '성탄'],
  },
  newyear: {
    main: { name: PLAN_B ? '새벽 자주' : '파랑', bg: PLAN_B ? '#7A2338' : '#3141A4', fg: CREAM, accent: '#F0B48A', onAccent: INK },
    strip: { bg: '#F0B48A', fg: INK, accent: '#900E26', onAccent: CREAM },
    stamp: ['근하', '신년'],
  },
}

/** 지금 입힌 시즌. applySeason(src/ui/tones.ts)이 앱을 띄울 때 한 번 정한다 */
export let active: SeasonId = 'usual'
export const setActive = (id: SeasonId) => void (active = id)
export const stampWords = (): [string, string] => (active === 'usual' ? ['결산', '완료'] : LOOKS[active].stamp)
/** 해 고르기의 판. 바탕까지 바꾸는 안에서만 시즌 판을 쓴다 */
export const pickerTone = () => (PLAN_B && active !== 'usual' ? 'blue' : 'mint')

export interface Copy {
  tagline: string
  /** 큰 제목 위의 작은 줄 */
  lead: string
  /** 큰 제목. 두 글자씩 두 줄이라야 자리에 맞는다 */
  title: [string, string]
  /** 작은 줄 옆의 표. 평상시에는 없다 */
  tag?: string
  pitch: string
  laugh: string
  about: string
}

export function copyOf({ id, focus }: Season): Copy {
  const about = (what: string, word: string) => `Talk Wrapped는 메신저에서 내보낸 대화 파일로 ${what} 결산하는 웹 서비스입니다. 누가 가장 많이 말했는지, 언제 가장 시끄러웠는지, ${word} 무엇이었는지 한 장씩 넘겨 봅니다.`
  if (id === 'usual')
    return {
      tagline: '우리 톡방 결산',
      lead: '우리 톡방 수다왕은',
      title: ['누구', '일까'],
      pitch: '메신저 대화 파일을 넣으면, 누가 수다왕인지 장부로 나옵니다.',
      laugh: '가장 긴 웃음',
      about: about('톡방을', '가장 많이 쓴 단어가'),
    }
  const common = { title: ['톡방', '결산'] as [string, string], laugh: `${focus}년 가장 긴 웃음`, about: about('톡방의 1년을', `${focus}년의 단어가`) }
  if (id === 'yearend') return { ...common, tagline: '우리 톡방 연말결산', lead: `${focus}년 우리`, tag: '메리 크리스마스', pitch: '메신저 대화 파일을 넣으면, 누가 제일 떠들었는지 장부로 나옵니다.' }
  return { ...common, tagline: '우리 톡방 지난해 결산', lead: '지난해 우리', tag: 'Happy New Year', pitch: '메신저 대화 파일을 넣으면, 지난해 수다왕이 장부로 나옵니다.' }
}
