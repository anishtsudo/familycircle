type Size = 'sm' | 'md'

const sizeClasses: Record<Size, string> = {
  sm: 'size-4 border-2',
  md: 'size-8 border-[3px]',
}

export function Spinner({
  size = 'md',
  label,
}: {
  size?: Size
  /** When set, renders a screen-reader-only label for accessibility */
  label?: string
}) {
  return (
    <span className="inline-flex items-center gap-2 text-slate-500">
      <span
        className={`inline-block animate-spin rounded-full border-slate-300 border-t-slate-700 motion-reduce:animate-none ${sizeClasses[size]}`}
        aria-hidden
      />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  )
}

function skeletonPulseClasses(extra?: string) {
  return `rounded-md bg-slate-200/90 motion-reduce:animate-none motion-reduce:bg-slate-200 ${extra ?? ''}`
}

/** Generic lines inside section-shaped placeholders */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <ul className="space-y-3" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i} className="animate-pulse rounded-xl border border-slate-100 bg-slate-50 p-4 motion-reduce:animate-none">
          <div className={`h-4 w-32 ${skeletonPulseClasses()}`} />
          <div className={`mt-3 h-3 w-full max-w-md ${skeletonPulseClasses()}`} />
        </li>
      ))}
    </ul>
  )
}

/** Matches dashboard stat / summary rows */
export function DetailSkeleton({ lines = 2 }: { lines?: number }) {
  return (
    <div className="space-y-2 animate-pulse motion-reduce:animate-none" aria-hidden>
      <div className="h-4 w-40 rounded-md bg-slate-200 motion-reduce:bg-slate-200/90" />
      {Array.from({ length: Math.max(0, lines - 1) }).map((_, i) => (
        <div
          key={i}
          className="h-3 max-w-md rounded-md bg-slate-200/85 motion-reduce:bg-slate-200/90"
        />
      ))}
    </div>
  )
}
