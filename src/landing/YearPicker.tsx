import { FEW_MESSAGES, THIS_YEAR, type ChatInfo } from '../core/types.ts'
import { toneStyle } from '../ui/tones.ts'

export interface YearPickerProps {
  info: ChatInfo
  onPick: (year: number | null) => void
  onBack: () => void
}

const count = (n: number) => `${n.toLocaleString('ko-KR')}개`

export function YearPicker({ info, onPick, onBack }: YearPickerProps) {
  const main = info.years.some((y) => y.year === THIS_YEAR) ? THIS_YEAR : info.years[0]?.year

  return (
    <main style={toneStyle('mint')} className="flex min-h-svh flex-col bg-bg px-5 py-6 text-fg lg:grid lg:grid-cols-[5fr_7fr] lg:gap-16 lg:p-12">
      <div>
        <button type="button" onClick={onBack} className="min-h-12 font-bold underline underline-offset-4">
          처음으로
        </button>
        <h1 className="mt-4 font-display text-[17vw] leading-[0.95] lg:text-[8vw]">
          어느 해를
          <br />
          결산할까요
        </h1>
        {info.title && <p className="mt-4 text-lg font-bold">{info.title}</p>}
      </div>
      <ul className="mt-6 lg:mt-0 lg:self-end">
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
          <button type="button" onClick={() => onPick(null)} className="flex min-h-16 w-full items-baseline gap-2 py-4 text-left">
            <span className="font-sans text-2xl leading-none font-extrabold whitespace-nowrap">전체 기간</span>
            <span aria-hidden="true" className="ledger-leader" />
            <span className="text-lg font-bold whitespace-nowrap tabular-nums">{count(info.total)}</span>
          </button>
        </li>
      </ul>
    </main>
  )
}
