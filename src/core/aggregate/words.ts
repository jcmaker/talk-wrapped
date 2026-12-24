import type { Message, WordCount } from '../types.ts'

const list = (s: string) => new Set(s.trim().split(/\s+/))

/** 어디서나 많이 쓰여 톡방의 개성을 말해 주지 못하는 말 */
const STOP = list(`
나는 나도 나만 나를 나의 나한테 나랑 내가 내꺼 내거 내일 너는 너도 너만 너를 너의 너랑 너네 너희 네가 니가 저는 저도 저만 저를 저의 저랑 저희 제가 제꺼
우리 우린 본인 자기 자신 걔가 걔는 걔네 얘가 얘는 얘네 쟤가 쟤는 누가 누구 누군가 다들 모두 여러분 서로 혼자 사람 사람들 애들 분들
이거 이건 이게 이걸 이것 이런 이런거 이렇게 이래 이러면 이러다 이래서 이번 이번에 그거 그건 그게 그걸 그것 그런 그런거 그렇게 그래 그래도 그래서 그러면 그러게 그러니까 그러니깐 그니까 그러고 그러다 그럴 그럼 그럼요 그렇지 그렇죠 그렇네 그치 그쵸 그때
저거 저건 저게 저걸 저것 저런 저렇게 저래 요거 요즘 요새 여기 여긴 거기 거긴 저기 저긴 어디 어딘 어디야 어디서 언제 언제나 언젠가 어떤 어떻게 어떡해 어떡하지 어때 어떰 어째 어쩌지 어쩐지 어쩔 어느 무슨 무엇 뭐야 뭐지 뭐가 뭐든 뭐라 뭐라고 뭐임 뭔가 뭔데 뭔지 뭘로 뭐해 왜케 왜이리 왜냐면 얼마나 얼마 몇시
진짜 진짜로 찐으로 정말 정말로 너무 너무너무 엄청 완전 되게 매우 아주 많이 많은 많아 많네 많고 조금 쪼금 조금만 약간 살짝 거의 가장 제일 훨씬 더욱 별로 전혀 절대 꽤나 워낙 굉장히 상당히
근데 근디 그런데 그리고 그냥 걍 하지만 그러나 또는 혹은 혹시 만약 만일 아무튼 암튼 어쨌든 하여튼 일단 우선 역시 사실 솔직히 물론 아마 아마도 설마 결국 특히 오히려 차라리 게다가 따라서 때문 때문에 덕분 덕분에 대신 대해 대한 위해 위한 통해 따라 관련 정도 경우 이상 이하 이내 이후 이전 부분 상황 느낌 생각 얘기 이야기 문제 방법 종류 하나 하나도 둘다 전부 다른 다른거 똑같이 같이 같은 같은데 같아 같아요 같애 같고 같네 같다 같음 같습니다 거같아 거같은데 것도 것은 것이 거야 거지 거네 거는 거라 거라서 거예요 거에요 건데 건가 건지 걸로 거고
이제 이젠 인제 지금 지금은 아까 방금 오늘 오늘은 오늘도 어제 그제 모레 내년 작년 올해 매일 매번 항상 맨날 자주 가끔 벌써 아직 아직도 다시 계속 먼저 나중 나중에 빨리 천천히 바로 금방 갑자기 드디어 마침 잠깐 잠시 처음 마지막 다음 다음에 동안 사이 순간 시간 아침 점심 저녁 오전 오후 새벽 월요일 화요일 수요일 목요일 금요일 토요일 일요일 하루 이틀 며칠 이번주 다음주 지난주 저번 저번에 이번달 다음달 분명 원래 보통 대충 직접 따로 새로 미리 각자 무조건 당연 당연히 확실히 제대로 열심히 슬슬 점점
아니 아니야 아니면 아니요 아뇨 아닌 아닌데 아닌가 아닐까 아니라 아니고 아님 아냐 안돼 안됨 응응 웅웅 넵넵 네네 예예 네엡 네넵 오케이 오키 오케 오키오키 알겠어 알겠어요 알겠습니다 알았어 알아 알아서 몰라 몰라요 모르겠다 모르겠어 모르겠네 맞아 맞아요 맞지 맞다 맞네 맞음 맞는 맞습니다 감사 감사합니다 감사해요 고마워 고마워요 고맙습니다 미안 미안해 죄송 죄송합니다 죄송해요 안녕 안녕하세요 반가워요 반갑습니다 수고 수고하셨습니다 부탁 부탁해 부탁드려요 부탁드립니다 축하 축하해 축하해요 축하드려요
있는 있다 있어 있어요 있음 있네 있네요 있고 있나 있나요 있으면 있을 있던 있지 있죠 있습니다 있었어 있었는데 없는 없다 없어 없어요 없음 없네 없네요 없고 없나 없으면 없을 없이 없지 없습니다 없었어
하는 하는거 하고 하면 하면서 하지 하지마 하자 하네 하네요 하나요 하는데 하기 하다 하다가 하려고 하려면 하던 하니 하니까 하면은 해서 해도 해야 해야지 해야돼 해야해 해요 해줘 해주세요 해줄게 해볼게 해봐 했다 했어 했어요 했는데 했네 했음 했던 했지 했습니다 합니다 합시다 할게 할게요 할까 할까요 할거야 할듯 할때 할수 한다 한다고 한다는 한번 한거 한데 한테 함께 하는중 하셨어요 하세요 하시는 하신 하겠습니다
되는 되는데 되면 되지 되고 되게 되나 되나요 되네 된다 된다고 된거 되어 돼요 돼서 돼지 됐다 됐어 됐네 됐는데 됩니다 될까 될까요 될듯 될거
가는 가는데 가자 가고 가면 가서 가야 가야지 가야돼 가요 가네 가나 가지 가볼까 간다 간다고 갈게 갈게요 갈까 갈까요 갈래 갈듯 갔다 갔다가 갔어 갔는데 갔네 갔다옴 갑니다 갑시다 오는 오는데 오고 오면 오면은 와서 와요 왔다 왔어 왔어요 왔네 왔는데 온다 온다고 올게 올까 올듯
보는 보고 보면 보자 보니 보니까 봐도 봐야 봐봐 봐요 봤다 봤어 봤어요 봤는데 봤네 본다 볼까 볼게 볼래 보여 보여줘 보이네 보내 보내줘 보낼게 보냈어 먹고 먹는 먹자 먹을 먹을까 먹어 먹었어 먹었다 먹으면 먹으러 먹음 주는 주고 주면 줘요 줬어 줄게 줄까 주세요 받은 받고 받아 받았어 나온 나와 나왔어 나가 나오는 나올 들어 들어가 들어가서 들었어 사고 샀어 샀다 살까 자고 자야 잘자 잤어 타고 타는 쓰는 쓰고 써서 쓰면 만나 만나자 놀자 찾아 말고 말이 말은 말하는 싶다 싶어 싶은 싶은데 싶네 싶음 좋은 좋다 좋아 좋아요 좋네 좋네요 좋지 좋을 좋을듯 좋겠다 좋겠네 좋습니다 싫어 싫다 괜찮아 괜찮은 괜찮네 괜찮아요 괜찮은데 큰일 어려워 쉬운 힘들어 힘들다 재밌다 재밌어 재밌네 재밌겠다 이쁘다 예쁘다 예뻐 귀여워 귀엽다 대박 헐랭 와우 우와 오오 아아 아이고 에이 어머 그닥 이라 이라고 이라는 라고 라는 라서 이면 이랑 인가 인데 인듯 이네 이야 이지 이다 입니다 이에요 예요 에요 인거 였어 였다 이미 요고 요고는 아니에여 아니에요 아니예요 실제 실제로 가능 가능한 미친 에서 으로 까지 부터 보다 만큼 처럼 마다 밖에 조차
이모티콘 사진 동영상 삭제된 메시지 메시지입니다 샵검색 com www http https kr co net
the to of and is in it on for you me my be this that are was not so do ok okay lol yes no
`)

