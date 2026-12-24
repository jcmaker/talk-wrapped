import type { ButtonHTMLAttributes } from 'react'

const LOOK = {
  solid: 'bg-fg text-bg',
  accent: 'bg-accent text-on-accent',
  line: 'border-2 border-fg text-fg',
}

/** 공용 버튼. 최소 터치 영역 48px */
export function Button({ look = 'solid', className = '', type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof LOOK }) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-12 items-center justify-center gap-2 px-5 py-3 text-base font-bold transition-transform active:translate-y-0.5 disabled:opacity-50 ${LOOK[look]} ${className}`}
      {...rest}
    />
  )
}
