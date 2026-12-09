import { useState, useRef, useEffect } from 'react'
import { Search, Bell, Settings, Sun, Moon, Menu, CheckCheck } from 'lucide-react'
import { useTheme } from '../context/theme'
import { useAppState } from '../context/appState'
import { useLocation, useNavigate, Link } from 'react-router-dom'

const TOP_NAV = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Route Planner', to: '/route-planner' },
  { label: 'Analytics', to: '/analytics' },
  { label: 'Community', to: '/community' },
]

export function Navbar({ setSidebarOpen }: {
  setSidebarOpen: (v: boolean) => void
}) {
  const { theme, toggleTheme } = useTheme()
  const { notifications, profile, markAllNotificationsRead, markNotificationRead } = useAppState()
  const location = useLocation()
  const navigate = useNavigate()

  const [searchQuery, setSearchQuery] = useState('')
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)

  const unreadCount = notifications.filter(n => !n.read).length

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    const q = searchQuery.trim()
    if (!q) return
    navigate(`/route-planner?dest=${encodeURIComponent(q)}`)
    setSearchQuery('')
  }

  return (
    <header className="h-[60px] shrink-0 bg-white/80 dark:bg-[#111827]/80 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#334155] flex items-center gap-3 px-4 transition-colors z-20 relative">
      <button
        onClick={() => setSidebarOpen(true)}
        className="lg:hidden p-2 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]"
        aria-label="Open sidebar"
      >
        <Menu size={20} />
      </button>

      <form
        onSubmit={handleSearchSubmit}
        className="flex items-center gap-2 bg-[#F8FAFC]/50 dark:bg-[#0F172A]/50 border border-[#E2E8F0] dark:border-[#334155] rounded-xl px-3 py-2 w-44 sm:w-56 lg:w-72 shrink-0 focus-within:border-[#2563EB] transition-colors"
      >
        <Search size={14} className="text-[#94A3B8] shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search coordinates, routes..."
          aria-label="Search coordinates or routes"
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
              className={`text-sm font-medium h-full flex items-center transition-colors relative ${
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

      <div className="flex-1" />

      <div className="flex items-center gap-1">
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors"
          aria-label="Toggle theme"
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Notifications dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotifOpen(prev => !prev)}
            className="relative p-2 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#EF4444] ring-2 ring-white dark:ring-[#111827]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl shadow-2xl overflow-hidden z-50 animate-scale-in">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2E8F0] dark:border-[#334155]">
                <span className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] uppercase tracking-wider">
                  Alerts ({unreadCount} unread)
                </span>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllNotificationsRead}
                    className="flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
                  >
                    <CheckCheck size={12} />
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                {notifications.map(n => (
                  <button
                    key={n.id}
                    onClick={() => {
                      markNotificationRead(n.id)
                      setNotifOpen(false)
                      if (n.route) navigate(n.route)
                    }}
                    className={`w-full text-left px-4 py-3 hover:bg-[#F8FAFC] dark:hover:bg-[#0F172A]/60 transition-colors flex items-start gap-2.5 ${
                      !n.read ? 'bg-blue-50/50 dark:bg-blue-900/10' : ''
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                        n.read ? 'bg-[#94A3B8]/40' : 'bg-[#2563EB]'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {n.title}
                        </p>
                        <span className="text-[10px] text-[#94A3B8] shrink-0">{n.time}</span>
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 line-clamp-2">
                        {n.detail}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          onClick={() => navigate('/profile')}
          className="p-2 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors"
          aria-label="Settings"
          title="Account Settings"
        >
          <Settings size={18} />
        </button>

        <button
          onClick={() => navigate('/profile')}
          aria-label="Open profile"
          title={profile.name}
          className="ml-1 rounded-full focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        >
          <img
            src={profile.avatar}
            alt={profile.name}
            className="w-8 h-8 rounded-full object-cover ring-2 ring-[#E2E8F0] dark:ring-[#334155] cursor-pointer hover:ring-[#2563EB] transition-all"
          />
        </button>
      </div>
    </header>
  )
}
