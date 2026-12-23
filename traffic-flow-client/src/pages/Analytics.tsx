import { useCallback, useEffect, useMemo, useRef, useState, type ElementType } from 'react'
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  Calendar,
  CheckCircle,
  Clock,
  FileText,
  Loader2,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  RefreshCw,
  Users,
} from 'lucide-react'
import { Layout } from '../components/Layout'
import { LiveStatusBadge } from '../components/LiveStatusBadge'
import { usePageMeta } from '../hooks/usePageMeta'
import { useRealtime } from '../hooks/useRealtime'
import {
  getAnalytics,
  type AnalyticsResponse,
  type LiveIncidentFocusItem,
  type Severity,
} from '../lib/api'
import { SEVERITY_STYLES, TYPE_CONFIG } from '../utils/incidentMeta'
import { formatRelativeTime } from '../utils/time'

interface KpiCard {
  Icon: ElementType
  label: string
  value: string
  accent?: boolean
}

interface MappableIncident extends LiveIncidentFocusItem {
  latitude: number
  longitude: number
}

const SEVERITY_COLOR: Record<Severity, string> = {
  SEVERE: '#EF4444',
  MODERATE: '#F97316',
  LOW: '#22C55E',
}

export default function Analytics() {
  usePageMeta(
    'Traffic Analytics — TrafficFlow',
    'Explore live traffic analytics, peak congestion hours, weekly incident trends, and top reported locations.',
  )
  return (
    <Layout>
      <MainArea />
    </Layout>
  )
}

