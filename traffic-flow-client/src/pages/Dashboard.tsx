import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Crosshair,
  Layers,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { LiveStatusBadge } from '../components/LiveStatusBadge'
import { useAppState } from '../context/appState'
import { usePageMeta } from '../hooks/usePageMeta'
import { useRealtime } from '../hooks/useRealtime'
import {
  getInitialUserCoords,
  useUserLocation,
  type LocationStatus,
} from '../hooks/useUserLocation'
import { getReports, type ApiReport } from '../lib/api'
import {
  formatDistanceAway,
  getNearestIncidents,
  haversineDistanceKm,
  type Coordinates,
} from '../lib/geo'
import { SEVERITY_STYLES, TYPE_CONFIG } from '../utils/incidentMeta'
import {
  countRealActiveReports,
  mergeCreatedReport,
  removeDeletedReports,
} from '../utils/reports'
import { formatRelativeTime } from '../utils/time'

const MEANINGFUL_MOVE_KM = 0.1

export default function Dashboard() {
  usePageMeta(
    'Live Traffic Map — TrafficFlow',
    'Interactive satellite and roadmap traffic view with your live location, nearby incidents, and real-time road updates.',
  )
  const [mapCoords, setMapCoords] = useState<Coordinates>(() => getInitialUserCoords())

  const handleCoordsChange = useCallback((nextCoords: Coordinates) => {
    setMapCoords(prev =>
      haversineDistanceKm(prev, nextCoords) > MEANINGFUL_MOVE_KM ? nextCoords : prev,
    )
  }, [])

  const { status, coords, accuracyMeters, retry } = useUserLocation(handleCoordsChange)

  return (
    <Layout>
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <MapArea
          mapCoords={mapCoords}
          status={status}
          accuracyMeters={accuracyMeters}
          onRetry={retry}
        />
        <RightPanel userCoords={coords} />
      </div>
    </Layout>
  )
}

interface MapAreaProps {
  mapCoords: Coordinates
  status: LocationStatus
  accuracyMeters: number | null
  onRetry: () => void
}