/** 상위 단어로 큼직하게 찍히면 곤란한 말. 앞뒤에 무엇이 붙어도 뺀다 */
const RUDE = /씨발|시발|씨빨|시팔|씨팔|쓰발|병신|븅신|존나|졸라|좆|좃|새끼|쉐끼|쌔끼|지랄|개새|개같|미친놈|미친년|썅|쌍놈|쌍년|걸레|창녀|느금|니애미|니미|닥쳐|꺼져|엿먹|섹스|보지|자지|한남충|김치녀|fuck|shit|bitch|asshole/

/** 이어 주는 어미로 끝나면 이름씨가 아니다 */
const CONNECTIVE = /(는데|은데|인데|는데요|지만|니까|니깐|면서|려고|거든|거든요|잖아|잖아요|더라|더라고|길래|니다|세요|을게|을까|을래|네요|군요|어요|아요|해요)$/

const JOSA = `에서는 에서도 에서만 한테는 한테도 한테서 으로는 으로도 이라고 이라도 이라는 이라서 까지는 까지도 부터는 보다는 이에요 입니다 들이랑 들한테
에게 에는 에도 에서 한테 하고 이랑 으로 까지 부터 처럼 보다 마다 밖에 이나 이야 이네 이다 이지 이요 예요 들이 들은 들을 들도 라고 라도 라서 랑은
은 는 이 가 을 를 에 의 로 랑 도 만 요 과 와 야 나 들`.split(/\s+/).toSorted((a, b) => b.length - a.length)
/** 받침 뒤에만 / 받침 없는 소리 뒤에만 오는 조사 */
const AFTER_FINAL = /^[은이을과으입]/
const AFTER_VOWEL = /^[는가를와랑야예라로나]/

