import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  ArrowUpDown, Clock, ChevronDown, Star, AlertCircle, MapPin,
  Navigation, Search, Locate, Layers, X
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { useAppState } from '../context/appState'
import { usePageMeta } from '../hooks/usePageMeta'

const PRESET_ROUTES = [
  { origin: 'Shibuya Station', destination: 'Tokyo Big Sight', label: 'Tokyo Route' },
  { origin: 'Ikeja City Mall', destination: 'Victoria Island, Lagos', label: 'Lagos Expressway' },
  { origin: 'JFK Airport', destination: 'Times Square, NY', label: 'NYC Transit' },
  { origin: 'Heathrow Airport', destination: 'Piccadilly Circus, London', label: 'London Highway' },
]

interface ComputedRoute {
  id: number
  name: string
  minutes: number
  km: number
  trafficLabel: string
  tollLabel: string
  recommended: boolean
  delayMins: number
}

function estimateRoutes(
  origin: string,
  destination: string,
  preference: string,
  time: string
): ComputedRoute[] {
  const seedStr = `${origin.trim().toLowerCase()}|${destination.trim().toLowerCase()}`
  let hash = 0
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % 997
  }

  const baseKm = 8 + (hash % 22) + ((hash % 9) / 10)
  const hour = Number(time.split(':')[0] || 8)
  const isRushHour = (hour >= 7 && hour <= 9) || (hour >= 16 && hour <= 19)
  const rushFactor = isRushHour ? 1.25 : 1.0

  const primaryKm =
    preference === 'Shortest'
      ? Number((baseKm * 0.88).toFixed(1))
      : Number(baseKm.toFixed(1))
  const primaryMins = Math.max(
    10,
    Math.round(primaryKm * (preference === 'Eco' ? 2.1 : 1.85) * rushFactor)
  )

  const altKm = Number((primaryKm + 1.7).toFixed(1))
  const delayMins = isRushHour ? 14 : 8
  const altMins = primaryMins + delayMins

  const isTokyo =
    seedStr.includes('shibuya') || seedStr.includes('tokyo')
  const tollText =
    preference === 'Avoid Tolls'
      ? 'No Tolls'
      : isTokyo
      ? 'Tolls: ¥1300'
      : 'Tolls: $4.50'

  const originLabel = origin.trim().split(',')[0] || 'Main Route'
  const destLabel = destination.trim().split(',')[0] || 'Coastal'

  return [
    {
      id: 0,
      name: `Via ${originLabel} Express`,
      minutes: primaryMins,
      km: primaryKm,
      trafficLabel: preference === 'Eco' ? 'Eco Optimal' : 'Clear Traffic',
      tollLabel: tollText,
      recommended: true,
      delayMins: 0,
    },
    {
      id: 1,
      name: `Via ${destLabel} Bypass`,
      minutes: altMins,
      km: altKm,
      trafficLabel: `+${delayMins}m Delay`,
      tollLabel: 'No Tolls',
      recommended: false,
      delayMins,
    },
  ]
}

export default function RoutePlanning() {
  usePageMeta(
    'Route Planner — TrafficFlow',
    'Compare fastest, shortest, eco, and toll-free routes with departure time estimates and live map previews.',
  )
  const [searchParams] = useSearchParams()
  return (
    <Layout>
      <MainArea key={searchParams.toString()} searchParams={searchParams} />
    </Layout>
  )
}

