import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { isAxiosError } from 'axios'
import type { JSX } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner } from '../components/AlertBanner'
import { EmptyState } from '../components/EmptyState'
import { ListSkeleton, Spinner } from '../components/Spinner'
import { SpendingStatusBadge } from '../components/SpendingStatusBadge'
import { useAuth } from '../context/AuthContext'
import { toast } from '../context/ToastContext'
import {
  approveSpendingRequest,
  createSpendingRequest,
  denySpendingRequest,
  fetchSpendingRequests,
} from '../lib/api'
import { getApiErrorMessage } from '../lib/errors'
import type { SpendingRequest, UserRole } from '../types'

function formatUsd(amount: string | number): string {
  const n = typeof amount === 'number' ? amount : Number(amount)
  if (!Number.isFinite(n)) return String(amount)
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
  }).format(n)
}

export default function SpendingRequestsPage(): JSX.Element {
  const { session, activeFamilyId, setActiveFamilyId } = useAuth()
  const role: UserRole = session!.user.role
  const [draftFamilyId, setDraftFamilyId] = useState(activeFamilyId ?? '')
  const [requests, setRequests] = useState<SpendingRequest[]>([])
  const [loadingList, setLoadingList] = useState(false)
  const [actionBusyId, setActionBusyId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [listError, setListError] = useState<string | null>(null)

  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')

  useEffect(() => {
    setDraftFamilyId(activeFamilyId ?? '')
  }, [activeFamilyId])

  const loadRequests = useCallback(async () => {
    if (!activeFamilyId) return
    setLoadingList(true)
    setListError(null)
    try {
      const list = await fetchSpendingRequests(activeFamilyId)
      const sorted = [...list].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      setRequests(sorted)
    } catch (err: unknown) {
      setRequests([])
      const message = getApiErrorMessage(err)
      if (isAxiosError(err) && err.response?.status !== 401) {
        setListError(message)
      }
    } finally {
      setLoadingList(false)
    }
  }, [activeFamilyId])

  useEffect(() => {
    void loadRequests()
  }, [loadRequests])

  async function persistFamily(e: FormEvent) {
    e.preventDefault()
    const trimmed = draftFamilyId.trim()
    setActiveFamilyId(trimmed === '' ? null : trimmed)
  }

  async function submitRequest(e: FormEvent) {
    e.preventDefault()
    if (!activeFamilyId) {
      toast.info('Choose a household first (save the UUID below).')
      return
    }
    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.info('Enter a positive amount.')
      return
    }
    if (description.trim().length < 4) {
      toast.info('Add a fuller description (at least 4 characters).')
      return
    }
    setSubmitting(true)
    try {
      await createSpendingRequest(activeFamilyId, {
        amount: parsedAmount,
        description: description.trim(),
      })
      setAmount('')
      setDescription('')
      await loadRequests()
      toast.success('Request submitted.')
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function review(req: SpendingRequest, next: 'APPROVED' | 'DENIED') {
    if (!activeFamilyId) return
    setActionBusyId(req.id)
    try {
      if (next === 'APPROVED') {
        await approveSpendingRequest(activeFamilyId, req.id)
      } else {
        await denySpendingRequest(activeFamilyId, req.id)
      }
      await loadRequests()
      toast.success(next === 'APPROVED' ? 'Request approved.' : 'Request denied.')
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setActionBusyId(null)
    }
  }

  const canCreate = role === 'CHILD'
  const canReview = role === 'PARENT'

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="space-y-2 border-b border-slate-200/80 pb-6">
        <h1 className="fc-page-title">Spending requests</h1>
        <p className="fc-page-lede max-w-3xl">
          Children submit requests for a household; parents in that household approve or deny. Everything runs over{' '}
          <span className="font-mono text-xs text-slate-800 sm:text-sm">/api/families/…/spending-requests</span> with your JWT.
        </p>
      </header>

      {listError ? (
        <AlertBanner variant="error" title="Could not load requests">
          {listError}
        </AlertBanner>
      ) : null}

      <section className="fc-card">
        <h2 className="fc-section-title">Active household</h2>
        <p className="mt-2 fc-page-lede">
          {role === 'PARENT' ? (
            <>
              Prefer choosing a household on the{' '}
              <Link className="font-semibold text-slate-900 underline-offset-4 hover:underline" to="/parent/family">
                family dashboard
              </Link>{' '}
              (it stays in this browser). You can paste a UUID below if needed.
            </>
          ) : (
            <>Paste the household UUID your parent shared. It is stored only on this device.</>
          )}
        </p>
        <form
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-stretch"
          onSubmit={(e) => void persistFamily(e)}
        >
          <label htmlFor="household-id" className="sr-only">
            Household UUID
          </label>
          <input
            id="household-id"
            value={draftFamilyId}
            onChange={(e) => setDraftFamilyId(e.target.value)}
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            autoComplete="off"
            className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none ring-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="min-h-11 flex-1 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 sm:flex-none"
            >
              Save household
            </button>
            <button
              type="button"
              onClick={() => void loadRequests()}
              disabled={loadingList || !activeFamilyId}
              className="min-h-11 flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 sm:flex-none"
            >
              {loadingList ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner size="sm" label="Loading list" />
                  Refresh
                </span>
              ) : (
                'Refresh list'
              )}
            </button>
          </div>
        </form>
      </section>

      {canCreate ? (
        <section className="fc-card">
          <h2 className="fc-section-title">New request</h2>
          <p className="mt-2 fc-page-lede">
            You must be a <span className="font-medium">child</span> member of this household. Amount and description are sent to your parents for review.
          </p>
          <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={(e) => void submitRequest(e)}>
            <div>
              <label className="text-sm font-medium text-slate-700" htmlFor="amount">
                Amount (USD)
              </label>
              <input
                id="amount"
                inputMode="decimal"
                placeholder="42.50"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 shadow-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-sm font-medium text-slate-700" htmlFor="why">
                What is this for?
              </label>
              <textarea
                id="why"
                required
                minLength={4}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Snack money for robotics club trip..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 shadow-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
              />
            </div>
            <button
              className="sm:col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="submit"
              disabled={
                submitting || !activeFamilyId || amount.trim().length === 0 || description.trim().length === 0
              }
            >
              {submitting ? (
                <>
                  <Spinner size="sm" label="Submitting" />
                  Submitting…
                </>
              ) : (
                'Submit request'
              )}
            </button>
          </form>
        </section>
      ) : (
        <section className="fc-card-muted">
          <h2 className="fc-section-title">Parent tools</h2>
          <p className="mt-2 fc-page-lede">
            You review and decide on requests below. To try submitting as a child, sign in with a child account linked to this household.
          </p>
        </section>
      )}

      <section className="fc-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="fc-section-title">
              {canReview ? 'Approval queue' : 'Your activity'}
            </h2>
            <p className="mt-1 text-xs leading-snug text-slate-600 sm:text-sm">
              {canReview
                ? 'Pending items show Approve and Deny. Decided requests stay visible for your records.'
                : 'You only see requests you created for this household.'}
            </p>
          </div>
          {activeFamilyId ? (
            <div className="max-w-full min-w-0 overflow-x-auto rounded-lg bg-slate-100 px-2 py-1.5">
              <code
                className="block whitespace-nowrap font-mono text-left text-[0.65rem] text-slate-700 sm:text-xs"
                title={activeFamilyId}
              >
                {activeFamilyId}
              </code>
            </div>
          ) : null}
        </div>

        {!activeFamilyId ? (
          <div className="mt-6">
            <EmptyState
              title="No household selected"
              description="Save a household UUID above so we know which spending list to load. Parents can pick one from the family dashboard."
              icon="🏠"
            >
              {role === 'PARENT' ? (
                <Link
                  to="/parent/family"
                  className="inline-flex min-h-10 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Open family dashboard
                </Link>
              ) : null}
            </EmptyState>
          </div>
        ) : loadingList ? (
          <div className="mt-6">
            <p className="mb-3 inline-flex items-center gap-2 text-sm text-slate-600">
              <Spinner size="sm" label="Loading requests" />
              Loading requests…
            </p>
            <ListSkeleton rows={4} />
          </div>
        ) : requests.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No requests yet"
              description={
                canCreate
                  ? 'When you submit a request, it will show up here as Pending until a parent decides.'
                  : 'When children submit requests, they will appear here for you to approve or deny.'
              }
              icon="📋"
            >
              {canCreate ? (
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  Scroll to new request
                </button>
              ) : null}
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-6 space-y-4">
            {requests.map((req) => (
              <li
                key={req.id}
                className="rounded-xl border border-slate-100 bg-slate-50/90 p-4 sm:p-5 overflow-hidden"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 gap-y-2">
                      <p className="text-xl font-semibold text-slate-900">{formatUsd(req.amount)}</p>
                      <SpendingStatusBadge status={req.status} />
                    </div>
                    <p className="break-words text-sm leading-snug text-slate-600">{req.description}</p>
                    <p className="text-xs text-slate-500">
                      Submitted{' '}
                      {new Intl.DateTimeFormat(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(req.createdAt))}{' '}
                      · Child{' '}
                      <span className="font-mono text-[0.7rem] text-slate-600">{req.requesterId.slice(0, 8)}…</span>
                    </p>
                    {req.status !== 'PENDING' && req.reviewedAt ? (
                      <p className="text-xs text-slate-500">
                        Reviewed{' '}
                        {new Intl.DateTimeFormat(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(req.reviewedAt))}
                        {req.reviewerId ? (
                          <>
                            {' '}
                            · Parent{' '}
                            <span className="font-mono text-[0.7rem] text-slate-600">
                              {req.reviewerId.slice(0, 8)}…
                            </span>
                          </>
                        ) : null}
                      </p>
                    ) : null}
                  </div>
                  {canReview && req.status === 'PENDING' ? (
                    <div className="flex w-full shrink-0 flex-col gap-2 sm:flex-row sm:justify-end lg:w-44 lg:flex-col">
                      <button
                        type="button"
                        disabled={actionBusyId !== null}
                        onClick={() => void review(req, 'APPROVED')}
                        className="min-h-11 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {actionBusyId === req.id ? 'Working…' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        disabled={actionBusyId !== null}
                        onClick={() => void review(req, 'DENIED')}
                        className="min-h-11 rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                      >
                        {actionBusyId === req.id ? 'Working…' : 'Deny'}
                      </button>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}