import type { ApiReport } from './api'

export interface Coordinates {
  lat: number
  lng: number
}

export interface NearbyIncident {
  report: ApiReport
  distanceKm: number
}

const EARTH_RADIUS_KM = 6371

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.lat - a.lat)
  const dLng = toRadians(b.lng - a.lng)
  const lat1 = toRadians(a.lat)
  const lat2 = toRadians(b.lat)

  const sinDLat = Math.sin(dLat / 2)
  const sinDLng = Math.sin(dLng / 2)

  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function formatDistanceAway(distanceKm: number): string {
  return `${distanceKm.toFixed(1)} km away`
}

export function getNearestIncidents(
  userCoords: Coordinates,
  reports: ApiReport[],
  limit = 5,
): { items: NearbyIncident[]; maxDistanceKm: number | null } {
  const withDistance: NearbyIncident[] = []

  for (const report of reports) {
    if (
      typeof report.latitude !== 'number' ||
      typeof report.longitude !== 'number' ||
      !Number.isFinite(report.latitude) ||
      !Number.isFinite(report.longitude)
    ) {
      continue
    }

    const distanceKm = haversineDistanceKm(userCoords, {
      lat: report.latitude,
      lng: report.longitude,
    })

    withDistance.push({ report, distanceKm })
  }

  withDistance.sort((a, b) => a.distanceKm - b.distanceKm)
  const items = withDistance.slice(0, limit)
  const maxDistanceKm =
    items.length > 0 ? items[items.length - 1].distanceKm : null

  return { items, maxDistanceKm }
}
