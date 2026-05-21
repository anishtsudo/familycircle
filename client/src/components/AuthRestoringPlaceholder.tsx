import { Spinner } from './Spinner'

type Props = {
  /** Shown as visible title under the spinner */
  message?: string
  /** Secondary line for context */
  detail?: string
}

/**
 * Full-width loading stub used while persisted auth is restored and optionally verified with the API.
 * Keeps route shells visually aligned (min-height) and avoids “empty” flashes.
 */
export function AuthRestoringPlaceholder({
  message = 'Restoring your session…',
  detail = 'Checking your saved sign-in. This only takes a moment.',
}: Props) {
  return (
    <div
      className="flex min-h-[min(320px,50vh)] w-full flex-col items-center justify-center gap-3 px-4 text-center"
      aria-busy="true"
      aria-live="polite"
    >
      <Spinner size="md" label={message} />
      <p className="text-sm font-medium text-slate-800">{message}</p>
      <p className="max-w-sm text-xs leading-relaxed text-slate-500">{detail}</p>
    </div>
  )
}