function MapArea({ mapCoords, status, accuracyMeters, onRetry }: MapAreaProps) {
  const { mapStyle } = useAppState()
  const [zoom, setZoom] = useState(14)
  const [mapMode, setMapMode] = useState<'k' | 'm'>(
    mapStyle === 'Standard' ? 'm' : 'k',
  )

  const mapSrc = `https://maps.google.com/maps?q=${mapCoords.lat},${mapCoords.lng}&t=${mapMode}&z=${zoom}&output=embed`
  const isErrorState =
    status === 'denied' || status === 'unavailable' || status === 'timeout'

  return (
    <div className="flex-1 relative overflow-hidden bg-[#090e18]">
      {/* Location status bar — single non-overlapping row */}
      <div className="absolute top-3 left-3 right-3 z-20 flex items-center gap-2 pointer-events-none">
        <div className="pointer-events-auto flex-1 min-w-0 inline-flex items-center gap-2 bg-black/75 backdrop-blur-md border border-white/15 rounded-xl px-3 min-h-[40px] text-xs text-white shadow-lg overflow-hidden">
          {status === 'locating' ? (
            <>
              <Loader2 size={13} className="text-[#3B82F6] animate-spin shrink-0" />
              <span className="text-gray-200 truncate">Locating…</span>
            </>
          ) : status === 'granted' ? (
            <>
              <span className="w-2 h-2 rounded-full bg-[#22C55E] shrink-0" />
              <span className="text-gray-100 font-medium truncate">
                {accuracyMeters !== null
                  ? `Using your location (±${accuracyMeters} m)`
                  : 'Using your location'}
              </span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-[#EAB308] shrink-0" />
              <span className="text-amber-200 truncate" title="Location blocked. Showing Ibadan. Allow location in your browser settings">
                <span className="sm:hidden">Showing Ibadan (location blocked)</span>
                <span className="hidden sm:inline">
                  Location blocked. Showing Ibadan. Allow location in your browser settings
                </span>
              </span>
              <button
                type="button"
                onClick={onRetry}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-[11px] font-semibold text-white transition-colors"
              >
                <RefreshCw size={11} />
                <span className="hidden sm:inline">Try again</span>
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onRetry}
          disabled={status === 'locating'}
          aria-label="Use my location"
          title="Use my location"
          className="pointer-events-auto shrink-0 inline-flex items-center justify-center gap-1.5 min-w-[40px] min-h-[40px] sm:px-3 rounded-xl bg-black/75 hover:bg-black/90 backdrop-blur-md border border-white/15 text-xs font-semibold text-white disabled:opacity-60 transition-colors shadow-lg"
        >
          <Navigation size={14} className="text-[#3B82F6] shrink-0" />
          <span className="hidden sm:inline whitespace-nowrap">Use my location</span>
        </button>
      </div>

      {/* Crop only the top strip (Google's grey info card) while keeping the bottom attribution visible */}
      <div className="absolute inset-0 overflow-hidden">
        <iframe
          title="Traffic Map"
          src={mapSrc}
          className="w-full border-0 -mt-[68px] h-[calc(100%+68px)]"
          allowFullScreen
        />
      </div>

      <div className="absolute inset-0 bg-[#0a0f1a]/20 pointer-events-none z-10" />

      {/* Layer toggle */}
      <button
        onClick={() => setMapMode(prev => (prev === 'k' ? 'm' : 'k'))}
        title={mapMode === 'k' ? 'Switch to Roadmap' : 'Switch to Satellite'}
        aria-label="Toggle map layer"
        className="absolute bottom-44 right-4 z-20 p-2.5 rounded-xl bg-black/60 backdrop-blur-sm border border-white/10 text-gray-300 hover:text-white hover:bg-white/10 transition-all"
      >
        <Layers size={15} />
      </button>

      {/* Zoom controls */}
      <div className="absolute bottom-20 right-4 z-20">
        <div className="flex flex-col bg-black/60 backdrop-blur-sm border border-white/10 rounded-xl overflow-hidden">
          <button
            onClick={() => setZoom(z => Math.min(20, z + 1))}
            disabled={zoom >= 20}
            className="p-2.5 text-gray-300 hover:text-white hover:bg-white/10 disabled:opacity-40 transition-all"
            aria-label="Zoom in"
          >
            <Plus size={15} />
          </button>
          <div className="h-px bg-white/10" />
          <button
            onClick={() => setZoom(z => Math.max(5, z - 1))}
            disabled={zoom <= 5}
            className="p-2.5 text-gray-300 hover:text-white hover:bg-white/10 disabled:opacity-40 transition-all"
            aria-label="Zoom out"
          >
            <Minus size={15} />
          </button>
        </div>
      </div>

      {/* FAB — re-requests location and recentres */}
      <button
        className={`absolute bottom-5 right-4 z-20 w-11 h-11 rounded-full flex items-center justify-center shadow-lg transition-colors ${
          isErrorState
            ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-900/40'
            : 'bg-[#2563EB] hover:bg-blue-700 shadow-blue-900/40'
        }`}
        aria-label="Use my location"
        title="Use my location"
        onClick={onRetry}
      >
        <Crosshair size={18} className="text-white" />
      </button>
    </div>
  )
}

function RightPanel({ userCoords }: { userCoords: Coordinates }) {
  const navigate = useNavigate()

  const [reports, setReports] = useState<ApiReport[]>([])
  const [feedLoading, setFeedLoading] = useState(true)
  const [feedError, setFeedError] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const [feedFilter, setFeedFilter] = useState<'All' | 'SEVERE' | 'Active'>('All')

  useEffect(() => {
    let cancelled = false

    getReports()
      .then(data => {
        if (!cancelled) {
          setReports(data)
          setFeedError(null)
          setFeedLoading(false)
        }
      })
      .catch(err => {
        if (!cancelled) {
          setFeedError(err instanceof Error ? err.message : 'Failed to load live feed.')
          setFeedLoading(false)
        }
      })

    const interval = window.setInterval(() => {
      setNowMs(Date.now())
    }, 60_000)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        getReports()
          .then(data => {
            if (!cancelled) setReports(data)
          })
          .catch(() => {
            // Keep existing reports on screen during silent refreshes
          })
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      cancelled = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  function retryFeed() {
    setFeedLoading(true)
    setFeedError(null)
    getReports()
      .then(data => {
        setReports(data)
        setFeedError(null)
      })
      .catch(err => {
        setFeedError(err instanceof Error ? err.message : 'Failed to load live feed.')
      })
      .finally(() => {
        setFeedLoading(false)
      })
  }

  const silentRefetch = () => {
    getReports()
      .then(data => {
        setReports(data)
      })
      .catch(() => {
        // Keep existing reports on screen during silent refreshes
      })
  }

  const { status: realtimeStatus } = useRealtime({
    'report:created': incoming => {
      setReports(prev => mergeCreatedReport(prev, incoming))
    },
    'report:updated': updated => {
      setReports(prev =>
        prev.map(r =>
          r.id === updated.id
            ? {
                ...r,
                upvotes: updated.upvotes,
                status: updated.status,
                delay: updated.delay,
                verified: updated.verified,
              }
            : r,
        ),
      )
    },
    'report:deleted': event => {
      setReports(prev => removeDeletedReports(prev, event.ids))
      silentRefetch()
    },
    'comment:created': event => {
      setReports(prev =>
        prev.map(r =>
          r.id === event.reportId
            ? { ...r, commentCount: event.commentCount }
            : r,
        ),
      )
    },
  })

  const nearby = useMemo(
    () => getNearestIncidents(userCoords, reports, 5),
    [userCoords, reports],
  )

  const activeIncidentCount = useMemo(
    () => countRealActiveReports(reports),
    [reports],
  )

  const feedItems = reports.filter(r => {
    if (feedFilter === 'SEVERE') return r.severity === 'SEVERE'
    if (feedFilter === 'Active') return r.status === 'Active'
    return r.status !== 'Resolved'
  })

  function cycleFilter() {
    setFeedFilter(prev =>
      prev === 'All' ? 'SEVERE' : prev === 'SEVERE' ? 'Active' : 'All',
    )
  }

  return (
    <aside className="hidden md:flex w-72 lg:w-80 shrink-0 bg-white dark:bg-[#111827] border-l border-[#E2E8F0] dark:border-[#334155] flex-col overflow-y-auto">
      <div className="p-5 border-b border-[#E2E8F0] dark:border-[#334155]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            Plan a route
          </h2>
          {!feedLoading && !feedError && (
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              {activeIncidentCount} active
            </span>
          )}
        </div>
        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed mb-4">
          {feedLoading
            ? 'Checking live incidents near you…'
            : feedError
              ? 'Open Route Planner to preview origins and destinations.'
              : activeIncidentCount === 0
                ? 'No live reports yet. Be the first to report.'
                : `${activeIncidentCount} active live report${activeIncidentCount === 1 ? '' : 's'} currently tracked across the network.`}
        </p>
        <Link
          to="/route-planner"
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-xs font-semibold text-white transition-colors"
        >
          <Navigation size={13} />
          Plan a route
        </Link>
      </div>

      {/* Nearby incidents */}
      <div className="p-5 border-b border-[#E2E8F0] dark:border-[#334155]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5">
            <MapPin size={14} className="text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Nearby incidents
            </h3>
          </div>
          {nearby.maxDistanceKm !== null && (
            <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              Within {nearby.maxDistanceKm.toFixed(1)} km
            </span>
          )}
        </div>

        {feedLoading ? (
          <div className="flex items-center gap-2 py-3 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <Loader2 size={13} className="animate-spin text-[#2563EB]" />
            Calculating nearby incidents...
          </div>
        ) : nearby.items.length === 0 ? (
          <p className="text-xs text-[#94A3B8] py-2">
            No geolocated incidents nearby.
          </p>
        ) : (
          <div className="space-y-2">
            {nearby.items.map(({ report, distanceKm }) => {
              const cfg = TYPE_CONFIG[report.type]
              const sev = SEVERITY_STYLES[report.severity]
              const Icon = cfg.Icon
              return (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => navigate('/reports')}
                  className="w-full text-left bg-[#F8FAFC] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl p-3 hover:border-[#2563EB]/40 transition-colors"
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: cfg.color + '1a' }}
                    >
                      <Icon size={13} style={{ color: cfg.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {report.title}
                        </p>
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0"
                          style={{ color: sev.color, backgroundColor: sev.bg }}
                        >
                          {sev.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                        {report.location}
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="text-[10px] font-semibold text-[#2563EB]">
                          {formatDistanceAway(distanceKm)}
                        </span>
                        {report.isDemo ? (
                          <span
                            title="Sample reports are read-only"
                            className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400"
                          >
                            Sample
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold" style={{ color: report.delay === 'Cleared' ? '#22C55E' : '#EF4444' }}>
                            {report.delay}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Live Feed */}
      <div className="p-5 flex-1">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Live Feed</h3>
            <LiveStatusBadge status={realtimeStatus} />
          </div>
          <button
            onClick={cycleFilter}
            className="flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#2563EB] transition-colors"
            title="Cycle feed filter"
          >
            <SlidersHorizontal size={12} />
            {feedFilter === 'All' ? 'Filter' : feedFilter}
          </button>
        </div>

        {feedLoading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <Loader2 size={14} className="animate-spin text-[#2563EB]" />
            Loading live feed...
          </div>
        ) : feedError ? (
          <div className="bg-[#F8FAFC] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl p-4 text-center">
            <p className="text-xs text-[#EF4444] mb-2">{feedError}</p>
            <button
              onClick={retryFeed}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
            >
              <RefreshCw size={12} />
              Try again
            </button>
          </div>
        ) : feedItems.length === 0 ? (
          <div className="text-center py-8 text-xs text-[#94A3B8]">
            No active incidents match this filter.
          </div>
        ) : (
          <div className="space-y-3">
            {feedItems.map(item => {
              const cfg = TYPE_CONFIG[item.type]
              const Icon = cfg.Icon
              return (
                <div
                  key={item.id}
                  onClick={() => navigate('/reports')}
                  className="bg-[#F8FAFC] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl p-4 hover:scale-[1.02] transition-transform cursor-pointer shadow-sm hover:shadow-md"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: cfg.color + '1a' }}
                    >
                      <Icon size={15} style={{ color: cfg.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] leading-tight">
                          {item.title}
                        </p>
                        {item.isDemo ? (
                          <span
                            title="Sample reports are read-only"
                            className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 whitespace-nowrap shrink-0 mt-0.5"
                          >
                            Sample
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#94A3B8] whitespace-nowrap shrink-0 mt-0.5">
                            {formatRelativeTime(item.createdAt, nowMs)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </aside>
  )
}
