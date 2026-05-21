import type { ReactNode } from 'react'

type Variant = 'error' | 'success' | 'info'

const styles: Record<Variant, string> = {
  error:
    'border-rose-200 bg-rose-50 text-rose-950 [&_a]:text-rose-900 [&_a]:underline [&_a]:underline-offset-2',
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-950 [&_a]:font-semibold [&_a]:text-emerald-900 [&_a]:underline [&_a]:underline-offset-2',
  info: 'border-slate-200 bg-slate-50 text-slate-800',
}

type Props = {
  variant: Variant
  title?: string
  children: ReactNode
  className?: string
  role?: 'alert' | 'status'
}

export function AlertBanner({
  variant,
  title,
  children,
  className = '',
  role = 'alert',
}: Props) {
  return (
    <div
      role={role}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${styles[variant]} ${className}`.trim()}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      <div className={title ? 'mt-1' : ''}>{children}</div>
    </div>
  )
}
