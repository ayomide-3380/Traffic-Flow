import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  Clock,
  Filter,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  RefreshCw,
  Search,
  ThumbsUp,
  TrendingUp,
  User,
  X,
} from 'lucide-react'
import { Layout } from '../components/Layout'
import { LiveStatusBadge } from '../components/LiveStatusBadge'
import { usePageMeta } from '../hooks/usePageMeta'
import { useRealtime } from '../hooks/useRealtime'
import {
  ApiError,
  getReports,
  getToken,
  updateReportStatus,
  type ApiReport,
  type GetReportsParams,
  type IncidentType,
  type ReportStatus,
  type Severity,
} from '../lib/api'
import { SEVERITY_STYLES, STATUS_STYLES, TYPE_CONFIG } from '../utils/incidentMeta'
import { mergeCreatedReport, removeDeletedReports } from '../utils/reports'
import { formatRelativeTime } from '../utils/time'

interface SummaryCounts {
  active: number
  monitoring: number
  resolved: number
}

function computeSummaryCounts(items: ApiReport[]): SummaryCounts {
  let active = 0
  let monitoring = 0
  let resolved = 0
  for (const item of items) {
    if (item.status === 'Active') active += 1
    else if (item.status === 'Monitoring') monitoring += 1
    else if (item.status === 'Resolved') resolved += 1
  }
  return { active, monitoring, resolved }
}

function matchesFilters(
  report: ApiReport,
  filters: {
    status: 'All' | ReportStatus
    type: 'All' | IncidentType
    severity: 'All' | Severity
    search: string
  },
): boolean {
  if (filters.status !== 'All' && report.status !== filters.status) return false
  if (filters.type !== 'All' && report.type !== filters.type) return false
  if (filters.severity !== 'All' && report.severity !== filters.severity) return false

  const q = filters.search.trim().toLowerCase()
  if (q) {
    const inTitle = report.title.toLowerCase().includes(q)
    const inLocation = report.location.toLowerCase().includes(q)
    const inDesc = report.desc.toLowerCase().includes(q)
    if (!inTitle && !inLocation && !inDesc) return false
  }
  return true
}

export default function TrafficReports() {
  usePageMeta(
    'Traffic Reports — TrafficFlow',
    'Search and filter live traffic incidents by status, type, and severity with real-time updates.',
  )
  return (
    <Layout>
      <MainArea />
    </Layout>
  )
}

