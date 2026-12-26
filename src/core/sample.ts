import type { Message, MessageKind, ParsedChat } from './types.ts'

/** 문장 속 {이름} 자리에 들어갈 말 */
const SLOTS: Record<string, string[]> = {
  산: ['뒷산', '앞산', '매봉', '달맞이봉', '도깨비봉', '구름재', '솔바람길'],
  맛: ['파전', '도토리묵', '두부김치', '칼국수', '비빔밥', '백숙', '컵라면'],
  짐: ['등산화', '스틱', '배낭', '바람막이', '보온병', '돗자리', '무릎보호대'],
  몸: ['무릎', '종아리', '허벅지', '발바닥', '허리'],
  때: ['토요일', '일요일', '이번 주말', '다음 주말'],
}

interface Person {
  name: string
  /** 말할 확률의 무게 */
  talk: number
  /** 답장까지 걸리는 보통 시간(초) */
  delay: number
  /** 자기 말투로 말할 확률. 나머지는 모두의 문장에서 고른다 */
  own: number
  lines: string[]
  /** 글 대신 보내는 것과 그 확률 */
  sends: [MessageKind, number][]
  laugh: number
}

// 말투가 곧 시그니처 단어가 된다. 이름은 모두 산에서 따온 말장난이다
const PEOPLE: Person[] = [
  {
    name: '오르막', talk: 27, delay: 70, own: 0.4, laugh: 0.12, sends: [['emoticon', 0.02], ['photo', 0.01], ['video', 0.01], ['etc', 0.01]],
    lines: [
      '가즈아 {산}!', '{때} {산} 가즈아', '일단 가즈아', '정상까지 가즈아!!', '비 와도 가즈아', '출석 체크합니다 손!', '{때} {산} 갈 사람?', '집합은 7시 약수터 앞입니다',
      '이번 코스는 진짜 쉬워요 믿어주세요', '초보 코스라니까요', '정상에서 {맛} 쏩니다', '{짐} 꼭 챙기세요', '지각하면 {맛} 사기', '다 왔어요 10분만 더!', '회비 걷습니다 만 원씩!',
    ],
  },
  {
    name: '도토리', talk: 22, delay: 55, own: 0.42, laugh: 0.85, sends: [['emoticon', 0.04], ['photo', 0.01], ['video', 0.015]],
    lines: [
      '내 무릎 어디 갔어', '무릎이 먼저 하산함', '무릎한테 사과해', '무릎 퇴사했대', '무릎이 웃고 있어', '10분만 더는 거짓말이잖아', '초보 코스라며', '아까도 다 왔다며',
      '나 네 발로 내려왔어', '숨 쉬는 법 까먹음', '계단 보고 울 뻔', '등산 말고 하산만 하면 안 되나', '배 아파 너무 웃겨', '다람쥐가 나 추월함', '{몸} 파업 선언',
    ],
  },
  {
    name: '정상봉', talk: 15, delay: 7, own: 0.42, laugh: 0.12, sends: [['emoticon', 0.02], ['call', 0.01]],
    lines: [
      '인정', '이건 인정', '완전 인정입니다', '저 갑니다!', '저요!', '바로 확인했습니다', '예약 완료했습니다', '제가 운전할게요', '방금 전화해봤는데 자리 있대요', '주차장 알아봤어요 무료입니다',
      '이미 도착했습니다', '벌써 신발 신었어요', '출발했습니다 5분 뒤 도착', '비 올 확률 20프로입니다',
    ],
  },
  {
    name: '김밥말', talk: 13, delay: 90, own: 0.42, laugh: 0.25, sends: [['photo', 0.3], ['video', 0.03], ['emoticon', 0.02]],
    lines: [
      '김밥 열 줄 쌌어요', '김밥은 제가 쌉니다', '참치김밥 먹을 사람?', '김밥 꼬다리는 내 거', '김밥 두고 왔다 어떡해', '하나 둘 셋 하면 점프!', '잠깐만 여기 사진 맛집이야', '역광이라 다시 찍을게요',
      '앨범에 올려놨어요', '단체사진 찍게 모여봐요', '다들 눈 감았네', '노을 색감 미쳤다', '이 컷은 액자 각이다', '김밥이랑 {맛} 조합 최고',
    ],
  },
  {
    name: '하산해', talk: 11, delay: 110, own: 0.45, laugh: 0.2, sends: [['emoticon', 0.03], ['voice', 0.02], ['photo', 0.01]],
    lines: [
      '막걸리 생각나서 깼다', '하산하면 막걸리지', '막걸리 없으면 안 가', '막걸리는 식혜 같은 거야', '이 시간에 깨어있는 사람?', '잠이 안 와서 지도 보는 중', '산에 가는 이유 = 막걸리', '달이 밝네 야간산행 각',
      '양 세다가 산양까지 셌다', '일출 보러 지금 출발할까', '라면 물 올렸다', '새벽 감성으로 {산} 검색 중', '막걸리에 {맛} 하나 추가요', '다들 자니', '나 내일 못 일어나면 두고 가',
    ],
  },
  {
    name: '배낭순', talk: 9, delay: 140, own: 0.45, laugh: 0.1, sends: [['file', 0.02], ['emoticon', 0.02]],
    lines: [
      '이 {짐} 가성비 최고래요 {링크}', '가성비 {짐} 찾았어요 {링크}', '가성비로는 이게 끝판왕 {링크}', '{산} 코스 정리한 글이에요 {링크}', '{짐} 비교표 가져왔습니다 {링크}', '이번 주 산 날씨 {링크}', '여기 {맛} 후기가 좋네요 {링크}',
      '공동구매하면 가성비 더 좋아져요', '제 배낭에 없는 게 없어요', '여벌 {짐} 있으니 빌려드려요', '혹시 몰라 {짐} 두 개 챙겼어요', '무게 재보니 배낭만 12킬로네요', '가성비 말고 가심비로 갈까요',
    ],
  },
  {
    name: '한마디', talk: 7, delay: 45, own: 0.97, laugh: 0.02, sends: [['emoticon', 0.16]],
    lines: ['ㅇㅇ', 'ㄱㄱ', '콜', '굿', '넵', '통과', '난 통과', '통과!', '감', '못 감', '배고픔', '졸림', '몇 시?', '어디?', '누구?', '좋네', '음', '추움', '더움', '도착'],
  },
]

