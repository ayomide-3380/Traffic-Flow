import { useState, useEffect, useRef } from 'react'
import {
  Users, Route, FileText, Clock, TrendingDown, CheckCircle,
  TrendingUp, Calendar, MoreHorizontal, Map as MapIcon,
  AlertTriangle, HelpCircle,
} from 'lucide-react'
import { Layout } from '../components/Layout'

type TimeKey = '7D' | '30D' | 'YTD' | 'Custom'

const TIME_TABS: TimeKey[] = ['7D', '30D', 'YTD', 'Custom']

interface StatItem {
  Icon: React.ElementType
  label: string
  value: string
  change: string
  up: boolean | null
  unit?: string
  accent?: boolean
}

interface TimeDataset {
  subtitle: string
  stats: StatItem[]
  weekly: { day: string; val: number }[]
  peakHours: { hour: string; val: number }[]
  incidents: { label: string; pct: number; color: string }[]
  totalIncidents: number
  peakNote: [string, string]
  topDay: string
}

const DATASETS: Record<TimeKey, TimeDataset> = {
  '7D': {
    subtitle: '7 Days',
    stats: [
      { Icon: Users,        label: 'Active Users',         value: '41.2k',  change: '+6%',   up: true  },
      { Icon: Route,        label: 'Roads Tracked',        value: '84k',    change: '+0.4%', up: true, unit: 'mi' },
      { Icon: FileText,     label: 'Reports Submitted',    value: '3,184',  change: '+4%',   up: true  },
      { Icon: Clock,        label: 'Avg Time Saved',       value: '16m',    change: '+2m',   up: true  },
      { Icon: TrendingDown, label: 'Congestion Reduction', value: '7.1%',   change: '-0.8%', up: false },
      { Icon: CheckCircle,  label: 'Route Accuracy',       value: '99.4%',  change: '',      up: true, accent: true },
    ],
    weekly: [
      { day: 'Mon', val: 68 }, { day: 'Tue', val: 79 }, { day: 'Wed', val: 84 },
      { day: 'Thu', val: 75 }, { day: 'Fri', val: 92 }, { day: 'Sat', val: 48 }, { day: 'Sun', val: 38 },
    ],
    peakHours: [
      { hour: '6AM', val: 25 }, { hour: '7AM', val: 60 }, { hour: '8AM', val: 88 },
      { hour: '9AM', val: 70 }, { hour: '10AM', val: 42 }, { hour: '11AM', val: 35 },
      { hour: '12PM', val: 49 }, { hour: '1PM', val: 40 }, { hour: '2PM', val: 36 },
      { hour: '3PM', val: 52 }, { hour: '4PM', val: 76 }, { hour: '5PM', val: 91 },
      { hour: '6PM', val: 84 }, { hour: '7PM', val: 55 },
    ],
    incidents: [
      { label: 'Accidents',    pct: 24, color: '#EF4444' },
      { label: 'Congestion',   pct: 46, color: '#EAB308' },
      { label: 'Construction', pct: 16, color: '#F97316' },
      { label: 'Breakdowns',   pct: 14, color: '#2563EB' },
    ],
    totalIncidents: 64,
    peakNote: ['8–9AM', '5–6PM'],
    topDay: 'Friday',
  },
  '30D': {
    subtitle: '30 Days',
    stats: [
      { Icon: Users,        label: 'Active Users',         value: '142.5k', change: '+12%',  up: true  },
      { Icon: Route,        label: 'Roads Tracked',        value: '84k',    change: '+2.1%', up: true, unit: 'mi' },
      { Icon: FileText,     label: 'Reports Submitted',    value: '12,492', change: '-',     up: null  },
      { Icon: Clock,        label: 'Avg Time Saved',       value: '18m',    change: '+4m',   up: true  },
      { Icon: TrendingDown, label: 'Congestion Reduction', value: '8.4%',   change: '-1.2%', up: false },
      { Icon: CheckCircle,  label: 'Route Accuracy',       value: '99.2%',  change: '',      up: true, accent: true },
    ],
    weekly: [
      { day: 'Mon', val: 72 }, { day: 'Tue', val: 85 }, { day: 'Wed', val: 91 },
      { day: 'Thu', val: 78 }, { day: 'Fri', val: 95 }, { day: 'Sat', val: 55 }, { day: 'Sun', val: 42 },
    ],
    peakHours: [
      { hour: '6AM', val: 30 }, { hour: '7AM', val: 65 }, { hour: '8AM', val: 92 },
      { hour: '9AM', val: 75 }, { hour: '10AM', val: 48 }, { hour: '11AM', val: 38 },
      { hour: '12PM', val: 52 }, { hour: '1PM', val: 45 }, { hour: '2PM', val: 40 },
      { hour: '3PM', val: 55 }, { hour: '4PM', val: 80 }, { hour: '5PM', val: 95 },
      { hour: '6PM', val: 88 }, { hour: '7PM', val: 60 },
    ],
    incidents: [
      { label: 'Accidents',    pct: 27, color: '#EF4444' },
      { label: 'Congestion',   pct: 43, color: '#EAB308' },
      { label: 'Construction', pct: 17, color: '#F97316' },
      { label: 'Breakdowns',   pct: 13, color: '#2563EB' },
    ],
    totalIncidents: 142,
    peakNote: ['8–9AM', '5–6PM'],
    topDay: 'Friday',
  },
  YTD: {
    subtitle: 'Year to Date',
    stats: [
      { Icon: Users,        label: 'Active Users',         value: '980.4k', change: '+29%',  up: true  },
      { Icon: Route,        label: 'Roads Tracked',        value: '96k',    change: '+8.4%', up: true, unit: 'mi' },
      { Icon: FileText,     label: 'Reports Submitted',    value: '118.2k', change: '+19%',  up: true  },
      { Icon: Clock,        label: 'Avg Time Saved',       value: '21m',    change: '+6m',   up: true  },
      { Icon: TrendingDown, label: 'Congestion Reduction', value: '11.2%',  change: '-2.4%', up: false },
      { Icon: CheckCircle,  label: 'Route Accuracy',       value: '99.1%',  change: '',      up: true, accent: true },
    ],
    weekly: [
      { day: 'Mon', val: 78 }, { day: 'Tue', val: 88 }, { day: 'Wed', val: 94 },
      { day: 'Thu', val: 84 }, { day: 'Fri', val: 97 }, { day: 'Sat', val: 61 }, { day: 'Sun', val: 46 },
    ],
    peakHours: [
      { hour: '6AM', val: 35 }, { hour: '7AM', val: 72 }, { hour: '8AM', val: 94 },
      { hour: '9AM', val: 79 }, { hour: '10AM', val: 52 }, { hour: '11AM', val: 44 },
      { hour: '12PM', val: 58 }, { hour: '1PM', val: 50 }, { hour: '2PM', val: 46 },
      { hour: '3PM', val: 62 }, { hour: '4PM', val: 85 }, { hour: '5PM', val: 98 },
      { hour: '6PM', val: 90 }, { hour: '7PM', val: 64 },
    ],
    incidents: [
      { label: 'Accidents',    pct: 29, color: '#EF4444' },
      { label: 'Congestion',   pct: 41, color: '#EAB308' },
      { label: 'Construction', pct: 19, color: '#F97316' },
      { label: 'Breakdowns',   pct: 11, color: '#2563EB' },
    ],
    totalIncidents: 1284,
    peakNote: ['8–9AM', '5–6PM'],
    topDay: 'Friday',
  },
  Custom: {
    subtitle: 'Custom Range',
    stats: [
      { Icon: Users,        label: 'Active Users',         value: '68.9k',  change: '+9%',   up: true  },
      { Icon: Route,        label: 'Roads Tracked',        value: '84k',    change: '+1.2%', up: true, unit: 'mi' },
      { Icon: FileText,     label: 'Reports Submitted',    value: '5,410',  change: '+3%',   up: true  },
      { Icon: Clock,        label: 'Avg Time Saved',       value: '17m',    change: '+3m',   up: true  },
      { Icon: TrendingDown, label: 'Congestion Reduction', value: '7.9%',   change: '-0.5%', up: false },
      { Icon: CheckCircle,  label: 'Route Accuracy',       value: '99.3%',  change: '',      up: true, accent: true },
    ],
    weekly: [
      { day: 'Mon', val: 70 }, { day: 'Tue', val: 82 }, { day: 'Wed', val: 90 },
      { day: 'Thu', val: 80 }, { day: 'Fri', val: 86 }, { day: 'Sat', val: 52 }, { day: 'Sun', val: 40 },
    ],
    peakHours: [
      { hour: '6AM', val: 28 }, { hour: '7AM', val: 62 }, { hour: '8AM', val: 90 },
      { hour: '9AM', val: 72 }, { hour: '10AM', val: 45 }, { hour: '11AM', val: 39 },
      { hour: '12PM', val: 50 }, { hour: '1PM', val: 43 }, { hour: '2PM', val: 38 },
      { hour: '3PM', val: 54 }, { hour: '4PM', val: 79 }, { hour: '5PM', val: 93 },
      { hour: '6PM', val: 85 }, { hour: '7PM', val: 58 },
    ],
    incidents: [
      { label: 'Accidents',    pct: 25, color: '#EF4444' },
      { label: 'Congestion',   pct: 44, color: '#EAB308' },
      { label: 'Construction', pct: 18, color: '#F97316' },
      { label: 'Breakdowns',   pct: 13, color: '#2563EB' },
    ],
    totalIncidents: 89,
    peakNote: ['8–9AM', '5–6PM'],
    topDay: 'Wednesday',
  },
}

