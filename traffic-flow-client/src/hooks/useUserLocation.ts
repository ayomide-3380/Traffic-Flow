import { useCallback, useEffect, useRef, useState } from 'react'
import type { Coordinates } from '../lib/geo'

export type LocationStatus =
  | 'locating'
  | 'granted'
  | 'denied'
  | 'unavailable'
  | 'timeout'

export interface UseUserLocationResult {
  status: LocationStatus
  coords: Coordinates
  accuracyMeters: number | null
  retry: () => void
}

export const FALLBACK_IBADAN_COORDS: Coordinates = {
  lat: 7.3775,
  lng: 3.947,
}

const STORAGE_KEY = 'trafficflow_last_location_v1'

const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10_000,
  maximumAge: 60_000,
}

interface CachedLocation {
  lat: number
  lng: number
  accuracyMeters: number | null
}

function readCachedLocation(): CachedLocation | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedLocation>
    if (
      typeof parsed.lat === 'number' &&
      Number.isFinite(parsed.lat) &&
      typeof parsed.lng === 'number' &&
      Number.isFinite(parsed.lng)
    ) {
      return {
        lat: parsed.lat,
        lng: parsed.lng,
        accuracyMeters:
          typeof parsed.accuracyMeters === 'number' &&
          Number.isFinite(parsed.accuracyMeters)
            ? parsed.accuracyMeters
            : null,
      }
    }
    return null
  } catch {
    return null
  }
}

function writeCachedLocation(entry: CachedLocation): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entry))
  } catch {
    // ignore storage errors
  }
}

export function getInitialUserCoords(): Coordinates {
  const cached = readCachedLocation()
  return cached ? { lat: cached.lat, lng: cached.lng } : FALLBACK_IBADAN_COORDS
}

function mapGeolocationError(err: GeolocationPositionError): LocationStatus {
  if (err.code === err.PERMISSION_DENIED) return 'denied'
  if (err.code === err.TIMEOUT) return 'timeout'
  return 'unavailable'
}

export function useUserLocation(
  onCoordsChange?: (coords: Coordinates) => void,
): UseUserLocationResult {
  const initialCached = readCachedLocation()
  const hasGeolocation =
    typeof navigator !== 'undefined' && Boolean(navigator.geolocation)

  const [status, setStatus] = useState<LocationStatus>(() =>
    hasGeolocation ? 'locating' : 'unavailable',
  )
  const [coords, setCoords] = useState<Coordinates>(() =>
    initialCached
      ? { lat: initialCached.lat, lng: initialCached.lng }
      : FALLBACK_IBADAN_COORDS,
  )
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(() =>
    initialCached ? initialCached.accuracyMeters : null,
  )

  const mountedRef = useRef(true)
  const onCoordsChangeRef = useRef(onCoordsChange)

  useEffect(() => {
    onCoordsChangeRef.current = onCoordsChange
  })

  const handleSuccess = useCallback((position: GeolocationPosition) => {
    if (!mountedRef.current) return
    const nextCoords: Coordinates = {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
    }
    const nextAccuracy = Number.isFinite(position.coords.accuracy)
      ? Math.round(position.coords.accuracy)
      : null

    writeCachedLocation({
      lat: nextCoords.lat,
      lng: nextCoords.lng,
      accuracyMeters: nextAccuracy,
    })

    setCoords(nextCoords)
    setAccuracyMeters(nextAccuracy)
    setStatus('granted')
    onCoordsChangeRef.current?.(nextCoords)
  }, [])

  const handleError = useCallback((err: GeolocationPositionError) => {
    if (!mountedRef.current) return
    setStatus(mapGeolocationError(err))
    setCoords(FALLBACK_IBADAN_COORDS)
    setAccuracyMeters(null)
    onCoordsChangeRef.current?.(FALLBACK_IBADAN_COORDS)
  }, [])

  useEffect(() => {
    mountedRef.current = true
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        handleSuccess,
        handleError,
        GEOLOCATION_OPTIONS,
      )
    }
    return () => {
      mountedRef.current = false
    }
  }, [handleSuccess, handleError])

  const retry = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable')
      setCoords(FALLBACK_IBADAN_COORDS)
      setAccuracyMeters(null)
      onCoordsChangeRef.current?.(FALLBACK_IBADAN_COORDS)
      return
    }
    setStatus('locating')
    navigator.geolocation.getCurrentPosition(
      handleSuccess,
      handleError,
      GEOLOCATION_OPTIONS,
    )
  }, [handleSuccess, handleError])

  return { status, coords, accuracyMeters, retry }
}
