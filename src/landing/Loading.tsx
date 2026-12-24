export interface LoadingProps {
  phase: 'read' | 'parse' | 'count'
  /** 0~1 */
  ratio: number
}

export function Loading(_props: LoadingProps) {
  return null
}