export default function Analytics() {
  const [activeTime, setActiveTime] = useState<TimeKey>('30D')

  return (
    <Layout>
      <MainArea activeTime={activeTime} setActiveTime={setActiveTime} />
    </Layout>
  )
}

function MainArea({ activeTime, setActiveTime }: { activeTime: TimeKey; setActiveTime: (t: TimeKey) => void }) {
  const [customFrom, setCustomFrom] = useState('2026-11-01')
  const [customTo, setCustomTo] = useState('2026-12-08')
  const [peakTip, setPeakTip] = useState(false)
  const [incidentTip, setIncidentTip] = useState(false)

  const data = DATASETS[activeTime]

  const donutSegments = data.incidents.reduce<
    { label: string; pct: number; color: string; offset: number }[]
  >((acc, item) => {
    const prevOffset = acc.length > 0 ? acc[acc.length - 1].offset + acc[acc.length - 1].pct : 0
    acc.push({ ...item, offset: prevOffset })
    return acc
  }, [])

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">System Analytics</h1>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1 max-w-lg">
            Real-time intelligence on urban mobility patterns, congestion metrics, and user-submitted incident data over the selected timeframe.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {TIME_TABS.map(t => (
              <button
                key={t}
                onClick={() => setActiveTime(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTime === t
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-[#94A3B8] hover:border-[#2563EB]'
                }`}
              >
                {t === 'Custom' ? <span className="flex items-center gap-1"><Calendar size={11} />{t}</span> : t}
              </button>
            ))}
          </div>

          {activeTime === 'Custom' && (
            <div className="flex items-center gap-2 bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl px-3 py-1.5 text-xs">
              <input
                type="date"
                value={customFrom}
                onChange={e => setCustomFrom(e.target.value)}
                aria-label="Start date"
                className="bg-transparent text-[#0F172A] dark:text-[#F8FAFC] outline-none"
              />
              <span className="text-[#94A3B8]">→</span>
              <input
                type="date"
                value={customTo}
                onChange={e => setCustomTo(e.target.value)}
                aria-label="End date"
                className="bg-transparent text-[#0F172A] dark:text-[#F8FAFC] outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        {data.stats.map(({ Icon, label, value, change, up, unit, accent }) => (
          <div key={label} className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider leading-tight">{label}</p>
              <Icon size={14} className="text-[#94A3B8]" />
            </div>
            <div className="flex items-end gap-1.5">
              <span className={`text-xl font-bold ${accent ? 'text-[#22C55E]' : 'text-[#0F172A] dark:text-[#F8FAFC]'}`}>{value}</span>
              {unit && <span className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-0.5">{unit}</span>}
            </div>
            {change && (
              <p className={`text-[11px] font-semibold mt-1 flex items-center gap-0.5 ${up === true ? 'text-[#22C55E]' : up === false ? 'text-[#EF4444]' : 'text-[#94A3B8]'}`}>
                {up === true ? <TrendingUp size={11} /> : up === false ? <TrendingDown size={11} /> : null}
                {change}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Heatmap card */}
      <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <MapIcon size={16} className="text-[#2563EB]" />
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Urban Congestion Heatmap ({activeTime === 'Custom' ? `${customFrom} – ${customTo}` : data.subtitle})
            </h2>
          </div>
          <div className="flex items-center gap-4">
            {[{ label: 'Severe', color: '#EF4444' }, { label: 'Moderate', color: '#EAB308' }, { label: 'Clear', color: '#22C55E' }].map(l => (
              <div key={l.label} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: l.color }} />
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">{l.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-4">
          <HeatmapCanvas />

          <div className="lg:w-56 bg-[#0F172A] dark:bg-[#0a0f1a] rounded-xl p-4">
            <p className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest mb-3">Live Incidents Focus</p>
            <div className="flex flex-col gap-3">
              {[
                { Icon: AlertTriangle, color: '#EF4444', label: 'Major Collision', sub: 'I-95 Northbound, 2 lanes blocked' },
                { Icon: HelpCircle,    color: '#F97316', label: 'Roadwork',         sub: 'Downtown Avenue · Expect delays'  },
              ].map(item => (
                <div key={item.label} className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-md flex items-center justify-center shrink-0" style={{ backgroundColor: item.color + '22' }}>
                    <item.Icon size={12} style={{ color: item.color }} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">{item.label}</p>
                    <p className="text-[10px] text-[#64748B] mt-0.5 leading-snug">{item.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 3 charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Peak Congestion</h3>
            <button
              onClick={() => setPeakTip(p => !p)}
              aria-label="Toggle peak summary"
              className="text-[#94A3B8] hover:text-[#2563EB] transition-colors"
            >
              <MoreHorizontal size={15} />
            </button>
          </div>
          {peakTip && (
            <p className="text-[11px] text-[#2563EB] bg-blue-50 dark:bg-blue-900/20 rounded-lg px-2.5 py-1.5 mb-3">
              Max load recorded at 5PM ({data.peakHours[11].val}% capacity).
            </p>
          )}
          <div className="flex items-end gap-1 h-28">
            {data.peakHours.map(({ hour, val }) => (
              <div key={hour} title={`${hour}: ${val}%`} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <div
                  className="w-full rounded-sm transition-all duration-300"
                  style={{ height: `${val}%`, backgroundColor: val > 80 ? '#EF4444' : val > 60 ? '#EAB308' : '#22C55E', opacity: 0.85 }}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-2">
            <span className="text-[10px] text-[#94A3B8]">6AM</span>
            <span className="text-[10px] text-[#94A3B8]">12PM</span>
            <span className="text-[10px] text-[#94A3B8]">7PM</span>
          </div>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-3">
            Peak hours: <span className="font-semibold text-[#EF4444]">{data.peakNote[0]}</span> and <span className="font-semibold text-[#EF4444]">{data.peakNote[1]}</span>
          </p>
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Weekly Traffic</h3>
            <span className="text-[10px] bg-blue-50 dark:bg-blue-900/30 text-[#2563EB] font-semibold px-2 py-0.5 rounded-full">Avg</span>
          </div>
          <div className="flex items-end gap-2 h-28">
            {data.weekly.map(({ day, val }) => {
              const isPeak = day === data.topDay.slice(0, 3)
              return (
                <div key={day} title={`${day}: ${val}%`} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <div
                    className="w-full rounded-md transition-all duration-300"
                    style={{ height: `${val}%`, backgroundColor: '#2563EB', opacity: isPeak ? 1 : 0.35 }}
                  />
                  <span className="text-[10px] text-[#94A3B8]">{day}</span>
                </div>
              )
            })}
          </div>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-3">
            Highest traffic: <span className="font-semibold text-[#2563EB]">{data.topDay}</span>
          </p>
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Incident Frequency</h3>
            <button
              onClick={() => setIncidentTip(p => !p)}
              aria-label="Toggle incident summary"
              className="text-[#94A3B8] hover:text-[#2563EB] transition-colors"
            >
              <MoreHorizontal size={15} />
            </button>
          </div>
          {incidentTip && (
            <p className="text-[11px] text-[#2563EB] bg-blue-50 dark:bg-blue-900/20 rounded-lg px-2.5 py-1.5 mb-3">
              {data.totalIncidents} verified incidents across {data.subtitle}.
            </p>
          )}
          <div className="flex items-center gap-4">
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
                <span className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">{data.totalIncidents}</span>
                <span className="text-[9px] text-[#94A3B8]">total</span>
              </div>
            </div>
            <div className="flex flex-col gap-2 flex-1">
              {data.incidents.map(({ label, pct, color }) => (
                <div key={label} className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] flex-1">{label}</span>
                  <span className="text-[11px] font-bold text-[#0F172A] dark:text-[#F8FAFC]">{pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function seededRandom(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const HOTSPOTS = [
  { x: 0.38, y: 0.32, r: 0.18, intensity: 1.0 },
  { x: 0.42, y: 0.36, r: 0.12, intensity: 0.95 },
  { x: 0.52, y: 0.48, r: 0.22, intensity: 0.85 },
  { x: 0.48, y: 0.52, r: 0.14, intensity: 0.80 },
  { x: 0.55, y: 0.44, r: 0.10, intensity: 0.75 },
  { x: 0.25, y: 0.60, r: 0.15, intensity: 0.55 },
  { x: 0.70, y: 0.35, r: 0.13, intensity: 0.50 },
  { x: 0.65, y: 0.65, r: 0.16, intensity: 0.45 },
  { x: 0.15, y: 0.40, r: 0.11, intensity: 0.30 },
  { x: 0.80, y: 0.55, r: 0.12, intensity: 0.25 },
  { x: 0.30, y: 0.75, r: 0.10, intensity: 0.20 },
  { x: 0.75, y: 0.20, r: 0.09, intensity: 0.22 },
  { x: 0.20, y: 0.20, r: 0.08, intensity: 0.15 },
  { x: 0.85, y: 0.75, r: 0.09, intensity: 0.18 },
  { x: 0.60, y: 0.15, r: 0.07, intensity: 0.12 },
  { x: 0.10, y: 0.80, r: 0.06, intensity: 0.10 },
]

const INCIDENTS_MAP: { x: number; y: number; type: 'accident' | 'construction' | 'congestion'; label: string }[] = [
  { x: 0.40, y: 0.30, type: 'accident', label: 'I-95 Collision' },
  { x: 0.55, y: 0.50, type: 'congestion', label: 'Downtown Jam' },
  { x: 0.25, y: 0.58, type: 'construction', label: 'Main St Work' },
  { x: 0.70, y: 0.33, type: 'accident', label: 'Hwy 7 Fender' },
  { x: 0.65, y: 0.68, type: 'congestion', label: 'Ring Rd Slow' },
]

const ROADS: [number, number, number, number, number, boolean][] = [
  [0, 0.38, 1, 0.38, 3, true],
  [0, 0.62, 1, 0.62, 3, true],
  [0.35, 0, 0.35, 1, 3, true],
  [0.65, 0, 0.65, 1, 3, true],
  [0, 0.20, 1, 0.20, 1.5, false],
  [0, 0.50, 1, 0.50, 2, false],
  [0, 0.80, 1, 0.80, 1.5, false],
  [0.15, 0, 0.15, 1, 1.5, false],
  [0.50, 0, 0.50, 1, 2, false],
  [0.85, 0, 0.85, 1, 1.5, false],
  [0.10, 0.10, 0.55, 0.55, 1, false],
  [0.90, 0.10, 0.45, 0.55, 1, false],
  [0.10, 0.90, 0.55, 0.45, 1, false],
  [0.90, 0.90, 0.45, 0.45, 1, false],
  [0, 0.30, 0.50, 0.30, 0.8, false],
  [0.50, 0.30, 1, 0.30, 0.8, false],
  [0, 0.45, 0.50, 0.45, 0.8, false],
  [0, 0.55, 0.50, 0.55, 0.8, false],
  [0, 0.70, 1, 0.70, 0.8, false],
  [0.25, 0, 0.25, 0.50, 0.8, false],
  [0.25, 0.50, 0.25, 1, 0.8, false],
  [0.42, 0, 0.42, 1, 0.8, false],
  [0.58, 0, 0.58, 1, 0.8, false],
  [0.75, 0, 0.75, 1, 0.8, false],
]

const STREET_LABELS: { x: number; y: number; text: string; angle: number }[] = [
  { x: 0.12, y: 0.37, text: 'I-95 NORTH', angle: 0 },
  { x: 0.78, y: 0.61, text: 'I-95 SOUTH', angle: 0 },
  { x: 0.34, y: 0.08, text: 'HWY 7', angle: 90 },
  { x: 0.64, y: 0.08, text: 'COASTAL BLVD', angle: 90 },
  { x: 0.12, y: 0.49, text: 'MAIN ST', angle: 0 },
  { x: 0.49, y: 0.88, text: 'DOWNTOWN AVE', angle: 90 },
  { x: 0.78, y: 0.19, text: 'RING RD', angle: 0 },
]

function drawHeatmapFrame(canvas: HTMLCanvasElement, time: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const W = canvas.width
  const H = canvas.height
  if (W === 0 || H === 0) return
  const dpr = window.devicePixelRatio || 1

  ctx.clearRect(0, 0, W, H)

  ctx.fillStyle = '#0a1020'
  ctx.fillRect(0, 0, W, H)

  const rand = seededRandom(42)
  ctx.globalAlpha = 0.08
  for (let bx = 0; bx < W; bx += 18 * dpr) {
    for (let by = 0; by < H; by += 18 * dpr) {
      const v = rand()
      if (v > 0.5) {
        ctx.fillStyle = v > 0.8 ? '#1a2540' : '#0e1830'
        ctx.fillRect(bx, by, 16 * dpr, 16 * dpr)
      }
    }
  }
  ctx.globalAlpha = 1

  ROADS.forEach(([x1, y1, x2, y2, w, isHwy]) => {
    ctx.beginPath()
    ctx.moveTo(x1 * W, y1 * H)
    ctx.lineTo(x2 * W, y2 * H)
    ctx.strokeStyle = isHwy ? 'rgba(55, 80, 120, 0.6)' : 'rgba(40, 60, 90, 0.35)'
    ctx.lineWidth = w * dpr
    ctx.stroke()

    if (isHwy) {
      ctx.beginPath()
      ctx.moveTo(x1 * W, y1 * H)
      ctx.lineTo(x2 * W, y2 * H)
      ctx.strokeStyle = 'rgba(80, 120, 180, 0.15)'
      ctx.lineWidth = 1 * dpr
      ctx.setLineDash([6 * dpr, 8 * dpr])
      ctx.stroke()
      ctx.setLineDash([])
    }
  })

  const heatCanvas = document.createElement('canvas')
  heatCanvas.width = W
  heatCanvas.height = H
  const hctx = heatCanvas.getContext('2d')
  if (hctx) {
    HOTSPOTS.forEach(spot => {
      const cx = spot.x * W
      const cy = spot.y * H
      const maxR = spot.r * Math.max(W, H)
      const pulse = 1 + Math.sin(time * 0.001 + spot.x * 20 + spot.y * 30) * 0.08
      const alpha = spot.intensity * pulse

      const grad = hctx.createRadialGradient(cx, cy, 0, cx, cy, maxR)
      grad.addColorStop(0, `rgba(0,0,0,${alpha})`)
      grad.addColorStop(0.4, `rgba(0,0,0,${alpha * 0.6})`)
      grad.addColorStop(0.7, `rgba(0,0,0,${alpha * 0.25})`)
      grad.addColorStop(1, 'rgba(0,0,0,0)')

      hctx.fillStyle = grad
      hctx.beginPath()
      hctx.arc(cx, cy, maxR, 0, Math.PI * 2)
      hctx.fill()
    })

    const imgData = hctx.getImageData(0, 0, W, H)
    const d = imgData.data
    for (let i = 0; i < d.length; i += 4) {
      const val = d[i + 3] / 255
      let r: number, g: number, b: number
      if (val > 0.7) {
        const t = (val - 0.7) / 0.3
        r = 200 + t * 55
        g = 40 + (1 - t) * 40
        b = 20
      } else if (val > 0.45) {
        const t = (val - 0.45) / 0.25
        r = 220 + t * 30
        g = 120 - t * 80
        b = 20 + (1 - t) * 10
      } else if (val > 0.25) {
        const t = (val - 0.25) / 0.2
        r = 180 + t * 40
        g = 180 - t * 60
        b = 20
      } else if (val > 0.08) {
        const t = (val - 0.08) / 0.17
        r = 20 + t * 160
        g = 160 + t * 20
        b = 40 - t * 20
      } else {
        d[i + 3] = 0
        continue
      }
      d[i] = r
      d[i + 1] = g
      d[i + 2] = b
      d[i + 3] = Math.min(255, val * 400)
    }
    hctx.putImageData(imgData, 0, 0)

    ctx.globalAlpha = 0.75
    ctx.drawImage(heatCanvas, 0, 0)
    ctx.globalAlpha = 1
  }

  ROADS.forEach(([x1, y1, x2, y2, w, isHwy]) => {
    if (!isHwy) return
    ctx.beginPath()
    ctx.moveTo(x1 * W, y1 * H)
    ctx.lineTo(x2 * W, y2 * H)
    ctx.strokeStyle = 'rgba(120, 160, 220, 0.25)'
    ctx.lineWidth = (w + 1) * dpr
    ctx.stroke()
  })

  ctx.font = `bold ${8 * dpr}px "Inter", system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  STREET_LABELS.forEach(({ x, y, text, angle }) => {
    ctx.save()
    ctx.translate(x * W, y * H)
    ctx.rotate((angle * Math.PI) / 180)
    const tw = ctx.measureText(text).width + 8 * dpr
    ctx.fillStyle = 'rgba(10, 16, 32, 0.75)'
    ctx.beginPath()
    ctx.roundRect(-tw / 2, -6 * dpr, tw, 12 * dpr, 3 * dpr)
    ctx.fill()
    ctx.fillStyle = 'rgba(148, 163, 184, 0.8)'
    ctx.fillText(text, 0, 0)
    ctx.restore()
  })

  INCIDENTS_MAP.forEach(({ x, y, type }) => {
    const cx = x * W
    const cy = y * H
    const pulse = Math.sin(time * 0.003 + x * 50) * 0.5 + 0.5
    const color = type === 'accident' ? '#EF4444' : type === 'congestion' ? '#EAB308' : '#F97316'

    ctx.beginPath()
    ctx.arc(cx, cy, (10 + pulse * 8) * dpr, 0, Math.PI * 2)
    ctx.globalAlpha = 0.15 - pulse * 0.1
    ctx.fillStyle = color
    ctx.fill()
    ctx.globalAlpha = 1

    ctx.beginPath()
    ctx.arc(cx, cy, 6 * dpr, 0, Math.PI * 2)
    ctx.globalAlpha = 0.3
    ctx.fillStyle = color
    ctx.fill()
    ctx.globalAlpha = 1

    ctx.beginPath()
    ctx.arc(cx, cy, 3.5 * dpr, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()

    ctx.beginPath()
    ctx.arc(cx, cy, 1.5 * dpr, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()

    if (type === 'accident') {
      ctx.beginPath()
      ctx.moveTo(cx, cy - 5 * dpr)
      ctx.lineTo(cx + 4 * dpr, cy + 2 * dpr)
      ctx.lineTo(cx - 4 * dpr, cy + 2 * dpr)
      ctx.closePath()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1 * dpr
      ctx.globalAlpha = 0.7
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  })

  const compassX = W - 30 * dpr
  const compassY = 25 * dpr
  ctx.beginPath()
  ctx.arc(compassX, compassY, 12 * dpr, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(10, 16, 32, 0.8)'
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.4)'
  ctx.lineWidth = 1 * dpr
  ctx.fill()
  ctx.stroke()
  ctx.font = `bold ${9 * dpr}px "Inter", system-ui, sans-serif`
  ctx.fillStyle = '#94A3B8'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('N', compassX, compassY - 1 * dpr)

  ctx.beginPath()
  ctx.moveTo(compassX, compassY - 10 * dpr)
  ctx.lineTo(compassX + 2.5 * dpr, compassY - 6 * dpr)
  ctx.lineTo(compassX - 2.5 * dpr, compassY - 6 * dpr)
  ctx.closePath()
  ctx.fillStyle = '#EF4444'
  ctx.fill()

  const scaleY = H - 15 * dpr
  ctx.beginPath()
  ctx.moveTo(15 * dpr, scaleY)
  ctx.lineTo(75 * dpr, scaleY)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)'
  ctx.lineWidth = 1.5 * dpr
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(15 * dpr, scaleY - 3 * dpr)
  ctx.lineTo(15 * dpr, scaleY + 3 * dpr)
  ctx.moveTo(75 * dpr, scaleY - 3 * dpr)
  ctx.lineTo(75 * dpr, scaleY + 3 * dpr)
  ctx.stroke()
  ctx.font = `${7 * dpr}px "Inter", system-ui, sans-serif`
  ctx.fillStyle = 'rgba(148, 163, 184, 0.6)'
  ctx.textAlign = 'center'
  ctx.fillText('2 km', 45 * dpr, scaleY - 6 * dpr)
}

function HeatmapCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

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
      drawHeatmapFrame(canvas, time)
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
  }, [])

  return (
    <div ref={containerRef} className="flex-1 rounded-xl overflow-hidden relative min-h-[280px] bg-[#0a1020]">
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  )
}
