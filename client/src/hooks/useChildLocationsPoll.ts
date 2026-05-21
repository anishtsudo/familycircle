import { isAxiosError } from 'axios'
import { useEffect, useState } from 'react'
import { toast } from '../context/ToastContext'
import { fetchChildLocationsLatest } from '../lib/api'
import { getApiErrorMessage } from '../lib/errors'
import type { ChildLatestLocation } from '../types'

const POLL_INTERVAL_MS = 30_000

/** Refetches linked children’s latest locations on an interval while `enabled` is true. Pauses polling when the document is hidden and catches up when it becomes visible again. */
export function useChildLocationsPoll(enabled: boolean) {
  const [locations, setLocations] = useState<ChildLatestLocation[] | null>(null)
  const [initialLoading, setInitialLoading] = useState(true)
  const [locationsRefreshing, setLocationsRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) {
      setInitialLoading(false)
      setLocationsRefreshing(false)
      return
    }

    let intervalId: ReturnType<typeof setInterval> | null = null
    let inFlight: AbortController | null = null

    const clearPollTimer = () => {
      if (intervalId !== null) {
        clearInterval(intervalId)
        intervalId = null
      }
    }

    const abortInFlight = () => {
      inFlight?.abort()
      inFlight = null
    }

    const load = async (isBackgroundRefresh: boolean) => {
      abortInFlight()
      const ac = new AbortController()
      inFlight = ac

      if (isBackgroundRefresh) {
        setLocationsRefreshing(true)
      } else {
        setInitialLoading(true)
        setError(null)
      }

      try {
        const rows = await fetchChildLocationsLatest({ signal: ac.signal })
        setLocations(rows)
        setError(null)
      } catch (err: unknown) {
        if (isAxiosError(err) && err.code === 'ERR_CANCELED') return
        const message = getApiErrorMessage(err)
        if (isBackgroundRefresh) {
          toast.error(message)
        } else {
          setError(message)
        }
      } finally {
        if (ac.signal.aborted) return
        setInitialLoading(false)
        setLocationsRefreshing(false)
      }
    }

    const startPollTimer = () => {
      clearPollTimer()
      intervalId = setInterval(() => {
        if (document.visibilityState !== 'visible') return
        void load(true)
      }, POLL_INTERVAL_MS)
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        clearPollTimer()
        return
      }
      void load(true)
      startPollTimer()
    }

    void load(false)
    startPollTimer()
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      clearPollTimer()
      abortInFlight()
    }
  }, [enabled])

  return {
    locations,
    initialLoading,
    locationsRefreshing,
    error,
  }
}
