import type { ParseErrorCode } from '../core/types.ts'
import type { ShareErrorCode } from '../share/link.ts'

export interface ErrorScreenProps {
  code: ParseErrorCode | ShareErrorCode | 'crash'
  onFiles: (files: File[]) => void
  onHome: () => void
}

export function ErrorScreen(_props: ErrorScreenProps) {
  return null
}
