import { useEffect, useState } from 'react'
import {
  AlertTriangle, BarChart2, Clock, Eye, LogIn, Menu,
  Monitor, Moon, Navigation, Search, Settings, Sun,
  TrendingUp, Truck, Users, X,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useTheme } from '../context/theme'
import { useAppState } from '../context/appState'
import { usePageMeta } from '../hooks/usePageMeta'
import { useRealtime } from '../hooks/useRealtime'
import { getReports, type ApiReport } from '../lib/api'
import {
  countRealActiveReports,
  mergeCreatedReport,
  removeDeletedReports,
} from '../utils/reports'

const STATS = [
  { value: '2.4M', label: 'Active Drivers' },
  { value: '98%',  label: 'Roads Monitored', green: true },
  { value: '14k',  label: 'Incidents Cleared' },
  { value: '45m',  label: 'Avg Time Saved/Wk' },
  { value: '10B+', label: 'Routes Optimized' },
]

const BOTTOM_FEATURES = [
  {
    Icon: Monitor,
    title: 'Live Monitoring',
    desc: 'Continuous feed of road surface conditions and weather integrations.',
  },
  {
    Icon: Users,
    title: 'Crowdsourced Intel',
    desc: 'Verified incident reporting from a network of 2M+ active operators.',
  },
  {
    Icon: Clock,
    title: 'ETA Precision',
    desc: 'Machine learning models ensure arrival times are accurate to within 60 seconds.',
  },
  {
    Icon: Truck,
    title: 'Fleet Optimization',
    desc: 'Multi-stop routing algorithms designed for logistics command centers.',
  },
]

const TESTIMONIALS = [
  {
    quote:
      'The predictive modeling is uncanny. It routed me off the I-95 ten minutes before a major pileup was even reported on standard GPS. It feels like cheating.',
    name: 'Sarah Jenkins',
    role: 'Logistics Director',
    avatar: 'https://i.pravatar.cc/100?img=47',
  },
  {
    quote:
      "Integrating TrafficFlow's API into our delivery fleet reduced daily idle time by 18%. The UI is impossibly clean, and the data is ruthlessly accurate.",
    name: 'Marcus Vance',
    role: 'Fleet Operations',
    avatar: 'https://i.pravatar.cc/100?img=15',
  },
  {
    quote:
      "As a daily commuter, the HUD interface is a game-changer. No more glaring white screens ruining night vision. It's calm, precise, and gets me home faster.",
    name: 'Elena Rostova',
    role: 'Urban Commuter',
    avatar: 'https://i.pravatar.cc/100?img=28',
  },
]

const FOOTER_CONTENT: Record<string, string> = {
  'Privacy Policy': 'TrafficFlow processes location coordinates solely for real-time routing and anonymized congestion telemetry.',
  'Terms of Service': 'TrafficFlow provides predictive traffic intelligence as a decision-support tool. Always obey local road signage and laws.',
  'API Documentation': 'REST and WebSocket telemetry endpoints are currently in frontend preview mode awaiting backend integration.',
  'Contact Support': 'Need assistance with fleet deployments or incident reporting? Reach out via the Help panel inside the dashboard.',
}

