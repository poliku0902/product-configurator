import type { ButtonHTMLAttributes, ReactNode } from 'react'

export const PANEL =
  'rounded-[20px] border border-line bg-surface/92 [box-shadow:var(--shadow-panel)] backdrop-blur-2xl supports-[backdrop-filter]:bg-surface/82'

export function SectionLabel({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-ink-faint uppercase">
        {children}
      </span>
      {hint ? (
        <span className="font-mono text-[11px] text-ink-muted tabular-nums">{hint}</span>
      ) : null}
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
        'cursor-pointer rounded-full border px-3 py-1.5 text-[12px] font-medium transition-all duration-150',
        active
          ? 'border-ink bg-ink text-bg'
          : 'border-line bg-transparent text-ink-muted hover:border-line-strong hover:bg-surface-2/60 hover:text-ink',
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
        'grid h-[34px] w-[34px] cursor-pointer place-items-center rounded-full border border-line bg-surface/75 backdrop-blur-xl',
        'text-ink-muted transition-all duration-150 hover:border-line-strong hover:bg-surface-2 hover:text-ink active:scale-[0.95]',
        'disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-line disabled:hover:bg-surface/75 disabled:active:scale-100',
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
