import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { JSX } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner } from '../components/AlertBanner'
import { EmptyState } from '../components/EmptyState'
import { ListSkeleton, Spinner } from '../components/Spinner'
import { SpendingStatusBadge } from '../components/SpendingStatusBadge'
import { useAuth } from '../context/AuthContext'
import {
  createSpendingRequest,
  fetchLocationSharingEnabled,
  fetchSpendingRequests,
  patchLocationSharing,
  submitChildLocation,
} from '../lib/api'
import { getApiErrorMessage } from '../lib/errors'
import {
  GeolocationUnsupportedError,
  getCurrentPositionPromise,
  isGeolocationSupported,
  queryGeolocationPermission,
} from '../lib/geolocation'
import { reverseGeocodeCity } from '../lib/reverseGeocode'
import type { SpendingRequest } from '../types'

const MSG_LOCATION_DENIED =
  'Location is turned off for this site. Enable it in your browser settings, then tap Retry.'

function locationPhaseLabel(phase: 'position' | 'geocode' | 'submit' | null): string {
  if (phase === 'position') return 'Getting your location…'
  if (phase === 'geocode') return 'Looking up your area…'
  if (phase === 'submit') return 'Sending location…'
  return 'Share current location'
}

function formatSubmitError(err: unknown): string {
  const detail = getApiErrorMessage(err)
  if (/^could not share your location/i.test(detail)) return detail
  return `Could not share your location. ${detail}`
}

function formatUsd(amount: string | number): string {
  const n = typeof amount === 'number' ? amount : Number(amount)
  if (!Number.isFinite(n)) return String(amount)
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
  }).format(n)
}

function httpStatus(err: unknown): number | undefined {
  if (typeof err !== 'object' || err === null || !('response' in err)) return undefined
  return (err as { response?: { status?: number } }).response?.status
}

