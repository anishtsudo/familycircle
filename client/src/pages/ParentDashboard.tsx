import type { JSX } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { DetailSkeleton, Spinner } from '../components/Spinner'
import { useAuth } from '../context/AuthContext'
import { useChildLocationsPoll } from '../hooks/useChildLocationsPoll'
import { formatChildLocationPlace } from '../lib/formatDisplayLocation'
import { formatLocationUpdatedRelative } from '../lib/formatRelativeTime'

export default function ParentDashboard(): JSX.Element {
  const { session, activeFamilyId } = useAuth()
  const {
    locations: childLocations,
    initialLoading: locationsLoading,
    locationsRefreshing,
    error: locationsError,
  } = useChildLocationsPoll(Boolean(session))

  if (!session) {
    return <Navigate to="/login" replace />
  }

  const previewRows = childLocations ?? []
  const previewSlice = previewRows.slice(0, 2)
  const moreCount = Math.max(0, previewRows.length - previewSlice.length)

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="space-y-2 border-b border-slate-200/80 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Parent</p>
        <h1 className="fc-page-title">Home</h1>
        <p className="fc-page-lede max-w-2xl">
          Signed in as{' '}
          <span className="font-medium text-slate-900">{session.user.email}</span>. Jump to the three areas you use
          most, or open the family dashboard for full detail.
        </p>
      </header>

      {!activeFamilyId ? (
        <EmptyState
          title="No active household on this device"
          description="Choose a household on the family dashboard so spending requests and approvals use the right UUID."
          icon="🏠"
        >
          <Link
            to="/parent/family"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Open family dashboard
          </Link>
        </EmptyState>
      ) : null}

      <section aria-labelledby="fc-parent-pillars-heading" className="space-y-4">
        <h2 id="fc-parent-pillars-heading" className="fc-section-title">
          What do you want to do?
        </h2>
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <li>
            <Link
              to="/parent/family"
              className="fc-card group flex h-full min-h-[160px] flex-col transition-colors duration-150 ease-out hover:border-slate-300 hover:shadow-md"
            >
              <span className="text-2xl" aria-hidden>
                👪
              </span>
              <h3 className="mt-3 text-lg font-semibold leading-snug text-slate-900 group-hover:text-slate-950">
                Family management
              </h3>
              <p className="mt-2 flex-1 text-sm leading-snug text-slate-600">
                Households, members, child accounts, and full location detail for each child.
              </p>
              <span className="mt-4 text-sm font-semibold text-slate-900 group-hover:underline">
                Open family dashboard →
              </span>
            </Link>
          </li>
          <li>
            <Link
              to="/spending-requests"
              className="fc-card group flex h-full min-h-[160px] flex-col transition-colors duration-150 ease-out hover:border-slate-300 hover:shadow-md"
            >
              <span className="text-2xl" aria-hidden>
                ✅
              </span>
              <h3 className="mt-3 text-lg font-semibold leading-snug text-slate-900 group-hover:text-slate-950">
                Spending approvals
              </h3>
              <p className="mt-2 flex-1 text-sm leading-snug text-slate-600">
                Review pending requests, approve or deny, and see history for your active household.
              </p>
              <span className="mt-4 text-sm font-semibold text-slate-900 group-hover:underline">
                Open approvals →
              </span>
            </Link>
          </li>
          <li>
            <div className="fc-card flex h-full min-h-[160px] flex-col">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-2xl" aria-hidden>
                  📍
                </span>
                {locationsRefreshing && !locationsLoading ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Spinner size="sm" label="Refreshing locations" />
                    <span aria-hidden>Updating…</span>
                  </span>
                ) : null}
              </div>
              <h3 className="mt-3 text-lg font-semibold leading-snug text-slate-900">Child locations</h3>
              <p className="mt-2 text-sm leading-snug text-slate-600">
                Latest shared snapshot per child. Full map-style detail lives on the family dashboard.
              </p>

              <div className="mt-4 flex-1 overflow-hidden rounded-xl border border-slate-100 bg-slate-50/90 p-3">
                {locationsError ? (
                  <p className="text-sm text-rose-700">Could not load a preview. Use the link below to retry from the family page.</p>
                ) : locationsLoading ? (
                  <div className="min-h-[4.5rem] py-1" aria-busy="true">
                    <span className="sr-only">Loading location preview</span>
                    <DetailSkeleton lines={3} />
                  </div>
                ) : previewRows.length === 0 ? (
                  <p className="text-sm text-slate-600">
                    No linked children yet. Add child accounts from the family dashboard.
                  </p>
                ) : (
                  <ul className="space-y-2.5 text-sm text-slate-700">
                    {previewSlice.map((row) => (
                      <li key={row.userId} className="min-w-0">
                        <span className="font-semibold text-slate-900">{row.displayName}</span>
                        {row.latest ? (
                          <span className="mt-0.5 block break-words text-xs leading-snug text-slate-600">
                            {formatChildLocationPlace(
                              row.latest.city,
                              row.latest.latitude,
                              row.latest.longitude,
                            )}
                            <span className="text-slate-500">
                              {' '}
                              · {formatLocationUpdatedRelative(row.latest.createdAt)}
                            </span>
                          </span>
                        ) : !row.locationSharingEnabled ? (
                          <span className="mt-0.5 block text-xs text-slate-500">Sharing off</span>
                        ) : (
                          <span className="mt-0.5 block text-xs text-slate-500">No snapshot yet</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {moreCount > 0 ? (
                  <p className="mt-2 text-xs text-slate-500">+{moreCount} more on the family dashboard</p>
                ) : null}
              </div>

              <Link
                to="/parent/family"
                className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
              >
                View details
              </Link>
            </div>
          </li>
        </ul>
      </section>

    </div>
  )
}