function MainArea() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialSearch = searchParams.get('search') ?? ''

  const [reports, setReports] = useState<ApiReport[]>([])
  const [summaryMap, setSummaryMap] = useState<Record<string, ReportStatus>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const [statusFilter, setStatusFilter] = useState<'All' | ReportStatus>('All')
  const [typeFilter, setTypeFilter] = useState<'All' | IncidentType>('All')
  const [severityFilter, setSeverityFilter] = useState<'All' | Severity>('All')
  const [search, setSearch] = useState(initialSearch)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [showAuthPrompt, setShowAuthPrompt] = useState(false)

  const searchTimerRef = useRef<number | null>(null)
  const requestSeqRef = useRef(0)
  const filtersRef = useRef({
    status: statusFilter,
    type: typeFilter,
    severity: severityFilter,
    search,
  })

  useEffect(() => {
    filtersRef.current = {
      status: statusFilter,
      type: typeFilter,
      severity: severityFilter,
      search,
    }
  })

  const fetchReports = useCallback(
    (next: {
      status: 'All' | ReportStatus
      type: 'All' | IncidentType
      severity: 'All' | Severity
      search: string
    }) => {
      const seq = ++requestSeqRef.current
      const params: GetReportsParams = {}
      if (next.status !== 'All') params.status = next.status
      if (next.type !== 'All') params.type = next.type
      if (next.severity !== 'All') params.severity = next.severity
      if (next.search.trim()) params.search = next.search.trim()

      const isUnfiltered = Object.keys(params).length === 0

      setLoading(true)
      setError(null)

      getReports(params)
        .then(data => {
          if (requestSeqRef.current !== seq) return
          setReports(data)
          if (isUnfiltered) {
            const nextMap: Record<string, ReportStatus> = {}
            for (const item of data) {
              nextMap[item.id] = item.status
            }
            setSummaryMap(nextMap)
          }
          setError(null)
        })
        .catch(err => {
          if (requestSeqRef.current !== seq) return
          setError(err instanceof Error ? err.message : 'Failed to load traffic reports.')
        })
        .finally(() => {
          if (requestSeqRef.current === seq) {
            setLoading(false)
          }
        })
    },
    [],
  )

  useEffect(() => {
    let cancelled = false
    const seq = ++requestSeqRef.current

    getReports(initialSearch.trim() ? { search: initialSearch.trim() } : {})
      .then(data => {
        if (cancelled || requestSeqRef.current !== seq) return
        setReports(data)
        if (!initialSearch.trim()) {
          const nextMap: Record<string, ReportStatus> = {}
          for (const item of data) {
            nextMap[item.id] = item.status
          }
          setSummaryMap(nextMap)
        }
        setError(null)
        setLoading(false)
      })
      .catch(err => {
        if (cancelled || requestSeqRef.current !== seq) return
        setError(err instanceof Error ? err.message : 'Failed to load traffic reports.')
        setLoading(false)
      })

    const interval = window.setInterval(() => {
      setNowMs(Date.now())
    }, 60_000)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const current = filtersRef.current
        const params: GetReportsParams = {}
        if (current.status !== 'All') params.status = current.status
        if (current.type !== 'All') params.type = current.type
        if (current.severity !== 'All') params.severity = current.severity
        if (current.search.trim()) params.search = current.search.trim()

        getReports(params)
          .then(data => {
            if (!cancelled) {
              setReports(data)
            }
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
      if (searchTimerRef.current !== null) {
        window.clearTimeout(searchTimerRef.current)
      }
    }
  }, [initialSearch])

  const silentRefetch = () => {
    const params: GetReportsParams = {}
    if (statusFilter !== 'All') params.status = statusFilter
    if (typeFilter !== 'All') params.type = typeFilter
    if (severityFilter !== 'All') params.severity = severityFilter
    if (search.trim()) params.search = search.trim()

    getReports(params)
      .then(data => {
        setReports(data)
        if (!params.status && !params.type && !params.severity && !params.search) {
          const nextMap: Record<string, ReportStatus> = {}
          for (const item of data) {
            nextMap[item.id] = item.status
          }
          setSummaryMap(nextMap)
        }
      })
      .catch(() => {
        // Keep existing reports on screen during silent refreshes
      })
  }

  const { status: realtimeStatus } = useRealtime({
    'report:created': incoming => {
      setSummaryMap(prev => ({ ...prev, [incoming.id]: incoming.status }))

      const activeFilters = {
        status: statusFilter,
        type: typeFilter,
        severity: severityFilter,
        search,
      }
      if (!matchesFilters(incoming, activeFilters)) return

      setReports(prev => mergeCreatedReport(prev, incoming))
    },
    'report:updated': updated => {
      setSummaryMap(prev => ({ ...prev, [updated.id]: updated.status }))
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
      setSummaryMap(prev => {
        const next = { ...prev }
        for (const id of event.ids) {
          delete next[id]
        }
        return next
      })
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

  function handleStatusFilterChange(nextStatus: 'All' | ReportStatus) {
    setStatusFilter(nextStatus)
    fetchReports({
      status: nextStatus,
      type: typeFilter,
      severity: severityFilter,
      search,
    })
  }

  function handleTypeFilterChange(nextType: 'All' | IncidentType) {
    setTypeFilter(nextType)
    fetchReports({
      status: statusFilter,
      type: nextType,
      severity: severityFilter,
      search,
    })
  }

  function handleSeverityFilterChange(nextSeverity: 'All' | Severity) {
    setSeverityFilter(nextSeverity)
    fetchReports({
      status: statusFilter,
      type: typeFilter,
      severity: nextSeverity,
      search,
    })
  }

  function handleSearchChange(nextSearch: string) {
    setSearch(nextSearch)
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current)
    }
    searchTimerRef.current = window.setTimeout(() => {
      searchTimerRef.current = null
      fetchReports({
        status: statusFilter,
        type: typeFilter,
        severity: severityFilter,
        search: nextSearch,
      })
    }, 250)
  }

  function handleRetry() {
    fetchReports({
      status: statusFilter,
      type: typeFilter,
      severity: severityFilter,
      search,
    })
  }

  async function handleUpdateStatus(reportId: string, nextStatus: ReportStatus) {
    if (!getToken()) {
      setShowAuthPrompt(true)
      return
    }
    if (updatingStatus) return

    setUpdatingStatus(true)
    setStatusError(null)
    try {
      const updated = await updateReportStatus(reportId, nextStatus)
      setSummaryMap(prev => ({ ...prev, [updated.id]: updated.status }))
      setReports(prev => prev.map(r => (r.id === reportId ? updated : r)))
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setShowAuthPrompt(true)
        return
      }
      setStatusError(err instanceof Error ? err.message : 'Unable to update status.')
    } finally {
      setUpdatingStatus(false)
    }
  }

  const summaryCounts: SummaryCounts =
    Object.keys(summaryMap).length > 0
      ? Object.values(summaryMap).reduce<SummaryCounts>(
          (acc, status) => {
            if (status === 'Active') acc.active += 1
            else if (status === 'Monitoring') acc.monitoring += 1
            else if (status === 'Resolved') acc.resolved += 1
            return acc
          },
          { active: 0, monitoring: 0, resolved: 0 },
        )
      : computeSummaryCounts(reports)

  const selectedReport: ApiReport | null =
    reports.find(r => r.id === selectedId) ?? null

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mb-6">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">Traffic Reports</h1>
          <LiveStatusBadge status={realtimeStatus} />
        </div>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
          Live incident monitoring across all tracked road segments.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Active Incidents', value: summaryCounts.active,     color: '#EF4444', Icon: AlertTriangle },
          { label: 'Under Monitoring', value: summaryCounts.monitoring, color: '#EAB308', Icon: TrendingUp    },
          { label: 'Resolved',         value: summaryCounts.resolved,   color: '#22C55E', Icon: MapPin        },
        ].map(({ label, value, color, Icon }) => (
          <div key={label} className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: color + '1a' }}>
              <Icon size={20} style={{ color }} />
            </div>
            <div>
              <p className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">{value}</p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filter + search bar */}
      <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-4 mb-4 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 mr-1">
            <Filter size={14} className="text-[#94A3B8]" />
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider">Status</span>
          </div>
          {(['All', 'Active', 'Monitoring', 'Resolved'] as const).map(f => (
            <button
              key={f}
              onClick={() => handleStatusFilterChange(f)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                statusFilter === f
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-[#F1F5F9] dark:bg-[#334155] text-[#64748B] dark:text-[#94A3B8] hover:bg-[#E2E8F0] dark:hover:bg-[#475569]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <select
            value={typeFilter}
            onChange={e => handleTypeFilterChange(e.target.value as 'All' | IncidentType)}
            aria-label="Filter by incident type"
            title="Filter by incident type"
            className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] outline-none focus:border-[#2563EB] cursor-pointer"
          >
            <option value="All">All Types</option>
            <option value="Accident">Accident</option>
            <option value="Construction">Construction</option>
            <option value="Congestion">Congestion</option>
            <option value="Breakdown">Breakdown</option>
          </select>

          <select
            value={severityFilter}
            onChange={e => handleSeverityFilterChange(e.target.value as 'All' | Severity)}
            aria-label="Filter by severity"
            title="Filter by severity"
            className="bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] outline-none focus:border-[#2563EB] cursor-pointer"
          >
            <option value="All">All Severities</option>
            <option value="SEVERE">Severe</option>
            <option value="MODERATE">Moderate</option>
            <option value="LOW">Low</option>
          </select>

          <div className="flex-1 sm:flex-initial flex items-center gap-2 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl px-3 py-2 sm:w-60">
            <Search size={13} className="text-[#94A3B8] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={e => handleSearchChange(e.target.value)}
              placeholder="Search title, location, or details..."
              aria-label="Search reports"
              className="bg-transparent text-xs text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none flex-1 min-w-0"
            />
          </div>
        </div>
      </div>

      {/* Report list */}
      {loading ? (
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 size={24} className="text-[#2563EB] animate-spin" />
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Loading traffic reports...
          </p>
        </div>
      ) : error ? (
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-8 text-center">
          <AlertCircle size={24} className="text-[#EF4444] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1">
            Could not load traffic reports
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-4">
            {error}
          </p>
          <button
            onClick={handleRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
          >
            <RefreshCw size={13} />
            Try again
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {reports.length === 0 ? (
            <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl text-center py-14 px-6 text-[#64748B] dark:text-[#94A3B8] text-sm">
              No reports match your filter.
            </div>
          ) : (
            reports.map(report => {
              const statusStyle = STATUS_STYLES[report.status]
              const sevStyle = SEVERITY_STYLES[report.severity]
              const cfg = TYPE_CONFIG[report.type]
              const Icon = cfg.Icon
              const authorName = report.author?.name ?? 'Community Reporter'

              return (
                <div
                  key={report.id}
                  onClick={() => {
                    setStatusError(null)
                    setSelectedId(report.id)
                  }}
                  className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 hover:shadow-md hover:border-[#2563EB]/40 transition-all cursor-pointer"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: cfg.color + '1a' }}>
                      <Icon size={18} style={{ color: cfg.color }} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3 mb-1.5">
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] leading-tight">
                            {report.title}
                          </h3>
                          <span
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                            style={{ color: cfg.color, backgroundColor: cfg.color + '1a' }}
                          >
                            {report.type}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ color: statusStyle.color, backgroundColor: statusStyle.bg }}>
                            {report.status}
                          </span>
                          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap hidden sm:inline" style={{ color: sevStyle.color, backgroundColor: sevStyle.bg }}>
                            {sevStyle.label}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 mb-3">
                        <span className="flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                          <MapPin size={11} />{report.location}
                        </span>
                        {report.isDemo ? (
                          <span
                            title="Sample reports are read-only"
                            className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25"
                          >
                            Sample
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                            <Clock size={11} />{formatRelativeTime(report.createdAt, nowMs)} · {report.duration}
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                          <User size={11} />{authorName}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        {report.affectedRoutes.length > 0 && (
                          <>
                            <span className="text-[10px] text-[#94A3B8] font-medium">Affects:</span>
                            {report.affectedRoutes.map(r => (
                              <span key={r} className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F1F5F9] dark:bg-[#334155] text-[#64748B] dark:text-[#94A3B8]">
                                {r}
                              </span>
                            ))}
                          </>
                        )}

                        <div className="flex items-center gap-3 ml-auto">
                          <span className="inline-flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                            <ThumbsUp size={12} />
                            {report.upvotes}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                            <MessageCircle size={12} />
                            {report.commentCount}
                          </span>
                          <Link
                            to="/community"
                            onClick={e => e.stopPropagation()}
                            className="text-xs font-semibold text-[#2563EB] hover:underline"
                          >
                            Discuss
                          </Link>
                          <span className="text-xs font-bold" style={{ color: report.delay === 'Cleared' ? '#22C55E' : '#EF4444' }}>
                            {report.delay}
                          </span>
                        </div>
                      </div>
                    </div>

                    <ChevronRight size={16} className="text-[#94A3B8] shrink-0 mt-1 hidden sm:block" />
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Incident detail modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-scale-in">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full"
                    style={{
                      color: STATUS_STYLES[selectedReport.status].color,
                      backgroundColor: STATUS_STYLES[selectedReport.status].bg,
                    }}
                  >
                    {selectedReport.type} · {selectedReport.status}
                  </span>
                  <span
                    className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full"
                    style={{
                      color: SEVERITY_STYLES[selectedReport.severity].color,
                      backgroundColor: SEVERITY_STYLES[selectedReport.severity].bg,
                    }}
                  >
                    {SEVERITY_STYLES[selectedReport.severity].label}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {selectedReport.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedId(null)}
                aria-label="Close incident details"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#334155]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#64748B] dark:text-[#94A3B8] mb-5">
              <p className="leading-relaxed text-sm text-[#0F172A] dark:text-[#F8FAFC]">
                {selectedReport.desc}
              </p>
              <div className="flex flex-wrap gap-4 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
                <span className="flex items-center gap-1"><MapPin size={12} /> {selectedReport.location}</span>
                {selectedReport.isDemo ? (
                  <span
                    title="Sample reports are read-only"
                    className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25"
                  >
                    Sample
                  </span>
                ) : (
                  <span className="flex items-center gap-1"><Clock size={12} /> {formatRelativeTime(selectedReport.createdAt, nowMs)} · {selectedReport.duration}</span>
                )}
                <span className="flex items-center gap-1"><User size={12} /> {selectedReport.author?.name ?? 'Community Reporter'}</span>
                <span className="flex items-center gap-1"><ThumbsUp size={12} /> {selectedReport.upvotes}</span>
                <span className="flex items-center gap-1"><MessageCircle size={12} /> {selectedReport.commentCount}</span>
              </div>

              {statusError && (
                <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
                  <AlertCircle size={13} className="text-[#EF4444] shrink-0" />
                  <p className="text-xs text-[#EF4444]">{statusError}</p>
                </div>
              )}

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5">
                  Update Incident Status
                </p>
                {selectedReport.isDemo ? (
                  <p
                    className="text-xs text-[#94A3B8] italic"
                    title="Sample reports are read-only"
                  >
                    Sample reports are read-only — status cannot be changed.
                  </p>
                ) : (
                  <div className="flex gap-2">
                    {(['Active', 'Monitoring', 'Resolved'] as const).map(s => (
                      <button
                        key={s}
                        disabled={updatingStatus}
                        onClick={() => void handleUpdateStatus(selectedReport.id, s)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-50 ${
                          selectedReport.status === s
                            ? 'bg-[#2563EB] border-[#2563EB] text-white'
                            : 'border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-[#94A3B8] hover:border-[#2563EB]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  const loc = selectedReport.location
                  setSelectedId(null)
                  navigate(`/route-planner?dest=${encodeURIComponent(loc)}`)
                }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-xs font-semibold text-white transition-colors"
              >
                <Navigation size={13} />
                Plan Detour
              </button>
              <Link
                to="/community"
                onClick={() => setSelectedId(null)}
                className="flex-1 text-center py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#0F172A] transition-colors"
              >
                Discuss
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Sign in to contribute modal */}
      {showAuthPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl max-w-sm w-full p-6 shadow-2xl animate-scale-in">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Sign in to contribute
              </h3>
              <button
                onClick={() => setShowAuthPrompt(false)}
                aria-label="Close popup"
                className="p-1 rounded-lg text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#334155]"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed mb-5">
              You can browse traffic reports freely. Sign in to update incident statuses or contribute updates.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowAuthPrompt(false)}
                className="flex-1 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F8FAFC] dark:hover:bg-[#0F172A] transition-colors"
              >
                Not now
              </button>
              <button
                onClick={() => {
                  setShowAuthPrompt(false)
                  navigate('/login', { state: { from: '/reports' } })
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-xs font-semibold text-white transition-colors"
              >
                Sign in
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
