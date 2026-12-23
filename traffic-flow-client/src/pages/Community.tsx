import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  Crosshair,
  Loader2,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  ThumbsDown,
  ThumbsUp,
  User,
  X,
} from 'lucide-react'
import { Layout } from '../components/Layout'
import { LiveStatusBadge } from '../components/LiveStatusBadge'
import { useAppState } from '../context/appState'
import { usePageMeta } from '../hooks/usePageMeta'
import { useRealtime } from '../hooks/useRealtime'
import {
  addComment,
  ApiError,
  createReport,
  getComments,
  getReports,
  getToken,
  voteReport,
  type ApiComment,
  type ApiReport,
  type IncidentType,
  type Severity,
  type VoteDirection,
} from '../lib/api'
import { SEVERITY_STYLES, TYPE_CONFIG } from '../utils/incidentMeta'
import { mergeCreatedReport, removeDeletedReports } from '../utils/reports'
import { formatRelativeTime } from '../utils/time'

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

const FILTER_TABS: { label: string; type: 'All' | IncidentType }[] = [
  { label: 'All',          type: 'All'          },
  { label: 'Accidents',    type: 'Accident'     },
  { label: 'Breakdowns',   type: 'Breakdown'    },
  { label: 'Construction', type: 'Construction' },
  { label: 'Congestion',   type: 'Congestion'   },
]

export default function Community() {
  usePageMeta(
    'Community Watch — TrafficFlow',
    'Browse live community-verified traffic incidents, vote on accuracy, report road hazards, and join real-time discussions.',
  )
  return (
    <Layout>
      <MainArea />
    </Layout>
  )
}

