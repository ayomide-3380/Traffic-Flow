import { useState } from 'react'
import {
  AlertTriangle, CheckCircle, Crosshair, Plus, X, Send,
  MessageCircle, ThumbsUp, ThumbsDown
} from 'lucide-react'
import { Layout } from '../components/Layout'
import { useAppState, type IncidentType, type Severity } from '../context/appState'
import { TYPE_CONFIG, SEVERITY_STYLES } from '../utils/incidentMeta'

const FILTER_TABS: { label: string; type: 'All' | IncidentType }[] = [
  { label: 'All',          type: 'All'          },
  { label: 'Accidents',    type: 'Accident'     },
  { label: 'Breakdowns',   type: 'Breakdown'    },
  { label: 'Construction', type: 'Construction' },
  { label: 'Congestion',   type: 'Congestion'   },
]

const BASE_BREAKDOWN: Record<IncidentType, number> = {
  Accident: 36,
  Construction: 23,
  Congestion: 60,
  Breakdown: 18,
}

export default function Community() {
  return (
    <Layout>
      <MainArea />
    </Layout>
  )
}

function MainArea() {
  const { reports, comments, profile, addReport, voteReport, addComment } = useAppState()

  const [activeTab, setActiveTab] = useState<'All' | IncidentType>('All')
  const [showForm, setShowForm] = useState(false)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [locating, setLocating] = useState(false)

  const [formType, setFormType] = useState<IncidentType>('Accident')
  const [formLocation, setFormLocation] = useState('')
  const [formDesc, setFormDesc] = useState('')
  const [formSeverity, setFormSeverity] = useState<Severity>('MODERATE')

  const filtered = activeTab === 'All'
    ? reports
    : reports.filter(r => r.type === activeTab)

  const breakdown = [
    { label: 'Accidents',    count: BASE_BREAKDOWN.Accident + reports.filter(r => r.type === 'Accident').length,         color: '#EF4444' },
    { label: 'Construction', count: BASE_BREAKDOWN.Construction + reports.filter(r => r.type === 'Construction').length, color: '#F97316' },
    { label: 'Congestion',   count: BASE_BREAKDOWN.Congestion + reports.filter(r => r.type === 'Congestion').length,     color: '#EAB308' },
    { label: 'Breakdowns',   count: BASE_BREAKDOWN.Breakdown + reports.filter(r => r.type === 'Breakdown').length,       color: '#2563EB' },
  ]
  const totalNetworkReports = breakdown.reduce((s, b) => s + b.count, 0)

  function toggleComments(id: number) {
    setExpandedId(prev => (prev === id ? null : id))
  }

  function handleAddComment(reportId: number) {
    const text = (drafts[reportId] ?? '').trim()
    if (!text) return
    addComment(reportId, text)
    setDrafts(prev => ({ ...prev, [reportId]: '' }))
  }

  function handleSubmit() {
    if (!formLocation.trim() || !formDesc.trim()) return
    addReport({
      type: formType,
      location: formLocation,
      desc: formDesc,
      severity: formSeverity,
    })
    setFormType('Accident')
    setFormLocation('')
    setFormDesc('')
    setFormSeverity('MODERATE')
    setShowForm(false)
  }

  function handleLocateReport() {
    setShowForm(true)
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setFormLocation(`Near ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`)
        setLocating(false)
      },
      () => setLocating(false)
    )
  }

  return (
    <div className="flex-1 overflow-hidden flex flex-col lg:flex-row gap-0 relative">
      {/* Left: Community Watch panel */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 mb-4">
          <div className="flex items-start justify-between gap-3 mb-1">
            <div>
              <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Community Watch
              </h2>
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
                Real-time alerts verified by the network.
              </p>
            </div>
            <button
              onClick={() => setShowForm(prev => !prev)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                showForm
                  ? 'bg-[#F1F5F9] dark:bg-[#334155] text-[#64748B] dark:text-[#94A3B8]'
                  : 'bg-[#2563EB] hover:bg-blue-700 text-white'
              }`}
            >
              {showForm ? <><X size={13} /> Cancel</> : <><Plus size={13} /> Report Incident</>}
            </button>
          </div>

          {showForm && (
            <div className="mt-4 pt-4 border-t border-[#E2E8F0] dark:border-[#334155]">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-3">
                Submit a Report
              </h3>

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
                onClick={handleSubmit}
                disabled={!formLocation.trim() || !formDesc.trim()}
                className="w-full flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-xl text-sm transition-colors"
              >
                <Send size={14} />
                Submit Report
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
                      <span className="text-xs text-[#94A3B8]">{report.time}</span>
                      <AlertTriangle size={14} className="text-[#94A3B8]" />
                    </div>
                  </div>

                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-1">
                    {report.title}
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed mb-4">
                    {report.desc}
                  </p>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => voteReport(report.id, 1)}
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
                        onClick={() => voteReport(report.id, -1)}
                        className={`flex items-center gap-1.5 text-xs transition-colors ${
                          report.userVote === -1
                            ? 'text-[#EF4444]'
                            : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#EF4444]'
                        }`}
                        aria-label="Downvote"
                      >
                        <ThumbsDown size={14} />
                      </button>
                      <button
                        onClick={() => toggleComments(report.id)}
                        className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#2563EB] transition-colors"
                        aria-label="Toggle comments"
                      >
                        <MessageCircle size={14} />
                        {(comments[report.id] ?? []).length}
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
                        {(comments[report.id] ?? []).length === 0 ? (
                          <p className="text-xs text-[#94A3B8] italic">
                            No comments yet. Be the first to update the community!
                          </p>
                        ) : (
                          (comments[report.id] ?? []).map(c => (
                            <div key={c.id} className="flex items-start gap-2.5">
                              <img
                                src={c.avatar}
                                alt={c.author}
                                className="w-7 h-7 rounded-full object-cover shrink-0 ring-1 ring-[#E2E8F0] dark:ring-[#334155]"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="bg-[#F8FAFC] dark:bg-[#0F172A] rounded-xl px-3 py-2">
                                  <div className="flex items-center justify-between gap-2 mb-0.5">
                                    <span className="text-[11px] font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                                      {c.author}
                                    </span>
                                    <span className="text-[10px] text-[#94A3B8] shrink-0">{c.time}</span>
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

                      <div className="flex items-center gap-2">
                        <img
                          src={profile.avatar}
                          alt={profile.name}
                          className="w-7 h-7 rounded-full object-cover shrink-0"
                        />
                        <div className="flex-1 flex items-center gap-2 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl px-3 py-2 focus-within:border-[#2563EB] transition-colors">
                          <input
                            type="text"
                            value={drafts[report.id] ?? ''}
                            onChange={e => setDrafts(prev => ({ ...prev, [report.id]: e.target.value }))}
                            onKeyDown={e => { if (e.key === 'Enter') handleAddComment(report.id) }}
                            placeholder="Add a comment..."
                            aria-label="Write a comment"
                            className="flex-1 bg-transparent text-xs text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none min-w-0"
                          />
                          <button
                            onClick={() => handleAddComment(report.id)}
                            disabled={!(drafts[report.id] ?? '').trim()}
                            aria-label="Send comment"
                            className="text-[#2563EB] disabled:opacity-30 hover:text-blue-700 transition-colors shrink-0"
                          >
                            <Send size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Right: Stats panel */}
      <div className="w-full lg:w-72 shrink-0 p-6 lg:pl-0 flex flex-col gap-4">
        <div className="bg-[#0F172A] dark:bg-[#1E293B] border border-[#334155] rounded-2xl p-6">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <p className="text-xs text-[#94A3B8] uppercase tracking-wider mb-2">Active Reports</p>
              <p className="text-4xl font-bold text-white">{totalNetworkReports}</p>
            </div>
            <div>
              <p className="text-xs text-[#94A3B8] uppercase tracking-wider mb-2">Network Trust</p>
              <p className="text-4xl font-bold text-[#22C55E]">94%</p>
            </div>
          </div>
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
                    style={{ width: `${(item.count / Math.max(1, totalNetworkReports)) * 100}%`, backgroundColor: item.color }}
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
    </div>
  )
}