const CALL = new RegExp(`^(이|아|야|님|씨|형|형님|누나|누님|언니|오빠|쌤|선배|선배님|이형|이누나|이언니|이오빠)?(${JOSA.join('|')}|께서|께)?$`)

/** 받침 번호. 0이면 받침 없음, 8이면 ㄹ, 한글이 아니면 -1 */
function finalOf(word: string): number {
  const c = word.charCodeAt(word.length - 1) - 0xac00
  return c >= 0 && c < 11172 ? c % 28 : -1
}

export function nameParts(users: string[]): Set<string> {
  const parts = new Set<string>()
  for (const user of users) {
    for (const p of user.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
      parts.add(p)
      // "김가람"을 "가람아"로 부른다
      if (/^([가-힣]{3}|(남궁|황보|선우|제갈|독고|사공)[가-힣]{2})$/.test(p)) parts.add(p.slice(-2))
    }
    for (const p of user.toLowerCase().match(/\p{L}+/gu) ?? []) parts.add(p) // "가람94" → "가람"
  }
  return parts
}

/** "님"이 붙어도 특정인의 이름이 아닌 말 */
const TITLES = list('선생 손 고객 사장 부모 팀장 대표 과장 부장 차장 실장 이사 회장 교수 원장 교장 반장 조장 소장 관장 감독 작가 기사 의사 변호사 간호사 하느 하나 해 달 스 도련 주인 어머 아버 할머 할아버 어르신')
const HONORED = new RegExp(`^([가-힣a-z0-9]+?)(님|씨)(들)?(${JOSA.join('|')}|께서|께|아|아아)?$`)
/** 호칭으로 몇 번 불려야 이름으로 볼지 */
const MIN_CALLS = 3

/** "가람님"처럼 부른 말에서 앞부분. 호칭이 아니면 null */
function honored(word: string): string | null {
  const [, stem, suffix] = HONORED.exec(word) ?? []
  if (!stem || TITLES.has(stem)) return null
  // 날씨·글씨·아저씨와 헷갈리지 않게 "씨"는 두 글자 이상 이름에만
  return suffix === '님' || (stem.length >= 2 && !['아저', '마음', '아가'].includes(stem)) ? stem : null
}

