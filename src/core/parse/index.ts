import type { OnProgress, ParsedChat, RawFile } from '../types.ts'
import { ParseError } from '../types.ts'

/** 내보내기 파일(들)을 하나의 대화로 읽는다. 여러 개면 같은 방의 분할 파일로 보고 합친다. 실패는 ParseError */
export function parseFiles(_files: RawFile[], _onProgress?: OnProgress): ParsedChat {
  throw new ParseError('unknown-format')
}
