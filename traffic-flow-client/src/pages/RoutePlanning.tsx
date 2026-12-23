import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowUpDown,
  ChevronDown,
  Clock,
  Info,
  Layers,
  Locate,
  MapPin,
  Navigation,
  Search,
  X,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { useAppState } from '../context/appState'
import { usePageMeta } from '../hooks/usePageMeta'
import { useUserLocation } from '../hooks/useUserLocation'

export default function RoutePlanning() {
  usePageMeta(
    'Route Planner — TrafficFlow',
    'Preview origin and destination routes on the map with departure time and routing preference controls.',
  )
  const [searchParams] = useSearchParams()
  return (
    <Layout>
      <MainArea key={searchParams.toString()} searchParams={searchParams} />
    </Layout>
  )
}

function MainArea({ searchParams }: { searchParams: URLSearchParams }) {
  const { mapStyle } = useAppState()

  const initialDest = searchParams.get('dest') ?? ''
  const initialOrigin = searchParams.get('origin') ?? ''

  const [origin, setOrigin] = useState(initialOrigin)
  const [destination, setDestination] = useState(initialDest)
  const [time, setTime] = useState('')
  const [preference, setPreference] = useState('Fastest')
  const [submitted, setSubmitted] = useState(false)
  const [mapType, setMapType] = useState<'satellite' | 'roadmap'>(
    mapStyle === 'Standard' ? 'roadmap' : 'satellite',
  )
  const fillOriginOnLocateRef = useRef(false)
  const { status: locationStatus, coords: userCoords, retry: retryLocation } =
    useUserLocation(nextCoords => {
      if (fillOriginOnLocateRef.current) {
        fillOriginOnLocateRef.current = false
        setOrigin(`${nextCoords.lat.toFixed(4)}, ${nextCoords.lng.toFixed(4)}`)
      }
    })
  const locating = locationStatus === 'locating'
  const [mapSrc, setMapSrc] = useState('')
  const [infoModal, setInfoModal] = useState<string | null>(null)

  const buildMapUrl = useCallback(
    (orig: string, dest: string, type: 'satellite' | 'roadmap') => {
      const o = orig.trim()
      const d = dest.trim()
      const tParam = type === 'satellite' ? '&t=k' : '&t=m'

      if (o && d) {
        return `https://maps.google.com/maps?saddr=${encodeURIComponent(o)}&daddr=${encodeURIComponent(d)}${tParam}&output=embed`
      }
      if (o) {
        return `https://maps.google.com/maps?q=${encodeURIComponent(o)}${tParam}&z=13&output=embed`
      }
      if (d) {
        return `https://maps.google.com/maps?q=${encodeURIComponent(d)}${tParam}&z=13&output=embed`
      }
      return `https://maps.google.com/maps?q=${userCoords.lat},${userCoords.lng}${tParam}&z=13&output=embed`
    },
    [userCoords.lat, userCoords.lng],
  )

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMapSrc(buildMapUrl(origin, destination, mapType))
    }, 400)

    return () => window.clearTimeout(timer)
  }, [origin, destination, mapType, buildMapUrl])

  function handleSwap() {
    setOrigin(destination)
    setDestination(origin)
  }

  function handleUseMyLocation() {
    fillOriginOnLocateRef.current = true
    retryLocation()
  }

  return (
    <div className="flex-1 relative overflow-hidden flex flex-col">
      {mapSrc ? (
        <iframe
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
      <div className="absolute top-16 sm:top-4 left-4 bottom-20 sm:bottom-16 z-20 w-[360px] max-w-[calc(100vw-2rem)] overflow-y-auto flex flex-col gap-3 pr-1">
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

          <div className="flex flex-col sm:flex-row gap-2 mb-5">
            <div className="flex-1 min-w-0 relative">
              <Clock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8] pointer-events-none" />
              <input
                type="time"
                value={time}
                onChange={e => setTime(e.target.value)}
                aria-label="Departure time"
                title="Departure time"
                className="w-full min-w-0 pl-9 pr-3 py-2.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] outline-none focus:border-[#2563EB] transition-colors"
              />
            </div>

            <div className="flex-1 min-w-0 relative">
              <select
                value={preference}
                onChange={e => setPreference(e.target.value)}
                aria-label="Route preference"
                title="Route preference"
                className="w-full min-w-0 appearance-none pl-3 pr-8 py-2.5 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] outline-none focus:border-[#2563EB] transition-colors cursor-pointer"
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
              setSubmitted(true)
              setMapSrc(buildMapUrl(origin, destination, mapType))
            }}
            className="w-full flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-blue-700 text-white font-semibold py-3 rounded-xl text-sm transition-colors shadow-md hover:shadow-lg"
          >
            <Search size={15} />
            Show on Map
          </button>
        </div>

        {/* Honest route status card */}
        <div className="bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-md border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-4 shadow-xl">
          <div className="flex items-start gap-2.5">
            <Info size={16} className="text-[#2563EB] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-1">
                {submitted ? 'Map preview updated' : 'Route search will be available soon'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                Live ETA, distance, and toll calculations are not connected to a routing backend yet. Use the map preview to view your origin and destination.
              </p>
            </div>
          </div>
        </div>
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
              {infoModal} details for TrafficFlow Intelligence Systems.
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