const COMMON = [
  '날씨 어때요?', '날씨 미쳤다', '비 온다는데?', '우산 챙겨야 하나', '미세먼지 괜찮대', '{때} 날씨 좋대요', '{산} 어때요?', '{산} 저번에 갔잖아', '{산} 가본 사람?', '{산} 경치 끝내준다던데',
  '몇 시에 만나?', '약수터에서 만나요', '버스 놓쳤어 먼저 가', '다음 버스 타고 갈게요', '주차 자리 있나요?', '카풀 자리 하나 남았어요', '저 조금 늦어요 ㅠㅠ', '늦잠 잤다 ㅠㅠ', '알람 다섯 개 껐어', '이제 일어남',
  '도시락 싸갈게요', '도시락 뭐 싸와?', '도시락 내가 두 개 먹을게', '간식은 제가 챙길게요', '오이 챙긴 사람?', '초콜릿 있으면 하나만', '물 두 병은 있어야 해요', '정상에서 먹는 {맛} 최고다', '끝나고 {맛} 어때?', '{맛} 먹으러 가는 거 아니었어?',
  '{맛} 곱빼기 시킨 사람 누구야', '{맛} 얘기하니까 배고프다', '점심 {맛} 먹었어요', '저녁은 {맛}이다', '{몸} 괜찮아요?', '{몸} 아파서 계단 못 내려가', '{몸}에 파스 붙였어요 ㅠㅠ', '파스 냄새 나는 사람 나야', '{짐} 새로 샀어요', '{짐} 빌려주실 분?',
  '{짐} 어디 거예요?', '{짐} 또 샀어?', '정상 찍고 왔어요', '정상석 앞에서 줄 서는 중', '정상 바람 장난 아니다', '정상까지 얼마나 남았어?', '내려오는 길이 더 무서워', '길 잃은 거 아니지?', '아까 그 갈림길에서 왼쪽이야', '표지판이 반대로 서 있어',
  '다람쥐 봤어요!', '고라니 소리 듣고 뛰었다', '야옹이가 도시락 노린다', '약수 한 사발 했더니 살겠다', '단풍 언제 절정이래?', '꽃길이라더니 돌길이네', '회사에서 등산 생각만 함', '회의 중인데 웃음 참는 중', '퇴근하고 싶다', '월요일 싫다 ㅠㅠ',
  '주말만 기다린다', '이번 달 회비 냈어요!', '회비 누가 안 냈어?', '총무님 최고!', '사진 잘 나왔다', '내 표정 왜 저래', '프사 바꿨다', '그 사진 지워줘 ㅠㅠ', '오늘 진짜 고생했어요', '다들 잘 들어갔어요?',
  '집 도착!', '씻고 바로 기절각', '다음 산행 언제야?', '나 이번엔 꼭 간다', '저는 다음에 갈게요 ㅠㅠ', '감기 걸렸어요 ㅠㅠ', '푹 쉬고 와요', '생일 축하해요!!', '케이크 들고 등산하자', '너무 웃기다 진짜',
]

const NOTICE = `[주말등산회 규칙 개정판] 1. "다 왔어요"는 정상이 눈에 보일 때만 말한다. 2. "초보 코스"라는 말은 초보가 판단한다. 3. 김밥 꼬다리는 먼저 본 사람이 임자다. 4. 무릎이 아프면 참지 말고 말한다. 무릎은 소중하다. 5. 막걸리는 하산한 뒤에만 마신다. 식혜라고 우겨도 안 된다. 6. 사진은 열 장까지만 기다려 준다. 7. 지각하면 파전을 산다. 8. 이 글을 끝까지 읽은 사람은 "통과"라고 남긴다.`

