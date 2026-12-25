import { readFileSync } from 'node:fs'
import { strToU8, zipSync } from 'fflate'
import { describe, expect, test } from 'vitest'
import { parseFiles } from '../src/core/parse/index.ts'
import type { MessageKind, ParsedChat, ParseErrorCode, RawFile } from '../src/core/types.ts'

const fixture = (name: string): RawFile => ({
  name,
  bytes: new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url))),
})
const raw = (text: string, name = 'chat.txt'): RawFile => ({ name, bytes: strToU8(text) })
const parse = (text: string, name?: string) => parseFiles([raw(text, name)])
const lines = (chat: ParsedChat) =>
  chat.messages.map((m) => [new Date(m.t).toISOString().slice(0, 16), chat.users[m.user], m.kind === 'text' ? m.text : m.kind])
const codeOf = (files: RawFile[]): ParseErrorCode | null => {
  try {
    parseFiles(files)
    return null
  } catch (e) {
    return (e as { code: ParseErrorCode }).code
  }
}
const code = (text: string, name?: string) => codeOf([raw(text, name)])

const alive = (name: string) => {
  const chat = parseFiles([fixture(name)])
  return { ...chat, messages: chat.messages.filter((m) => m.kind !== 'deleted') }
}
const rawText = (n: string) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(fixture(n).bytes)
const zip = (o: Record<string, Uint8Array>) => [{ name: 'x.zip', bytes: zipSync(o) }]
const kindOf = (text: string) => {
  const m = parse(`${CSV}2026-04-16 09:45:00,"a","${text.replaceAll('"', '""')}"`).messages[0]!
  return [m.kind, m.count]
}
const time = (i: number) => new Date(Date.UTC(2020, 0, 1) + i * 600_000)

const WIN = '방 님과 카카오톡 대화\n저장한 날짜 : 2026-08-14 13:38:34\n\n--------------- 2026년 4월 16일 목요일 ---------------\n'
const IOS = '방님과 카카오톡 대화\n저장한 날짜 : 2026. 4. 17. 오전 9:00\n\n2026년 4월 16일 목요일\n'
const AND = '방 님과 카카오톡 대화\n저장한 날짜 : 2026년 4월 17일 오전 9:00\n\n'
const CSV = '\ufeffDate,User,Message\n'

describe('네 형식 교차 검증', () => {
  const formats = { 'mac.csv': 'mac-csv', 'windows.txt': 'windows', 'android.txt': 'android', 'ios.txt': 'ios' }
  test.each(Object.entries(formats))('%s', (name, format) => {
    const chat = alive(name)
    expect(chat.format).toBe(format)
    expect(chat.notes).toEqual({}) // 정상 파일에 헛경고를 내지 않는다
    expect(chat.title).toBe(format === 'mac-csv' ? null : '주말 등산 모임')
    const counts = Object.fromEntries(chat.users.map((u, i) => [u, chat.messages.filter((m) => m.user === i).length]))
    expect(counts).toEqual({ 김민준: 20, '박서연, 디자인': 21, '이도윤: 총무': 17, 최하은: 18 })
    expect(chat.messages.filter((m) => new Date(m.t).getUTCFullYear() === 2026)).toHaveLength(70)
    expect(lines(chat)).toEqual(lines(alive('windows.txt')))
    const kinds: Partial<Record<MessageKind, number>> = {}
    for (const m of chat.messages) kinds[m.kind] = (kinds[m.kind] ?? 0) + m.count
    expect(kinds).toEqual({ text: 61, photo: 23, video: 1, emoticon: 3, voice: 1, file: 1, call: 2, etc: 2 })
    expect(chat.messages.map((m) => m.text)).toContain('환영해요\n\n이번 달 공지입니다\n- 장소: 관악산 입구\n- 시간: 아침 8시')
    expect(chat.messages.map((m) => m.text)).toContain('준비물은 "물, 간식, 장갑" 이에요')
  })
  test('픽스처의 BOM과 줄바꿈이 실제 내보내기와 같다', () => {
    for (const n of Object.keys(formats)) expect(rawText(n).startsWith('\ufeff')).toBe(true)
    expect(rawText('windows.txt')).not.toMatch(/[^\r]\n/)
    expect(rawText('android.txt') + rawText('ios.txt') + rawText('mac.csv')).not.toContain('\r')
  })
})

