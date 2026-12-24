import type { Report } from '../core/types.ts'

export interface ResultProps {
  /** 이름 가리기가 이미 반영된 리포트 */
  report: Report
  source: 'file' | 'sample' | 'link'
  /** source가 'link'이고 report.anonymous면 되돌릴 수 없으므로 토글을 숨긴다 */
  onAnonymousChange: (on: boolean) => void
  onReplay: () => void
  onHome: () => void
}

export default function Result(_props: ResultProps) {
  return null
}
