import type { ButtonHTMLAttributes, ReactNode } from 'react'

export const PANEL =
  'rounded-[18px] border border-line bg-surface/85 backdrop-blur-xl supports-[backdrop-filter]:bg-surface/70'

export function SectionLabel({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="font-mono text-[10px] tracking-[0.14em] text-ink-faint uppercase">
        {children}
      </span>
      {hint ? <span className="text-[11px] text-ink-faint">{hint}</span> : null}
    </div>
  )
}

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean
  children: ReactNode
}

export function Chip({ active = false, children, className = '', ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={[
        'cursor-pointer rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors',
        active
          ? 'border-accent bg-accent text-on-accent'
          : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  children: ReactNode
}

export function IconButton({ label, children, className = '', ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={[
        'grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-line',
        'text-ink-muted transition-colors hover:border-line-strong hover:text-ink',
        'disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-line',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Row({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={['flex items-center gap-2', className].join(' ')}>{children}</div>
}