describe('mac-csv', () => {
  test('방 이름은 파일명에서, 날짜 변형, 빈 행 버림, CRLF', () => {
    const chat = parse(
      `${CSV}2026-04-16 09:45,"a","1"\r\n2026-04-16 오후 1:05,"b","2"\r\n2026. 4. 16. 오후 2:05,b,3\r\n,"","메시지가 삭제되었습니다."\r\n,,메시지가 삭제되었습니다.\r\n2026-02-30 09:45:00,a,x\r\n2026-04-16 15:00:01,a,"메시지가 삭제되었습니다."`,
      'KakaoTalk_Chat_우리_집_2026-05-23-01-26-27.csv',
    )
    expect(chat.title).toBe('우리_집')
    expect(lines(chat)).toEqual([
      ['2026-04-16T09:45', 'a', '1'],
      ['2026-04-16T13:05', 'b', '2'],
      ['2026-04-16T14:05', 'b', '3'],
      ['2026-04-16T15:00', 'a', 'deleted'],
    ])
  })
  test('없는 날짜와 손상된 행은 빼고, 뺀 줄 수를 알린다', () => {
    expect(parseFiles([fixture('review-broken.csv')])).toMatchObject({ users: ['나래', '가람'], notes: { skipped: 1 } })
    expect(lines(parseFiles([fixture('review-broken.csv')])).map((l) => l[2])).toEqual(['둘째', '셋째'])
    const row = (s: string) => `2026-04-16 09:0${s}`
    const bad = parse(`${CSV}${row('0:00,"a","1"')}\n${row('1:00,"a","끝 따옴표"뒤에 글자')}\n${row('2:00,"a"')}\n${row('3:00,a,칸,넷')}\n${row('4:00,"a","여러 줄\n본문이')}\n${row('5:00,"a","2"')}\n${row('6:00,"a","잘린')}`)
    expect(lines(bad).map((l) => l[2])).toEqual(['1', '2'])
    expect(bad.notes).toEqual({ skipped: 6 })
    expect(parse(`${CSV}2026-02-30 09:45:00,a,x\n2026-04-16 09:45:00,a,y\n\n`).notes).toEqual({ skipped: 1 })
    expect(parseFiles([fixture('mac.csv')]).notes).toEqual({})
  })
  test('시스템 문구는 전체가 맞고 아는 사람일 때만 제외한다', () => {
    const chat = parse(
      `${CSV}2026-04-16 09:00:00,"철수","철수님이 영희님을 초대했습니다."\n2026-04-16 09:01:00,"철수","우리 사장님이 나갔습니다."\n2026-04-16 09:02:00,"영희","아까 철수님이 나갔습니다. 진짜로"\n2026-04-16 09:03:00,"영희","영희님이 나갔습니다."\n2026-04-16 09:04:00,"민수","민수님이 들어왔습니다."`,
    )
    expect(lines(chat).map((l) => l[2])).toEqual(['우리 사장님이 나갔습니다.', '아까 철수님이 나갔습니다. 진짜로'])
    expect(chat.users).toEqual(['철수', '영희'])
  })
})

