/**
 * 파일에서 온 글자와 링크에서 온 글자가 함께 지나는 정리 규칙.
 * 보이지 않는 글자(빈 이름 위장), 방향 제어 문자(순서 뒤집기), 끝없이 쌓는 결합 문자(위아래로 넘침)를 없앤다.
 */
const CONTROL = /[^\P{Cc}\n\t]|[\u2028\u2029]/gu
const INVISIBLE = /[\u00ad\u061c\u115f\u1160\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u206f\u2800\u3164\ufeff\uffa0\ufff0-\ufffb\u{e0000}-\u{e007f}]|\u17b4|\u17b5|\u180b|\u180c|\u180d|\u180e|\u180f/gu
/** 이모지를 잇는 자리(👨‍👩‍👧)가 아닌 ZWJ */
const JOINER = /((?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\ufe0f)\u200d)|\u200d/gu
const STACKED = /(\p{M}{3})\p{M}+/gu

/** 본문. 줄바꿈과 탭은 남긴다 */
export const cleanText = (s: string) => s.normalize('NFC').replace(CONTROL, ' ').replace(INVISIBLE, '').replace(JOINER, '$1').replace(STACKED, '$1')

/** 이름·방 제목·단어처럼 한 줄인 것 */
export const cleanLine = (s: string, max: number) => [...cleanText(s.slice(0, 1000)).replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim()

/** 정리하고 나니 아무것도 남지 않은 이름 */
export const NO_NAME = '이름 없음'
