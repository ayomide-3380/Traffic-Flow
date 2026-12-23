import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  Info,
  Layers,
  Locate,
  MapPin,
  Navigation,
  Route,
  Search,
  X,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { useAppState } from '../context/appState'
import { usePageMeta } from '../hooks/usePageMeta'
import { useUserLocation } from '../hooks/useUserLocation'

type SheetState = 'expanded' | 'collapsed' | 'hidden'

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
  const hasInitialRoute = Boolean(initialOrigin.trim() && initialDest.trim())

  const [origin, setOrigin] = useState(initialOrigin)
  const [destination, setDestination] = useState(initialDest)
  const [time, setTime] = useState('')
  const [preference, setPreference] = useState('Fastest')
  const [formError, setFormError] = useState<string | null>(null)

  const [activeRoute, setActiveRoute] = useState<{
    origin: string
    destination: string
  } | null>(() =>
    hasInitialRoute
      ? { origin: initialOrigin.trim(), destination: initialDest.trim() }
      : null,
  )

  const [sheetState, setSheetState] = useState<SheetState>(() =>
    hasInitialRoute ? 'collapsed' : 'expanded',
  )
  const [desktopCollapsed, setDesktopCollapsed] = useState(false)
  const [inputFocused, setInputFocused] = useState(false)

  const [mapType, setMapType] = useState<'satellite' | 'roadmap'>(
    mapStyle === 'Standard' ? 'roadmap' : 'satellite',
  )
  const [infoModal, setInfoModal] = useState<string | null>(null)

  const fillOriginOnLocateRef = useRef(false)
  const dragStartYRef = useRef<number | null>(null)

  const { status: locationStatus, coords: userCoords, retry: retryLocation } =
    useUserLocation(nextCoords => {
      if (fillOriginOnLocateRef.current) {
        fillOriginOnLocateRef.current = false
        setOrigin(`${nextCoords.lat.toFixed(4)}, ${nextCoords.lng.toFixed(4)}`)
        setFormError(null)
      }
    })
  const locating = locationStatus === 'locating'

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

  const mapSrc = buildMapUrl(
    activeRoute?.origin ?? initialOrigin,
    activeRoute?.destination ?? initialDest,
    mapType,
  )

  useEffect(() => {
    if (inputFocused && sheetState !== 'expanded') {
      const id = window.requestAnimationFrame(() => {
        setSheetState('expanded')
      })
      return () => window.cancelAnimationFrame(id)
    }
    return undefined
  }, [inputFocused, sheetState])

  function handleSwap() {
    setOrigin(destination)
    setDestination(origin)
    setFormError(null)
  }

  function handleUseMyLocation() {
    fillOriginOnLocateRef.current = true
    retryLocation()
  }

  function handleShowOnMap(e: React.FormEvent) {
    e.preventDefault()
    const trimmedOrigin = origin.trim()
    const trimmedDest = destination.trim()

    if (!trimmedOrigin && !trimmedDest) {
      setFormError('Enter an origin or destination to view on the map.')
      return
    }

    setFormError(null)
    setActiveRoute({ origin: trimmedOrigin, destination: trimmedDest })

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
    setInputFocused(false)
    setSheetState('collapsed')
  }

  function handleDragStart(e: React.PointerEvent<HTMLButtonElement>) {
    dragStartYRef.current = e.clientY
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function handleDragEnd(e: React.PointerEvent<HTMLButtonElement>) {
    if (dragStartYRef.current === null) return
    const deltaY = e.clientY - dragStartYRef.current
    dragStartYRef.current = null

    if (deltaY < -28) {
      setSheetState('expanded')
    } else if (deltaY > 28 && !inputFocused) {
      setSheetState('collapsed')
    } else {
      setSheetState(prev => (prev === 'expanded' ? 'collapsed' : 'expanded'))
    }
  }

  const routeSummary = activeRoute
    ? activeRoute.origin && activeRoute.destination
      ? `${activeRoute.origin} → ${activeRoute.destination}`
      : activeRoute.destination || activeRoute.origin
    : 'Configure your route'

  const effectiveSheetState: SheetState = inputFocused ? 'expanded' : sheetState

  const routeForm = (
    <form onSubmit={handleShowOnMap} noValidate>
      <div className="relative mb-2">
        <MapPin
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#2563EB] pointer-events-none"
        />
        <input
          type="text"
          value={origin}
          onChange={e => {
            setOrigin(e.target.value)
            if (formError) setFormError(null)
          }}
          onFocus={() => setInputFocused(true)}
          onBlur={() => setInputFocused(false)}
          placeholder="Enter origin"
          aria-label="Origin location"
          className="w-full min-w-0 max-w-full h-11 pl-9 pr-4 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#2563EB] transition-colors"
        />
      </div>

      <div className="flex justify-center my-1">
        <button
          type="button"
          onClick={handleSwap}
          aria-label="Swap origin and destination"
          title="Swap origin & destination"
          className="w-10 h-10 flex items-center justify-center rounded-full bg-[#F1F5F9] dark:bg-[#334155] text-[#64748B] dark:text-[#94A3B8] hover:bg-[#E2E8F0] dark:hover:bg-[#475569] hover:text-[#2563EB] transition-colors"
        >
          <ArrowUpDown size={15} />
        </button>
      </div>

      <div className="relative mb-3">
        <MapPin
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#22C55E] pointer-events-none"
        />
        <input
          type="text"
          value={destination}
          onChange={e => {
            setDestination(e.target.value)
            if (formError) setFormError(null)
          }}
          onFocus={() => setInputFocused(true)}
          onBlur={() => setInputFocused(false)}
          placeholder="Enter destination"
          aria-label="Destination location"
          className="w-full min-w-0 max-w-full h-11 pl-9 pr-4 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none focus:border-[#22C55E] transition-colors"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
        <div className="relative min-w-0">
          <Clock
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8] pointer-events-none"
          />
          <input
            type="time"
            value={time}
            onChange={e => setTime(e.target.value)}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            aria-label="Departure time"
            title="Departure time"
            className="w-full min-w-0 max-w-full h-11 appearance-none pl-9 pr-3 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] outline-none focus:border-[#2563EB] transition-colors"
          />
        </div>

        <div className="relative min-w-0">
          <select
            value={preference}
            onChange={e => setPreference(e.target.value)}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            aria-label="Route preference"
            title="Route preference"
            className="w-full min-w-0 max-w-full h-11 appearance-none pl-3 pr-8 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl text-sm text-[#0F172A] dark:text-[#F8FAFC] outline-none focus:border-[#2563EB] transition-colors cursor-pointer"
          >
            <option>Fastest</option>
            <option>Shortest</option>
            <option>Eco</option>
            <option>Avoid Tolls</option>
          </select>
          <ChevronDown
            size={14}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] pointer-events-none"
          />
        </div>
      </div>

      {formError && (
        <p className="text-xs text-[#EF4444] mb-3" role="alert">
          {formError}
        </p>
      )}

      <button
        type="submit"
        className="w-full min-h-[44px] flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-colors shadow-md hover:shadow-lg"
      >
        <Search size={15} />
        Show on Map
      </button>
    </form>
  )

  const routeNotice = activeRoute ? (
    <div className="bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-md border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-3.5 shadow-xl">
      <div className="flex items-start gap-2.5">
        <Info size={16} className="text-[#2563EB] shrink-0 mt-0.5" />
        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
          Route and estimated time are provided by Google Maps. Open the map card for details.
        </p>
      </div>
    </div>
  ) : null

  return (
    <div className="h-[calc(100dvh-60px)] md:h-auto md:flex-1 relative overflow-hidden flex flex-col">
      <iframe
        title="Route background map"
        src={mapSrc}
        className="w-full h-full border-0 absolute inset-0"
        allowFullScreen
      />

      <div className="absolute inset-0 bg-[#0a0f1a]/15 pointer-events-none z-10" />

      {/* Satellite / Roadmap switcher — right edge, mid-height */}
      <div
        className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1 bg-white/90 dark:bg-[#1E293B]/90 backdrop-blur-md p-1 rounded-xl border border-white/20 shadow-lg"
        role="group"
        aria-label="Map layer switcher"
      >
        <button
          type="button"
          onClick={() => setMapType('satellite')}
          aria-label="Switch to satellite view"
          title="Satellite"
          aria-pressed={mapType === 'satellite'}
          className={`min-w-[40px] min-h-[40px] px-2 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 transition-all ${
            mapType === 'satellite'
              ? 'bg-[#2563EB] text-white shadow'
              : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
          }`}
        >
          <Layers size={14} />
          <span className="leading-none">Sat</span>
        </button>
        <button
          type="button"
          onClick={() => setMapType('roadmap')}
          aria-label="Switch to roadmap view"
          title="Roadmap"
          aria-pressed={mapType === 'roadmap'}
          className={`min-w-[40px] min-h-[40px] px-2 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 transition-all ${
            mapType === 'roadmap'
              ? 'bg-[#2563EB] text-white shadow'
              : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
          }`}
        >
          <Layers size={14} />
          <span className="leading-none">Map</span>
        </button>
      </div>

      {/* Desktop side panel (md and up) */}
      <div className="hidden md:flex absolute top-4 left-4 bottom-16 z-20 items-start gap-2 pointer-events-none">
        {desktopCollapsed ? (
          <button
            type="button"
            onClick={() => setDesktopCollapsed(false)}
            aria-label="Expand route planner panel"
            title="Expand route planner"
            className="pointer-events-auto min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-md border border-[#E2E8F0] dark:border-[#334155] text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] shadow-xl hover:border-[#2563EB] transition-all motion-reduce:transition-none"
          >
            <Navigation size={15} className="text-[#2563EB]" />
            <span>Route</span>
            <ChevronRight size={15} />
          </button>
        ) : (
          <div className="pointer-events-auto w-[340px] lg:w-[360px] max-h-full overflow-y-auto flex flex-col gap-3 pr-1 transition-transform duration-200 motion-reduce:transition-none">
            <div className="bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-md border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-5 shadow-2xl">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2 min-w-0">
                  <Navigation size={18} className="text-[#2563EB] shrink-0" />
                  <h1 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                    Configure Route
                  </h1>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleUseMyLocation}
                    disabled={locating}
                    title="Use current GPS location"
                    aria-label="Use my location"
                    className="min-h-[40px] flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:text-blue-700 dark:hover:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2.5 rounded-lg transition-colors"
                  >
                    <Locate size={13} className={locating ? 'animate-spin' : ''} />
                    {locating ? 'Locating...' : 'My Location'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesktopCollapsed(true)}
                    aria-label="Collapse route planner panel"
                    title="Collapse panel"
                    className="w-10 h-10 flex items-center justify-center rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#334155] transition-colors"
                  >
                    <ChevronLeft size={16} />
                  </button>
                </div>
              </div>

              {routeForm}
            </div>

            {routeNotice}
          </div>
        )}
      </div>

      {/* Mobile bottom sheet (below md) */}
      <div className="md:hidden">
        {effectiveSheetState === 'hidden' ? (
          <button
            type="button"
            onClick={() => setSheetState('expanded')}
            aria-label="Open route planner"
            className="absolute bottom-6 left-4 z-30 min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-2xl transition-colors motion-reduce:transition-none"
          >
            <Route size={16} />
            Route
          </button>
        ) : (
          <section
            aria-label="Route planner sheet"
            className={`absolute inset-x-0 bottom-0 z-30 bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-[#334155] rounded-t-3xl shadow-2xl transition-transform duration-200 ease-out motion-reduce:transition-none ${
              effectiveSheetState === 'expanded'
                ? 'max-h-[82dvh] flex flex-col'
                : 'translate-y-0'
            }`}
          >
            {/* Drag handle row */}
            <div className="flex items-center justify-between px-3 pt-1.5 pb-1 shrink-0">
              <button
                type="button"
                onClick={() => setSheetState('hidden')}
                aria-label="Hide route planner"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#334155]"
              >
                <EyeOff size={15} />
              </button>

              <button
                type="button"
                onPointerDown={handleDragStart}
                onPointerUp={handleDragEnd}
                aria-label={
                  effectiveSheetState === 'expanded'
                    ? 'Collapse route planner'
                    : 'Expand route planner'
                }
                className="flex-1 min-h-[40px] flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
              >
                <span className="w-10 h-1.5 rounded-full bg-[#CBD5E1] dark:bg-[#475569]" />
              </button>

              {effectiveSheetState === 'collapsed' ? (
                <button
                  type="button"
                  onClick={() => setSheetState('expanded')}
                  aria-label="Edit route"
                  className="min-w-[40px] min-h-[40px] px-2.5 flex items-center justify-center rounded-lg text-xs font-semibold text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-900/30"
                >
                  Edit
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={locating}
                  aria-label="Use my location"
                  title="Use current GPS location"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-900/30 disabled:opacity-50"
                >
                  <Locate size={16} className={locating ? 'animate-spin' : ''} />
                </button>
              )}
            </div>

            {effectiveSheetState === 'collapsed' ? (
              <div className="px-4 pb-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setSheetState('expanded')}
                  aria-label="Expand route details"
                  className="w-full min-h-[40px] flex items-center gap-2 text-left"
                >
                  <Navigation size={15} className="text-[#2563EB] shrink-0" />
                  <span className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate flex-1 min-w-0">
                    {routeSummary}
                  </span>
                </button>
                {routeNotice}
              </div>
            ) : (
              <div className="px-4 pb-5 overflow-y-auto flex-1 min-h-0 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Navigation size={16} className="text-[#2563EB] shrink-0" />
                    <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                      Configure Route
                    </h2>
                  </div>
                </div>
                {routeForm}
                {routeNotice}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Footer — desktop/tablet only */}
      <div className="hidden md:flex absolute bottom-0 left-0 right-0 z-20 bg-[#0a0f1a]/80 backdrop-blur-sm border-t border-white/10 px-6 py-3 items-center justify-between gap-2">
        <span className="text-xs text-gray-500">
          © 2026 TrafficFlow Intelligence Systems. All rights reserved.
        </span>
        <div className="flex flex-wrap justify-center gap-4">
          {['Privacy Policy', 'Terms of Service', 'API Documentation', 'Contact Support'].map(l => (
            <button
              key={l}
              type="button"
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
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {infoModal}
              </h3>
              <button
                type="button"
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
              type="button"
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
