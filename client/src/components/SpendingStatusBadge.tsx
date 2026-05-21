import type { SpendingStatus } from '../types'

const config: Record<
  SpendingStatus,
  { label: string; dot: string; ring: string; text: string; bg: string }
> = {
  PENDING: {
    label: 'Pending',
    dot: 'bg-amber-500',
    ring: 'ring-amber-300/70',
    text: 'text-amber-950',
    bg: 'bg-amber-50/90',
  },
  APPROVED: {
    label: 'Approved',
    dot: 'bg-emerald-500',
    ring: 'ring-emerald-300/70',
    text: 'text-emerald-950',
    bg: 'bg-emerald-50/90',
  },
  DENIED: {
    label: 'Denied',
    dot: 'bg-rose-500',
    ring: 'ring-rose-300/70',
    text: 'text-rose-950',
    bg: 'bg-rose-50/90',
  },
}

export function SpendingStatusBadge({ status }: { status: SpendingStatus }) {
  const c = config[status] ?? {
    label: status,
    dot: 'bg-slate-400',
    ring: 'ring-slate-300',
    text: 'text-slate-800',
    bg: 'bg-slate-50/90',
  }
  const ariaLabel = `Request status: ${c.label}`
  return (
    <span
      role="status"
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`inline-flex min-h-[28px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ring-1 ${c.ring} ${c.bg} ${c.text}`}
    >
      <span className={`size-1.5 shrink-0 rounded-full ${c.dot}`} aria-hidden />
      {c.label}
    </span>
  )
}