function MainArea({ searchParams }: { searchParams: URLSearchParams }) {
  const { profile } = useAppState()

  const initialDest = searchParams.get('dest') || 'Tokyo Big Sight'
  const initialOrigin = searchParams.get('origin') || 'Shibuya Station'

  const [origin, setOrigin] = useState(initialOrigin)
  const [destination, setDestination] = useState(initialDest)
  const [time, setTime] = useState('08:30')
  const [preference, setPreference] = useState('Fastest')
  const [showResults, setShowResults] = useState(true)
  const [selectedRoute, setSelectedRoute] = useState(0)
  const [mapType, setMapType] = useState<'satellite' | 'roadmap'>(
    profile.mapStyle === 'Standard' ? 'roadmap' : 'satellite'
  )
  const [locating, setLocating] = useState(false)
  const [mapSrc, setMapSrc] = useState('')
  const [infoModal, setInfoModal] = useState<string | null>(null)

  const routes = useMemo(
    () => estimateRoutes(origin, destination, preference, time),
    [origin, destination, preference, time]
  )

  const buildMapUrl = useCallback((orig: string, dest: string, type: 'satellite' | 'roadmap') => {
    const o = orig.trim()
    const d = dest.trim()
    const tParam = type === 'satellite' ? '&t=k' : '&t=m'

    if (o && d) {
      return `https://maps.google.com/maps?saddr=${encodeURIComponent(o)}&daddr=${encodeURIComponent(d)}${tParam}&output=embed`
    } else if (o) {
      return `https://maps.google.com/maps?q=${encodeURIComponent(o)}${tParam}&z=13&output=embed`
    } else if (d) {
      return `https://maps.google.com/maps?q=${encodeURIComponent(d)}${tParam}&z=13&output=embed`
    }
    return `https://maps.google.com/maps?q=6.5244,3.3792${tParam}&z=13&output=embed`
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setMapSrc(buildMapUrl(origin, destination, mapType))
    }, 400)

    return () => clearTimeout(timer)
  }, [origin, destination, mapType, buildMapUrl])

  function handleSwap() {
    setOrigin(destination)
    setDestination(origin)
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setOrigin(`${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`)
        setLocating(false)
      },
      () => {
        setLocating(false)
      }
    )
  }

  function applyPreset(p: typeof PRESET_ROUTES[0]) {
    setOrigin(p.origin)
    setDestination(p.destination)
    setSelectedRoute(0)
    setShowResults(true)
  }

  return (
    <div className="flex-1 relative overflow-hidden flex flex-col">
      {mapSrc ? (
        <iframe
          key={mapSrc}
          title="Route background map"
          src={mapSrc}
          className="w-full h-full border-0 absolute inset-0"
          allowFullScreen
        />
      ) : (
        <div className="w-full h-full bg-[#0a0f1a]" />
      )}

      <div className="absolute inset-0 bg-[#0a0f1a]/45 pointer-events-none z-10" />

      {/* Map mode switcher top-right */}
      <div className="absolute top-4 right-4 z-20 flex gap-2 bg-white/90 dark:bg-[#1E293B]/90 backdrop-blur-md p-1.5 rounded-xl border border-white/20 shadow-lg">
        <button
          onClick={() => setMapType('satellite')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
            mapType === 'satellite'
              ? 'bg-[#2563EB] text-white shadow'
              : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
          }`}
        >
          <Layers size={13} />
          Satellite
        </button>
        <button
          onClick={() => setMapType('roadmap')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
            mapType === 'roadmap'
              ? 'bg-[#2563EB] text-white shadow'
              : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
          }`}
        >
          <Layers size={13} />
          Roadmap
        </button>
      </div>

      {/* Floating route panel */}
      <div className="absolute top-4 left-4 bottom-16 z-20 w-[360px] max-w-[calc(100vw-2rem)] overflow-y-auto flex flex-col gap-3 pr-1">
        <div className="bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-md border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Navigation size={18} className="text-[#2563EB]" />
              <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Configure Route
              </h2>
            </div>
            <button
              onClick={handleUseMyLocation}
              disabled={locating}
              title="Use current GPS location"
              className="flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:text-blue-700 dark:hover:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2.5 py-1 rounded-lg transition-colors"
            >
              <Locate size={12} className={locating ? 'animate-spin' : ''} />
              {locating ? 'Locating...' : 'My Location'}
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3 no-scrollbar">
            {PRESET_ROUTES.map((p, idx) => (
              <button
                key={idx}
                onClick={() => applyPreset(p)}
                className="whitespace-nowrap text-[11px] font-medium bg-[#F1F5F9] dark:bg-[#0F172A] text-[#475569] dark:text-[#94A3B8] hover:bg-[#E2E8F0] dark:hover:bg-[#334155] hover:text-[#2563EB] px-2.5 py-1 rounded-full transition-colors border border-transparent hover:border-[#2563EB]/30"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="relative mb-2">
            <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#2563EB]" />
            <input
              type="text"
              value={origin}
              onChange={e => setOrigin(e.target.value)}
              placeholder="Enter origin"
              aria-label="Origin location"
              className="w-full pl-9 pr-4 py-3 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#2563EB] transition-colors"
            />
          </div>

          <div className="flex justify-center my-1.5">
            <button
              onClick={handleSwap}
              aria-label="Swap origin and destination"
              title="Swap origin & destination"
              className="p-1.5 rounded-full bg-[#F1F5F9] dark:bg-[#334155] text-[#64748B] dark:text-[#94A3B8] hover:bg-[#E2E8F0] dark:hover:bg-[#475569] hover:text-[#2563EB] transition-colors"
            >
              <ArrowUpDown size={14} />
            </button>
          </div>

          <div className="relative mb-4">
            <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#22C55E]" />
            <input
              type="text"
              value={destination}
              onChange={e => setDestination(e.target.value)}
              placeholder="Enter destination"
              aria-label="Destination location"
              className="w-full pl-9 pr-4 py-3 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#22C55E] transition-colors"
            />
          </div>

          <div className="flex gap-2 mb-5">
            <div className="flex-1 relative">
              <Clock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="time"
                value={time}
                onChange={e => setTime(e.target.value)}
                aria-label="Departure time"
                title="Departure time"
                className="w-full pl-9 pr-3 py-2.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] outline-none focus:border-[#2563EB] transition-colors"
              />
            </div>

            <div className="flex-1 relative">
              <select
                value={preference}
                onChange={e => setPreference(e.target.value)}
                aria-label="Route preference"
                title="Route preference"
                className="w-full appearance-none pl-3 pr-8 py-2.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] outline-none focus:border-[#2563EB] transition-colors cursor-pointer"
              >
                <option>Fastest</option>
                <option>Shortest</option>
                <option>Eco</option>
                <option>Avoid Tolls</option>
              </select>
              <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] pointer-events-none" />
            </div>
          </div>

          <button
            onClick={() => {
              setShowResults(true)
              setSelectedRoute(0)
              setMapSrc(buildMapUrl(origin, destination, mapType))
            }}
            className="w-full flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-blue-700 text-white font-semibold py-3 rounded-xl text-sm transition-colors shadow-md hover:shadow-lg"
          >
            <Search size={15} />
            Analyze Routes
          </button>
        </div>

        {/* Route results */}
        {showResults && (
          <div className="flex flex-col gap-3 animate-fade-in">
            {routes.map(r => {
              const isSelected = selectedRoute === r.id
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoute(r.id)}
                  className={`text-left bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-md border rounded-2xl p-4 shadow-xl hover:shadow-2xl transition-all hover:scale-[1.01] ${
                    isSelected
                      ? 'border-[#2563EB] border-l-4 border-l-[#2563EB] ring-1 ring-[#2563EB]/30'
                      : 'border-[#E2E8F0] dark:border-[#334155] border-l-4 border-l-[#F97316]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                      {r.name}
                    </p>
                    {r.recommended ? (
                      <div className="flex items-center gap-1 bg-blue-50 dark:bg-blue-900/30 text-[#2563EB] text-[10px] font-semibold px-2 py-0.5 rounded-full">
                        <Star size={10} />
                        Recommended
                      </div>
                    ) : (
                      <AlertCircle size={16} className="text-[#F97316]" />
                    )}
                  </div>
                  <div className="flex items-baseline gap-1 mb-3">
                    <span
                      className={`text-2xl font-bold ${
                        r.delayMins > 0 ? 'text-[#F97316]' : 'text-[#22C55E]'
                      }`}
                    >
                      {r.minutes}
                    </span>
                    <span
                      className={`text-sm font-semibold ${
                        r.delayMins > 0 ? 'text-[#F97316]' : 'text-[#22C55E]'
                      }`}
                    >
                      min
                    </span>
                    <span className="text-xs text-[#64748B] dark:text-[#94A3B8] ml-1">
                      · {r.km} km
                    </span>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <span
                      className={`text-[11px] font-medium px-2.5 py-1 rounded-full ${
                        r.delayMins > 0
                          ? 'bg-orange-50 dark:bg-orange-900/20 text-[#F97316]'
                          : 'bg-green-50 dark:bg-green-900/20 text-[#22C55E]'
                      }`}
                    >
                      {r.trafficLabel}
                    </span>
                    <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-700 text-[#64748B] dark:text-[#94A3B8]">
                      {r.tollLabel}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="absolute bottom-0 left-0 right-0 z-20 bg-[#0a0f1a]/80 backdrop-blur-sm border-t border-white/10 px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span className="text-xs text-gray-500">© 2026 TrafficFlow Intelligence Systems. All rights reserved.</span>
        <div className="flex flex-wrap justify-center gap-4">
          {['Privacy Policy', 'Terms of Service', 'API Documentation', 'Contact Support'].map(l => (
            <button
              key={l}
              onClick={() => setInfoModal(l)}
              className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {infoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl max-w-sm w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">{infoModal}</h3>
              <button
                onClick={() => setInfoModal(null)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#334155]"
              >
                <X size={15} />
              </button>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed mb-4">
              {infoModal} details for TrafficFlow Intelligence Systems (frontend preview mode).
            </p>
            <button
              onClick={() => setInfoModal(null)}
              className="w-full py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-xs font-semibold text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