describe('windows', () => {
  test('24시간제, BOM 없음, 특이한 이름, 오픈채팅 시스템 줄', () => {
    const chat = parseFiles([fixture('windows-24h.txt')])
    expect(chat.title).toBe('오픈 스터디')
    expect(lines(chat)).toEqual([
      ['2026-08-13T09:05', '방장 [공지]', '어서 오세요'],
      ['2026-08-13T13:45', '지우/서울', '반갑습니다'],
      ['2026-08-13T13:46', 'A->B (92, 부산)', '안녕하세요'],
      ['2026-08-13T23:00', 'A->B (92, 부산)', 'photo'],
      ['2026-08-14T23:59', '지우/서울', '두 줄\n\n메시지'],
    ])
  })
  test('영어판', () => {
    const chat = parseFiles([fixture('windows-en.txt')])
    expect(chat.format).toBe('windows')
    expect(chat.title).toBe('Hiking Club')
    expect(lines(chat)).toEqual([
      ['2024-01-01T00:05', 'Alice', 'Happy new year'],
      ['2024-01-01T15:45', 'Bob, Jr.', 'photo'],
      ['2024-01-01T15:46', 'Alice', 'photo'],
      ['2024-01-02T09:00', 'Bob, Jr.', 'emoticon'],
    ])
    expect(chat.messages[1]!.count).toBe(3)
  })
  test('유효하지 않은 시각은 메시지 줄이 아니다', () => {
    // 카카오톡은 없는 시각을 적지 않으므로 본문으로 읽는 것이 맞다. 다만 손상된 줄일 수도 있어 알린다
    const chat = parse(`${WIN}[a] [오전 9:45] 1\n[a] [25:00] 2\n[a] [오후 13:00] 3`)
    expect(lines(chat)).toEqual([['2026-04-16T09:45', 'a', '1\n[a] [25:00] 2\n[a] [오후 13:00] 3']])
    expect(chat.notes).toEqual({ dates: 2 })
  })
  const line = (d: string) => `--------------- ${d} ---------------`
  test('본문에 붙여넣은 날짜선은 날짜를 바꾸지 않는다', () => {
    const chat = parseFiles([fixture('review-datebody.txt')])
    expect(lines(chat).map((l) => l[0])).toEqual(['2026-04-16T09:00', '2026-04-16T09:01'])
    expect(chat.messages[0]!.text).toBe('일정표\n--------------- 2025년 1월 1일 수요일 ---------------\n이 날짜가 맞나요?')
    expect(chat.notes).toEqual({})
  })
  test('붙여넣은 날짜선이 앞날이어도 뒤의 진짜 날짜선을 놓치지 않는다', () => {
    const chat = parse(`${WIN}[a] [오전 9:00] 이날 어때\n${line('2026년 5월 1일 금요일')}\n가능?\n[b] [오전 9:01] 좋아\n${line('2026년 4월 17일 금요일')}\n[a] [오전 8:00] 굿모닝`)
    expect(lines(chat).map((l) => l[0])).toEqual(['2026-04-16T09:00', '2026-04-16T09:01', '2026-04-17T08:00'])
    expect(chat.notes).toEqual({ dates: 1 })
  })
  test('붙여넣은 대화에 날짜선과 메시지가 함께 있으면 날짜를 지키고 알린다', () => {
    const chat = parse(`${WIN}[a] [오전 9:00] 옛날 대화\n${line('2025년 1월 1일 수요일')}\n[c] [오전 8:00] 예전 말\n[b] [오전 9:01] 응\n${line('2026년 4월 17일 금요일')}\n[a] [오전 8:00] 굿모닝`)
    expect(new Set(lines(chat).map((l) => l[0]!.slice(0, 4)))).toEqual(new Set(['2026']))
    expect(lines(chat).at(-1)![0]).toBe('2026-04-17T08:00')
    expect(chat.notes!.dates).toBeGreaterThan(0)
  })
  test('날짜선 뒤에 모르는 안내 줄이 와도, 시간이 거꾸로 가면 날이 바뀐 것이다', () => {
    const chat = parse(`${WIN}[a] [오후 9:00] 잘자\n${line('2026년 4월 17일 금요일')}\n톡게시판에 글이 등록되었습니다\n[b] [오전 8:00] 굿모닝`)
    expect(lines(chat)).toEqual([['2026-04-16T21:00', 'a', '잘자'], ['2026-04-17T08:00', 'b', '굿모닝']])
    expect(chat.notes).toEqual({})
  })
})