export default function Landing() {
  usePageMeta(
    'TrafficFlow — Avoid Traffic Before You Get Stuck',
    'Harness real-time urban traffic intelligence with live incident alerts, community-verified road reports, route planning, and analytics.',
  )
  const { theme, toggleTheme } = useTheme()
  const [query, setQuery] = useState('')
  const [footerModal, setFooterModal] = useState<string | null>(null)

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] transition-colors duration-300">
      <Navbar theme={theme} toggleTheme={toggleTheme} />
      <Hero query={query} setQuery={setQuery} />
      <StatsBar />
      <FeaturesSection />
      <TestimonialsSection />
      <Footer onSelectLink={setFooterModal} />

      {footerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">{footerModal}</h2>
              <button
                onClick={() => setFooterModal(null)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#334155]"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed mb-5">
              {FOOTER_CONTENT[footerModal]}
            </p>
            <button
              onClick={() => setFooterModal(null)}
              className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-xs font-semibold text-white transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Navbar({ theme, toggleTheme }: { theme: string; toggleTheme: () => void }) {
  const { user } = useAppState()

  const NAV_LINKS = [
    { label: 'Dashboard',     to: '/dashboard' },
    { label: 'Route Planner', to: '/route-planner' },
    { label: 'Analytics',     to: '/analytics' },
    { label: 'Community',     to: '/community' },
  ]
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 backdrop-blur-sm bg-black/25">
        <Link to="/" className="text-lg sm:text-xl font-bold text-white tracking-tight shrink-0">
          TrafficFlow
        </Link>

        <div className="hidden md:flex items-center gap-8">
          {NAV_LINKS.map(({ label, to }) => (
            <Link
              key={label}
              to={to}
              className="text-sm text-gray-300 hover:text-white transition-colors duration-200 whitespace-nowrap"
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full text-gray-300 hover:text-white hover:bg-white/10 transition-all"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {user ? (
            <>
              <Link
                to="/profile"
                className="hidden md:flex w-10 h-10 shrink-0 items-center justify-center rounded-full text-gray-300 hover:text-white hover:bg-white/10 transition-all"
                aria-label="Settings"
                title="Profile & Settings"
              >
                <Settings size={18} />
              </Link>
              <Link
                to="/profile"
                aria-label="Open profile"
                title={user.name}
                className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
              >
                <span className="w-8 h-8 rounded-full bg-[#2563EB] flex items-center justify-center text-xs font-bold text-white overflow-hidden">
                  {user.avatar ? (
                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    user.name.trim().charAt(0).toUpperCase() || 'U'
                  )}
                </span>
              </Link>
            </>
          ) : (
            <Link
              to="/login"
              className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-lg bg-[#2563EB] hover:bg-blue-500 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              <LogIn size={13} className="shrink-0" />
              Sign in
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen(prev => !prev)}
            className="md:hidden w-10 h-10 shrink-0 flex items-center justify-center rounded-full text-gray-300 hover:text-white hover:bg-white/10 transition-all"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div className="fixed top-[64px] left-0 right-0 z-40 md:hidden bg-black/80 backdrop-blur-md border-b border-white/10">
          <div className="flex flex-col px-6 py-4 gap-1">
            {NAV_LINKS.map(({ label, to }) => (
              <Link
                key={label}
                to={to}
                onClick={() => setMenuOpen(false)}
                className="text-sm text-gray-300 hover:text-white hover:bg-white/10 transition-colors py-3 px-2 rounded-lg"
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

function Hero({ query, setQuery }: { query: string; setQuery: (v: string) => void }) {
  const navigate = useNavigate()
  const [reports, setReports] = useState<ApiReport[]>([])
  const [reportsLoaded, setReportsLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    getReports()
      .then(data => {
        if (!cancelled) {
          setReports(data)
          setReportsLoaded(true)
        }
      })
      .catch(() => {
        if (!cancelled) setReportsLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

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
      getReports()
        .then(data => setReports(data))
        .catch(() => {})
    },
  })

  const realActiveCount = countRealActiveReports(reports)
  const isConnected = realtimeStatus === 'connected'

  function handleNavigate(e?: React.FormEvent) {
    if (e) e.preventDefault()
    const trimmed = query.trim()
    navigate(trimmed ? `/route-planner?dest=${encodeURIComponent(trimmed)}` : '/route-planner')
  }

  return (
    <section
      className="relative min-h-screen flex items-center justify-center overflow-hidden"
      style={{
        backgroundImage: `
          linear-gradient(to bottom, rgba(5,10,20,0.82) 0%, rgba(5,10,20,0.48) 45%, rgba(5,10,20,0.90) 100%),
          url('https://images.unsplash.com/photo-1771335125869-032a6c257866?fm=jpg&q=80&w=1920&auto=format&fit=crop')
        `,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="relative z-10 w-full max-w-screen-xl mx-auto flex items-center gap-6 px-4 sm:px-6 xl:px-8">

        {/* Left floating indicator */}
        <div className="hidden xl:flex flex-col gap-3 shrink-0 w-52">
          <Link
            to="/reports"
            className="bg-white/[0.08] hover:bg-white/[0.12] backdrop-blur-md border border-white/[0.14] rounded-2xl px-4 py-3.5 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl">🚦</span>
              <div>
                <p className="text-white font-semibold text-sm leading-tight">
                  Traffic Alerts
                </p>
                <p className="text-gray-400 text-xs mt-0.5">Live incidents feed</p>
              </div>
            </div>
          </Link>
        </div>

        {/* Main hero content */}
        <div className="flex-1 text-center pt-28 pb-16 sm:py-32">

          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-3 sm:px-4 py-1.5 text-[10px] sm:text-xs text-gray-300 mb-6 sm:mb-8 backdrop-blur-sm max-w-full">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isConnected ? 'bg-[#22C55E] animate-pulse' : 'bg-[#EAB308]'
              }`}
            />
            <span className="truncate">
              {isConnected ? 'Live' : 'Connecting…'}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-4 sm:mb-6 leading-tight">
            Avoid Traffic Before You{' '}
            <span className="text-[#F97316]">Get Stuck</span>
          </h1>

          <p className="text-gray-400 text-sm sm:text-base md:text-lg mb-8 sm:mb-10 max-w-xl mx-auto leading-relaxed px-2 sm:px-0">
            Community-powered traffic reports for Ibadan and beyond. See what
            drivers are reporting right now, and add your own.
          </p>

          <form onSubmit={handleNavigate} className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto mb-3">
            <div className="flex-1 flex items-center gap-3 bg-white/10 border border-white/20 rounded-lg px-4 py-3 backdrop-blur-sm focus-within:border-[#2563EB] transition-colors">
              <Search size={16} className="text-gray-400 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Enter destination or coordinates..."
                aria-label="Enter destination"
                className="flex-1 bg-transparent text-white placeholder-gray-500 text-sm outline-none min-w-0"
              />
            </div>
            <button
              type="submit"
              className="flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-blue-700 text-white font-semibold px-5 py-3 rounded-lg text-sm transition-colors w-full sm:w-auto whitespace-nowrap"
            >
              Start Navigating
              <Navigation size={14} />
            </button>
          </form>

          {/* Route planner shortcut */}
          <div className="max-w-xl mx-auto mb-6 sm:mb-8">
            <Link
              to="/route-planner"
              className="bg-white/[0.07] hover:bg-white/[0.11] backdrop-blur-md border border-white/[0.12] rounded-xl px-4 sm:px-5 py-3 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#2563EB]/20 flex items-center justify-center shrink-0">
                  <Navigation size={15} className="text-[#60A5FA]" />
                </div>
                <div className="text-left min-w-0">
                  <p className="text-white text-sm font-semibold leading-tight truncate">Plan a route</p>
                  <p className="text-gray-400 text-xs mt-0.5">Preview origin and destination on the map</p>
                </div>
              </div>
              <span className="text-[#60A5FA] text-xs font-semibold shrink-0">Open →</span>
            </Link>
          </div>

          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-gray-400 hover:text-white text-sm transition-colors mx-auto"
          >
            <Eye size={14} />
            View Live Traffic Map
          </Link>
        </div>

        {/* Right floating indicators */}
        <div className="hidden xl:flex flex-col gap-3 shrink-0 w-52">
          <Link
            to="/community"
            className="bg-white/[0.08] hover:bg-white/[0.12] backdrop-blur-md border border-white/[0.14] rounded-2xl px-4 py-3.5 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl">📍</span>
              <div>
                <p className="text-white font-semibold text-sm leading-tight">
                  Community Watch
                </p>
                <p className="text-gray-400 text-xs mt-0.5">Reports from drivers</p>
              </div>
            </div>
          </Link>
          <Link
            to="/reports"
            className="bg-white/[0.08] hover:bg-white/[0.12] backdrop-blur-md border border-white/[0.14] rounded-2xl px-4 py-3.5 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  realActiveCount > 0 ? 'bg-[#F97316]' : 'bg-[#94A3B8]'
                }`}
              />
              <div>
                <p className="text-white font-semibold text-sm leading-tight">
                  {!reportsLoaded
                    ? 'Live Reports'
                    : realActiveCount === 0
                      ? 'No live reports yet'
                      : `${realActiveCount} active report${realActiveCount === 1 ? '' : 's'}`}
                </p>
                <p className="text-gray-400 text-xs mt-0.5">
                  View reports →
                </p>
              </div>
            </div>
          </Link>
        </div>

      </div>
    </section>
  )
}

function StatsBar() {
  return (
    <div className="bg-[#111827] border-y border-[#1E293B] py-10 px-8">
      <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-5 gap-8 text-center">
        {STATS.map((stat, i) => (
          <div key={i} className="flex flex-col gap-1">
            <span className={`text-3xl font-bold ${stat.green ? 'text-[#22C55E]' : 'text-white'}`}>
              {stat.value}
            </span>
            <span className="text-xs text-[#94A3B8] uppercase tracking-wider">
              {stat.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function FeaturesSection() {
  const card = 'bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-6'

  return (
    <section className="py-20 px-8 bg-[#F8FAFC] dark:bg-[#0F172A]">
      <div className="max-w-6xl mx-auto">

        <h2 className="text-3xl font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2">
          Tactical Superiority
        </h2>
        <p className="text-[#64748B] dark:text-[#94A3B8] mb-10 max-w-md leading-relaxed">
          Deploy an arsenal of intelligence tools designed to keep you moving.
          Every feature is engineered for precision and speed.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className={`${card} md:row-span-2 flex flex-col`}>
            <div className="w-10 h-10 rounded-lg bg-[#2563EB]/10 flex items-center justify-center mb-4">
              <BarChart2 size={20} className="text-[#2563EB]" />
            </div>
            <h3 className="text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-2">
              Predictive Heatmaps
            </h3>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mb-6 leading-relaxed">
              Visualize congestion patterns before they form. Our thermal modelling
              anticipates bottlenecks based on historical data and current flow rates.
            </p>

            <div className="flex-1 rounded-xl overflow-hidden min-h-[180px] relative">
              <div
                className="absolute inset-0"
                style={{
                  background: `
                    radial-gradient(ellipse 60% 60% at 50% 55%, rgba(239,68,68,0.85) 0%, rgba(234,88,12,0.65) 20%, rgba(234,179,8,0.45) 40%, rgba(34,197,94,0.2) 60%, transparent 80%),
                    #0a1525
                  `,
                }}
              />
              <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 180" preserveAspectRatio="none">
                <line x1="0" y1="90" x2="200" y2="90" stroke="rgba(34,197,94,0.5)" strokeWidth="1.5" />
                <line x1="0" y1="50" x2="200" y2="50" stroke="rgba(34,197,94,0.25)" strokeWidth="0.8" />
                <line x1="0" y1="130" x2="200" y2="130" stroke="rgba(34,197,94,0.25)" strokeWidth="0.8" />
                <line x1="100" y1="0" x2="100" y2="180" stroke="rgba(34,197,94,0.5)" strokeWidth="1.5" />
                <line x1="55" y1="0" x2="55" y2="180" stroke="rgba(34,197,94,0.2)" strokeWidth="0.8" />
                <line x1="145" y1="0" x2="145" y2="180" stroke="rgba(34,197,94,0.2)" strokeWidth="0.8" />
                <line x1="0" y1="10" x2="200" y2="170" stroke="rgba(234,179,8,0.3)" strokeWidth="0.8" />
                <line x1="200" y1="10" x2="0" y2="170" stroke="rgba(234,179,8,0.3)" strokeWidth="0.8" />
                <circle cx="100" cy="90" r="12" fill="none" stroke="rgba(239,68,68,0.9)" strokeWidth="1.5" />
                <circle cx="100" cy="90" r="28" fill="none" stroke="rgba(234,88,12,0.5)" strokeWidth="1" strokeDasharray="4 2" />
                <circle cx="100" cy="90" r="48" fill="none" stroke="rgba(234,179,8,0.3)" strokeWidth="0.8" strokeDasharray="6 3" />
                <circle cx="100" cy="90" r="4" fill="rgba(239,68,68,0.95)" />
              </svg>
            </div>
          </div>

          <div className={card}>
            <div className="w-10 h-10 rounded-lg bg-[#2563EB]/10 flex items-center justify-center mb-4">
              <Navigation size={20} className="text-[#2563EB]" />
            </div>
            <h3 className="text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-2">
              Smart Routes
            </h3>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
              Dynamic micro-adjustments to your trajectory based on millisecond
              latency traffic data.
            </p>
          </div>

          <div className={card}>
            <div className="w-10 h-10 rounded-lg bg-[#F97316]/10 flex items-center justify-center mb-4">
              <AlertTriangle size={20} className="text-[#F97316]" />
            </div>
            <h3 className="text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-2">
              Congestion Alerts
            </h3>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
              Push notifications that slice through the noise when multi-vehicle
              incidents block primary arterials.
            </p>
          </div>

          <div className={`${card} md:col-span-2 flex items-start gap-4`}>
            <div className="w-12 h-12 rounded-full bg-[#2563EB] flex items-center justify-center shrink-0">
              <TrendingUp size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-2">
                Post-Drive Analytics
              </h3>
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                Review your telemetry. Analyze braking patterns, average velocity,
                and time-lost to sub-optimal route choices in a clean, glassmorphic
                dashboard.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BOTTOM_FEATURES.map(({ Icon, title, desc }, i) => (
            <div key={i} className={card}>
              <div className="w-10 h-10 rounded-lg bg-[#2563EB]/10 flex items-center justify-center mb-4">
                <Icon size={20} className="text-[#2563EB]" />
              </div>
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-2">
                {title}
              </h3>
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                {desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function TestimonialsSection() {
  return (
    <section className="py-20 px-8 bg-[#F1F5F9] dark:bg-[#111827]">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-3xl font-bold text-center text-[#0F172A] dark:text-[#F8FAFC] mb-12">
          Verified Field Reports
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t, i) => (
            <div
              key={i}
              className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-6"
            >
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed mb-6 italic">
                "{t.quote}"
              </p>
              <div className="flex items-center gap-3">
                <img
                  src={t.avatar}
                  alt={`${t.name}, ${t.role}`}
                  className="w-11 h-11 rounded-full object-cover shrink-0 ring-2 ring-[#E2E8F0] dark:ring-[#334155]"
                />
                <div>
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    {t.name}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider">
                    {t.role}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Footer({ onSelectLink }: { onSelectLink: (name: string) => void }) {
  const LINKS = ['Privacy Policy', 'Terms of Service', 'API Documentation', 'Contact Support']

  return (
    <footer className="bg-[#0F172A] py-8 px-8 border-t border-[#1E293B]">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-[#64748B]">
        <span>TrafficFlow Intelligence Systems</span>
        <div className="flex flex-wrap justify-center gap-6">
          {LINKS.map(link => (
            <button
              key={link}
              onClick={() => onSelectLink(link)}
              className="hover:text-white transition-colors"
            >
              {link}
            </button>
          ))}
        </div>
        <span>© 2026 TrafficFlow Intelligence Systems. All rights reserved.</span>
      </div>
    </footer>
  )
}
