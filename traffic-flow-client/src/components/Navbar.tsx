import { useEffect, useRef, useState } from 'react'
import { LogIn, Menu, Moon, Search, Settings, Sun, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAppState } from '../context/appState'
import { useTheme } from '../context/theme'

const TOP_NAV = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Route Planner', to: '/route-planner' },
  { label: 'Analytics', to: '/analytics' },
  { label: 'Community', to: '/community' },
]

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function Navbar({ setSidebarOpen }: {
  setSidebarOpen: (v: boolean) => void
}) {
  const { theme, toggleTheme } = useTheme()
  const { user } = useAppState()
  const location = useLocation()
  const navigate = useNavigate()

  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const mobileSearchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!searchOpen) return

    const rafId = window.requestAnimationFrame(() => {
      mobileSearchRef.current?.focus()
    })

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSearchOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [searchOpen])

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    const q = searchQuery.trim()
    navigate(q ? `/reports?search=${encodeURIComponent(q)}` : '/reports')
    setSearchQuery('')
    setSearchOpen(false)
  }

  return (
    <div className="shrink-0 z-20 relative w-full max-w-full">
      <header className="h-[60px] w-full max-w-full bg-white/80 dark:bg-[#111827]/80 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#334155] flex items-center gap-1.5 sm:gap-3 px-2 sm:px-4 transition-colors">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="lg:hidden w-10 h-10 shrink-0 flex items-center justify-center rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors"
          aria-label="Open sidebar"
        >
          <Menu size={20} />
        </button>

        {/* Desktop search bar */}
        <form
          onSubmit={handleSearchSubmit}
          className="hidden md:flex items-center gap-2 bg-[#F8FAFC]/50 dark:bg-[#0F172A]/50 border border-[#E2E8F0] dark:border-[#334155] rounded-xl px-3 py-2 w-56 lg:w-72 shrink-0 focus-within:border-[#2563EB] transition-colors"
        >
          <Search size={14} className="text-[#94A3B8] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search traffic reports..."
            aria-label="Search traffic reports"
            className="bg-transparent text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none flex-1 min-w-0"
          />
        </form>

        <nav className="hidden lg:flex items-center gap-6 ml-4 h-full">
          {TOP_NAV.map(({ label, to }) => {
            const active = location.pathname === to
            return (
              <Link
                key={label}
                to={to}
                className={`text-sm font-medium h-full flex items-center transition-colors relative whitespace-nowrap ${
                  active
                    ? 'text-[#2563EB]'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {label}
                {active && (
                  <span className="absolute bottom-0 left-0 w-full h-[3px] bg-[#2563EB] rounded-t-full shadow-[0_-2px_10px_rgba(37,99,235,0.5)]" />
                )}
              </Link>
            )
          })}
        </nav>

        <div className="flex-1 min-w-0" />

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Mobile search icon trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(prev => !prev)}
            className="md:hidden w-10 h-10 shrink-0 flex items-center justify-center rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors"
            aria-label={searchOpen ? 'Close search' : 'Open search'}
            aria-expanded={searchOpen}
          >
            {searchOpen ? <X size={18} /> : <Search size={18} />}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="w-10 h-10 shrink-0 flex items-center justify-center rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors"
            aria-label="Toggle theme"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {user ? (
            <>
              <Link
                to="/profile"
                className="hidden md:flex w-10 h-10 shrink-0 items-center justify-center rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors"
                aria-label="Settings"
                title="Account Settings"
              >
                <Settings size={18} />
              </Link>

              <Link
                to="/profile"
                aria-label="Open profile"
                title={user.name}
                className="shrink-0 flex items-center justify-center gap-2 rounded-full min-w-[40px] min-h-[40px] md:pr-2 hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors"
              >
                {user.avatar && !avatarFailed ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    onError={() => setAvatarFailed(true)}
                    className="w-8 h-8 rounded-full object-cover ring-2 ring-[#E2E8F0] dark:ring-[#334155]"
                  />
                ) : (
                  <span className="w-8 h-8 rounded-full bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center">
                    {getInitials(user.name)}
                  </span>
                )}
                <span className="hidden md:inline text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] max-w-[120px] truncate">
                  {user.name}
                </span>
              </Link>
            </>
          ) : (
            <Link
              to="/login"
              className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              <LogIn size={13} className="shrink-0" />
              Sign in
            </Link>
          )}
        </div>
      </header>

      {/* Expandable mobile search row */}
      {searchOpen && (
        <div className="md:hidden w-full bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#334155] px-3 py-2">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-2 bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] rounded-xl pl-3 pr-1 min-h-[40px] focus-within:border-[#2563EB] transition-colors"
          >
            <Search size={15} className="text-[#94A3B8] shrink-0" />
            <input
              ref={mobileSearchRef}
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search traffic reports..."
              aria-label="Search traffic reports"
              className="bg-transparent text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#94A3B8] outline-none flex-1 min-w-0"
            />
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="w-10 h-10 shrink-0 flex items-center justify-center rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors"
              aria-label="Close search"
            >
              <X size={16} />
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
