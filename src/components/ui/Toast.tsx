import { useToast } from '../../store/useToast'

export function Toast() {
  const message = useToast((state) => state.message)

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'pointer-events-none absolute inset-x-0 bottom-28 z-40 flex justify-center px-4 transition-opacity duration-200 lg:bottom-8',
        message ? 'opacity-100' : 'opacity-0',
      ].join(' ')}
    >
      {message ? (
        <p className="rounded-full border border-line bg-surface/95 px-4 py-2 text-[12px] text-ink backdrop-blur-xl">
          {message}
        </p>
      ) : null}
    </div>
  )
}
