import { AWARDS, formatDuration } from '../core/awards.ts'
import { yearWord, type DateStr, type Member, type Report, type Slide, type ToneId, type Visual } from '../core/types.ts'

type Row = Extract<Visual, { type: 'roles' }>['rows'][number]
type Draft = Omit<Slide, 'tone'> & { tones: [ToneId, ToneId] }

const AWARDS_PER_PAGE = 8
const MAX_AWARD_PAGES = 3
/** 순위 행. 이보다 많으면 상위 6명 + "외 N명" */
const MAX_ROWS = 7

const n = (v: number) => v.toLocaleString('ko-KR')
const clip = (s: string, max: number) => ([...s].length > max ? `${[...s].slice(0, max).join('')}…` : s)

/** 마지막 소리에 받침이 있는지. 소리를 알 수 없는 글자(한자·이모지 등)면 null */
function hasFinal(word: string): boolean | null {
  const last = word.match(/[\p{L}\p{N}](?=[^\p{L}\p{N}]*$)/u)?.[0]
  if (!last) return null
  const code = last.charCodeAt(0)
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 > 0
  if (/[ㄱ-ㅎ]/.test(last)) return true // 자음 이름은 모두 받침으로 끝난다(키읔, 히읗)
  if (/[ㅏ-ㅣ]/.test(last)) return false
  if (/\d/.test(last)) return '013678'.includes(last)
  if (!/[a-z]/i.test(last)) return null
  const latin = word.match(/[a-z]+(?=[^\p{L}\p{N}]*$)/iu)![0]
  return latin.length === 1 ? /[lmnr]/i.test(latin) : /([lmn]|ng|ck)$/i.test(latin)
}

/** 받침에 맞는 조사를 붙인다. pair는 "받침 있을 때/없을 때"("이/가"). 소리를 모르면 "님"을 끼운다 */
export function josa(word: string, pair: string): string {
  const [closed, open] = pair.split('/') as [string, string]
  const final = hasFinal(word)
  return final === null ? `${word}님${closed}` : word + (final ? closed : open)
}

const utc = (d: DateStr) => new Date(`${d}T00:00:00Z`)
const WEEKDAYS = '월화수목금토일'
const weekday = (d: DateStr) => `${'일월화수목금토'[utc(d).getUTCDay()]}요일`
const indexOfMax = (a: number[]) => a.indexOf(Math.max(...a))

function hourName(h: number): string {
  if (h === 0) return '자정'
  if (h === 12) return '낮 12시'
  const part = h < 5 ? '새벽' : h < 9 ? '아침' : h < 12 ? '오전' : h < 18 ? '오후' : h < 21 ? '저녁' : '밤'
  return `${part} ${h % 12}시`
}

/** key가 가장 큰 사람. 모두 0이면 null */
function top(members: Member[], key: (m: Member) => number): Member | null {
  const best = members.reduce((a, b) => (key(b) > key(a) ? b : a))
  return key(best) > 0 ? best : null
}

/** 그 사람의 말버릇을 따옴표로. word가 있는 사람만 넘긴다 */
const quote = (m: Member) => `“${clip(m.word!.text, 12)}”`