function MainArea() {
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [peakTip, setPeakTip] = useState(false)
  const [incidentTip, setIncidentTip] = useState(false)

  const refreshTimerRef = useRef<number | null>(null)
  const lastRefreshAtRef = useRef<number>(0)

  const scheduleSilentRefresh = useCallback(() => {
    if (refreshTimerRef.current !== null) return

    const elapsed = Date.now() - lastRefreshAtRef.current
    const waitMs = elapsed >= 2000 ? 0 : 2000 - elapsed

    refreshTimerRef.current = window.setTimeout(() => {
      refreshTimerRef.current = null
      lastRefreshAtRef.current = Date.now()
      getAnalytics()
        .then(data => {
          setAnalytics(data)
        })
        .catch(() => {
          // Keep existing analytics on screen if silent refresh fails
        })
    }, waitMs)
  }, [])

  const { status: realtimeStatus } = useRealtime({
    'report:created': scheduleSilentRefresh,
    'report:updated': scheduleSilentRefresh,
    'comment:created': scheduleSilentRefresh,
  })

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current)
      }
    }
  }, [])

  const mappableIncidents = useMemo<MappableIncident[]>(
    () =>
      (analytics?.recentActiveIncidents ?? []).filter(
        (item): item is MappableIncident =>
          typeof item.latitude === 'number' && typeof item.longitude === 'number',
      ),
    [analytics],
  )

  useEffect(() => {
    let cancelled = false

    getAnalytics()
      .then(data => {
        if (!cancelled) {
          setAnalytics(data)
          setError(null)
          setLoading(false)
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load analytics.')
          setLoading(false)
        }
      })

    const interval = window.setInterval(() => {
      setNowMs(Date.now())
    }, 60_000)

    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [])

  function handleRetry() {
    setLoading(true)
    setError(null)
    getAnalytics()
      .then(data => {
        setAnalytics(data)
        setError(null)
      })
      .catch(err => {
        setError(err instanceof Error ? err.message : 'Failed to load analytics.')
      })
      .finally(() => {
        setLoading(false)
      })
  }

  if (loading) {
    return (
      <div className="flex-1 overflow-y-auto p-6">
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 size={24} className="text-[#2563EB] animate-spin" />
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Loading live system analytics...
          </p>
        </div>
      </div>
    )
  }

  if (error || !analytics) {
    return (
      <div className="flex-1 overflow-y-auto p-6">
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-8 text-center max-w-lg mx-auto">
          <AlertCircle size={24} className="text-[#EF4444] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1">
            Could not load analytics
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-4">
            {error ?? 'No analytics data returned.'}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
          >
            <RefreshCw size={13} />
            Try again
          </button>
        </div>
      </div>
    )
  }

  const {
    summary,
    byType,
    reportsPerDay,
    peakHours,
    topDay,
    topLocations,
    recentActiveIncidents,
  } = analytics

  const kpiCards: KpiCard[] = [
    { Icon: Users,         label: 'Total Users',      value: summary.totalUsers.toLocaleString() },
    { Icon: FileText,      label: 'Total Reports',    value: summary.totalReports.toLocaleString() },
    { Icon: AlertTriangle, label: 'Active Incidents', value: summary.activeIncidents.toLocaleString() },
    { Icon: CheckCircle,   label: 'Resolution Rate',  value: `${summary.resolutionRate}%`, accent: true },
    { Icon: AlertOctagon,  label: 'Severe Incidents', value: summary.severeCount.toLocaleString() },
    { Icon: MessageCircle, label: 'Total Comments',   value: summary.totalComments.toLocaleString() },
  ]

  const maxHourCount = peakHours.reduce((max, item) => Math.max(max, item.count), 0)
  const peakHourEntry = peakHours.reduce(
    (best, item) => (item.count > best.count ? item : best),
    peakHours[0] ?? { hour: '12AM', hour24: 0, count: 0 },
  )
  const hasHourlyData = maxHourCount > 0

  const maxDayCount = reportsPerDay.reduce((max, item) => Math.max(max, item.count), 0)
  const hasWeeklyData = maxDayCount > 0

  const donutSegments = byType.reduce<
    { label: string; count: number; pct: number; color: string; offset: number }[]
  >((acc, item) => {
    const prevOffset =
      acc.length > 0 ? acc[acc.length - 1].offset + acc[acc.length - 1].pct : 0
    acc.push({
      label: item.type,
      count: item.count,
      pct: item.percentage,
      color: TYPE_CONFIG[item.type].color,
      offset: prevOffset,
    })
    return acc
  }, [])

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">System Analytics</h1>
            <LiveStatusBadge status={realtimeStatus} />
          </div>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1 max-w-lg">
            Real-time intelligence computed from community-submitted traffic reports and activity.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[#0F172A] dark:text-[#F8FAFC] shrink-0">
          <Calendar size={12} className="text-[#2563EB]" />
          Last 7 days
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        {kpiCards.map(({ Icon, label, value, accent }) => (
          <div key={label} className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider leading-tight">
                {label}
              </p>
              <Icon size={14} className="text-[#94A3B8]" />
            </div>
            <div className="flex items-end gap-1.5">
              <span className={`text-xl font-bold ${accent ? 'text-[#22C55E]' : 'text-[#0F172A] dark:text-[#F8FAFC]'}`}>
                {value}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Heatmap card */}
      <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <MapIcon size={16} className="text-[#2563EB]" />
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Urban Congestion Heatmap (Live Incidents)
            </h2>
          </div>
          <div className="flex items-center gap-4">
            {[
              { label: 'Severe', color: '#EF4444' },
              { label: 'Moderate', color: '#F97316' },
              { label: 'Low', color: '#22C55E' },
            ].map(l => (
              <div key={l.label} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: l.color }} />
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">{l.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-4">
          {mappableIncidents.length === 0 ? (
            <div className="flex-1 rounded-xl min-h-[280px] bg-[#0a1020] flex flex-col items-center justify-center gap-2 p-6 text-center">
              <MapPin size={22} className="text-[#64748B]" />
              <p className="text-xs font-semibold text-white">No geolocated active incidents</p>
              <p className="text-[11px] text-[#94A3B8] max-w-xs">
                Active or monitoring incidents with coordinates will appear plotted here automatically.
              </p>
            </div>
          ) : (
            <HeatmapCanvas incidents={mappableIncidents} />
          )}

          <div className="lg:w-72 bg-[#0F172A] dark:bg-[#0a0f1a] rounded-xl p-4">
            <p className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest mb-3">
              Live Incidents Focus
            </p>
            {recentActiveIncidents.length === 0 ? (
              <p className="text-xs text-[#64748B] italic">
                No active or monitoring incidents right now.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {recentActiveIncidents.map(item => {
                  const typeCfg = TYPE_CONFIG[item.type]
                  const sevStyle = SEVERITY_STYLES[item.severity]
                  const TypeIcon = typeCfg.Icon
                  return (
                    <div key={item.id} className="flex items-start gap-2.5">
                      <div
                        className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5"
                        style={{ backgroundColor: typeCfg.color + '22' }}
                      >
                        <TypeIcon size={12} style={{ color: typeCfg.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                          <span
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0"
                            style={{ color: sevStyle.color, backgroundColor: sevStyle.bg }}
                          >
                            {sevStyle.label}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#94A3B8] truncate mt-0.5">
                          {item.location}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-[#64748B]">
                          <span>{item.type}</span>
                          <span>·</span>
                          <span className="text-[#EF4444] font-semibold">{item.delay}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Clock size={9} />
                            {formatRelativeTime(item.createdAt, nowMs)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom 3 charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* Peak Congestion */}
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Peak Congestion</h3>
              <span className="text-[10px] bg-[#F1F5F9] dark:bg-[#334155] text-[#64748B] dark:text-[#94A3B8] font-semibold px-2 py-0.5 rounded-full">
                UTC
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPeakTip(p => !p)}
              aria-label="Toggle peak summary"
              className="text-[#94A3B8] hover:text-[#2563EB] transition-colors"
            >
              <MoreHorizontal size={15} />
            </button>
          </div>
          {peakTip && (
            <p className="text-[11px] text-[#2563EB] bg-blue-50 dark:bg-blue-900/20 rounded-lg px-2.5 py-1.5 mb-3">
              {hasHourlyData
                ? `Highest report volume at ${peakHourEntry.hour} UTC (${peakHourEntry.count} report${peakHourEntry.count === 1 ? '' : 's'}).`
                : 'No hourly report timestamps recorded yet.'}
            </p>
          )}
          {!hasHourlyData ? (
            <div className="flex-1 min-h-[140px] flex items-center justify-center text-xs text-[#94A3B8] italic">
              No hourly report activity yet.
            </div>
          ) : (
            <>
              <div className="flex items-end gap-1 h-28">
                {peakHours.map(({ hour, count }) => {
                  const isPeak = count === maxHourCount && count > 0
                  const pct = count > 0 ? Math.max(12, Math.round((count / maxHourCount) * 100)) : 4
                  return (
                    <div
                      key={hour}
                      title={`${hour} UTC: ${count} report${count === 1 ? '' : 's'}`}
                      className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                    >
                      <div
                        className="w-full rounded-sm transition-all duration-300"
                        style={{
                          height: `${pct}%`,
                          backgroundColor: isPeak ? '#EF4444' : count > 0 ? '#2563EB' : '#94A3B8',
                          opacity: isPeak ? 1 : count > 0 ? 0.55 : 0.2,
                        }}
                      />
                    </div>
                  )
                })}
              </div>
              <div className="flex justify-between mt-2">
                <span className="text-[10px] text-[#94A3B8]">12AM UTC</span>
                <span className="text-[10px] text-[#94A3B8]">12PM UTC</span>
                <span className="text-[10px] text-[#94A3B8]">11PM UTC</span>
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-3">
                Peak hour (UTC):{' '}
                <span className="font-semibold text-[#EF4444]">
                  {peakHourEntry.hour} ({peakHourEntry.count})
                </span>
              </p>
            </>
          )}
        </div>

        {/* Weekly Traffic */}
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Weekly Traffic</h3>
            <span className="text-[10px] bg-blue-50 dark:bg-blue-900/30 text-[#2563EB] font-semibold px-2 py-0.5 rounded-full">
              Last 7 days
            </span>
          </div>
          {!hasWeeklyData ? (
            <div className="flex-1 min-h-[140px] flex items-center justify-center text-xs text-[#94A3B8] italic">
              No reports in the last 7 days.
            </div>
          ) : (
            <>
              <div className="flex items-end gap-2 h-28">
                {reportsPerDay.map(({ date, day, count }) => {
                  const isPeak = Boolean(topDay && topDay.startsWith(day) && count > 0)
                  const pct = count > 0 ? Math.max(12, Math.round((count / maxDayCount) * 100)) : 4
                  return (
                    <div
                      key={date}
                      title={`${date} (${day}): ${count} report${count === 1 ? '' : 's'}`}
                      className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <div
                        className="w-full rounded-md transition-all duration-300"
                        style={{
                          height: `${pct}%`,
                          backgroundColor: '#2563EB',
                          opacity: isPeak ? 1 : count > 0 ? 0.55 : 0.15,
                        }}
                      />
                      <span className={`text-[10px] ${isPeak ? 'font-bold text-[#2563EB]' : 'text-[#94A3B8]'}`}>
                        {day}
                      </span>
                    </div>
                  )
                })}
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-3">
                Highest traffic:{' '}
                <span className="font-semibold text-[#2563EB]">{topDay ?? 'None'}</span>
              </p>
            </>
          )}
        </div>

        {/* Incident Frequency Donut */}
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Incident Frequency</h3>
            <button
              type="button"
              onClick={() => setIncidentTip(p => !p)}
              aria-label="Toggle incident summary"
              className="text-[#94A3B8] hover:text-[#2563EB] transition-colors"
            >
              <MoreHorizontal size={15} />
            </button>
          </div>
          {incidentTip && (
            <p className="text-[11px] text-[#2563EB] bg-blue-50 dark:bg-blue-900/20 rounded-lg px-2.5 py-1.5 mb-3">
              {summary.totalReports} total report{summary.totalReports === 1 ? '' : 's'} recorded in database.
            </p>
          )}
          {summary.totalReports === 0 ? (
            <div className="flex-1 min-h-[140px] flex items-center justify-center text-xs text-[#94A3B8] italic">
              No incidents recorded yet.
            </div>
          ) : (
            <div className="flex items-center gap-4 my-auto">
              <div className="relative w-24 h-24 shrink-0">
                <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                  {donutSegments.map(({ label, pct, color, offset }) => (
                    <circle
                      key={label}
                      cx="18"
                      cy="18"
                      r="15.9"
                      fill="none"
                      stroke={color}
                      strokeWidth="3.5"
                      strokeDasharray={`${pct} ${100 - pct}`}
                      strokeDashoffset={-offset}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {summary.totalReports}
                  </span>
                  <span className="text-[9px] text-[#94A3B8]">total</span>
                </div>
              </div>
              <div className="flex flex-col gap-2 flex-1">
                {donutSegments.map(({ label, count, pct, color }) => (
                  <div key={label} className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                    <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] flex-1">{label}</span>
                    <span className="text-[11px] text-[#94A3B8]">{count}</span>
                    <span className="text-[11px] font-bold text-[#0F172A] dark:text-[#F8FAFC] w-9 text-right">
                      {pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top Locations */}
      <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Top Reported Locations</h3>
          <span className="text-[10px] text-[#94A3B8] uppercase tracking-wider">By report count</span>
        </div>
        {topLocations.length === 0 ? (
          <p className="text-xs text-[#94A3B8] italic">No location data recorded yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            {topLocations.map(loc => (
              <div
                key={loc.location}
                className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl px-3.5 py-3 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin size={13} className="text-[#2563EB] shrink-0" />
                  <span className="text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate">
                    {loc.location}
                  </span>
                </div>
                <span className="text-xs font-bold text-[#2563EB] shrink-0">{loc.count}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

interface ProjectedPoint {
  x: number
  y: number
  color: string
  label: string
  intensity: number
}

function projectIncidents(incidents: MappableIncident[]): ProjectedPoint[] {
  if (incidents.length === 0) return []

  let minLat = incidents[0].latitude
  let maxLat = incidents[0].latitude
  let minLng = incidents[0].longitude
  let maxLng = incidents[0].longitude

  for (const inc of incidents) {
    if (inc.latitude < minLat) minLat = inc.latitude
    if (inc.latitude > maxLat) maxLat = inc.latitude
    if (inc.longitude < minLng) minLng = inc.longitude
    if (inc.longitude > maxLng) maxLng = inc.longitude
  }

  const latSpan = maxLat - minLat
  const lngSpan = maxLng - minLng

  return incidents.map(inc => {
    const nx = lngSpan > 0.0001 ? (inc.longitude - minLng) / lngSpan : 0.5
    const ny = latSpan > 0.0001 ? (maxLat - inc.latitude) / latSpan : 0.5
    const intensity =
      inc.severity === 'SEVERE' ? 1.0 : inc.severity === 'MODERATE' ? 0.72 : 0.45

    return {
      x: 0.14 + nx * 0.72,
      y: 0.16 + ny * 0.68,
      color: SEVERITY_COLOR[inc.severity],
      label: inc.location,
      intensity,
    }
  })
}

function drawHeatmapFrame(
  canvas: HTMLCanvasElement,
  points: ProjectedPoint[],
  time: number,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const W = canvas.width
  const H = canvas.height
  if (W === 0 || H === 0) return
  const dpr = window.devicePixelRatio || 1

  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#0a1020'
  ctx.fillRect(0, 0, W, H)

  // Subtle coordinate grid
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.08)'
  ctx.lineWidth = 1 * dpr
  const step = 36 * dpr
  for (let gx = step; gx < W; gx += step) {
    ctx.beginPath()
    ctx.moveTo(gx, 0)
    ctx.lineTo(gx, H)
    ctx.stroke()
  }
  for (let gy = step; gy < H; gy += step) {
    ctx.beginPath()
    ctx.moveTo(0, gy)
    ctx.lineTo(W, gy)
    ctx.stroke()
  }

  // Soft radial thermal glow around plotted coordinates
  for (const pt of points) {
    const cx = pt.x * W
    const cy = pt.y * H
    const radius = (42 + pt.intensity * 26) * dpr
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius)
    grad.addColorStop(0, `${pt.color}66`)
    grad.addColorStop(0.45, `${pt.color}28`)
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.fill()
  }

  // Pulsing incident markers + location captions
  ctx.font = `bold ${9 * dpr}px "Inter", system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'

  points.forEach((pt, idx) => {
    const cx = pt.x * W
    const cy = pt.y * H
    const pulse = Math.sin(time * 0.003 + idx * 1.4) * 0.5 + 0.5

    ctx.beginPath()
    ctx.arc(cx, cy, (9 + pulse * 6) * dpr, 0, Math.PI * 2)
    ctx.globalAlpha = 0.25 - pulse * 0.15
    ctx.fillStyle = pt.color
    ctx.fill()
    ctx.globalAlpha = 1

    ctx.beginPath()
    ctx.arc(cx, cy, 5 * dpr, 0, Math.PI * 2)
    ctx.fillStyle = pt.color
    ctx.fill()

    ctx.beginPath()
    ctx.arc(cx, cy, 2 * dpr, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()

    const shortLabel = pt.label.length > 26 ? `${pt.label.slice(0, 24)}…` : pt.label
    const tw = ctx.measureText(shortLabel).width + 10 * dpr
    ctx.fillStyle = 'rgba(10, 16, 32, 0.82)'
    ctx.beginPath()
    ctx.roundRect(cx - tw / 2, cy - 22 * dpr, tw, 14 * dpr, 4 * dpr)
    ctx.fill()
    ctx.fillStyle = '#E2E8F0'
    ctx.fillText(shortLabel, cx, cy - 10 * dpr)
  })
}

function HeatmapCanvas({ incidents }: { incidents: MappableIncident[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const points = projectIncidents(incidents)
    let frameId = 0

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      const rect = container.getBoundingClientRect()
      canvas.width = rect.width * dpr
      canvas.height = rect.height * dpr
      canvas.style.width = `${rect.width}px`
      canvas.style.height = `${rect.height}px`
    }

    const renderLoop = (time: number) => {
      drawHeatmapFrame(canvas, points, time)
      frameId = requestAnimationFrame(renderLoop)
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(container)
    frameId = requestAnimationFrame(renderLoop)

    return () => {
      ro.disconnect()
      cancelAnimationFrame(frameId)
    }
  }, [incidents])

  return (
    <div ref={containerRef} className="flex-1 rounded-xl overflow-hidden relative min-h-[280px] bg-[#0a1020]">
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  )
}