/** 대화명이 별명이어도 서로 부르는 호칭에서 실명이 드러난다. 그 이름도 단어에서 뺀다 */
function calledNames(vocab: Map<string, number>, seen: number[]): string[] {
  const calls = new Map<string, number>()
  for (const [word, id] of vocab) {
    const stem = honored(word)
    if (stem && stem.length >= 2) calls.set(stem, (calls.get(stem) ?? 0) + seen[id]!)
  }
  // "커피님" 같은 장난 몇 번에 "커피"가 사라지지 않게, 홀로 쓰인 수의 1/5은 넘어야 한다
  return [...calls].filter(([stem, n]) => n >= MIN_CALLS && n * 5 >= (seen[vocab.get(stem) ?? -1] ?? 0)).map(([stem]) => stem)
}

function callsName(word: string, names: Set<string>): boolean {
  for (let end = word.length; end >= 2; end--) if (names.has(word.slice(0, end)) && CALL.test(word.slice(end))) return true
  return false
}

/** 화면에 올려도 되는 단어인지. 집계 결과와 남이 만든 공유 링크가 같은 문을 지난다 */
export function showable(word: string, names: Set<string>): boolean {
  if (!/^(?!\p{N})[\p{L}\p{N}]{2,15}$/u.test(word) || word !== word.toLowerCase()) return false
  // "남았어", "왔네"처럼 쌍시옷 받침 뒤에 붙는 어미. "미쳤다"는 감탄사 노릇을 하므로 남긴다
  const past = finalOf(word.slice(0, -1)) === 20 && /[어네지음고나니던]$/.test(word)
  return !(past || STOP.has(word) || RUDE.test(word) || LAUGH.test(word) || CONNECTIVE.test(word) || honored(word) || callsName(word, names))
}

/** 셀 만한 단어의 원형. 버릴 말이면 null */
function normalize(token: string, seen: Map<string, number>, ids: number[], names: Set<string>): string | null {
  if (honored(token) || callsName(token, names) || STOP.has(token)) return null
  let word = token
  for (const josa of JOSA) {
    const stem = token.slice(0, -josa.length)
    if (stem.length < 2 || !token.endsWith(josa)) continue
    const final = finalOf(stem)
    if (final === 0 && AFTER_FINAL.test(josa)) continue
    if (final > 0 && AFTER_VOWEL.test(josa) && !(final === 8 && josa === '로')) continue
    // 떼어낸 말이 홀로도 쓰였을 때만 뗀다. 훨씬 드물면(고양 1번, 고양이 20번) 다른 말로 본다
    const alone = ids[seen.get(stem) ?? -1] ?? 0
    if (STOP.has(stem) || alone * 10 >= ids[seen.get(token)!]!) {
      word = stem
      break
    }
  }
  return !RUDE.test(token) && showable(word, names) ? word : null
}

const WORD = /[\p{L}\p{N}]+/gu
const LAUGH = /^(([하호히헤후흐키크흑엉])\2+|(.)\3{2,})$/u
/** 이보다 긴 글이 토씨 하나 안 틀리고 되풀이되면 붙여넣기로 보고 처음 한 번만 센다 */
const PASTE = 30
const MIN_SIGNATURE = 3
/** 사전분포의 무게(단어 수). 한두 번의 우연을 눌러 준다 */
const PRIOR = 10
/** 남보다 두 배는 자주 써야 "유독"이다 */
const MIN_ODDS = Math.log(2)

/** 부른 이름으로 볼 최대 길이 */
const MAX_MENTION = 60
/** "@이름"을 지운다. 이름에 빈칸이 있을 수 있어 아는 이름을 긴 것부터 맞춰 보고, 모르면 빈칸 앞까지 지운다 */
function dropMentions(text: string, names: Set<string>, lengths: number[]): string {
  let out = ''
  let from = 0
  for (let at = text.indexOf('@'); at >= 0; at = text.indexOf('@', from)) {
    out += `${text.slice(from, at)} `
    from = at + 1
    const known = lengths.find((n) => names.has(text.slice(at + 1, at + 1 + n)))
    if (known) from += known
    else while (from < text.length && !/[\s@]/.test(text[from]!)) from++
  }
  return out + text.slice(from)
}

