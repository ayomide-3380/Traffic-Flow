import { useState } from 'react'
import {
  AlertTriangle,
  BarChart2,
  HelpCircle,
  LogIn,
  LogOut,
  Map as MapIcon,
  Navigation,
  User,
  X,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAppState } from '../context/appState'

const SIDEBAR_NAV = [
  { Icon: MapIcon,       label: 'Map View',        to: '/dashboard'     },
  { Icon: Navigation,    label: 'Route Planning',  to: '/route-planner' },
  { Icon: AlertTriangle, label: 'Traffic Reports', to: '/reports'       },
  { Icon: BarChart2,     label: 'Analytics',       to: '/analytics'     },
  { Icon: User,          label: 'Profile',         to: '/profile'       },
]

export function Sidebar({ sidebarOpen, setSidebarOpen }: {
  sidebarOpen: boolean
  setSidebarOpen: (v: boolean) => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, clearUser } = useAppState()

  const [showHelp, setShowHelp] = useState(false)

  return (
    <>
      <aside className={`
        fixed lg:relative inset-y-0 left-0 z-30
        w-64 shrink-0
        bg-white/80 dark:bg-[#111827]/80 backdrop-blur-md
        border-r border-[#E2E8F0] dark:border-[#334155]
        flex flex-col
        transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <Link
          to="/"
          onClick={() => setSidebarOpen(false)}
          className="px-6 py-5 border-b border-[#E2E8F0] dark:border-[#334155] block hover:bg-[#F8FAFC]/50 dark:hover:bg-[#1E293B]/40 transition-colors"
        >
          <p className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">TrafficFlow</p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">Urban Intelligence</p>
        </Link>

        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {SIDEBAR_NAV.map(({ Icon, label, to }) => {
            const active = location.pathname === to
            return (
              <button
                key={label}
                onClick={() => {
                  setSidebarOpen(false)
                  navigate(to)
                }}
                className={`
                  w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
                  transition-all duration-150
                  ${active
                    ? 'bg-[#2563EB] text-white shadow-md shadow-blue-500/20'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                  }
                `}
              >
                <Icon size={18} />
                {label}
              </button>
            )
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E8F0] dark:border-[#334155] space-y-1">
          <button
            onClick={() => setShowHelp(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors"
          >
            <HelpCircle size={16} />
            Help
          </button>
          {user ? (
            <button
              onClick={() => {
                clearUser()
                setSidebarOpen(false)
                navigate('/login')
              }}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-[#64748B] dark:text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#FEF2F2] dark:hover:bg-[#1E293B] transition-colors"
            >
              <LogOut size={16} />
              Sign Out
            </button>
          ) : (
            <Link
              to="/login"
              onClick={() => setSidebarOpen(false)}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-[#64748B] dark:text-[#94A3B8] hover:text-[#2563EB] hover:bg-[#EFF6FF] dark:hover:bg-[#1E293B] transition-colors"
            >
              <LogIn size={16} />
              Sign In
            </Link>
          )}
        </div>
      </aside>

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl max-w-md w-full p-6 shadow-2xl animate-scale-in">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <HelpCircle size={18} className="text-[#2563EB]" />
                <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  TrafficFlow Help &amp; Quick Guide
                </h2>
              </div>
              <button
                onClick={() => setShowHelp(false)}
                aria-label="Close help modal"
                className="p-1 rounded-lg text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#334155]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 text-xs text-[#64748B] dark:text-[#94A3B8] mb-5">
              <p><strong className="text-[#0F172A] dark:text-[#F8FAFC]">Top Search:</strong> Search live traffic incidents by keyword and jump straight to Traffic Reports.</p>
              <p><strong className="text-[#0F172A] dark:text-[#F8FAFC]">Community Watch:</strong> Anyone can browse live reports and comments. Sign in to submit incidents, vote, or post comments.</p>
              <p><strong className="text-[#0F172A] dark:text-[#F8FAFC]">Profile Preferences:</strong> When signed in, your name, map style, push notification preference, and delay alert threshold are saved to your account.</p>
            </div>
            <button
              onClick={() => setShowHelp(false)}
              className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-xs font-semibold text-white transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  )
}