function MainArea() {
  const navigate = useNavigate()
  const { user: currentUser } = useAppState()
  const isAuthenticated = Boolean(currentUser && getToken())

  const [reports, setReports] = useState<ApiReport[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const [comments, setComments] = useState<Record<string, ApiComment[]>>({})
  const [loadingComments, setLoadingComments] = useState<Record<string, boolean>>({})
  const [commentErrors, setCommentErrors] = useState<Record<string, string | null>>({})

  const [activeTab, setActiveTab] = useState<'All' | IncidentType>('All')
  const [showForm, setShowForm] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [locating, setLocating] = useState(false)
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null)

  const [formType, setFormType] = useState<IncidentType>('Accident')
  const [formSeverity, setFormSeverity] = useState<Severity>('MODERATE')
  const [formTitle, setFormTitle] = useState('')
  const [formLocation, setFormLocation] = useState('')
  const [formDesc, setFormDesc] = useState('')
  const [submittingReport, setSubmittingReport] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const [votingId, setVotingId] = useState<string | null>(null)
  const [postingCommentId, setPostingCommentId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [showAuthPrompt, setShowAuthPrompt] = useState(false)

  const silentRefetch = () => {
    getReports()
      .then(data => {
        setReports(data)
      })
      .catch(() => {
        // Keep existing reports on screen during silent refreshes
      })
  }

  const { status: realtimeStatus, viewerCount } = useRealtime({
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
      if (expandedId === event.reportId) {
        const incomingComment: ApiComment = {
          id: event.id,
          reportId: event.reportId,
          userId: event.userId,
          author: event.author,
          avatar: event.avatar,
          text: event.text,
          createdAt: event.createdAt,
        }
        setComments(prev => {
          const existing = prev[event.reportId] ?? []
          if (existing.some(c => c.id === incomingComment.id)) return prev
          return {
            ...prev,
            [event.reportId]: [...existing, incomingComment],
          }
        })
      }
    },
  })

  useEffect(() => {
    let cancelled = false

    getReports()
      .then(data => {
        if (!cancelled) {
          setReports(data)
          setError(null)
          setLoading(false)
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load reports.')
          setLoading(false)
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

  function handleRetry() {
    setLoading(true)
    setError(null)
    getReports()
      .then(data => {
        setReports(data)
        setError(null)
      })
      .catch(err => {
        setError(err instanceof Error ? err.message : 'Failed to load reports.')
      })
      .finally(() => {
        setLoading(false)
      })
  }

  function requireAuth(): boolean {
    if (!getToken()) {
      setShowAuthPrompt(true)
      return false
    }
    return true
  }

  function handleApiFailure(err: unknown, fallback: string): string {
    if (err instanceof ApiError && err.status === 401) {
      setShowAuthPrompt(true)
      return 'Please sign in to continue.'
    }
    return err instanceof Error ? err.message : fallback
  }

  function loadCommentsForReport(reportId: string) {
    setLoadingComments(prev => ({ ...prev, [reportId]: true }))
    setCommentErrors(prev => ({ ...prev, [reportId]: null }))

    getComments(reportId)
      .then(items => {
        setComments(prev => ({ ...prev, [reportId]: items }))
      })
      .catch(err => {
        setCommentErrors(prev => ({
          ...prev,
          [reportId]: err instanceof Error ? err.message : 'Failed to load comments.',
        }))
      })
      .finally(() => {
        setLoadingComments(prev => ({ ...prev, [reportId]: false }))
      })
  }

  function toggleComments(reportId: string) {
    if (expandedId === reportId) {
      setExpandedId(null)
      return
    }
    setExpandedId(reportId)
    if (!comments[reportId]) {
      loadCommentsForReport(reportId)
    }
  }

  async function handleVote(reportId: string, direction: VoteDirection) {
    if (!requireAuth()) return
    if (votingId === reportId) return

    setVotingId(reportId)
    setActionError(null)
    try {
      const updated = await voteReport(reportId, direction)
      setReports(prev => prev.map(r => (r.id === reportId ? updated : r)))
    } catch (err) {
      const message = handleApiFailure(err, 'Unable to update your vote.')
      setActionError(message)
    } finally {
      setVotingId(null)
    }
  }

  async function handleAddComment(reportId: string) {
    if (!requireAuth()) return
    const text = (drafts[reportId] ?? '').trim()
    if (!text || postingCommentId === reportId) return

    setPostingCommentId(reportId)
    setCommentErrors(prev => ({ ...prev, [reportId]: null }))
    try {
      const created = await addComment(reportId, text)
      setComments(prev => ({
        ...prev,
        [reportId]: [...(prev[reportId] ?? []), created],
      }))
      setReports(prev =>
        prev.map(r =>
          r.id === reportId ? { ...r, commentCount: r.commentCount + 1 } : r,
        ),
      )
      setDrafts(prev => ({ ...prev, [reportId]: '' }))
    } catch (err) {
      const message = handleApiFailure(err, 'Failed to post comment.')
      setCommentErrors(prev => ({ ...prev, [reportId]: message }))
    } finally {
      setPostingCommentId(null)
    }
  }

  function handleToggleReportForm() {
    if (showForm) {
      setShowForm(false)
      setFormError(null)
      return
    }
    if (!requireAuth()) return
    setShowForm(true)
  }

  async function handleSubmitReport() {
    if (!requireAuth()) return
    if (!formLocation.trim() || !formDesc.trim() || submittingReport) return

    setSubmittingReport(true)
    setFormError(null)
    try {
      const created = await createReport({
        type: formType,
        severity: formSeverity,
        ...(formTitle.trim() ? { title: formTitle.trim() } : {}),
        location: formLocation.trim(),
        desc: formDesc.trim(),
        ...(coords ? { latitude: coords.latitude, longitude: coords.longitude } : {}),
      })
      setReports(prev =>
        mergeCreatedReport(prev, created, { preserveAuthorFlags: true }),
      )
      setComments(prev => ({ ...prev, [created.id]: [] }))
      setFormType('Accident')
      setFormSeverity('MODERATE')
      setFormTitle('')
      setFormLocation('')
      setFormDesc('')
      setCoords(null)
      setShowForm(false)
    } catch (err) {
      setFormError(handleApiFailure(err, 'Failed to submit report.'))
    } finally {
      setSubmittingReport(false)
    }
  }

  function handleLocateReport() {
    if (!requireAuth()) return
    setShowForm(true)
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords: pos }) => {
        setCoords({ latitude: pos.latitude, longitude: pos.longitude })
        setFormLocation(`Near ${pos.latitude.toFixed(4)}, ${pos.longitude.toFixed(4)}`)
        setLocating(false)
      },
      () => setLocating(false),
    )
  }

  const filtered = activeTab === 'All'
    ? reports
    : reports.filter(r => r.type === activeTab)

  const breakdown = [
    { label: 'Accidents',    count: reports.filter(r => r.type === 'Accident').length,     color: '#EF4444' },
    { label: 'Construction', count: reports.filter(r => r.type === 'Construction').length, color: '#F97316' },
    { label: 'Congestion',   count: reports.filter(r => r.type === 'Congestion').length,   color: '#EAB308' },
    { label: 'Breakdowns',   count: reports.filter(r => r.type === 'Breakdown').length,    color: '#2563EB' },
  ]
  const totalReports = reports.length
  const activeReportsCount = reports.filter(r => r.status !== 'Resolved').length
  const resolvedCount = reports.filter(r => r.status === 'Resolved').length
  const verificationRate = totalReports > 0
    ? Math.round(
        (reports.filter(r => r.verified > 0 || r.status === 'Resolved').length / totalReports) * 100,
      )
    : 0

  return (
    <div className="flex-1 overflow-hidden flex flex-col lg:flex-row gap-0 relative">
      {/* Left: Community Watch panel */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-4 sm:p-5 mb-4">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-1">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  Community Watch
                </h2>
                <LiveStatusBadge status={realtimeStatus} viewerCount={viewerCount} />
              </div>
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
                Real-time alerts verified by the network.
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <button
                onClick={handleToggleReportForm}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                  showForm
                    ? 'bg-[#F1F5F9] dark:bg-[#334155] text-[#64748B] dark:text-[#94A3B8]'
                    : 'bg-[#2563EB] hover:bg-blue-700 text-white'
                }`}
              >
                {showForm ? <><X size={13} /> Cancel</> : <><Plus size={13} /> Report Incident</>}
              </button>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] text-right">
                Reports disappear 24 hours after they&apos;re posted.
              </p>
            </div>
          </div>

          {showForm && (
            <div className="mt-4 pt-4 border-t border-[#E2E8F0] dark:border-[#334155]">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-3">
                Submit a Report
              </h3>

              {formError && (
                <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2.5 mb-3">
                  <AlertCircle size={14} className="text-[#EF4444] shrink-0" />
                  <p className="text-xs text-[#EF4444]">{formError}</p>
                </div>
              )}

              <div className="flex gap-2 mb-3">
                <div className="flex-1 relative">
                  <select
                    value={formType}
                    onChange={e => setFormType(e.target.value as IncidentType)}
                    aria-label="Incident type"
                    title="Incident type"
                    className="w-full appearance-none px-3 py-2.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] outline-none focus:border-[#2563EB] transition-colors cursor-pointer"
                  >
                    <option value="Accident">Accident</option>
                    <option value="Construction">Construction</option>
                    <option value="Congestion">Congestion</option>
                    <option value="Breakdown">Breakdown</option>
                  </select>
                </div>
                <div className="flex-1 relative">
                  <select
                    value={formSeverity}
                    onChange={e => setFormSeverity(e.target.value as Severity)}
                    aria-label="Severity level"
                    title="Severity level"
                    className="w-full appearance-none px-3 py-2.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] outline-none focus:border-[#2563EB] transition-colors cursor-pointer"
                  >
                    <option value="LOW">Low</option>
                    <option value="MODERATE">Moderate</option>
                    <option value="SEVERE">Severe</option>
                  </select>
                </div>
              </div>

              <input
                type="text"
                value={formTitle}
                onChange={e => setFormTitle(e.target.value)}
                placeholder="Headline (optional — defaults to location)"
                aria-label="Incident title"
                className="w-full px-3 py-2.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#2563EB] transition-colors mb-3"
              />

              <input
                type="text"
                value={formLocation}
                onChange={e => setFormLocation(e.target.value)}
                placeholder={locating ? 'Detecting location...' : 'Location / Road name (e.g. Lekki-Epe Expressway)'}
                aria-label="Incident location"
                className="w-full px-3 py-2.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#2563EB] transition-colors mb-3"
              />

              <textarea
                value={formDesc}
                onChange={e => setFormDesc(e.target.value)}
                placeholder="Describe what's happening — lanes blocked, expected delays, conditions..."
                aria-label="Incident description"
                rows={3}
                className="w-full px-3 py-2.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#2563EB] transition-colors resize-none mb-3"
              />

              <button
                onClick={() => void handleSubmitReport()}
                disabled={!formLocation.trim() || !formDesc.trim() || submittingReport}
                className="w-full flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-xl text-sm transition-colors"
              >
                {submittingReport ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Send size={14} />
                    Submit Report
                  </>
                )}
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-2 mt-4">
            {FILTER_TABS.map(tab => (
              <button
                key={tab.label}
                onClick={() => setActiveTab(tab.type)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  activeTab === tab.type
                    ? 'bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#0F172A]'
                    : 'bg-[#F1F5F9] dark:bg-[#334155] text-[#64748B] dark:text-[#94A3B8] hover:bg-[#E2E8F0] dark:hover:bg-[#475569]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {actionError && (
          <div className="flex items-center justify-between gap-2 bg-red-500/10 border border-red-500/30 rounded-2xl px-4 py-3 mb-4">
            <div className="flex items-center gap-2">
              <AlertCircle size={15} className="text-[#EF4444] shrink-0" />
              <p className="text-xs text-[#EF4444]">{actionError}</p>
            </div>
            <button
              onClick={() => setActionError(null)}
              aria-label="Dismiss error"
              className="text-[#EF4444] hover:opacity-70"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {loading ? (
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
            <Loader2 size={24} className="text-[#2563EB] animate-spin" />
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Loading live community reports...
            </p>
          </div>
        ) : error ? (
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-8 text-center">
            <AlertCircle size={24} className="text-[#EF4444] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1">
              Could not load community reports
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
            {filtered.length === 0 ? (
              <div className="text-center py-12 text-[#64748B] dark:text-[#94A3B8] text-sm">
                No reports in this category yet.
              </div>
            ) : (
              filtered.map(report => {
                const sev = SEVERITY_STYLES[report.severity]
                const cfg = TYPE_CONFIG[report.type]
                const Icon = cfg.Icon
                const reportComments = comments[report.id]
                const commentCount = reportComments ? reportComments.length : report.commentCount
                const isLoadingComments = Boolean(loadingComments[report.id])
                const threadError = commentErrors[report.id]
                const authorName = report.author?.name ?? 'Community Reporter'
                const authorAvatar = report.author?.avatar ?? ''

                return (
                  <div
                    key={report.id}
                    className={`bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 ${
                      report.userSubmitted ? 'ring-1 ring-[#2563EB]/30' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full"
                          style={{ color: cfg.color, backgroundColor: cfg.color + '1a' }}
                        >
                          <Icon size={11} />
                          {report.type}
                        </span>
                        {report.userSubmitted ? (
                          <span className="text-[10px] font-semibold text-[#2563EB] bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-full">
                            Your Report
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[11px] text-[#22C55E] font-medium">
                            <CheckCircle size={11} />
                            {report.verified}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {report.isDemo ? (
                          <span
                            title="Sample reports are read-only"
                            className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25"
                          >
                            Sample
                          </span>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">
                            {formatRelativeTime(report.createdAt, nowMs)}
                          </span>
                        )}
                        <AlertTriangle size={14} className="text-[#94A3B8]" />
                      </div>
                    </div>

                    <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-1">
                      {report.title}
                    </h3>
                    {report.location && report.location !== report.title && (
                      <p className="flex items-center gap-1 text-[11px] text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                        <MapPin size={11} className="shrink-0" />
                        {report.location}
                      </p>
                    )}
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed mb-3">
                      {report.desc}
                    </p>

                    <div className="flex items-center gap-2 mb-4">
                      {authorAvatar ? (
                        <img
                          src={authorAvatar}
                          alt={authorName}
                          className="w-5 h-5 rounded-full object-cover ring-1 ring-[#E2E8F0] dark:ring-[#334155]"
                        />
                      ) : (
                        <span className="w-5 h-5 rounded-full bg-[#2563EB]/15 text-[#2563EB] text-[9px] font-bold flex items-center justify-center">
                          {getInitials(authorName)}
                        </span>
                      )}
                      <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        Reported by <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">{authorName}</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-3">
                        {report.isDemo ? (
                          <span
                            className="text-[11px] text-[#94A3B8] italic"
                            title="Sample reports are read-only"
                          >
                            Sample reports are read-only
                          </span>
                        ) : (
                          <>
                            <button
                              onClick={() => void handleVote(report.id, 1)}
                              disabled={votingId === report.id}
                              className={`flex items-center gap-1.5 text-xs transition-colors ${
                                report.userVote === 1
                                  ? 'text-[#22C55E] font-semibold'
                                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#22C55E]'
                              }`}
                              aria-label="Upvote"
                            >
                              <ThumbsUp size={14} />
                              {report.upvotes}
                            </button>
                            <button
                              onClick={() => void handleVote(report.id, -1)}
                              disabled={votingId === report.id}
                              className={`flex items-center gap-1.5 text-xs transition-colors ${
                                report.userVote === -1
                                  ? 'text-[#EF4444] font-semibold'
                                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#EF4444]'
                              }`}
                              aria-label="Downvote"
                            >
                              <ThumbsDown size={14} />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => toggleComments(report.id)}
                          className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#2563EB] transition-colors"
                          aria-label="Toggle comments"
                        >
                          <MessageCircle size={14} />
                          {commentCount}
                        </button>
                      </div>
                      <span
                        className="text-[10px] font-bold px-2.5 py-1 rounded-full tracking-wider"
                        style={{ color: sev.color, backgroundColor: sev.bg }}
                      >
                        {sev.label}
                      </span>
                    </div>

                    {expandedId === report.id && (
                      <div className="mt-4 pt-4 border-t border-[#E2E8F0] dark:border-[#334155]">
                        <div className="flex flex-col gap-3 mb-3">
                          {isLoadingComments ? (
                            <div className="flex items-center gap-2 text-xs text-[#94A3B8] py-1">
                              <Loader2 size={13} className="animate-spin text-[#2563EB]" />
                              Loading comments...
                            </div>
                          ) : threadError ? (
                            <div className="flex items-center justify-between gap-2 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
                              <span className="text-xs text-[#EF4444]">{threadError}</span>
                              <button
                                onClick={() => loadCommentsForReport(report.id)}
                                className="text-[11px] font-semibold text-[#2563EB] hover:underline shrink-0"
                              >
                                Retry
                              </button>
                            </div>
                          ) : (reportComments ?? []).length === 0 ? (
                            <p className="text-xs text-[#94A3B8] italic">
                              No comments yet. Be the first to update the community!
                            </p>
                          ) : (
                            (reportComments ?? []).map(c => (
                              <div key={c.id} className="flex items-start gap-2.5">
                                {c.avatar ? (
                                  <img
                                    src={c.avatar}
                                    alt={c.author}
                                    className="w-7 h-7 rounded-full object-cover shrink-0 ring-1 ring-[#E2E8F0] dark:ring-[#334155]"
                                  />
                                ) : (
                                  <span className="w-7 h-7 rounded-full bg-[#2563EB]/15 text-[#2563EB] text-[10px] font-bold flex items-center justify-center shrink-0">
                                    {getInitials(c.author)}
                                  </span>
                                )}
                                <div className="flex-1 min-w-0">
                                  <div className="bg-[#F8FAFC] dark:bg-[#0F172A] rounded-xl px-3 py-2">
                                    <div className="flex items-center justify-between gap-2 mb-0.5">
                                      <span className="text-[11px] font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                                        {c.author}
                                      </span>
                                      <span className="text-[10px] text-[#94A3B8] shrink-0">
                                        {formatRelativeTime(c.createdAt, nowMs)}
                                      </span>
                                    </div>
                                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                                      {c.text}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>

                        {report.isDemo ? (
                          <p className="text-xs text-[#94A3B8] italic">
                            Sample reports are read-only — commenting is disabled.
                          </p>
                        ) : (
                          <div className="flex items-center gap-2">
                            {currentUser ? (
                              currentUser.avatar ? (
                                <img
                                  src={currentUser.avatar}
                                  alt={currentUser.name}
                                  className="w-7 h-7 rounded-full object-cover shrink-0"
                                />
                              ) : (
                                <span className="w-7 h-7 rounded-full bg-[#2563EB] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                                  {getInitials(currentUser.name)}
                                </span>
                              )
                            ) : (
                              <span className="w-7 h-7 rounded-full bg-[#F1F5F9] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-[#94A3B8] flex items-center justify-center shrink-0">
                                <User size={13} />
                              </span>
                            )}
                            <div className="flex-1 flex items-center gap-2 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl px-3 py-2 focus-within:border-[#2563EB] transition-colors">
                              <input
                                type="text"
                                value={drafts[report.id] ?? ''}
                                onChange={e => setDrafts(prev => ({ ...prev, [report.id]: e.target.value }))}
                                onKeyDown={e => {
                                  if (e.key === 'Enter') void handleAddComment(report.id)
                                }}
                                placeholder={
                                  isAuthenticated
                                    ? 'Add a comment...'
                                    : 'Sign in to add a comment...'
                                }
                                aria-label="Write a comment"
                                className="flex-1 bg-transparent text-xs text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none min-w-0"
                              />
                              <button
                                onClick={() => void handleAddComment(report.id)}
                                disabled={
                                  isAuthenticated &&
                                  (!(drafts[report.id] ?? '').trim() || postingCommentId === report.id)
                                }
                                aria-label="Send comment"
                                className="text-[#2563EB] disabled:opacity-30 hover:text-blue-700 transition-colors shrink-0"
                              >
                                {postingCommentId === report.id ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : (
                                  <Send size={13} />
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>

      {/* Right: Stats panel */}
      <div className="w-full lg:w-72 shrink-0 p-6 lg:pl-0 flex flex-col gap-4">
        <div className="bg-[#0F172A] dark:bg-[#1E293B] border border-[#334155] rounded-2xl p-6">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <p className="text-xs text-[#94A3B8] uppercase tracking-wider mb-2">Active Reports</p>
              <p className="text-4xl font-bold text-white">{activeReportsCount}</p>
            </div>
            <div>
              <p className="text-xs text-[#94A3B8] uppercase tracking-wider mb-2">Verified Rate</p>
              <p className="text-4xl font-bold text-[#22C55E]">{verificationRate}%</p>
            </div>
          </div>
          <p className="text-[11px] text-[#94A3B8] mt-3">
            {totalReports} total tracked · {resolvedCount} resolved
          </p>
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-4">Report Breakdown</h3>
          <div className="space-y-3">
            {breakdown.map(item => (
              <div key={item.label} className="flex items-center gap-3">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                <span className="flex-1 text-xs text-[#64748B] dark:text-[#94A3B8]">{item.label}</span>
                <span className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">{item.count}</span>
                <div className="w-16 h-1.5 bg-[#F1F5F9] dark:bg-[#334155] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(item.count / Math.max(1, totalReports)) * 100}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* FAB — quick GPS report */}
      <button
        onClick={handleLocateReport}
        title="Report incident at my location"
        className="absolute bottom-6 right-6 w-12 h-12 rounded-full bg-[#2563EB] hover:bg-blue-700 flex items-center justify-center shadow-lg shadow-blue-900/30 transition-colors z-10"
        aria-label="Report incident at my location"
      >
        <Crosshair size={20} className="text-white" />
      </button>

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
              You can browse reports and comments freely. Sign in to submit incidents, vote on updates, or post comments.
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
                  navigate('/login', { state: { from: '/community' } })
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