const [LEADER, SQUIRREL, , PHOTO, OWL] = [0, 1, 2, 3, 4] as const
/** 1~12월의 활기. 봄가을이 산행철이다 */
const MONTHS = [0.7, 0.6, 1, 1.35, 1.4, 0.95, 0.65, 0.6, 1.15, 1.6, 1.1, 0.8]
const DAY = 86_400_000
const DAYS = 354 // 12월 20일까지
const dayIndex = (month: number, day: number) => (Date.UTC(2026, month - 1, day) - Date.UTC(2026, 0, 1)) / DAY
const BIG_DAY = dayIndex(10, 17) // 단풍 산행
/** 단톡방이 얼어붙은 날들: 설 연휴, 한여름 휴가 */
const QUIET = new Set([dayIndex(2, 15), dayIndex(2, 16), dayIndex(2, 17), dayIndex(2, 18), dayIndex(8, 4), dayIndex(8, 5), dayIndex(8, 20)])

/** mulberry32 */
function prng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** "샘플로 체험하기"용 합성 톡방. 난수 시드가 고정이라 같은 해면 언제나 같은 결과다 */
export function sampleChat(year = 2026): ParsedChat {
  const START = Date.UTC(year, 0, 1)
  const at = (month: number, day: number, hour: number, minute: number) => START + dayIndex(month, day) * DAY + (hour * 60 + minute) * 60_000
  const random = prng(20261220)
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(random() * xs.length)]!
  const between = (a: number, b: number) => a + Math.floor(random() * (b - a + 1))
  const messages: Message[] = []

  const line = (p: Person) => {
    const text = pick(random() < p.own ? p.lines : COMMON)
      .replace('{링크}', () => `https://example.com/${pick(['gear', 'trail', 'food', 'weather'])}/${between(100, 999)}`)
      .replace(/\{(.)\}/g, (_, slot: string) => pick(SLOTS[slot]!))
    return random() < p.laugh && !text.includes('ㅠ') ? `${text} ${'ㅋ'.repeat(between(2, p.laugh > 0.5 ? 14 : 5))}` : text
  }
  const say = (t: number, user: number, big: boolean) => {
    let kind: MessageKind = random() < 0.003 ? 'deleted' : 'text'
    let dice = random()
    for (const [k, chance] of PEOPLE[user]!.sends) if (kind === 'text' && (dice -= chance) < 0) kind = k
    messages.push({ t, user, kind, text: kind === 'text' ? line(PEOPLE[user]!) : '', count: kind === 'photo' ? between(1, big ? 10 : 5) : 1 })
  }

  /** hour시에 시작하는 대화 한 판 */
  const talk = (day: number, hour: number, size: number) => {
    const night = hour < 5
    const weights = PEOPLE.map((p, i) => p.talk * (night ? (i === OWL ? 6 : 0.25) : 1) * (hour < 9 && !night && i === LEADER ? 2 : 1))
    const sum = weights.reduce((a, b) => a + b, 0)
    let t = START + day * DAY + hour * 3_600_000 + between(0, 2400) * 1000
    let last = -1
    for (let i = 0; i < size; i++) {
      let dice = random() * sum
      let user = weights.findIndex((w) => (dice -= w) < 0)
      if (user === last && random() < 0.6) user = (user + between(1, PEOPLE.length - 1)) % PEOPLE.length
      t += Math.ceil(PEOPLE[user]!.delay * (0.4 + random() * 1.4)) * 1000
      say(t, user, day === BIG_DAY)
      last = user
    }
  }

  for (let day = 0; day < DAYS; day++) {
    if (QUIET.has(day)) continue
    const date = new Date(START + day * DAY)
    const weekend = date.getUTCDay() % 6 === 0
    const heat = MONTHS[date.getUTCMonth()]! * (weekend ? 1.6 : date.getUTCDay() === 5 ? 1.3 : 0.8)
    const size = (base: number) => Math.max(2, Math.round(base * heat * (0.5 + random())))
    if (random() < 0.16) talk(day, between(0, 4), size(8))
    if (random() < (weekend ? 0.6 : 0.2)) talk(day, between(5, 8), size(4))
    if (random() < (weekend ? 0.7 : 0.15)) talk(day, between(9, 11), size(5))
    if (random() < 0.35) talk(day, between(12, 13), size(5))
    if (random() < 0.25) talk(day, between(14, 17), size(5))
    if (random() < 0.92) talk(day, between(18, 23), size(9))
    if (day === BIG_DAY) for (const hour of [7, 10, 13, 16, 20]) talk(day, hour, 80)
  }

  const special = (t: number, user: number, text: string) => messages.push({ t, user, kind: 'text', text, count: 1 })
  special(at(3, 7, 21, 30), LEADER, NOTICE)
  special(at(10, 17, 14, 10), PHOTO, '오르막 님 돗자리에 앉은 채로 미끄러지는 거 찍혔어요')
  special(at(10, 17, 14, 11), SQUIRREL, `${'ㅋ'.repeat(58)} 숨 못 쉬겠어`)

  return {
    format: 'mac-csv',
    title: '주말등산회',
    users: PEOPLE.map((p) => p.name),
    messages: messages.toSorted((a, b) => a.t - b.t),
  }
}
