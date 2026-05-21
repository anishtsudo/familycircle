import axios from 'axios'
import type { JSX } from 'react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner } from '../components/AlertBanner'
import { EmptyState } from '../components/EmptyState'
import { ListSkeleton, Spinner } from '../components/Spinner'
import { fetchParentAuditLogs } from '../lib/api'
import { getApiErrorMessage } from '../lib/errors'
import type { HouseholdAuditLogEntry } from '../types'

function formatAuditWhen(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function ParentActivityPage(): JSX.Element {
  const [logs, setLogs] = useState<HouseholdAuditLogEntry[] | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setErrorMessage(null)
      try {
        const list = await fetchParentAuditLogs({ limit: 50 })
        if (!cancelled) {
          setLogs(list)
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setLogs([])
          const message = getApiErrorMessage(err)
          if (!(axios.isAxiosError(err) && err.response?.status === 401)) {
            setErrorMessage(message)
          }
        }
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const loading = logs === null
  const rows = logs ?? []

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="space-y-2 border-b border-slate-200/80 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Household transparency</p>
        <h1 className="fc-page-title">Recent activity</h1>
        <p className="fc-page-lede max-w-2xl">
          A chronological feed of spending decisions, household changes, shared locations, and sign-ins for{' '}
          <span className="font-medium text-slate-900">every household where you are a parent member</span>
          .
        </p>
      </header>

      {errorMessage ? (
        <AlertBanner variant="error" title="Could not load activity">
          {errorMessage}
        </AlertBanner>
      ) : null}

      {loading ? (
        <div className="space-y-4" aria-busy="true" aria-live="polite">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Spinner size="sm" label="Loading activity" /> Loading activity…
          </div>
          <div className="fc-card">
            <ListSkeleton rows={5} />
          </div>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No household activity yet"
          description="When family members spend, approve requests, join households, or share locations, those events appear here — newest first."
          icon="📜"
          className="bg-white shadow-sm shadow-slate-100"
        >
          <Link
            to="/parent/family"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Manage households
          </Link>
        </EmptyState>
      ) : (
        <>
          {/* Mobile cards */}
          <ul className="space-y-3 md:hidden">
            {rows.map((entry) => (
              <li
                key={entry.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-100"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {formatAuditWhen(entry.createdAt)}
                </p>
                <p className="mt-2 text-base font-semibold text-slate-900">{entry.actor.displayName}</p>
                <p className="mt-1 break-words text-sm leading-snug text-slate-600">{entry.label}</p>
              </li>
            ))}
          </ul>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-100 md:block">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold text-slate-800">
                    When
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold text-slate-800">
                    Who
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold text-slate-800">
                    Activity
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                    <td className="align-top whitespace-nowrap px-4 py-3 text-slate-600 tabular-nums">
                      <time dateTime={entry.createdAt}>{formatAuditWhen(entry.createdAt)}</time>
                    </td>
                    <td className="align-top px-4 py-3 font-medium text-slate-900">
                      {entry.actor.displayName}
                    </td>
                    <td className="align-top px-4 py-3 text-slate-700">{entry.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-center text-xs leading-snug text-slate-600">
            Newest-first timeline across every household where you are a parent (up to 50 entries).
          </p>
        </>
      )}
    </div>
  )
}
