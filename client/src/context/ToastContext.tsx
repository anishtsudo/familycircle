import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type ToastKind = 'success' | 'error' | 'info'

type ToastItem = { id: string; kind: ToastKind; message: string }

type ToastApi = {
  success: (m: string) => void
  error: (m: string) => void
  info: (m: string) => void
}

const ToastUiContext = createContext<ToastApi | null>(null)

/** Module-level delegates so non-component code can call `toast.*` after provider mounts */
const toastDelegates: {
  current: {
    success: (m: string) => void
    error: (m: string) => void
    info: (m: string) => void
  } | null
} = { current: null }

const DURATION_MS: Record<ToastKind, number> = {
  success: 4500,
  info: 5200,
  error: 8800,
}

export const toast = {
  success(message: string) {
    toastDelegates.current?.success(message)
  },
  error(message: string) {
    toastDelegates.current?.error(message)
  },
  info(message: string) {
    toastDelegates.current?.info(message)
  },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mq.matches)
    function onChange() {
      setPrefersReducedMotion(mq.matches)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const enqueue = useCallback((kind: ToastKind, message: string) => {
    const trimmed = message.trim()
    if (!trimmed) return

    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    setItems((prev) => [...prev, { id, kind, message: trimmed }])

    const ms = DURATION_MS[kind]
    window.setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id))
    }, ms)
  }, [])

  const api = useMemo(
    () => ({
      success: (m: string) => enqueue('success', m),
      error: (m: string) => enqueue('error', m),
      info: (m: string) => enqueue('info', m),
    }),
    [enqueue],
  )

  useEffect(() => {
    toastDelegates.current = api
    return () => {
      toastDelegates.current = null
    }
  }, [api])

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const motionEnter = prefersReducedMotion
    ? ''
    : 'motion-safe:origin-right motion-safe:animate-[fc-toast-in_0.2s_ease-out_both]'

  return (
    <ToastUiContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 right-4 z-[100] flex max-h-[min(70vh,28rem)] w-[min(100vw-2rem,22rem)] flex-col gap-2"
        aria-live="polite"
        aria-relevant="additions"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm shadow-md shadow-slate-200/80 ${toastSurface(t.kind)} ${motionEnter}`.trim()}
          >
            <p className="min-w-0 flex-1 leading-snug">{t.message}</p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="-m-1 shrink-0 rounded-md px-2 py-0.5 text-base font-semibold leading-none text-slate-600 hover:bg-black/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 motion-safe:transition"
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastUiContext.Provider>
  )
}

function toastSurface(kind: ToastKind): string {
  switch (kind) {
    case 'success':
      return 'border-emerald-200 bg-emerald-50 text-emerald-950'
    case 'error':
      return 'border-rose-200 bg-rose-50 text-rose-950'
    default:
      return 'border-slate-200 bg-white text-slate-900'
  }
}

/** Prefer `toast` singleton for fire-and-forget; use hook when dependency injection reads cleaner. */
export function useToast(): ToastApi {
  const ctx = useContext(ToastUiContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
