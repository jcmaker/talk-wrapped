import type { ChatInfo } from '../core/types.ts'

export interface YearPickerProps {
  info: ChatInfo
  onPick: (year: number | null) => void
  onBack: () => void
}

export function YearPicker(_props: YearPickerProps) {
  return null
}