describe('android', () => {
  test('단체방 인원수는 제목에서 빠지고, 초대에서 확인된 이름은 " : "가 있어도 지킨다', () => {
    const chat = parseFiles([fixture('android-group.txt')])
    expect(chat.title).toBe('독서 모임 2반')
    expect(chat.users).toEqual(['가람', '팀장 : 다온', '나래'])
    expect(lines(chat).map((l) => l[2])).toEqual(['첫 모임은 언제 할까요?', '금요일 어때요', '좋아요', '아쉽네요'])
  })
  test.each(['review-colon.txt', 'review-colon-ios.txt'])('%s: 초대 기록이 없어도 되풀이되는 " : " 이름을 되돌리고 짐작했다고 알린다', (name) => {
    const chat = parseFiles([fixture(name)])
    expect(chat.users).toEqual(['팀장 : 김민지', '팀장 : 박서연'])
    expect(chat.users.map((_, i) => chat.messages.filter((m) => m.user === i).length)).toEqual([6, 6])
    expect(chat.messages[0]!.text).toBe('등산 치킨 여행')
    expect(chat.notes).toEqual({ names: 12 })
  })
  const says = (...texts: string[]) => parse(AND + texts.map((s, i) => `2026년 4월 16일 오전 9:0${i}, ${s}`).join('\n'))
  test('이름과 본문의 경계: 근거가 있으면 확정하고, 없으면 알린다', () => {
    // 뒤에 나온 초대로 확인된 이름은 앞 메시지에도 적용한다. 그 사람의 퇴장은 메시지가 아니다
    const known = says('팀장 : 다온 : 안녕', '가람님이 팀장 : 다온님을 초대했습니다.', '팀장 : 다온 : 응', '팀장 : 다온님이 나갔습니다.')
    expect([lines(known).map((l) => l.slice(1)), known.notes]).toEqual([[['팀장 : 다온', '안녕'], ['팀장 : 다온', '응']], {}])
    // 가끔 콜론을 쓰는 사람은 그대로다
    const plain = says('가람 : 안녕', '가람 : 장소 : 강남역', '가람 : 회비 : 만원', '가람 : 결과 : 3 : 2')
    expect([plain.users, plain.notes]).toEqual([['가람'], {}])
    // 한 번뿐이라 이름인지 글인지 알 수 없다
    const once = says('팀장 : 김민지 : 안녕', '나래 : 응')
    expect([once.users, once.notes]).toEqual([['팀장', '나래'], { names: 1 }])
    // 섞여 있으면 이름을 바꾸지 않되 알린다
    const mixed = says('팀장 : 안녕', '팀장 : 김민지 : 하나', '팀장 : 김민지 : 둘', '팀장 : 김민지 : 셋')
    expect([mixed.users, mixed.notes]).toEqual([['팀장'], { names: 3 }])
  })
  test('메시지의 마지막 줄이 날짜여도 본문이다. 날짜선은 다음 메시지와 맞을 때만 뗀다', () => {
    for (const stamp of ['2026년 4월 16일 오전 9:', '2026. 4. 16. 오전 9:']) {
      const chat = parse(`${AND}${stamp}00, 가람 : 삭제된 메시지입니다.\n2026년 4월 20일 오후 3:00\n${stamp}01, 나래 : 모임\n2026년 4월 20일 오후 3:00`)
      expect(chat.messages.map((m) => m.text)).toEqual(['삭제된 메시지입니다.\n2026년 4월 20일 오후 3:00', '모임\n2026년 4월 20일 오후 3:00'])
      expect(chat.notes).toEqual({})
    }
    const next = (gap: string) => parse(`${AND}2026년 4월 16일 오전 9:00, a : 내일\n${gap}2026년 4월 17일 오후 3:00\n2026년 4월 17일 오전 9:00, a : 끝`)
    expect([next('').messages[0]!.text, next('').notes]).toEqual(['내일\n2026년 4월 17일 오후 3:00', { dates: 1 }])
    expect([next('\n').messages[0]!.text, next('\n').notes]).toEqual(['내일', { dates: 1 }])
  })
  test('시간이 거꾸로 가는 메시지 줄은 붙여넣은 대화일 수 있어 알린다', () => {
    expect(parse(`${AND}2026년 4월 16일 오전 9:00, a : 이거 봐\n2025년 1월 1일 오전 8:00, c : 예전\n2026년 4월 16일 오전 9:01, b : 응`).notes).toEqual({ dates: 1 })
  })
  test.each([
    ['구형', '오후 10:50, 2011년 11월 6일, 이름 : 안녕', '2011-11-06T22:50'],
    ['24시간', '2026년 4월 16일 21:45, 이름 : 안녕', '2026-04-16T21:45'],
    ['영어', 'January 1, 2026, 3:04 PM, 이름 : 안녕', '2026-01-01T15:04'],
    ['ISO', '2026-05-25 오전 12:05, 이름 : 안녕', '2026-05-25T00:05'],
  ])('%s 변형', (_, line, t) => {
    const chat = parse(AND + line)
    expect(chat.format).toBe('android')
    expect(lines(chat)).toEqual([[t, '이름', '안녕']])
  })
  test('없는 날짜는 메시지 줄이 아니고, 본문 속 날짜는 남긴다', () => {
    const chat = parse(
      `${AND}2026년 4월 16일 오전 9:45, a : 일정\n2026년 4월 20일 오후 3:00\n꼭 와요\n2026년 2월 30일 오전 9:45, a : x\n2026년 13월 1일 오전 9:45, a : y\n\n2026년 4월 17일 오전 9:00\n2026년 4월 17일 오전 9:00, a : 끝`,
    )
    expect(chat.messages.map((m) => m.text)).toEqual([
      '일정\n2026년 4월 20일 오후 3:00\n꼭 와요\n2026년 2월 30일 오전 9:45, a : x\n2026년 13월 1일 오전 9:45, a : y',
      '끝',
    ])
    expect(chat.notes).toEqual({ dates: 2 })
  })
})

