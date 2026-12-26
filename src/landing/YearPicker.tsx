import { FEW_MESSAGES, type ChatInfo, type NoteId } from '../core/types.ts'
import { active } from '../season.ts'
import { Falling, Scene } from '../ui/Seasonal.tsx'
import { toneStyle } from '../ui/tones.ts'

export interface YearPickerProps {
  info: ChatInfo
  /** 먼저 권하는 해. null이면 전체 기간 */
  focus: number | null
  onPick: (year: number | null) => void
  onBack: () => void
}

const NOTES: Record<NoteId, (n: string) => string> = {
  skipped: (n) => `손상된 ${n}줄을 읽지 못해 빼고 셌어요. 메신저에서 다시 내보내면 온전히 나와요.`,
  names: (n) => `이름에 콜론(:)이 든 것 같은 메시지가 ${n}개 있어요. 이름과 내용을 짐작해서 나눴으니 사람 수가 다를 수 있어요.`,
  dates: (n) => `붙여넣은 대화인지 헷갈리는 날짜나 줄이 ${n}개 있어요. 그 부분의 날짜와 개수가 다를 수 있어요.`,
  repeats: (n) => `나뉜 파일이 맞닿은 자리에 같은 메시지가 ${n}개 있어요. 겹친 것인지 알 수 없어 모두 셌어요.`,
}
const count = (n: number) => `${n.toLocaleString('ko-KR')}개`

export function YearPicker({ info, focus, onPick, onBack }: YearPickerProps) {
  const main = focus === null || info.years.some((y) => y.year === focus) ? focus : info.years[0]?.year

  const notes = Object.entries(info.notes) as [NoteId, number][]

  return (
    <main style={toneStyle(active === 'usual' ? 'mint' : 'blue')} className="flex min-h-svh flex-col bg-bg px-5 py-6 text-fg lg:grid lg:grid-cols-[5fr_7fr] lg:gap-16 lg:p-12">
      <div className="lg:col-start-1 lg:row-start-1">
        <button type="button" onClick={onBack} className="min-h-12 font-bold underline underline-offset-4">
          처음으로
        </button>
        <h1 className="mt-4 font-display text-[17vw] leading-[0.95] lg:text-[8vw]">
          어느 해를
          <br />
          결산할까요
        </h1>
        {info.title && <p className="mt-4 text-lg font-bold">{info.title}</p>}
        {notes.length > 0 && (
          <section aria-labelledby="notes" className="mt-5 border-3 border-fg p-4">
            <h2 id="notes" className="text-lg font-bold">숫자가 정확하지 않을 수 있어요</h2>
            <ul className="mt-2 space-y-2">
              {notes.map(([id, n]) => (
                <li key={id}>{NOTES[id](n.toLocaleString('ko-KR'))}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <ul className="mt-6 lg:col-start-2 lg:row-start-1 lg:mt-0 lg:self-end">
        {info.years.map(({ year, count: n }) => (
          <li key={year} className={year === main ? '' : 'border-b-2 border-dotted border-fg'}>
            <button
              type="button"
              onClick={() => onPick(year)}
              className={`min-h-14 w-full py-2 text-left ${year === main ? 'bg-accent px-4 text-on-accent' : ''}`}
            >
              <span className="flex items-baseline gap-2">
                <span className={`font-display leading-none whitespace-nowrap ${year === main ? 'text-[17vw] lg:text-[11vw]' : 'text-3xl'}`}>{year}</span>
                <span aria-hidden="true" className="ledger-leader" />
                <span className="text-lg font-bold whitespace-nowrap tabular-nums">{count(n)}</span>
              </span>
              {n < FEW_MESSAGES && <span className="block text-sm">메시지가 적어서 장부가 얇아요. 전체 기간을 권합니다.</span>}
            </button>
          </li>
        ))}
        <li className="ledger-total">
          <button type="button" onClick={() => onPick(null)} className={`flex min-h-16 w-full items-baseline gap-2 py-4 text-left ${main === null ? 'bg-accent px-4 text-on-accent' : ''}`}>
            <span className={`font-sans leading-none font-extrabold whitespace-nowrap ${main === null ? 'text-[11vw] lg:text-[6vw]' : 'text-2xl'}`}>전체 기간</span>
            <span aria-hidden="true" className="ledger-leader" />
            <span className="text-lg font-bold whitespace-nowrap tabular-nums">{count(info.total)}</span>
          </button>
        </li>
      </ul>
      {active !== 'usual' && (
        // 휴대폰에서는 목록 아래 남는 자리, PC에서는 제목 아래 빈자리. 알릴 말이 있으면 PC에서는 비운다
        <div className={`relative isolate -mx-5 mt-auto -mb-6 pt-8 lg:col-start-1 lg:row-start-1 lg:mx-0 lg:-mb-12 lg:-ml-12 lg:mt-0 lg:self-end ${notes.length ? 'lg:hidden' : ''}`}>
          <Falling season={active} className="inset-0" />
          <Scene fit="xMidYMax meet" className="block h-[34svh] w-full lg:h-[42svh]" />
        </div>
      )}
    </main>
  )
}
