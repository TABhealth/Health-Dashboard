import { useRef, type ReactNode } from 'react'
import { Info } from 'lucide-react'

/** Native, touch- and keyboard-accessible information; no hover-only content. */
export function BodyInfo({
  label,
  children,
  heading = false,
}: {
  label: string
  children: ReactNode
  heading?: boolean
}) {
  const disclosure = useRef<HTMLDetailsElement>(null)
  return (
    <details
      ref={disclosure}
      className="min-w-0 text-sm text-muted"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && disclosure.current?.open) {
          event.preventDefault()
          event.stopPropagation()
          disclosure.current.open = false
          disclosure.current.querySelector('summary')?.focus()
        }
      }}
    >
      <summary
        aria-label={`Informationen: ${label}`}
        className="inline-flex min-h-11 min-w-11 cursor-pointer list-none items-center gap-2 rounded-md [&::-webkit-details-marker]:hidden"
      >
        {heading ? (
          <h2 className="inline-flex items-center gap-2 font-semibold text-ink">
            {label}
            <Info size={15} aria-hidden="true" />
          </h2>
        ) : (
          <>
            {label}
            <Info size={15} aria-hidden="true" />
          </>
        )}
      </summary>
      <div className="max-w-prose space-y-2 pb-3 text-sm leading-relaxed">{children}</div>
    </details>
  )
}
