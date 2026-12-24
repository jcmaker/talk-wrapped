/** 결산 도장. 장식이므로 스크린리더에는 숨긴다 */
export function Stamp({ text = '결산필', className = '' }: { text?: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`animate-stamp inline-grid aspect-square w-24 -rotate-[11deg] place-items-center rounded-full border-[5px] border-double border-accent text-center font-display text-xl leading-none text-accent ${className}`}
    >
      {text}
    </span>
  )
}