describe('ios', () => {
  test('시스템 줄(콜론), 24시간, U+202F', () => {
    const chat = parse(
      `${IOS}2026. 4. 16. 오후 9:45: 철수님이 들어왔습니다.\n2026. 4. 16. 21:46, 철수 : 약속: 8시 : 정문\n2026. 4. 16.\u202f오후\u00a09:47, 영희 : 응`,
    )
    expect(chat.title).toBe('방')
    expect(lines(chat)).toEqual([
      ['2026-04-16T21:46', '철수', '약속: 8시 : 정문'],
      ['2026-04-16T21:47', '영희', '응'],
    ])
  })
  test('시스템 문구와 똑같은 말을 사람이 쓰면 메시지다. 메시지가 하나뿐인 분할 파일도 읽는다', () => {
    const chat = parse('Talk_2026.4.16 20:21-6.txt\n\n2026. 4. 16. 21:46, 철수 : 영희님이 나갔습니다.')
    expect(lines(chat)).toEqual([['2026-04-16T21:46', '철수', '영희님이 나갔습니다.']])
  })
  test('영어판', () => {
    const chat = parse('Talk_1.txt\nSaved : x\n\nThursday, January 1, 2026\nJan 1, 2026 at 3:04\u202fPM, Ann : hi')
    expect([chat.format, chat.title]).toEqual(['ios', null])
    expect(lines(chat)).toEqual([['2026-01-01T15:04', 'Ann', 'hi']])
  })
  test('분할 파일이 같은 분에 맞닿기만 하면 반복된 말을 지우지 않고 알린다', () => {
    const [a, b] = [fixture('review-split1.txt'), fixture('review-split2.txt')]
    for (const files of [[a, b], [b, a]]) {
      const chat = parseFiles(files)
      expect(lines(chat).map((l) => l[2]).toSorted()).toEqual(['ㅋㅋ', 'ㅋㅋ', '안녕', '응'])
      expect(chat.notes).toEqual({ repeats: 1 })
    }
  })
  test('같은 파일을 두 번 고르거나 앞부분만 담긴 옛 파일을 함께 골라도 한 번만 센다', () => {
    const ios = fixture('ios.txt')
    const text = rawText('ios.txt')
    const old = raw(text.slice(0, text.indexOf('\n2026. ', text.length >> 1)))
    const once = parseFiles([ios])
    expect(lines(parseFiles([ios, ios]))).toEqual(lines(once))
    expect(lines(parseFiles([old, ios]))).toEqual(lines(once))
  })
  test('분할 파일: 겹친 구간만 지우고 파일 안의 반복은 남긴다. 순서는 상관없다', () => {
    const [a, b] = [fixture('ios-split-1.txt'), fixture('ios-split-2.txt')]
    const chat = parseFiles([a, b])
    expect(chat.title).toBeNull()
    expect(lines(chat).map((l) => l[2])).toEqual(['안녕', 'ㅋㅋ', 'ㅋㅋ', '뭐해', '산책', '굿모닝'])
    expect(parseFiles([b, a])).toEqual(chat)
  })
  test('분할 파일 여럿: 겹친 조각, 맞닿은 조각, 통째로 든 조각을 섞어도 한 번씩만 센다', () => {
    const at = (m: number, text: string) => `2026년 4월 16일 오전 9:${String(m).padStart(2, '0')}, 가 : ${text}`
    const file = (...rows: string[]) => raw(`방 님과 카카오톡 대화\n저장한 날짜 : 2026년 12월 1일 오후 1:00\n\n${rows.join('\n')}`)
    const parts = [
      file(at(1, 'a'), at(3, 'ㅋ'), at(3, 'ㅋ'), at(5, 'b')),
      file(at(3, 'ㅋ'), at(3, 'ㅋ'), at(3, 'ㅋ'), at(4, 'c'), at(5, 'b'), at(7, 'd')),
      file(at(2, 'e'), at(3, 'ㅋ')),
      file(at(7, 'd'), at(8, 'f')), // 끝과 맞닿기만 했다: 지우지 않고 알린다
    ]
    const chat = parseFiles(parts)
    expect(chat.messages.map((m) => m.text).join('')).toBe('aeㅋㅋㅋcbddf')
    expect(chat.notes!.repeats).toBe(1)
    expect(parseFiles(parts.toReversed())).toEqual(chat)
  })
})