/** 리포트를 슬라이드로 번역한다. 데이터가 부족한 장은 넣지 않는다 */
export function buildDeck(report: Report): Slide[] {
  const { members, totals, records, words, year } = report
  const size = members.length === 1 ? 'solo' : totals.members === 2 ? 'duo' : 'group'
  const [first, second] = members as [Member, Member | undefined]
  const span = yearWord(year)
  const day = (d: DateStr) => `${year ? '' : `${utc(d).getUTCFullYear()}년 `}${utc(d).getUTCMonth() + 1}월 ${utc(d).getUTCDate()}일`
  const range = (r: { from: DateStr; to: DateStr }) => (r.from === r.to ? day(r.from) : `${day(r.from)} – ${day(r.to)}`)

  function opening(): Draft {
    const room = report.anonymous || !report.title ? '우리 톡방' : clip(report.title, 18)
    const whose =
      size === 'solo' ? '혼자 채운' : size === 'duo' && !report.anonymous ? `${josa(first.name, '과/와')} ${second!.name}의` : `${room}의`
    return {
      id: 'opening',
      tones: ['blue', 'pink'],
      kicker: year ? `${year}년 결산` : '전체 기간 결산',
      title: `${whose}\n${year ? `${year}년을` : '지난 시간을'}\n정산합니다`,
      hero: { value: totals.messages, unit: '마디' },
      body: totals.days > 1 ? `말이 오간 날마다 평균 ${n(Math.max(1, Math.round(totals.messages / totals.days)))}마디씩 쌓였습니다.` : '하루 만에 쌓인 말입니다.',
      visual: {
        type: 'roles',
        rows: [
          { role: '기간', name: range(report), detail: '' },
          { role: '말한 사람', name: `${n(totals.members)}명`, detail: '' },
          { role: '대화한 날', name: `${n(totals.days)}일`, detail: '' },
        ],
      },
    }
  }

  function chatter(): Draft | null {
    if (!second) return null
    const pct = (v: number) => Math.round((v / totals.messages) * 100)
    const share = pct(first.messages)
    const shown = totals.members > MAX_ROWS ? members.slice(0, MAX_ROWS - 1) : members
    const rest = totals.members - shown.length
    const restMessages = Math.max(0, totals.messages - shown.reduce((s, m) => s + m.messages, 0))
    const row = (label: string, value: number) => ({ label, value, display: `${n(value)}개 · ${pct(value)}%` })
    const rows = shown.map((m) => row(m.name, m.messages))
    if (rest > 0) rows.push(row(`외 ${n(rest)}명`, restMessages))
    const gap = first.messages - second.messages

    let title: string
    if (size === 'duo') {
      if (share <= 53) title = `${share} 대 ${100 - share},\n${gap ? '거의' : '정확히'} 반반입니다`
      else if (share <= 65) title = `${josa(first.name, '이/가')}\n조금 더 말하고\n${josa(second.name, '이/가')} 받았습니다`
      else title = `${josa(first.name, '은/는')} 말하고\n${josa(second.name, '은/는')}\n들어 줬습니다`
    } else if (share * totals.members < 130) title = `${n(totals.members)}명이 놀랄 만큼\n고르게 말했습니다`
    else if (share >= 50) title = `이 방의 절반 이상은\n${first.name}의\n말이었습니다`
    else if (share >= 10) title = `이 방의 ${share}%는\n${first.name}의\n말이었습니다`
    else title = `${n(totals.members)}명 가운데\n${josa(first.name, '이/가')}\n제일 부지런했습니다`

    let body: string
    if (gap === 0) body = '메시지 수가 똑같습니다. 다시 세어 봐도 같습니다.'
    else if (size === 'duo') body = `차이는 메시지 ${n(gap)}개입니다.`
    else if (totals.members > 5) body = `상위 세 사람이 전체의 ${pct(members.slice(0, 3).reduce((s, m) => s + m.messages, 0))}%를 채웠습니다.`
    else body = `2위 ${josa(second.name, '과/와')}의 차이는 ${n(gap)}개입니다.`
    return { id: 'chatter', tones: ['pink', 'mint'], kicker: size === 'duo' ? '둘의 균형' : `${span}의 수다왕`, title, hero: null, body, visual: { type: 'bars', rows } }
  }

  function peak(): Draft | null {
    if (totals.days < 3) return null
    const { date, messages } = report.peak
    const average = totals.messages / totals.days
    const times = Math.floor(messages / average)
    let visual: Visual
    if (report.heat.length) visual = { type: 'calendar', from: report.from, heat: report.heat, peak: date }
    else {
      const y0 = utc(report.from).getUTCFullYear()
      const m0 = utc(report.from).getUTCMonth()
      const at = (utc(date).getUTCFullYear() - y0) * 12 + utc(date).getUTCMonth() - m0
      let bars = report.months.map((value, i) => ({ label: `${y0 + Math.floor((m0 + i) / 12)}.${((m0 + i) % 12) + 1}`, value }))
      let highlight = at
      if (bars.length > 36) {
        // 3년이 넘으면 월 막대는 읽히지 않는다. 연도로 묶는다
        const years = new Map<string, number>()
        for (const b of bars) years.set(b.label.slice(0, 4), (years.get(b.label.slice(0, 4)) ?? 0) + b.value)
        bars = [...years].map(([label, value]) => ({ label, value }))
        highlight = utc(date).getUTCFullYear() - y0
      }
      visual = { type: 'columns', bars, highlight }
    }
    return {
      id: 'peak',
      tones: ['red', 'blue'],
      kicker: '가장 불탄 날',
      title: times >= 3 ? `${day(date)},\n평소의 ${n(times)}배로\n불탔습니다` : `${day(date)}에\n제일 할 말이\n많았습니다`,
      hero: { value: messages, unit: '개' },
      body: `${weekday(date)}이었습니다. 다른 날은 평균 ${n(Math.max(1, Math.round((totals.messages - messages) / (totals.days - 1))))}개였습니다.`,
      visual,
    }
  }

  function clock(): Draft | null {
    if (totals.messages < 10) return null
    const h = indexOfMax(report.hours)
    const at = hourName(h)
    const night = h < 5 || h >= 21
    let title: string
    if (h < 5) title = `${at}에도\n불이 켜져\n있었습니다`
    else if (size === 'solo') title = `${at}에\n가장 할 말이\n많았습니다`
    else if (h < 9) title = `${at}부터\n이미\n떠들썩했습니다`
    else if (h === 12) title = '점심시간이\n제일\n시끄러웠습니다'
    else if (h < 18) title = `${at},\n제일 바쁜\n시간이었습니다`
    else if (size === 'duo') title = `${josa(at, '은/는')}\n둘의 시간이었습니다`
    else if (h < 21) title = `${at}만 되면\n다들\n모였습니다`
    else title = `${josa(at, '이/가')}\n제일 뜨겁습니다`

    const parts = totals.days < 7 ? [] : [`요일로는 ${WEEKDAYS[indexOfMax(report.weekdays)]}요일이 제일 붐볐습니다.`]
    const owl = top(members, (m) => m.night)
    const early = top(members, (m) => m.early)
    if (size !== 'solo') {
      const owlText = owl && `새벽은 ${josa(owl.name, '이/가')}`
      const earlyText = early && `아침은 ${josa(early.name, '이/가')}`
      if (owl && owl === early) parts.push(`새벽도 아침도 ${josa(owl.name, '이/가')} 지켰습니다.`)
      else if (owlText && earlyText) parts.push(`${owlText} 지키고, ${earlyText} 열었습니다.`)
      else if (owlText) parts.push(`${owlText} 지켰습니다.`)
      else if (earlyText) parts.push(`${earlyText} 열었습니다.`)
    }
    return { id: 'clock', tones: night ? ['night', 'blue'] : ['mint', 'lilac'], kicker: '말이 모이는 시간', title, hero: null, body: parts.join(' '), visual: { type: 'clock', hours: report.hours, weekdays: report.weekdays } }
  }

  function wordsOfYear(): Draft | null {
    if (words.length < 3) return null
    const [a, b] = words as [Report['words'][number], Report['words'][number]]
    const word = `“${clip(a.text, 12)}”`
    const perDay = a.count / totals.days
    const gap = a.count - b.count
    const pace = perDay >= 1.5 ? `대화한 날마다 ${n(Math.round(perDay))}번꼴로 나왔습니다.` : perDay >= 0.7 ? '대화한 날마다 한 번꼴로 나왔습니다.' : `대화한 날 기준 ${n(Math.round(1 / perDay))}일에 한 번꼴입니다.`
    return {
      id: 'words',
      tones: ['lilac', 'mint'],
      kicker: `${span}의 단어`,
      title: a.count >= b.count * 2 ? `입만 열면\n${josa(word, '이었습니다/였습니다')}` : `${span}의 단어는\n${word}`,
      hero: { value: a.count, unit: '번' },
      body: `${pace} ${gap ? `2위 “${clip(b.text, 12)}”보다 ${n(gap)}번 많습니다.` : `“${clip(b.text, 12)}”도 똑같은 횟수로 나왔습니다.`}`,
      visual: { type: 'words', words },
    }
  }

  function signature(): Draft | null {
    const who = members.filter((m) => m.word).toSorted((a, b) => b.word!.count - a.word!.count)
    if (size === 'solo' || !who.length) return null
    const [a, b] = who as [Member, Member | undefined]
    return {
      id: 'signature',
      tones: ['blue', 'red'],
      kicker: '이름 가려도 아는 말투',
      title: size === 'duo' && b ? `${quote(a)}의 ${a.name},\n${quote(b)}의 ${b.name}` : `${quote(a)} 하면\n${a.name}입니다`,
      hero: null,
      body: '유독 자주 쓴 말을 하나씩 골랐습니다.',
      visual: { type: 'roles', rows: who.slice(0, 6).map((m) => ({ role: quote(m), name: m.name, detail: `${n(m.word!.count)}번` })) },
    }
  }

  function laugh(): Draft | null {
    if (!totals.laughs) return null
    const metres = totals.laughs * 0.004 // ㅋ 한 글자를 4mm로 친다
    let title = `${n(totals.laughs)}번 웃고\n넘어갔습니다`
    if (metres >= 555) title = '웃음을 쌓으면\n롯데월드타워보다\n높습니다'
    else if (metres >= 237) title = '웃음을 쌓으면\n남산타워보다\n높습니다'
    else if (metres >= 8.4) title = `웃음을 쌓으면\n아파트 ${n(Math.floor(metres / 2.8))}층\n높이입니다`
    const king = size !== 'solo' && top(members, (m) => m.laughs)
    const crier = size !== 'solo' && top(members, (m) => m.cries)
    const long = report.longestLaugh
    const parts = metres >= 8.4 ? [`ㅋ 하나를 4mm로 치면 ${n(Math.round(metres))}m.`] : []
    if (king) parts.push(`제일 많이 웃은 사람은 ${king.name}${long ? `, 가장 긴 웃음은 ${members[long.member]!.name}의 ${n(long.length)}연타` : ''}입니다.`)
    if (crier) parts.push(`눈물은 ${josa(crier.name, '이/가')} ${n(crier.cries)}방울로 제일 많았습니다.`)
    return { id: 'laugh', tones: ['pink', 'mint'], kicker: '웃음 지수', title, hero: { value: totals.laughs, unit: '번' }, body: parts.join(' '), visual: long ? { type: 'laugh', length: long.length } : { type: 'none' } }
  }

  function media(): Draft | null {
    const kinds = [
      { name: '사진', key: 'photos', unit: '장' },
      { name: '동영상', key: 'videos', unit: '편' },
      { name: '이모티콘', key: 'emoticons', unit: '개' },
      { name: '링크', key: 'links', unit: '개' },
    ] as const
    const used = kinds.filter((k) => totals[k.key] > 0)
    const sum = used.reduce((s, k) => s + totals[k.key], 0)
    if (sum < 3) return null
    const lead = used.reduce((a, b) => (totals[b.key] > totals[a.key] ? b : a))
    const count = totals[lead.key]
    let title = `${lead.name} ${n(count)}${josa(lead.unit, '이/가')}\n오갔습니다`
    if (lead.key === 'photos' && count >= 200) title = `사진만 모아도\n앨범 ${n(Math.floor(count / 100))}권\n분량입니다`
    else if (lead.key === 'emoticons' && count >= totals.messages * 0.15) title = '말보다\n이모티콘이\n빨랐습니다'
    else if (lead.key === 'links' && count >= 30) title = '읽을거리가\n끊이지\n않았습니다'
    const rows = used.map((k): Row => {
      const best = size !== 'solo' && top(members, (m) => m[k.key])
      if (!best) return { role: k.name, name: `${n(totals[k.key])}${k.unit}`, detail: '' }
      return { role: size === 'duo' ? `${k.name} 담당` : `${k.name}왕`, name: best.name, detail: `${n(best[k.key])}${k.unit}` }
    })
    const note = lead.key === 'photos' && count >= 200 ? ' 앨범 한 권은 100장으로 쳤습니다.' : ''
    return { id: 'media', tones: ['mint', 'lilac'], kicker: '글자 말고 오간 것', title, hero: { value: sum, unit: '개' }, body: `${josa(used.map((k) => k.name).join('·'), '을/를')} ${used.length > 1 ? '모두 더한' : '센'} 수입니다.${note}`, visual: { type: 'roles', rows } }
  }

  function dynamics(): Draft | null {
    if (!second) return null
    const starter = top(members, (m) => m.starts)
    const closer = top(members, (m) => m.closes)
    const fast = members.filter((m) => m.replySec !== null)
    const replier = fast.length > 1 ? fast.reduce((a, b) => (b.replySec! < a.replySec! ? b : a)) : null
    const duo = size === 'duo'
    const rows: Row[] = []
    if (starter) rows.push({ role: duo ? '먼저 말 걸기' : '선톡왕', name: starter.name, detail: `${n(starter.starts)}번` })
    if (replier) rows.push({ role: duo ? '빠른 답장' : '칼답왕', name: replier.name, detail: `보통 ${formatDuration(replier.replySec!)}` })
    if (closer) rows.push({ role: duo ? '마지막 한마디' : '막타왕', name: closer.name, detail: `${n(closer.closes)}번` })
    if (rows.length < 2) return null

    const starts = members.reduce((s, m) => s + m.starts, 0)
    let title: string
    if (!starter) title = `${replier!.name}의 답장은\n보통 ${formatDuration(replier!.replySec!)}\n만에 옵니다`
    else if (duo) title = starter.starts / starts <= 0.55 ? '먼저 말 건 횟수도\n거의 같았습니다' : `먼저 말을 거는 건\n주로 ${josa(starter.name, '이었습니다/였습니다')}`
    else if (starter.starts / starts >= 0.5) title = `침묵을 깨는 건\n대개 ${josa(starter.name, '이었습니다/였습니다')}`
    else title = `조용해지면\n${josa(starter.name, '이/가')}\n나섰습니다`
    const body = starter ? `끊겼던 대화가 다시 시작된 ${n(starts)}번을 셌습니다.` : '답장 시간은 중간값입니다.'
    return { id: 'dynamics', tones: ['red', 'blue'], kicker: duo ? '주고받기' : '대화의 시작과 끝', title, hero: null, body, visual: { type: 'roles', rows } }
  }

  function recordsSlide(): Draft | null {
    const { streak, silence } = records
    const quiet = silence && silence.hours >= 24 ? silence : null
    const steady = streak.days >= 3
    if (!steady && !quiet) return null
    const rows: Row[] = []
    if (steady) rows.push({ role: '최장 연속', name: range(streak), detail: `${n(streak.days)}일` })
    const quietAmount = quiet && (quiet.hours >= 48 ? { value: Math.round(quiet.hours / 24), unit: '일' } : { value: Math.round(quiet.hours), unit: '시간' })
    if (quiet) rows.push({ role: '가장 긴 침묵', name: range(quiet), detail: `${n(quietAmount!.value)}${quietAmount!.unit}` })
    const wholeTime = streak.days === totals.days && streak.from === report.from && streak.to === report.to
    if (steady) {
      let title = '며칠을 내리\n말을 이었습니다'
      if (wholeTime) title = '하루도\n거르지\n않았습니다'
      else if (streak.days >= 30) title = '하루도 안 쉬고\n말을 이었습니다'
      const body = quietAmount ? `가장 길게 조용했던 건 ${n(quietAmount.value)}${quietAmount.unit}. 그래도 다시 이어졌습니다.` : '하루를 넘긴 침묵은 한 번도 없었습니다.'
      return { id: 'records', tones: ['lilac', 'blue'], kicker: '연속 기록', title, hero: { value: streak.days, unit: '일' }, body, visual: { type: 'roles', rows } }
    }
    return { id: 'records', tones: ['night', 'lilac'], kicker: '가장 긴 침묵', title: '한참 쉬고도\n다시 이어졌습니다', hero: quietAmount, body: `${range(quiet!)} 사이에는 아무 말도 없었습니다.`, visual: { type: 'roles', rows } }
  }

  function longest(): Draft | null {
    const l = records.longest
    if (!l || l.length < 50) return null
    const sheets = Math.floor(l.length / 200)
    const who = size === 'solo' ? '' : `${josa(members[l.member]!.name, '이/가')}\n`
    return {
      id: 'longest',
      tones: ['mint', 'pink'],
      kicker: '가장 긴 메시지',
      title: sheets >= 2 ? `${who}원고지 ${n(sheets)}장을\n한 번에 보냈습니다` : `${who}한 번에\n${n(l.length)}자를 썼습니다`,
      hero: { value: l.length, unit: '자' },
      body: sheets >= 2 ? '200자 원고지로 셌습니다.' : '여기서 가장 긴 메시지입니다.',
      visual: l.quote ? { type: 'quote', text: clip(l.quote, 120) } : { type: 'none' },
    }
  }

  function chemistry(): Draft | null {
    const [best, ...others] = report.pairs
    if (size !== 'group' || !best) return null
    return {
      id: 'chemistry',
      tones: ['red', 'blue'],
      kicker: '단짝 조합',
      title: '서로의 말을\n제일 잘 받았습니다',
      hero: { value: best.count, unit: '번' },
      body: others.length ? `그다음은 ${others.map((p) => `${josa(members[p.a]!.name, '과/와')} ${members[p.b]!.name}(${n(p.count)}번)`).join(', ')} 순입니다.` : '바로 이어서 답한 횟수를 셌습니다.',
      visual: { type: 'pair', a: members[best.a]!.name, b: members[best.b]!.name, count: best.count },
    }
  }

  function awards(): Draft[] {
    const listed = members.slice(0, AWARDS_PER_PAGE * MAX_AWARD_PAGES)
    const pages = Math.ceil(listed.length / AWARDS_PER_PAGE)
    const per = Math.ceil(listed.length / pages)
    const more = totals.members - listed.length
    return Array.from({ length: pages }, (_, p) => {
      const last = p === pages - 1
      let title = '빈손으로 가는\n사람은 없습니다'
      if (size === 'solo') title = '경쟁자 없는\n단독 수상입니다'
      else if (size === 'duo') title = '둘 다\n상 받아 가세요'
      else if (p > 0) title = last ? '여기까지,\n모두 받으셨나요' : `아직 ${n(totals.members - p * per)}명\n남았습니다`
      if (last && more > 0) title = `나머지 ${n(more)}명은\n지면 밖에서\n박수를 받습니다`
      return {
        id: 'awards',
        tones: p % 2 ? ['lilac', 'mint'] : ['blue', 'pink'],
        kicker: `칭호 수여식${pages > 1 ? ` ${p + 1}/${pages}` : ''}`,
        title,
        hero: null,
        body: '',
        visual: {
          type: 'awards',
          rows: listed.slice(p * per, (p + 1) * per).map(({ name, award }) => ({ name, title: AWARDS[award.id].title, reason: AWARDS[award.id].reason(award.value) })),
          more: last ? more : 0,
        },
      }
    })
  }

  const drafts = [opening(), chatter(), peak(), clock(), wordsOfYear(), signature(), laugh(), media(), dynamics(), recordsSlide(), longest(), chemistry(), ...awards()].filter((d) => d !== null)
  const chapters = [...new Set(drafts.map((d) => d.id))]
  const deck: Slide[] = []
  for (const { tones, ...d } of drafts) {
    const tone = tones[0] === deck.at(-1)?.tone ? tones[1] : tones[0]
    deck.push({ ...d, tone, kicker: d.id === 'opening' ? d.kicker : `제${chapters.indexOf(d.id)}장 · ${d.kicker}` })
  }
  return deck
}
