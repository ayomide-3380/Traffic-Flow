import { useState, useEffect } from 'react'
import {
  Plus, Minus, MoreVertical, SlidersHorizontal, Crosshair, Layers
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { useAppState } from '../context/appState'
import { TYPE_CONFIG } from '../utils/incidentMeta'

const CORRIDORS = [
  { name: 'Downtown Core → North Terminal', duration: 24, eta: '14:32 EST', delta: '-4m' },
  { name: 'Victoria Island → Ikeja Hub', duration: 31, eta: '14:40 WAT', delta: '-7m' },
  { name: 'Shibuya → Tokyo Big Sight', duration: 22, eta: '14:28 JST', delta: '-3m' },
]

export default function Dashboard() {
  return (
    <Layout>
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <MapArea />
        <RightPanel />
      </div>
    </Layout>
  )
}

function MapArea() {
  const { profile } = useAppState()
  const [coords, setCoords] = useState({ lat: 6.5244, lng: 3.3792 })
  const [zoom, setZoom] = useState(14)
  const [mapMode, setMapMode] = useState<'k' | 'm'>(
    profile.mapStyle === 'Standard' ? 'm' : 'k'
  )
  const [locating, setLocating] = useState(() => Boolean(navigator?.geolocation))

  useEffect(() => {
    if (!navigator.geolocation) return

    navigator.geolocation.getCurrentPosition(
      ({ coords: pos }) => {
        setCoords({ lat: pos.latitude, lng: pos.longitude })
        setLocating(false)
      },
      () => {
        setLocating(false)
      }
    )
  }, [])

  const mapSrc = `https://maps.google.com/maps?q=${coords.lat},${coords.lng}&t=${mapMode}&z=${zoom}&output=embed`

  function handleRecenter() {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords: pos }) => {
        setCoords({ lat: pos.latitude, lng: pos.longitude })
        setZoom(15)
        setLocating(false)
      },
      () => setLocating(false)
    )
  }

  return (
    <div className="flex-1 relative overflow-hidden bg-[#090e18]">
      {locating && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#090e18]">
          <div className="w-8 h-8 rounded-full border-2 border-[#2563EB] border-t-transparent animate-spin" />
          <p className="text-gray-400 text-sm">Locating you...</p>
        </div>
      )}

      <iframe
        key={mapSrc}
        title="Traffic Map"
        src={mapSrc}
        className="w-full h-full border-0"
        allowFullScreen
      />

      <div className="absolute inset-0 bg-[#0a0f1a]/20 pointer-events-none z-10" />

      {/* Traffic density bar */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 bg-black/60 backdrop-blur-sm border border-white/10 rounded-full px-5 py-2">
        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest whitespace-nowrap">
          Traffic Density
        </span>
        <div
          className="w-28 h-2 rounded-full"
          style={{ background: 'linear-gradient(to right, #22C55E, #EAB308, #EF4444)' }}
        />
      </div>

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
        className="absolute bottom-5 right-4 z-20 w-11 h-11 rounded-full bg-[#2563EB] hover:bg-blue-700 flex items-center justify-center shadow-lg shadow-blue-900/40 transition-colors"
        aria-label="My location"
        onClick={handleRecenter}
      >
        <Crosshair size={18} className="text-white" />
      </button>
    </div>
  )
}

function RightPanel() {
  const navigate = useNavigate()
  const { reports } = useAppState()

  const [corridorIdx, setCorridorIdx] = useState(0)
  const [monitoringActive, setMonitoringActive] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [feedFilter, setFeedFilter] = useState<'All' | 'SEVERE' | 'Active'>('All')

  const corridor = CORRIDORS[corridorIdx]

  const feedItems = reports.filter(r => {
    if (feedFilter === 'SEVERE') return r.severity === 'SEVERE'
    if (feedFilter === 'Active') return r.status === 'Active'
    return r.status !== 'Resolved'
  })

  function cycleFilter() {
    setFeedFilter(prev =>
      prev === 'All' ? 'SEVERE' : prev === 'SEVERE' ? 'Active' : 'All'
    )
  }

  return (
    <aside className="hidden md:flex w-72 lg:w-80 shrink-0 bg-white dark:bg-[#111827] border-l border-[#E2E8F0] dark:border-[#334155] flex-col overflow-y-auto">
      <div className="p-5 border-b border-[#E2E8F0] dark:border-[#334155] relative">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                monitoringActive ? 'bg-[#22C55E] animate-pulse' : 'bg-[#94A3B8]'
              }`}
            />
            <span
              className={`text-[10px] font-bold tracking-widest uppercase ${
                monitoringActive ? 'text-[#22C55E]' : 'text-[#94A3B8]'
              }`}
            >
              {monitoringActive ? 'Active Monitoring' : 'Monitoring Paused'}
            </span>
          </div>
          <button
            onClick={() => setMenuOpen(p => !p)}
            className="p-1 rounded-md text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-all"
            aria-label="More options"
          >
            <MoreVertical size={15} />
          </button>

          {menuOpen && (
            <div className="absolute right-4 top-12 w-48 bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-xl shadow-xl py-1.5 z-30">
              <button
                onClick={() => {
                  setCorridorIdx(i => (i + 1) % CORRIDORS.length)
                  setMenuOpen(false)
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#334155]"
              >
                Switch Corridor
              </button>
              <button
                onClick={() => {
                  setMonitoringActive(a => !a)
                  setMenuOpen(false)
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#334155]"
              >
                {monitoringActive ? 'Pause Monitoring' : 'Resume Monitoring'}
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/route-planner')
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-[#2563EB] font-semibold hover:bg-[#F1F5F9] dark:hover:bg-[#334155]"
              >
                Open Route Planner
              </button>
            </div>
          )}
        </div>

        <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F8FAFC] leading-snug mb-5">
          {corridor.name}
        </h2>

        <div className="flex items-end justify-between">
          <div>
            <div className="flex items-end gap-0.5">
              <span className="text-[52px] font-bold leading-none text-[#0F172A] dark:text-[#F8FAFC]">
                {corridor.duration}
              </span>
              <span className="text-2xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1.5">m</span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1.5">
              Estimated Arrival: {corridor.eta}
            </p>
          </div>
          <span className="text-sm font-bold text-[#22C55E] mb-1">{corridor.delta}</span>
        </div>
        <p className="text-xs text-[#22C55E] mt-0.5">vs Historical</p>
      </div>

      <div className="p-5 flex-1">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Live Feed</h3>
          <button
            onClick={cycleFilter}
            className="flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#2563EB] transition-colors"
            title="Cycle feed filter"
          >
            <SlidersHorizontal size={12} />
            {feedFilter === 'All' ? 'Filter' : feedFilter}
          </button>
        </div>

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
                      <span className="text-[10px] text-[#94A3B8] whitespace-nowrap shrink-0 mt-0.5 uppercase">
                        {item.time}
                      </span>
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
      </div>
    </aside>
  )
}