describe('zip', () => {
  const chat = fixture('ios-split-1.txt').bytes
  test('대화만 읽고 첨부 txt·사진·__MACOSX는 무시한다', () => {
    const bytes = zipSync({
      'Talk/chat-1.txt': chat,
      'Talk/chat-2.txt': fixture('ios-split-2.txt').bytes,
      'Talk/메모.txt': fixture('not-a-chat.txt').bytes,
      'Talk/빈.txt': new Uint8Array(),
      'Talk/a.jpg': new Uint8Array(100),
      '__MACOSX/Talk/._chat-1.txt': chat,
    })
    expect(parseFiles([{ name: 'x.zip', bytes }]).messages).toHaveLength(6)
  })
  test('UTF-8 표시가 없는 한글 파일명에서도 방 이름을 얻는다', () => {
    const bytes = zipSync({ 'KakaoTalk_Chat_가족_2026-05-23-01-26-27.csv': fixture('mac.csv').bytes })
    for (let i = 0; i < bytes.length - 10; i++) {
      if (bytes[i] !== 0x50 || bytes[i + 1] !== 0x4b) continue
      if (bytes[i + 2] === 3) bytes[i + 7]! &= ~8
      if (bytes[i + 2] === 1) bytes[i + 9]! &= ~8
    }
    expect(parseFiles([{ name: 'x.zip', bytes }]).title).toBe('가족')
  })
  test('깨졌거나 대화가 없으면 bad-zip', () => {
    expect(codeOf(zip({ 'a.jpg': chat }))).toBe('bad-zip')
    expect(codeOf(zip({ 'a.txt': strToU8('그냥 메모') }))).toBe('bad-zip')
    expect(codeOf([{ name: 'x.zip', bytes: zipSync({ 'a.txt': chat }).slice(0, 80) }])).toBe('bad-zip')
  })
  test('풀린 크기가 상한을 넘는다고 적혀 있으면 풀지 않는다', () => {
    const bytes = zipSync({ 'a.txt': chat })
    const at = bytes.findIndex((_, i) => bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 1)
    new DataView(bytes.buffer, bytes.byteOffset).setUint32(at + 24, 301 * 1024 * 1024, true)
    // fflate는 압축률이 1032배를 넘는 신고를 먼저 거르므로, 무압축으로 표시해 상한 검사까지 닿게 한다
    new DataView(bytes.buffer, bytes.byteOffset).setUint16(at + 10, 0, true)
    expect(codeOf([{ name: 'x.zip', bytes }])).toBe('too-large')
  })
})

describe('인코딩', () => {
  const text = `${WIN}[철수] [오전 9:45] 안녕`
  const utf16 = (le: boolean) => {
    const s = `\ufeff${text}`
    const view = new DataView(new ArrayBuffer(s.length * 2))
    for (let i = 0; i < s.length; i++) view.setUint16(i * 2, s.charCodeAt(i), le)
    return new Uint8Array(view.buffer)
  }
  test.each([['LE', true], ['BE', false]] as const)('UTF-16 %s', (_, le) => {
    expect(parseFiles([{ name: 'a.txt', bytes: utf16(le) }]).users).toEqual(['철수'])
  })
  test('EUC-KR', () => {
    const dec = new TextDecoder('euc-kr')
    const table = new Map<string, number[]>()
    for (let a = 0xb0; a < 0xc9; a++) for (let b = 0xa1; b < 0xff; b++) table.set(dec.decode(Uint8Array.of(a, b)), [a, b])
    const bytes = Uint8Array.from([...text].flatMap((c) => table.get(c) ?? [c.charCodeAt(0)]))
    expect(lines(parseFiles([{ name: 'a.txt', bytes }]))).toEqual([['2026-04-16T09:45', '철수', '안녕']])
  })
  test('BOM 없는 UTF-8에 깨진 바이트가 하나 있어도 이름은 멀쩡하다', () => {
    const bytes = strToU8(`${text}😀`).slice(0, -1)
    expect(parseFiles([{ name: 'a.txt', bytes }]).users).toEqual(['철수'])
  })
})

