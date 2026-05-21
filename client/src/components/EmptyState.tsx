import type { ReactNode } from 'react'

type Props = {
  title: string
  description: string
  icon?: ReactNode
  children?: ReactNode
  className?: string
}

export function EmptyState({
  title,
  description,
  icon,
  children,
  className = '',
}: Props) {
  return (
    <div
      className={`rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center sm:py-12 ${className}`.trim()}
    >
      {icon ? (
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-white text-2xl shadow-sm ring-1 ring-slate-200/80">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">{description}</p>
      {children ? <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div> : null}
    </div>
  )
}