export function analyzeWords(msgs: Message[], users: string[], tick: () => void): { words: WordCount[]; signatures: Map<number, WordCount> } {
  const mentions = new Set(users.filter((u) => u && u.length <= MAX_MENTION))
  const lengths = [...new Set([...mentions].map((u) => u.length))].toSorted((a, b) => b - a)
  const pasted = new Set<string>()
  const vocab = new Map<string, number>()
  const seen: number[] = [] // 어절 번호 → 등장 수
  const texts: { user: number; ids: number[] }[] = []

  for (const m of msgs) {
    tick()
    if (m.kind !== 'text') continue
    let text = m.text
    if (text.length >= PASTE) {
      if (pasted.has(text)) continue
      pasted.add(text)
    }
    text = text.replace(/(https?:\/\/|www\.)\S+/gi, ' ')
    text = dropMentions(text, mentions, lengths)
    const ids: number[] = []
    for (const [w] of text.toLowerCase().replace(/[ㄱ-ㅣ]+/g, ' ').matchAll(WORD)) {
      if (w.length < 2 || w.length > 15 || /^\p{N}/u.test(w) || LAUGH.test(w)) continue
      let id = vocab.get(w)
      if (id === undefined) vocab.set(w, (id = vocab.size))
      seen[id] = (seen[id] ?? 0) + 1
      ids.push(id)
    }
    if (ids.length) texts.push({ user: m.user, ids })
  }

  const names = nameParts([...users, ...calledNames(vocab, seen)])
  const bases = [...vocab.keys()].map((w) => normalize(w, vocab, seen, names))

  const total = new Map<string, number>()
  const byUser = new Map<number, Map<string, number>>()
  for (const { user, ids } of texts) {
    let mine = byUser.get(user)
    if (!mine) byUser.set(user, (mine = new Map()))
    for (const word of new Set(ids.map((id) => bases[id]))) {
      if (!word) continue
      total.set(word, (total.get(word) ?? 0) + 1)
      mine.set(word, (mine.get(word) ?? 0) + 1)
    }
  }
  const words = [...total]
    .toSorted((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, 10)
    .map(([text, count]) => ({ text, count }))
  return { words, signatures: signatures(byUser, total) }
}

/**
 * 디리클레 사전을 둔 log-odds로 "나 대 나머지"를 비교하고, 쓴 횟수를 곱해 줄 세운다.
 * (분산으로 나누는 z점수는 남이 한 번도 안 쓴 진짜 말버릇을 오히려 깎아서 쓰지 않는다.)
 */
function signatures(byUser: Map<number, Map<string, number>>, total: Map<string, number>): Map<number, WordCount> {
  let all = 0
  for (const n of total.values()) all += n
  const found: { user: number; text: string; count: number; score: number }[] = []
  for (const [user, mine] of byUser) {
    let size = 0
    for (const n of mine.values()) size += n
    if (size === all) continue // 비교할 다른 사람이 없다
    for (const [text, count] of mine) {
      if (count < MIN_SIGNATURE) continue
      const sum = total.get(text)!
      const prior = (PRIOR * sum) / all
      const a = count + prior
      const b = sum - count + prior
      const odds = Math.log(a / (size + PRIOR - a + 1)) - Math.log(b / (all - size + PRIOR - b + 1))
      if (odds >= MIN_ODDS) found.push({ user, text, count, score: count * odds })
    }
  }
  found.sort((x, y) => y.score - x.score || y.count - x.count || (x.text < y.text ? -1 : x.text > y.text ? 1 : x.user - y.user))
  const result = new Map<number, WordCount>()
  const taken = new Set<string>()
  for (const { user, text, count } of found) {
    if (result.has(user) || taken.has(text)) continue
    result.set(user, { text, count })
    taken.add(text)
  }
  return result
}
