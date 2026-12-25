import type { ReactNode } from 'react'
import { SOURCE_URL } from '../landing/faq.ts'

/** 공개 저장소 링크. 주소는 고정이고, 어느 화면에서 왔는지도 넘기지 않는다 */
export function SourceLink({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className={`underline underline-offset-4 ${className}`}>
      {children}
    </a>
  )
}