describe('자리표시', () => {
  test.each<[string, MessageKind, number?]>([
    ['사진', 'photo'], ['사진 6장', 'photo', 6], ['Photo', 'photo'], ['12 photos', 'photo', 12], ['abcd1234.jpg', 'photo'],
    ['동영상', 'video'], ['Video', 'video'], ['abcd1234.mp4', 'video'],
    ['이모티콘', 'emoticon'], ['(이모티콘)', 'emoticon'], ['Emoticons', 'emoticon'], ['Emoticon(s)', 'emoticon'], ['(이모티콘) 좋아요', 'emoticon'],
    ['음성메시지', 'voice'], ['파일: 보고서 최종.pdf', 'file'],
    ['보이스톡 해요', 'call'], ['페이스톡 1:02:03', 'call'], ['그룹콜', 'call'], ['보이스톡 부재중', 'call'],
    ['삭제된 메시지입니다.', 'deleted'], ['채팅방 관리자가 메시지를 가렸습니다.', 'deleted'],
    ['지도: 서울 중구', 'etc'], ['투표', 'etc'], ['샵검색: #날씨', 'etc'], ['송금', 'etc'], ['송금 5,000원', 'etc'],
    ['사진 좀 보내줘', 'text'], ['사진 3장만 골라줘', 'text'], ['이모티콘 사고 싶다', 'text'], ['보이스톡 하자 지금', 'text'],
    ['파일: 내일 보내줄게', 'text'], ['투표했어?', 'text'], ['송금 5000원 했으니 확인해', 'text'], ['동영상\n봤어?', 'text'],
    ['삭제된 메시지입니다. 라고 떠', 'text'], ['정리한 a.jpg', 'text'],
  ])('%s → %s', (text, kind, count = 1) => {
    expect(kindOf(text)).toEqual([kind, count])
  })
})

describe('실패를 숨기지 않는다', () => {
  test.each([
    ['산문', '첫 줄이다.\n둘째 줄 : 이건 메모다.\n셋째 줄이다.'],
    ['일기', '2026년 4월 16일 목요일\n오늘은 맑음'],
    ['회의록 한 줄', '2026. 4. 16. 오전 9:45, 안건 : 예산'],
    ['로그', '2026-05-25 21:05, app : started\n2026-05-25 21:06, app : stopped\n'],
    ['다른 csv', 'id,name\n1,a'],
    ['날짜 없는 같은 머리글 csv', 'Date,User,Message\nx,y,z'],
    ['JSON', '{"Date":"2026-04-16","User":"a"}'],
    ['WhatsApp ko', '2026. 4. 16. 오전 9:45 - 철수: 안녕\n2026. 4. 16. 오전 9:46 - 영희: 응'],
    ['WhatsApp en', '1/1/26, 3:04 PM - Ann: hi\n1/1/26, 3:05 PM - Bob: yo'],
    ['WhatsApp ios', '[2026. 4. 16. 오전 9:45:12] 철수: 안녕\n[2026. 4. 16. 오전 9:46:12] 영희: 응'],
  ])('%s → unknown-format', (_, text) => {
    expect(code(text)).toBe('unknown-format')
  })
  test('not-a-chat.txt와 바이너리 → unknown-format', () => {
    expect(codeOf([fixture('not-a-chat.txt')])).toBe('unknown-format')
    expect(codeOf([{ name: 'a.png', bytes: Uint8Array.from({ length: 5000 }, (_, i) => (i * 7919) % 256) }])).toBe('unknown-format')
  })
  test('empty / no-messages / too-large', () => {
    expect(codeOf([])).toBe('empty')
    expect(code('')).toBe('empty')
    expect(code('\ufeff\r\n \n')).toBe('empty')
    expect(code(WIN)).toBe('no-messages')
    expect(code(`${IOS}2026. 4. 16. 오후 9:45: 철수님이 들어왔습니다.`)).toBe('no-messages')
    expect(code(CSV)).toBe('no-messages')
    expect(codeOf([{ name: 'a.txt', bytes: new Uint8Array(301 * 1024 * 1024) }])).toBe('too-large')
    expect(code(`${CSV},"","메시지가 삭제되었습니다."`)).toBe('no-messages')
  })
  test('직접 고른 파일 중 하나라도 못 읽거나 형식이 섞이면 알린다', () => {
    expect(codeOf([fixture('ios.txt'), fixture('not-a-chat.txt')])).toBe('unknown-format')
    expect(codeOf([fixture('ios.txt'), fixture('mac.csv')])).toBe('mixed-files')
    const room = (title: string) => ({ name: 'a.txt', bytes: new TextEncoder().encode(`${title} 님과 카카오톡 대화\n저장한 날짜 : 2026-08-14 13:38:34\n\n--------------- 2026년 4월 16일 목요일 ---------------\n[가온] [오전 9:45] 안녕\n[나래] [오전 9:46] 안녕`) })
    expect(codeOf([room('등산'), room('낚시')])).toBe('mixed-files')
  })
})

