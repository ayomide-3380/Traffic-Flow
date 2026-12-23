import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle,
  Loader2,
  LogOut,
  Pencil,
  RefreshCw,
  Save,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { Layout } from '../components/Layout'
import { useAppState, type MapStyleOption } from '../context/appState'
import { useTheme } from '../context/theme'
import { usePageMeta } from '../hooks/usePageMeta'
import {
  ApiError,
  clearAuth,
  getMe,
  getToken,
  setStoredUser,
  updateMe,
  type ApiUser,
  type MapStyle,
  type UpdateMePayload,
} from '../lib/api'

const PRAVATAR_FALLBACK = 'https://i.pravatar.cc/120?img=8'

function normalizeMapStyle(style: string): MapStyleOption {
  if (style === 'Satellite' || style === 'Standard') return style
  return 'Vector Terrain'
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`relative w-11 h-6 rounded-full transition-colors ${on ? 'bg-[#2563EB]' : 'bg-[#E2E8F0] dark:bg-[#334155]'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${on ? 'translate-x-5' : 'translate-x-0'}`} />
      {on && <Check size={11} className="absolute right-1 top-1/2 -translate-y-1/2 text-white" />}
    </button>
  )
}

export default function Profile() {
  usePageMeta(
    'Profile & Preferences — TrafficFlow',
    'Manage your TrafficFlow account details, map style, push notifications, and delay alert threshold.',
  )
  if (!getToken()) {
    return <Navigate to="/login" replace />
  }

  return (
    <Layout>
      <MainArea />
    </Layout>
  )
}

