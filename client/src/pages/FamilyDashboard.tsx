import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { JSX } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner } from '../components/AlertBanner'
import { EmptyState } from '../components/EmptyState'
import { DetailSkeleton, ListSkeleton, Spinner } from '../components/Spinner'
import type { ChildLatestLocation, FamilyMemberRow, FamilySummary } from '../types'
import { useAuth } from '../context/AuthContext'
import { toast } from '../context/ToastContext'
import {
  api,
  endpoints,
  fetchChildLocationsLatest,
  fetchFamilyMembers,
  fetchMyFamilies,
} from '../lib/api'
import { formatChildLocationPlace } from '../lib/formatDisplayLocation'
import { formatLocationUpdatedRelative } from '../lib/formatRelativeTime'
import { getApiErrorMessage } from '../lib/errors'

type FamilyDetail = FamilySummary & {
  members?: FamilyMemberRow[]
}

export default function FamilyDashboard(): JSX.Element {
  const { session, activeFamilyId, setActiveFamilyId } = useAuth()
  const [families, setFamilies] = useState<FamilySummary[]>([])
  const [familiesLoaded, setFamiliesLoaded] = useState(false)
  const [detail, setDetail] = useState<FamilyDetail | null>(null)
  const [members, setMembers] = useState<FamilyMemberRow[]>([])
  const [familyName, setFamilyName] = useState('')
  const [loadingList, setLoadingList] = useState(false)
  const [loadingFamily, setLoadingFamily] = useState(false)
  const [childEmail, setChildEmail] = useState('')
  const [childPassword, setChildPassword] = useState('')
  const [childDisplayName, setChildDisplayName] = useState('')
  const [childBusy, setChildBusy] = useState(false)
  const [familiesLoadError, setFamiliesLoadError] = useState<string | null>(null)
  const [childLocations, setChildLocations] = useState<ChildLatestLocation[]>([])
  const [relativeTimeNow, setRelativeTimeNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setRelativeTimeNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const refreshFamilyData = useCallback(async (familyId: string) => {
    setLoadingFamily(true)
    try {
      const [{ data: fam }, memberRows, latestLocs] = await Promise.all([
        api.get<{ family: FamilyDetail }>(endpoints.families.base(familyId)),
        fetchFamilyMembers(familyId),
        fetchChildLocationsLatest(),
      ])
      setDetail(fam.family)
      setMembers(memberRows)
      setChildLocations(latestLocs)
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setLoadingFamily(false)
    }
  }, [])

  const loadFamilies = useCallback(async () => {
    setLoadingList(true)
    setFamiliesLoadError(null)
    try {
      const list = await fetchMyFamilies()
      setFamilies(list)
    } catch (err: unknown) {
      setFamiliesLoadError(getApiErrorMessage(err))
    } finally {
      setLoadingList(false)
      setFamiliesLoaded(true)
    }
  }, [])

  useEffect(() => {
    void loadFamilies()
  }, [loadFamilies])

  useEffect(() => {
    if (!familiesLoaded || families.length !== 1 || activeFamilyId) return
    setActiveFamilyId(families[0].id)
  }, [familiesLoaded, families, activeFamilyId, setActiveFamilyId])

  useEffect(() => {
    if (!familiesLoaded || !activeFamilyId) return
    if (
      families.length > 0 &&
      !families.some((f) => f.id === activeFamilyId)
    ) {
      setActiveFamilyId(null)
      setDetail(null)
      setMembers([])
    }
  }, [familiesLoaded, families, activeFamilyId, setActiveFamilyId])

  useEffect(() => {
    if (!familiesLoaded) return
    if (!activeFamilyId) {
      setDetail(null)
      setMembers([])
      return
    }
    const allowed = families.some((f) => f.id === activeFamilyId)
    if (!allowed) {
      setDetail(null)
      setMembers([])
      return
    }
    void refreshFamilyData(activeFamilyId)
  }, [
    familiesLoaded,
    activeFamilyId,
    families,
    refreshFamilyData,
  ])

  async function handleCreateFamily(e: FormEvent) {
    e.preventDefault()
    setLoadingList(true)
    try {
      const { data } = await api.post<{ family: FamilyDetail }>(
        endpoints.families.create,
        { name: familyName.trim() },
      )
      setFamilyName('')
      await loadFamilies()
      setActiveFamilyId(data.family.id)
      toast.success('Household created.')
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setLoadingList(false)
    }
  }

  async function handleAddChild(e: FormEvent) {
    e.preventDefault()
    if (!activeFamilyId) {
      toast.info('Select a household first.')
      return
    }
    setChildBusy(true)
    try {
      await api.post(endpoints.families.addChild(activeFamilyId), {
        email: childEmail,
        password: childPassword,
        displayName: childDisplayName.trim(),
      })
      setChildEmail('')
      setChildPassword('')
      setChildDisplayName('')
      await refreshFamilyData(activeFamilyId)
      toast.success('Child account created.')
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setChildBusy(false)
    }
  }

  function onFamilySelect(id: string) {
    if (!id) {
      setActiveFamilyId(null)
      setDetail(null)
      setMembers([])
      return
    }
    setActiveFamilyId(id)
  }

  const childPasswordOk = childPassword.length >= 8
  const disableChild =
    childBusy ||
    !childPasswordOk ||
    childEmail.length === 0 ||
    childDisplayName.trim().length === 0 ||
    !activeFamilyId

  const locByUserId = new Map(childLocations.map((r) => [r.userId, r]))
  const householdChildren = members
    .filter((m) => m.relationship === 'CHILD')
    .slice()
    .sort((a, b) => a.user.displayName.localeCompare(b.user.displayName))

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="space-y-2 border-b border-slate-200/80 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Parent</p>
        <h1 className="fc-page-title">Family dashboard</h1>
        <p className="fc-page-lede max-w-2xl">
          Signed in as{' '}
          <span className="font-medium text-slate-900">{session?.user.email}</span>. Create households, choose which one you are managing, and review members. Spending lives under{' '}
          <Link className="font-semibold text-slate-900 underline-offset-4 hover:underline" to="/spending-requests">
            Spending
          </Link>
          .
        </p>
      </header>

      {familiesLoadError ? (
        <AlertBanner variant="error" title="Could not load households">
          {familiesLoadError}
        </AlertBanner>
      ) : null}

      <section className="fc-card">
        <h2 className="fc-section-title">Your households</h2>
        <p className="mt-2 fc-page-lede">
          Select the household you are working with. New parents start by creating one below.
        </p>
        {loadingList && !familiesLoaded ? (
          <div className="mt-4 inline-flex items-center gap-2 text-sm text-slate-600">
            <Spinner size="sm" label="Loading households" />
            Loading households…
          </div>
        ) : families.length === 0 && familiesLoaded ? (
          <div className="mt-6">
            <EmptyState
              title="No households yet"
              description="Create your first household to get a membership row and a UUID you can share with children."
              icon="🏠"
            />
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <label htmlFor="family-picker" className="sr-only">
              Active household
            </label>
            <select
              id="family-picker"
              className="min-h-11 w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 sm:w-auto"
              value={activeFamilyId ?? ''}
              onChange={(e) => onFamilySelect(e.target.value)}
            >
              <option value="">Select a household…</option>
              {families.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            {activeFamilyId ? (
              <button
                type="button"
                onClick={() => void refreshFamilyData(activeFamilyId)}
                disabled={loadingFamily}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {loadingFamily ? (
                  <>
                    <Spinner size="sm" label="Refreshing" />
                    Refreshing…
                  </>
                ) : (
                  'Refresh'
                )}
              </button>
            ) : null}
          </div>
        )}
      </section>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="fc-card">
          <h2 className="fc-section-title">Create a household</h2>
          <p className="mt-2 fc-page-lede">
            You are added automatically as a <span className="font-medium">PARENT</span> member.
          </p>
          <form onSubmit={(e) => void handleCreateFamily(e)} className="mt-4 space-y-4">
            <div>
              <label htmlFor="familyName" className="sr-only">
                Household name
              </label>
              <input
                id="familyName"
                required
                value={familyName}
                placeholder="Lake house household"
                onChange={(e) => setFamilyName(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
              />
            </div>
            <button
              disabled={loadingList || familyName.trim().length === 0}
              className="flex min-h-11 w-full items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
              type="submit"
            >
              {loadingList ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner size="sm" label="Saving" />
                  Saving…
                </span>
              ) : (
                'Create household'
              )}
            </button>
          </form>
        </section>

        <section className="fc-card">
          <h2 className="fc-section-title">Household details</h2>
          {!activeFamilyId ? (
            <p className="mt-4 text-sm text-slate-600">Pick a household above to see its name and id.</p>
          ) : loadingFamily ? (
            <div className="mt-4">
              <DetailSkeleton lines={2} />
            </div>
          ) : detail ? (
            <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">{detail.name}</p>
              <p className="mt-2 font-mono text-xs break-all">{detail.id}</p>
              <p className="mt-4 text-xs text-slate-500">
                Share this id with children for{' '}
                <Link className="underline underline-offset-2 hover:text-slate-900" to="/spending-requests">
                  spending requests
                </Link>
                .
              </p>
            </div>
          ) : null}
        </section>
      </div>

      <section className="fc-card-muted">
        <h2 className="fc-section-title">Add child account</h2>
        <p className="mt-2 fc-page-lede">
          Creates a child login and links them to the selected household.
        </p>
        <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={(e) => void handleAddChild(e)}>
          <div className="sm:col-span-2">
            <label className="text-sm font-medium text-slate-700" htmlFor="fd-child-email">
              Child email
            </label>
            <input
              id="fd-child-email"
              required
              type="email"
              value={childEmail}
              onChange={(e) => setChildEmail(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 shadow-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700" htmlFor="fd-child-name">
              Display name
            </label>
            <input
              id="fd-child-name"
              required
              value={childDisplayName}
              onChange={(e) => setChildDisplayName(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 shadow-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700" htmlFor="fd-child-password">
              Temporary password
            </label>
            <input
              id="fd-child-password"
              type="password"
              minLength={8}
              required
              value={childPassword}
              onChange={(e) => setChildPassword(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 shadow-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
            />
          </div>
          <button
            className="sm:col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            disabled={disableChild}
            type="submit"
          >
            {childBusy ? (
              <>
                <Spinner size="sm" label="Creating child" />
                Creating…
              </>
            ) : (
              'Create child user'
            )}
          </button>
        </form>
      </section>

      {activeFamilyId ? (
        <section className="fc-card">
          <h2 className="fc-section-title">Members</h2>
          <p className="mt-2 fc-page-lede">Everyone linked to this household.</p>
          {loadingFamily ? (
            <div className="mt-4">
              <ListSkeleton rows={3} />
            </div>
          ) : members.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title="No members loaded"
                description="Refresh above, or add a child account. You should appear as a parent once the household loads."
                icon="👥"
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {members.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-col gap-2 py-4 first:pt-2 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{member.user.displayName}</p>
                    <p className="truncate text-sm leading-snug text-slate-600">{member.user.email}</p>
                  </div>
                  <span className="inline-flex min-h-[44px] shrink-0 items-center rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700 sm:ml-auto">
                    {member.relationship.toLowerCase()} · {member.user.role}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {activeFamilyId ? (
        <section className="fc-card">
          <h2 className="fc-section-title">Child locations</h2>
          <p className="mt-2 fc-page-lede">
            Latest place each child chose to share from their device (not live tracking). Ask them to tap
            &quot;Share current location&quot; on their dashboard after granting permission.
          </p>
          {loadingFamily ? (
            <div className="mt-4">
              <ListSkeleton rows={2} />
            </div>
          ) : householdChildren.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              No child accounts in this household yet. Add one above to see location updates here.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {householdChildren.map((member) => {
                const row = locByUserId.get(member.userId)
                const latest = row?.latest ?? null
                const title = row?.displayName ?? member.user.displayName
                return (
                  <li
                    key={member.userId}
                    className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 text-sm text-slate-700"
                  >
                    <p className="font-semibold text-slate-900">{title}</p>
                    {latest ? (
                      <>
                        <p className="mt-2 break-words text-sm leading-snug text-slate-600">
                          {formatChildLocationPlace(
                            latest.city,
                            latest.latitude,
                            latest.longitude,
                          )}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatLocationUpdatedRelative(latest.createdAt, relativeTimeNow)}
                        </p>
                        <a
                          className="mt-2 inline-flex text-xs font-semibold text-slate-900 underline-offset-2 hover:underline"
                          href={`https://www.openstreetmap.org/?mlat=${latest.latitude}&mlon=${latest.longitude}#map=15/${latest.latitude}/${latest.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open map
                        </a>
                      </>
                    ) : (
                      <p className="mt-2 text-slate-600">
                        No location shared yet. When they share from the child dashboard, you&apos;ll see the
                        place and time here.
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  )
}
