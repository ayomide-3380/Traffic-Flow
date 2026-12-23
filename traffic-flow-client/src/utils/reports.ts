import type { ApiReport } from '../lib/api'

export const DEMO_FILL_TARGET = 5

export function mergeCreatedReport(
  prev: ApiReport[],
  incoming: ApiReport,
  options?: { preserveAuthorFlags?: boolean },
): ApiReport[] {
  if (prev.some(r => r.id === incoming.id)) return prev

  const normalized: ApiReport = options?.preserveAuthorFlags
    ? incoming
    : {
        ...incoming,
        userVote: 0,
        userSubmitted: false,
      }

  const combined = [normalized, ...prev]
  const realReports = combined.filter(r => !r.isDemo)
  const demoReports = combined.filter(r => r.isDemo)

  if (realReports.length >= DEMO_FILL_TARGET) {
    return realReports
  }

  const maxDemos = Math.max(0, DEMO_FILL_TARGET - realReports.length)
  return [...realReports, ...demoReports.slice(0, maxDemos)]
}

export function removeDeletedReports(
  prev: ApiReport[],
  ids: string[],
): ApiReport[] {
  if (ids.length === 0) return prev
  const removed = new Set(ids)
  return prev.filter(r => !removed.has(r.id))
}

export function countRealActiveReports(reports: ApiReport[]): number {
  return reports.filter(r => !r.isDemo && r.status !== 'Resolved').length
}
