import { useToast } from '../../store/useToast'
import { IconCheck } from './icons'

export function Toast() {
  const message = useToast((state) => state.message)

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'pointer-events-none absolute inset-x-0 bottom-[132px] z-40 flex justify-center px-4 transition-all duration-200 lg:bottom-[72px] lg:pr-[380px]',
        message ? 'translate-y-0 opacity-100' : 'translate-y-1.5 opacity-0',
      ].join(' ')}
    >
      {message ? (
        <p className="flex items-center gap-2 rounded-full border border-line bg-ink px-3.5 py-2 text-[12px] font-medium text-bg shadow-lg">
          <IconCheck className="h-3.5 w-3.5 text-accent" />
          <span>{message}</span>
        </p>
      ) : null}
    </div>
  )
}