export default function ChildDashboard(): JSX.Element {
  const { session, activeFamilyId, setActiveFamilyId } = useAuth()
  const [draftFamilyId, setDraftFamilyId] = useState(activeFamilyId ?? '')
  const [savedOk, setSavedOk] = useState(false)

  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [requests, setRequests] = useState<SpendingRequest[]>([])
  const [loadingList, setLoadingList] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [spendingError, setSpendingError] = useState<string | null>(null)

  const [locationPhase, setLocationPhase] = useState<
    null | 'position' | 'geocode' | 'submit'
  >(null)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [locationShowRetry, setLocationShowRetry] = useState(false)
  const [locationOk, setLocationOk] = useState<string | null>(null)
  const [sharingEnabled, setSharingEnabled] = useState<boolean | null>(null)
  const [sharingLoading, setSharingLoading] = useState(true)
  const [sharingLoadError, setSharingLoadError] = useState<string | null>(null)
  const [sharingSaveError, setSharingSaveError] = useState<string | null>(null)
  const [sharingToggleBusy, setSharingToggleBusy] = useState(false)

  const locationBusy = locationPhase !== null
  const sharingReady = sharingEnabled !== null && !sharingLoading

  const loadRequests = useCallback(async () => {
    if (!activeFamilyId) return
    setLoadingList(true)
    setSpendingError(null)
    try {
      const list = await fetchSpendingRequests(activeFamilyId)
      const sorted = [...list].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      setRequests(sorted)
    } catch (err: unknown) {
      setRequests([])
      const message = getApiErrorMessage(err)
      if (httpStatus(err) !== 401) {
        setSpendingError(message)
      }
    } finally {
      setLoadingList(false)
    }
  }, [activeFamilyId])

  useEffect(() => {
    setDraftFamilyId(activeFamilyId ?? '')
  }, [activeFamilyId])

  useEffect(() => {
    void loadRequests()
  }, [loadRequests])

  useEffect(() => {
    const ac = new AbortController()
    setSharingLoading(true)
    setSharingLoadError(null)
    void (async () => {
      try {
        const enabled = await fetchLocationSharingEnabled({ signal: ac.signal })
        if (!ac.signal.aborted) setSharingEnabled(enabled)
      } catch (err: unknown) {
        if (ac.signal.aborted) return
        setSharingLoadError(getApiErrorMessage(err))
      } finally {
        if (!ac.signal.aborted) setSharingLoading(false)
      }
    })()
    return () => ac.abort()
  }, [])

  async function shareLocation() {
    if (!sharingReady || sharingEnabled !== true) {
      return
    }
    setLocationError(null)
    setLocationOk(null)
    setLocationShowRetry(false)
    setLocationPhase('position')
    const ac = new AbortController()
    try {
      if (!isGeolocationSupported()) {
        throw new GeolocationUnsupportedError()
      }

      const permission = await queryGeolocationPermission()
      if (permission === 'denied') {
        setLocationError(MSG_LOCATION_DENIED)
        setLocationShowRetry(true)
        return
      }

      const pos = await getCurrentPositionPromise()
      const { latitude, longitude } = pos.coords

      setLocationPhase('geocode')
      let city = ''
      try {
        city = await reverseGeocodeCity(latitude, longitude, ac.signal)
      } catch (geocodeErr: unknown) {
        if (geocodeErr instanceof DOMException && geocodeErr.name === 'AbortError') {
          return
        }
        setLocationShowRetry(true)
        if (geocodeErr instanceof Error && geocodeErr.message === 'REVERSE_GEOCODE_HTTP_ERROR') {
          setLocationError('The map service had a problem. Try again in a moment.')
        } else {
          setLocationError(
            'We could not look up your area. Check your connection and try again.',
          )
        }
        return
      }

      setLocationPhase('submit')
      await submitChildLocation({
        latitude,
        longitude,
        city: city.trim(),
      })
      const label = city.trim() || 'Unknown'
      setLocationOk(
        `Location shared (${label}). Parents in your households can see this on their dashboard.`,
      )
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return
      }
      if (err instanceof GeolocationUnsupportedError) {
        setLocationError(err.message)
        setLocationShowRetry(false)
        return
      }

      const geoCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? Number((err as { code?: unknown }).code)
          : NaN
      if (geoCode === 1) {
        setLocationShowRetry(true)
        setLocationError(MSG_LOCATION_DENIED)
        return
      }
      if (geoCode === 2) {
        setLocationShowRetry(true)
        setLocationError('We could not determine your position. Try again in a moment.')
        return
      }
      if (geoCode === 3) {
        setLocationShowRetry(true)
        setLocationError('Location timed out. Try again.')
        return
      }

      setLocationShowRetry(true)
      setLocationError(formatSubmitError(err))
    } finally {
      setLocationPhase(null)
    }
  }

  async function persistSharing(enabled: boolean) {
    setSharingToggleBusy(true)
    setSharingSaveError(null)
    try {
      const { enabled: next } = await patchLocationSharing({ enabled })
      setSharingEnabled(next)
      if (!next) {
        setLocationOk(null)
        setLocationShowRetry(false)
        setLocationError(null)
      }
    } catch (err: unknown) {
      setSharingSaveError(getApiErrorMessage(err))
    } finally {
      setSharingToggleBusy(false)
    }
  }

  async function persistFamily(e: FormEvent) {
    e.preventDefault()
    setSavedOk(false)
    const trimmed = draftFamilyId.trim()
    setActiveFamilyId(trimmed === '' ? null : trimmed)
    setSavedOk(true)
  }

  async function submitRequest(e: FormEvent) {
    e.preventDefault()
    if (!activeFamilyId) {
      setSpendingError('Choose a household first (save the UUID below).')
      return
    }
    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setSpendingError('Enter a positive amount.')
      return
    }
    if (description.trim().length < 4) {
      setSpendingError('Add a fuller description (at least 4 characters).')
      return
    }
    setSubmitting(true)
    setSpendingError(null)
    try {
      await createSpendingRequest(activeFamilyId, {
        amount: parsedAmount,
        description: description.trim(),
      })
      setAmount('')
      setDescription('')
      await loadRequests()
    } catch (err: unknown) {
      setSpendingError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="space-y-2 border-b border-slate-200/80 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Child</p>
        <h1 className="fc-page-title">Hello, {session?.user.displayName}</h1>
        <p className="fc-page-lede max-w-2xl">
          Request spending from your parents, share an optional location snapshot, and keep this device paired with your
          household id.
        </p>
      </header>

      {/* Spending */}
      <section className="fc-card" aria-labelledby="fc-child-spending-heading">
        <div className="border-b border-slate-100 pb-5">
          <h2 id="fc-child-spending-heading" className="fc-section-title">
            Spending
          </h2>
          <p className="mt-2 fc-page-lede">
            Propose a purchase for your active household. For a dedicated layout, use the{' '}
            <Link className="font-semibold text-slate-900 underline-offset-4 hover:underline" to="/spending-requests">
              spending page
            </Link>{' '}
            in the header.
          </p>
        </div>

        {spendingError ? (
          <AlertBanner variant="error" title="Something went wrong" className="mt-5">
            {spendingError}
          </AlertBanner>
        ) : null}

        {!activeFamilyId ? (
          <div className="mt-5">
            <EmptyState
              title="Pair a household to send requests"
              description="Ask a parent for the household UUID and enter it in the pairing section below. Requests use whatever household id is active on this browser."
              icon="💰"
            />
          </div>
        ) : (
          <>
            <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50/80 p-4 sm:p-5">
              <h3 className="text-base font-semibold text-slate-900">New request</h3>
              <p className="mt-1 text-sm text-slate-600">
                You must be a child member of this household. Amount and description go to your parents for review.
              </p>
              <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={(e) => void submitRequest(e)}>
                <div>
                  <label className="text-sm font-medium text-slate-700" htmlFor="child-dash-amount">
                    Amount (USD)
                  </label>
                  <input
                    id="child-dash-amount"
                    inputMode="decimal"
                    placeholder="42.50"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 shadow-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-sm font-medium text-slate-700" htmlFor="child-dash-why">
                    What is this for?
                  </label>
                  <textarea
                    id="child-dash-why"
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
                  className="md:col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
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
            </div>

            <div className="mt-8">
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <h3 className="text-base font-semibold text-slate-900">Your requests</h3>
                <button
                  type="button"
                  onClick={() => void loadRequests()}
                  disabled={loadingList || !activeFamilyId}
                  className="min-h-10 self-start rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  {loadingList ? (
                    <span className="inline-flex items-center gap-2">
                      <Spinner size="sm" label="Refreshing list" />
                      Refreshing…
                    </span>
                  ) : (
                    'Refresh list'
                  )}
                </button>
              </div>
              <code
                className="mt-2 inline-block max-w-full truncate rounded-lg bg-slate-100 px-2 py-1 text-[0.65rem] text-slate-700 sm:text-xs"
                title={activeFamilyId}
              >
                {activeFamilyId}
              </code>

              {loadingList ? (
                <div className="mt-4">
                  <p className="mb-3 inline-flex items-center gap-2 text-sm text-slate-600">
                    <Spinner size="sm" label="Loading requests" />
                    Loading requests…
                  </p>
                  <ListSkeleton rows={4} />
                </div>
              ) : requests.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="No requests yet"
                    description="When you submit a request, it appears here as Pending until a parent decides."
                    icon="📋"
                  />
                </div>
              ) : (
                <ul className="mt-4 space-y-4">
                  {requests.map((req) => (
                    <li
                      key={req.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/90 p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-center gap-2 gap-y-2">
                        <p className="text-xl font-semibold text-slate-900">{formatUsd(req.amount)}</p>
                        <SpendingStatusBadge status={req.status} />
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-slate-800">{req.description}</p>
                      <p className="mt-2 text-xs text-slate-500">
                        Submitted{' '}
                        {new Intl.DateTimeFormat(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(req.createdAt))}
                      </p>
                      {req.status !== 'PENDING' && req.reviewedAt ? (
                        <p className="mt-1 text-xs text-slate-500">
                          Reviewed{' '}
                          {new Intl.DateTimeFormat(undefined, {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          }).format(new Date(req.reviewedAt))}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </section>

      {/* Location */}
      <section className="fc-card" aria-labelledby="fc-child-location-heading">
        <h2 id="fc-child-location-heading" className="fc-section-title">
          Location
        </h2>
        <p className="mt-2 fc-page-lede">
          You choose when to send a one-time snapshot (not continuous tracking). Turn sharing off anytime—parents only
          see what you send while it&apos;s on.
        </p>

        <div
          className="mt-6 rounded-xl border border-slate-100 bg-slate-50/80 p-4 sm:p-5"
          aria-labelledby="fc-loc-privacy-heading"
        >
          <h3 id="fc-loc-privacy-heading" className="text-base font-semibold text-slate-900">
            Share with parents
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Controls whether caregivers can see city and timing from snapshots you send.
          </p>
          {sharingLoadError ? (
            <AlertBanner variant="error" title="Could not load location sharing" className="mt-4">
              {sharingLoadError}
            </AlertBanner>
          ) : null}
          {sharingSaveError ? (
            <AlertBanner variant="error" title="Could not save your choice" className="mt-4">
              {sharingSaveError}
            </AlertBanner>
          ) : null}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="order-2 flex cursor-pointer flex-col gap-3 sm:order-1 sm:max-w-xl sm:flex-1 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <span className="text-sm font-medium text-slate-900">
                Let parents see locations I choose to share
              </span>
              <span className="relative inline-flex h-8 w-14 shrink-0 items-center self-end sm:self-auto">
                <input
                  type="checkbox"
                  role="switch"
                  className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                  checked={sharingEnabled === true}
                  disabled={sharingLoading || sharingToggleBusy || Boolean(sharingLoadError)}
                  aria-busy={sharingToggleBusy}
                  aria-label="Allow parents to see locations I choose to share"
                  onChange={(e) => void persistSharing(e.target.checked)}
                />
                <span
                  aria-hidden
                  className={`pointer-events-none h-8 w-14 rounded-full transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-slate-900 peer-disabled:opacity-50 ${
                    sharingEnabled === true ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                />
                <span
                  aria-hidden
                  className={`pointer-events-none absolute left-0.5 top-0.5 h-7 w-7 rounded-full bg-white shadow transition-transform motion-safe:transition-transform ${
                    sharingEnabled === true ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </span>
            </label>
          </div>
          <p className="mt-2 text-xs text-slate-500" role="status" aria-live="polite">
            {sharingLoading
              ? 'Loading your preference…'
              : sharingLoadError
                ? 'Preference could not be loaded. Refresh the page to try again.'
                : sharingEnabled === true
                  ? 'Sharing is on. You can send a snapshot below.'
                  : 'Sharing is off. Parents will not see location details until you turn this on.'}
          </p>
        </div>

        <div className="mt-6">
          <h3 className="text-base font-semibold text-slate-900">Send a snapshot</h3>
          <p className="mt-1 text-sm text-slate-600">
            Your browser may ask for permission the first time. We only submit a single point in time—not live tracking.
          </p>
          {sharingReady && sharingEnabled === false ? (
            <p className="mt-3 text-sm text-slate-600">
              Turn on <span className="font-medium text-slate-800">share with parents</span> above to send a snapshot.
            </p>
          ) : null}
          {locationError ? (
            <AlertBanner variant="error" title="Could not share location" className="mt-4">
              {locationError}
            </AlertBanner>
          ) : null}
          {locationOk ? (
            <AlertBanner variant="success" title="Location sent" role="status" className="mt-4">
              {locationOk}
            </AlertBanner>
          ) : null}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="button"
              disabled={locationBusy || !sharingReady || sharingEnabled !== true || Boolean(sharingLoadError)}
              aria-busy={locationBusy}
              onClick={() => void shareLocation()}
              className="min-h-11 w-full rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {locationPhaseLabel(locationPhase)}
            </button>
            {locationError && locationShowRetry ? (
              <button
                type="button"
                disabled={locationBusy || !sharingReady || sharingEnabled !== true || Boolean(sharingLoadError)}
                onClick={() => void shareLocation()}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-900 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                Retry
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Pairing */}
      <section
        className={`rounded-2xl border bg-white p-6 shadow-sm shadow-slate-100 ${
          activeFamilyId ? 'border-slate-200' : 'border-dashed border-amber-200/80 bg-amber-50/25'
        }`}
        aria-labelledby="fc-child-household-heading"
      >
        <h2 id="fc-child-household-heading" className="fc-section-title">
          Pair this device
        </h2>
        <p className="mt-2 fc-page-lede">
          Paste the UUID your parent shared. It is saved only in this browser and must match the household you use for
          spending requests.
        </p>
        <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={(e) => void persistFamily(e)}>
          <input
            value={draftFamilyId}
            onChange={(e) => {
              setSavedOk(false)
              setDraftFamilyId(e.target.value)
            }}
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            autoComplete="off"
            className="min-h-11 flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
          />
          <button
            type="submit"
            className="min-h-11 shrink-0 rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
          >
            Save
          </button>
        </form>
        {savedOk ? (
          <p className="mt-2 text-xs text-emerald-800" role="status">
            Saved on this device.
          </p>
        ) : null}
      </section>
    </div>
  )
}
