/**
 * 시기의 단일 원천. 시기에 따라 바뀌는 것은 이 파일에 있는 것이 전부다: 첫 화면의 문구, 판 색 둘, 도장과 작은 표의 인사, 장식(src/ui/art.ts), 먼저 권하는 해.
 * 결산 내용의 글자(연도, 제목)는 시기를 보지 않고 결산이 다루는 해만 따른다. 링크와 그림은 시기가 지나도 남기 때문이다.
 */
/** christmas는 12월 25일까지, yearend는 26일부터 말일까지 */
export type SeasonId = 'usual' | 'christmas' | 'yearend' | 'newyear'
/** 크리스마스 인사를 하는 마지막 날. 31로 두면 12월 내내 크리스마스다 */
const CHRISTMAS_LAST_DAY = 25

export interface Season {
  id: SeasonId
  /** 해 고르기에서 먼저 권하는 해. null이면 전체 기간 */
  focus: number | null
  /** 샘플 톡방의 해. 마지막으로 열린 연말 결산의 해 */
  sampleYear: number
}

/** 한국 시간으로 정한다 */
export function seasonOf(now: number): Season {
  const kst = new Date(now + 9 * 3_600_000)
  const year = kst.getUTCFullYear()
  const month = kst.getUTCMonth() + 1
  if (month === 12) return { id: kst.getUTCDate() <= CHRISTMAS_LAST_DAY ? 'christmas' : 'yearend', focus: year, sampleYear: year }
  if (month === 1) return { id: 'newyear', focus: year - 1, sampleYear: year - 1 }
  return { id: 'usual', focus: null, sampleYear: year - 1 }
}

interface Plate { bg: string; fg: string; accent: string; onAccent: string }
interface Look {
  /** 첫 화면, 결산 첫 장, 카드의 판. 평상시의 파랑 자리 */
  main: Plate & { name: string }
  /** 첫 화면 바로 아래 판. 평상시의 분홍 자리 */
  strip: Plate
  /** 작은 표의 인사 */
  tag: string
  /** 도장. 두 글자씩 두 줄 */
  stamp: [string, string]
  /** 눈, 전구, 방울, 리본. 없으면 불꽃과 색종이 */
  winter: boolean
  trees: boolean
}
const INK = '#16172B'
const CREAM = '#F3EDE1'
const winter: Look = {
  main: { name: '전나무 초록', bg: '#1E4D3B', fg: CREAM, accent: '#E3C078', onAccent: INK },
  strip: { bg: '#FFFFFF', fg: INK, accent: '#A63129', onAccent: CREAM },
  tag: '메리 크리스마스',
  stamp: ['메리', '성탄'],
  winter: true,
  trees: true,
}
/** 평상시에는 기본 체계(src/ui/tones.ts)를 그대로 쓰므로 없다 */
export const LOOKS: Record<SeasonId, Look | null> = {
  usual: null,
  christmas: winter,
  yearend: { ...winter, tag: '연말 마감', stamp: ['결산', '완료'], trees: false },
  newyear: {
    main: { name: '새벽 자주', bg: '#7A2338', fg: CREAM, accent: '#F0B48A', onAccent: INK },
    strip: { bg: '#F0B48A', fg: INK, accent: '#900E26', onAccent: CREAM },
    tag: 'Happy New Year',
    stamp: ['근하', '신년'],
    winter: false,
    trees: false,
  },
}

/** 지금 입힌 시즌. applySeason(src/ui/tones.ts)이 앱을 띄울 때 한 번 정한다 */
export let active: SeasonId = 'usual'
export const setActive = (id: SeasonId) => void (active = id)
export const stampWords = (): [string, string] => LOOKS[active]?.stamp ?? ['결산', '완료']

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
  const common = { tag: LOOKS[id]?.tag, title: ['톡방', '결산'] as [string, string], laugh: `${focus}년 가장 긴 웃음`, about: about('톡방의 1년을', `${focus}년의 단어가`) }
  if (id === 'newyear') return { ...common, tagline: '우리 톡방 지난해 결산', lead: '지난해 우리', pitch: '메신저 대화 파일을 넣으면, 지난해 수다왕이 장부로 나옵니다.' }
  return { ...common, tagline: '우리 톡방 연말결산', lead: `${focus}년 우리`, pitch: '메신저 대화 파일을 넣으면, 누가 제일 떠들었는지 장부로 나옵니다.' }
}