function MainArea() {
  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()
  const { profile, updateProfile } = useAppState()

  const [serverUser, setServerUser] = useState<ApiUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [editMode, setEditMode] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [draftMapStyle, setDraftMapStyle] = useState<MapStyle>('Vector Terrain')
  const [draftPushNotifs, setDraftPushNotifs] = useState(true)
  const [draftDelayThresh, setDraftDelayThresh] = useState(15)

  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  const applyServerUser = useCallback(
    (user: ApiUser) => {
      const normalizedStyle = normalizeMapStyle(user.mapStyle)
      setServerUser(user)
      setDraftName(user.name)
      setDraftMapStyle(normalizedStyle)
      setDraftPushNotifs(user.pushNotifs)
      setDraftDelayThresh(user.delayThresh)
      setStoredUser(user)
      updateProfile({
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar || PRAVATAR_FALLBACK,
        plan: user.plan === 'Premium Fleet' ? 'Premium Fleet' : 'Pro Member',
        mapStyle: normalizedStyle,
        pushNotifs: user.pushNotifs,
        delayThresh: user.delayThresh,
      })
    },
    [updateProfile],
  )

  useEffect(() => {
    let cancelled = false

    getMe()
      .then(user => {
        if (cancelled) return
        applyServerUser(user)
        setLoadError(null)
        setLoading(false)
      })
      .catch(err => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        setLoadError(err instanceof Error ? err.message : 'Failed to load profile.')
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [applyServerUser, navigate])

  function handleRetry() {
    setLoading(true)
    setLoadError(null)
    getMe()
      .then(user => {
        applyServerUser(user)
        setLoadError(null)
      })
      .catch(err => {
        if (err instanceof ApiError && err.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        setLoadError(err instanceof Error ? err.message : 'Failed to load profile.')
      })
      .finally(() => {
        setLoading(false)
      })
  }

  function buildChangedPayload(): UpdateMePayload {
    if (!serverUser) return {}
    const patch: UpdateMePayload = {}

    const trimmedName = draftName.trim()
    if (trimmedName !== serverUser.name) {
      patch.name = trimmedName
    }
    if (draftMapStyle !== normalizeMapStyle(serverUser.mapStyle)) {
      patch.mapStyle = draftMapStyle
    }
    if (draftPushNotifs !== serverUser.pushNotifs) {
      patch.pushNotifs = draftPushNotifs
    }
    if (draftDelayThresh !== serverUser.delayThresh) {
      patch.delayThresh = draftDelayThresh
    }

    return patch
  }

  async function handleSave() {
    if (!serverUser || saving) return

    setSaveSuccess(null)
    setSaveError(null)

    const patch = buildChangedPayload()
    if (Object.keys(patch).length === 0) {
      setEditMode(false)
      setSaveSuccess('Profile saved')
      return
    }

    setSaving(true)
    try {
      const updated = await updateMe(patch)
      applyServerUser(updated)
      setEditMode(false)
      setSaveSuccess('Profile saved')
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        navigate('/login', { replace: true })
        return
      }
      setSaveError(err instanceof Error ? err.message : 'Unable to save profile.')
    } finally {
      setSaving(false)
    }
  }

  function cancelNameEdit() {
    if (serverUser) {
      setDraftName(serverUser.name)
    }
    setEditMode(false)
  }

  function handleSignOut() {
    clearAuth()
    navigate('/login')
  }

  const displayAvatar = serverUser?.avatar || profile.avatar || PRAVATAR_FALLBACK
  const displayEmail = serverUser?.email || profile.email
  const displayPlan = serverUser?.plan || profile.plan

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">User Profile</h1>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
            Manage your account settings and preferences.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#EF4444] hover:border-[#EF4444]/40 hover:bg-[#FEF2F2] dark:hover:bg-[#1E293B] transition-colors"
        >
          <LogOut size={14} />
          Sign Out
        </button>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 size={24} className="text-[#2563EB] animate-spin" />
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Loading your profile...
          </p>
        </div>
      ) : loadError ? (
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-8 text-center max-w-lg mx-auto">
          <AlertCircle size={24} className="text-[#EF4444] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] mb-1">
            Could not load profile
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-4">
            {loadError}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
          >
            <RefreshCw size={13} />
            Try again
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: User card */}
          <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-8 flex flex-col items-center text-center">
            <div className="relative mb-4">
              <img
                src={displayAvatar}
                alt="Profile avatar"
                className="w-28 h-28 rounded-full object-cover ring-4 ring-[#E2E8F0] dark:ring-[#334155]"
              />
              <div className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-[#22C55E] border-2 border-white dark:border-[#1E293B]" />
            </div>

            {editMode ? (
              <div className="w-full max-w-xs space-y-2 mb-3">
                <div className="flex items-center justify-center gap-2">
                  <input
                    type="text"
                    value={draftName}
                    maxLength={100}
                    onChange={e => {
                      setDraftName(e.target.value)
                      setSaveSuccess(null)
                      setSaveError(null)
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') void handleSave()
                    }}
                    aria-label="Edit name"
                    placeholder="Full name"
                    className="text-center text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#2563EB] rounded-lg px-2 py-1 outline-none flex-1 min-w-0"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving}
                    aria-label="Save"
                    className="p-1.5 rounded-full bg-[#22C55E] text-white disabled:opacity-50 shrink-0"
                  >
                    <Check size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={cancelNameEdit}
                    disabled={saving}
                    aria-label="Cancel"
                    className="p-1.5 rounded-full bg-[#EF4444] text-white disabled:opacity-50 shrink-0"
                  >
                    <X size={12} />
                  </button>
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]" title="Email cannot be changed here">
                  {displayEmail}
                </p>
              </div>
            ) : (
              <div className="mb-2">
                <div className="flex items-center justify-center gap-2 mb-0.5">
                  <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">{draftName}</h2>
                  <button
                    type="button"
                    onClick={() => setEditMode(true)}
                    aria-label="Edit name"
                    className="p-1 rounded-full text-[#94A3B8] hover:text-[#2563EB] transition-colors"
                  >
                    <Pencil size={13} />
                  </button>
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{displayEmail}</p>
              </div>
            )}

            <span className="text-xs font-semibold text-[#2563EB] bg-blue-50 dark:bg-blue-900/30 px-3 py-1 rounded-full mb-6 mt-1">
              {displayPlan}
            </span>

            <div className="flex gap-8 mb-6 w-full justify-center">
              <div>
                <p className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">{profile.milesLogged}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">Miles Logged</p>
              </div>
              <div className="w-px bg-[#E2E8F0] dark:bg-[#334155]" />
              <div>
                <p className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">{profile.routesSaved}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">Routes Saved</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => (editMode ? void handleSave() : setEditMode(true))}
              disabled={saving}
              className="w-full border border-[#E2E8F0] dark:border-[#334155] text-[#0F172A] dark:text-[#F8FAFC] font-semibold py-2.5 rounded-xl text-sm hover:bg-[#F8FAFC] dark:hover:bg-[#334155] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {editMode ? (saving ? 'Saving...' : 'Save Name') : 'Edit Name'}
            </button>
          </div>

          {/* Right: Preferences */}
          <div className="flex flex-col gap-4">
            <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-5">
                <SlidersHorizontal size={16} className="text-[#2563EB]" />
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">System Preferences</h3>
              </div>

              <div className="flex items-center justify-between py-3 border-b border-[#E2E8F0] dark:border-[#334155]">
                <div>
                  <p className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">Dark Mode</p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">Use high-contrast dark theme (Default)</p>
                </div>
                <Toggle on={theme === 'dark'} onChange={toggleTheme} />
              </div>

              <div className="flex items-center justify-between pt-3">
                <div>
                  <p className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">Map Style</p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">Visual representation of routing data</p>
                </div>
                <select
                  value={draftMapStyle}
                  onChange={e => {
                    setDraftMapStyle(e.target.value as MapStyle)
                    setSaveSuccess(null)
                    setSaveError(null)
                  }}
                  aria-label="Map style"
                  title="Map style"
                  className="appearance-none bg-[#F1F5F9] dark:bg-[#334155] text-[#0F172A] dark:text-[#F8FAFC] text-xs font-semibold px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-[#475569] outline-none cursor-pointer"
                >
                  <option value="Vector Terrain">Vector Terrain</option>
                  <option value="Satellite">Satellite</option>
                  <option value="Standard">Standard</option>
                </select>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-5">
                <Bell size={16} className="text-[#2563EB]" />
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Alerts &amp; Routing</h3>
              </div>

              <div className="flex items-center justify-between py-3 border-b border-[#E2E8F0] dark:border-[#334155]">
                <div>
                  <p className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">Push Notifications</p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">Real-time traffic anomaly alerts</p>
                </div>
                <Toggle
                  on={draftPushNotifs}
                  onChange={val => {
                    setDraftPushNotifs(val)
                    setSaveSuccess(null)
                    setSaveError(null)
                  }}
                />
              </div>

              <div className="pt-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">Delay Alert Threshold</p>
                  <span className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">{draftDelayThresh} min</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={60}
                  step={5}
                  value={draftDelayThresh}
                  onChange={e => {
                    setDraftDelayThresh(Number(e.target.value))
                    setSaveSuccess(null)
                    setSaveError(null)
                  }}
                  aria-label="Delay alert threshold in minutes"
                  className="w-full accent-[#2563EB] cursor-pointer"
                />
                <div className="flex justify-between mt-1">
                  <span className="text-[10px] text-[#94A3B8]">5 min</span>
                  <span className="text-[10px] text-[#94A3B8]">60 min</span>
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-3">
                  Notify me when active routes exceed expected duration.
                </p>
              </div>
            </div>

            {saveError && (
              <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3">
                <AlertCircle size={15} className="text-[#EF4444] shrink-0" />
                <p className="text-xs text-[#EF4444]">{saveError}</p>
              </div>
            )}

            {saveSuccess && (
              <div className="flex items-center gap-2 bg-green-500/10 border border-green-500/30 rounded-xl px-4 py-3">
                <CheckCircle size={15} className="text-[#22C55E] shrink-0" />
                <p className="text-xs font-semibold text-[#22C55E]">{saveSuccess}</p>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl text-sm transition-colors"
            >
              {saving ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={15} />
                  Save
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
