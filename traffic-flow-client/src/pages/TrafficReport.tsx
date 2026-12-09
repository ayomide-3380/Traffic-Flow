import { useState } from 'react'
import {
  Filter, MapPin, Clock, TrendingUp, ChevronRight,
  AlertTriangle, Search, X, Navigation
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { useAppState, type IncidentReport, type ReportStatus } from '../context/appState'
import { TYPE_CONFIG, STATUS_STYLES, IMPACT_BY_SEVERITY } from '../utils/incidentMeta'

export default function TrafficReports() {
  return (
    <Layout>
      <MainArea />
    </Layout>
  )
}

function MainArea() {
  const navigate = useNavigate()
  const { reports, updateReportStatus } = useAppState()

  const [filter, setFilter] = useState<'All' | ReportStatus>('All')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const filtered = reports.filter(r => {
    const matchStatus = filter === 'All' || r.status === filter
    const q = search.toLowerCase()
    const matchSearch =
      r.title.toLowerCase().includes(q) || r.location.toLowerCase().includes(q)
    return matchStatus && matchSearch
  })

  const activeCount = reports.filter(r => r.status === 'Active').length
  const monitoringCount = reports.filter(r => r.status === 'Monitoring').length
  const resolvedCount = reports.filter(r => r.status === 'Resolved').length

  const selectedReport: IncidentReport | null =
    reports.find(r => r.id === selectedId) ?? null

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">Traffic Reports</h1>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
          Live incident monitoring across all tracked road segments.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Active Incidents',  value: activeCount,     color: '#EF4444', Icon: AlertTriangle },
          { label: 'Under Monitoring',  value: monitoringCount, color: '#EAB308', Icon: TrendingUp    },
          { label: 'Resolved Today',    value: resolvedCount,   color: '#22C55E', Icon: MapPin        },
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
      <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-4 mb-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="flex items-center gap-1.5">
          <Filter size={14} className="text-[#94A3B8]" />
          <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider">Filter</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['All', 'Active', 'Monitoring', 'Resolved'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                filter === f
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-[#F1F5F9] dark:bg-[#334155] text-[#64748B] dark:text-[#94A3B8] hover:bg-[#E2E8F0] dark:hover:bg-[#475569]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="flex-1 flex items-center gap-2 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl px-3 py-2 sm:ml-auto sm:max-w-xs w-full">
          <Search size={13} className="text-[#94A3B8] shrink-0" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by title or location..."
            aria-label="Search reports"
            className="bg-transparent text-xs text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none flex-1 min-w-0"
          />
        </div>
      </div>

      {/* Report cards */}
      <div className="flex flex-col gap-3">
        {filtered.length === 0 ? (
          <div className="text-center py-16 text-[#64748B] dark:text-[#94A3B8] text-sm">
            No reports match your filter.
          </div>
        ) : (
          filtered.map(report => {
            const statusStyle = STATUS_STYLES[report.status]
            const impactStyle = IMPACT_BY_SEVERITY[report.severity]
            const cfg = TYPE_CONFIG[report.type]
            const Icon = cfg.Icon
            return (
              <div
                key={report.id}
                onClick={() => setSelectedId(report.id)}
                className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 hover:shadow-md hover:border-[#2563EB]/40 transition-all cursor-pointer"
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: cfg.color + '1a' }}>
                    <Icon size={18} style={{ color: cfg.color }} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3 mb-1.5">
                      <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] leading-tight">
                        {report.title}
                      </h3>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ color: statusStyle.color, backgroundColor: statusStyle.bg }}>
                          {report.status}
                        </span>
                        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap hidden sm:inline" style={{ color: impactStyle.color, backgroundColor: impactStyle.bg }}>
                          {impactStyle.label}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 mb-3">
                      <span className="flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                        <MapPin size={11} />{report.location}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                        <Clock size={11} />{report.time} · {report.duration}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] text-[#94A3B8] font-medium">Affects:</span>
                      {report.affectedRoutes.map(r => (
                        <span key={r} className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F1F5F9] dark:bg-[#334155] text-[#64748B] dark:text-[#94A3B8]">
                          {r}
                        </span>
                      ))}
                      <span className="ml-auto text-xs font-bold" style={{ color: report.delay === 'Cleared' ? '#22C55E' : '#EF4444' }}>
                        {report.delay}
                      </span>
                    </div>
                  </div>

                  <ChevronRight size={16} className="text-[#94A3B8] shrink-0 mt-1 hidden sm:block" />
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Incident detail modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-scale-in">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <span
                  className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full mb-2"
                  style={{
                    color: STATUS_STYLES[selectedReport.status].color,
                    backgroundColor: STATUS_STYLES[selectedReport.status].bg,
                  }}
                >
                  {selectedReport.type} · {selectedReport.status}
                </span>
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
                <span className="flex items-center gap-1"><Clock size={12} /> {selectedReport.time} · {selectedReport.duration}</span>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5">
                  Update Incident Status
                </p>
                <div className="flex gap-2">
                  {(['Active', 'Monitoring', 'Resolved'] as const).map(s => (
                    <button
                      key={s}
                      onClick={() => updateReportStatus(selectedReport.id, s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        selectedReport.status === s
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-[#94A3B8] hover:border-[#2563EB]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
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
              <button
                onClick={() => {
                  setSelectedId(null)
                  navigate('/community')
                }}
                className="flex-1 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#0F172A] transition-colors"
              >
                Open in Community
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
