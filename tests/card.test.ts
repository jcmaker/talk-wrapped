import { afterEach, describe, expect, test, vi } from 'vitest'
import { cardModel, cardSummary, fitText, layoutCard, layoutSlide, SAFE, SLIDE, wrapText, type Measure, type Ratio, type Rect } from '../src/card/layout.ts'
import { shareImage } from '../src/card/shareImage.ts'
import type { Member, Report } from '../src/core/types.ts'

const member = (name: string, messages: number): Member => ({
  name, messages, days: 1, laughs: 0, cries: 0, photos: 0, videos: 0, emoticons: 0, links: 0, night: 0, early: 0,
  starts: 0, closes: 0, replySec: null, word: null, award: { id: 'presence', value: messages },
})
/** 메시지 하나뿐인 가장 빈약한 리포트 */
const tiny: Report = {
  title: '', anonymous: false, year: 2025, from: '2025-12-01', to: '2025-12-01',
  totals: { messages: 1, members: 1, days: 1, photos: 0, videos: 0, emoticons: 0, links: 0, laughs: 0, cries: 0 },
  members: [member('나', 1)], peak: { date: '2025-12-01', messages: 1 }, heat: [4], months: [1],
  hours: Array.from({ length: 24 }, (_, i) => Number(i === 9)), weekdays: [1, 0, 0, 0, 0, 0, 0], words: [], longestLaugh: null,
  records: { streak: { from: '2025-12-01', to: '2025-12-01', days: 1 }, silence: null, longest: { member: 0, length: 9, quote: '비밀스러운 원문' } },
  pairs: [],
}
const duo: Report = {
  ...tiny, title: '둘이서', totals: { ...tiny.totals, messages: 4, members: 2, laughs: 5, photos: 2 },
  members: [member('가', 3), member('나', 1)], words: [{ text: '밥', count: 2 }], pairs: [{ a: 0, b: 1, count: 3 }],
}

const inside = (r: Rect, s: Rect) => r.x >= s.x && r.y >= s.y && r.x + r.w <= s.x + s.w + 0.01 && r.y + r.h <= s.y + s.h + 0.01
const overlaps = (a: Rect, b: Rect) => a.x + a.w > b.x + 0.01 && b.x + b.w > a.x + 0.01 && a.y + a.h > b.y + 0.01 && b.y + b.h > a.y + 0.01
const check = (rects: Rect[], safe: Rect) => {
  for (const [i, r] of rects.entries()) {
    expect(r.w > 0 && r.h > 0 && inside(r, safe), `${i}번 상자 ${JSON.stringify(r)}`).toBe(true)
    for (const [j, other] of rects.entries()) if (j > i) expect(overlaps(r, other), `${i}-${j} 겹침`).toBe(false)
  }
}

describe('배치', () => {
  test.each((['9:16', '1:1'] as Ratio[]).flatMap((r) => [5, 6, 7].map((n) => [r, n] as const)))('%s 카드 %i칸은 겹치지 않고 안전 영역 안에 있다', (ratio, count) => {
    const { cells, ...rest } = layoutCard(ratio, count)
    expect(cells).toHaveLength(count)
    // 6px 테두리의 바깥 절반까지 포함해서 안전 영역 안이어야 한다
    for (const c of cells) expect(inside({ x: c.x - 3, y: c.y - 3, w: c.w + 6, h: c.h + 6 }, SAFE[ratio])).toBe(true)
    check([...Object.values(rest), ...cells], SAFE[ratio])
  })

  test('9:16 안전 영역은 위 270, 아래 380, 옆 65를 비운다', () => {
    const s = SAFE['9:16']
    expect([s.x, s.y, 1080 - s.x - s.w, 1920 - s.y - s.h]).toEqual([65, 270, 65, 380])
  })

  test.each([[true, true], [true, false], [false, true], [false, false]])('슬라이드는 가장 긴 글에서도 넘치지 않는다 (숫자 %s, 그림 %s)', (hero, visual) => {
    const at = layoutSlide(SLIDE.titleMaxH, SLIDE.bodyLines * SLIDE.bodyLine, hero, visual)
    check(Object.values(at).filter((r): r is Rect => r !== null), SAFE['9:16'])
    if (at.visual) expect(at.visual.h).toBeGreaterThan(200)
  })
})

describe('카드 내용', () => {
  test('데이터가 거의 없어도 5칸 이상 채우고, 원문은 담지 않는다', () => {
    for (const r of [tiny, duo]) {
      const m = cardModel(r)
      expect(m.cells.length).toBeGreaterThanOrEqual(5)
      expect(m.cells.length).toBeLessThanOrEqual(7)
      expect(JSON.stringify(m) + cardSummary(m)).not.toContain('원문')
    }
  })
  test('1:1이면 단짝 대신 둘의 비율을 넓은 칸에 넣는다', () => {
    const { cells } = cardModel(duo)
    expect(cells[5]?.duo).toEqual({ a: '가', b: '나', share: 0.75 })
    expect(cells.some((c) => c.label.endsWith('단짝'))).toBe(false)
  })
})

const measure: Measure = (t, size) => t.length * size
describe('글자 맞춤', () => {
  test('줄이다가 최소 크기에 닿으면 이모지를 쪼개지 않고 말줄임한다', () => {
    expect(fitText(measure, '김서연', 300, 200, 40)).toEqual({ text: '김서연', size: 100 })
    const f = fitText(measure, '👨‍👩‍👧가족대표님', 400, 100, 40)
    expect(f).toEqual({ text: '👨‍👩‍👧가…', size: 40 })
  })
  test('줄바꿈하고 넘치는 줄은 말줄임한다', () => {
    expect(wrapText(measure, '가나 다라\n마바사아자', 10, 40, 5)).toEqual(['가나', '다라', '마바사아', '자'])
    expect(wrapText(measure, '가나 다라 마바', 10, 30, 2)).toEqual(['가나', '다라…'])
  })
})

const file = new File(['x'], 'card.png', { type: 'image/png' })
const setup = (share: () => Promise<void>, userAgent = '') => {
  const click = vi.fn()
  const spy = vi.fn(share)
  vi.useFakeTimers()
  vi.stubGlobal('navigator', { canShare: () => true, share: spy, userAgent })
  vi.stubGlobal('document', { createElement: () => ({ click, remove: () => {} }), body: { append: () => {} } })
  return { click, spy }
}
describe('공유', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  test('파일만 넘겨 공유한다', async () => {
    const { spy, click } = setup(async () => {})
    expect(await shareImage(file)).toBe('shared')
    expect(spy).toHaveBeenCalledWith({ files: [file] })
    expect(click).not.toHaveBeenCalled()
  })
  test('취소는 조용히 끝나고, 거절되면 다운로드한다', async () => {
    const cancelled = setup(() => Promise.reject(new DOMException('', 'AbortError')))
    expect(await shareImage(file)).toBe('cancelled')
    expect(cancelled.click).not.toHaveBeenCalled()
    const denied = setup(() => Promise.reject(new DOMException('', 'NotAllowedError')))
    expect(await shareImage(file)).toBe('downloaded')
    expect(denied.click).toHaveBeenCalledOnce()
  })
  test('카카오톡 안에서는 다운로드했다고 속이지 않는다', async () => {
    const { click } = setup(() => Promise.reject(new DOMException('', 'NotAllowedError')), 'KAKAOTALK 10')
    await expect(shareImage(file)).rejects.toThrow()
    expect(click).not.toHaveBeenCalled()
  })
})