describe('성능', () => {
  const N = 100_000
  const big = {
    windows: () => {
      let day = ''
      let out = '방 님과 카카오톡 대화\n저장한 날짜 : 2026-08-14 13:38:34\n'
      for (let i = 0; i < N; i++) {
        const d = time(i)
        const next = `--------------- ${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 목요일 ---------------\n`
        if (next !== day) out += day = next
        out += `[사람${i % 7}] [${d.toISOString().slice(11, 16)}] 오늘 점심 뭐 먹을까 ㅋㅋㅋ ${i}\n`
      }
      return out
    },
    ios: () => {
      let out = IOS
      for (let i = 0; i < N; i++) {
        const d = time(i)
        out += `${d.getUTCFullYear()}. ${d.getUTCMonth() + 1}. ${d.getUTCDate()}. ${d.toISOString().slice(11, 16)}, 사람${i % 7} : 오늘 점심 뭐 먹을까 ㅋㅋㅋ ${i}\n`
      }
      return out
    },
    csv: () => {
      let out = CSV
      for (let i = 0; i < N; i++) out += `${time(i).toISOString().slice(0, 19).replace('T', ' ')},"사람${i % 7}","오늘 점심 ""뭐"" 먹을까 ${i}"\n`
      return out
    },
  }
  test.each(Object.entries(big))('10만 메시지 %s', (name, make) => {
    const file = raw(make())
    const seen: number[] = []
    const t0 = performance.now()
    const chat = parseFiles([file], (r) => seen.push(r))
    const ms = performance.now() - t0
    console.log(`${name}: ${Math.round(ms)}ms`)
    expect(chat.messages).toHaveLength(N)
    expect(ms).toBeLessThan(3000) // 목표는 1초. 느린 CI에서 흔들리지 않게 여유를 둔다
    expect(seen.length).toBeGreaterThanOrEqual(20)
    expect(seen).toEqual(seen.toSorted((a, b) => a - b))
    expect(seen.at(-1)).toBe(1)
  })
  test.each([
    ['공백', ' '], ['대괄호', '['], ['이름 꼴', '] ['], ['님이', '님이 '], ['구분자', ' : '], ['대시', '-'], ['숫자', '9'], ['따옴표', '""'], ['빈 줄', '\n'],
  ])('아주 긴 입력도 멈추지 않는다: %s', (_, unit) => {
    const long = unit.repeat(300_000)
    const t0 = performance.now()
    code(long)
    for (const line of [long, `[${long}`, `[a] [오전 9:45] ${long}끝`]) code(`${WIN}${line}\n${line}`)
    code(`${long} 님과 카카오톡 대화\n${long}`)
    for (const body of [long, `a : ${long}끝`]) code(`${IOS}2026. 4. 16. 오전 9:45, ${body}\n${long}`)
    code(`${CSV}2026-04-16 09:45:00,"a","${long}"\n2026-04-16 09:45:00,"${long}`)
    expect(performance.now() - t0).toBeLessThan(3000)
  })
})

test('Android "모든 메시지" 저장의 긴 해시 파일 이름도 사진·동영상으로 센다', () => {
  const hash = '7d0e69a37543471613a8c19d28694aad3b93c2d1623608e60f420fd8a95bc4fb'
  const text = `단톡 님과 카카오톡 대화\n저장한 날짜 : 2026년 10월 6일 오후 4:29\n\n2026년 10월 6일 오후 4:00, 서연 : ${hash}.jpg\n2026년 10월 6일 오후 4:01, 지호 : ${hash}.mp4\n`
  const chat = parseFiles([{ name: 'KakaoTalkChats.txt', bytes: new TextEncoder().encode(text) }])
  expect(chat.messages.map((m) => m.kind)).toEqual(['photo', 'video'])
})
