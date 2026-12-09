import { useState } from 'react'
import { SlidersHorizontal, Pencil, Check, X, Bell } from 'lucide-react'
import { Layout } from '../components/Layout'
import { useTheme } from '../context/theme'
import { useAppState, type MapStyleOption } from '../context/appState'

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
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
  return (
    <Layout>
      <MainArea />
    </Layout>
  )
}

function MainArea() {
  const { theme, toggleTheme } = useTheme()
  const { profile, updateProfile } = useAppState()

  const [editMode, setEditMode] = useState(false)
  const [draftName, setDraftName] = useState(profile.name)
  const [draftEmail, setDraftEmail] = useState(profile.email)

  function startEdit() {
    setDraftName(profile.name)
    setDraftEmail(profile.email)
    setEditMode(true)
  }

  function saveEdit() {
    const trimmedName = draftName.trim()
    const trimmedEmail = draftEmail.trim()
    if (trimmedName) {
      updateProfile({
        name: trimmedName,
        email: trimmedEmail || profile.email,
      })
    }
    setEditMode(false)
  }

  function cancelEdit() {
    setDraftName(profile.name)
    setDraftEmail(profile.email)
    setEditMode(false)
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">User Profile</h1>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
          Manage your account settings and preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: User card */}
        <div className="bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] rounded-2xl p-8 flex flex-col items-center text-center">
          <div className="relative mb-4">
            <img
              src={profile.avatar}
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
                  onChange={e => setDraftName(e.target.value)}
                  aria-label="Edit name"
                  placeholder="Full name"
                  className="text-center text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#2563EB] rounded-lg px-2 py-1 outline-none flex-1 min-w-0"
                />
                <button onClick={saveEdit} aria-label="Save" className="p-1.5 rounded-full bg-[#22C55E] text-white shrink-0">
                  <Check size={12} />
                </button>
                <button onClick={cancelEdit} aria-label="Cancel" className="p-1.5 rounded-full bg-[#EF4444] text-white shrink-0">
                  <X size={12} />
                </button>
              </div>
              <input
                type="email"
                value={draftEmail}
                onChange={e => setDraftEmail(e.target.value)}
                aria-label="Edit email"
                placeholder="Email address"
                className="w-full text-center text-xs text-[#64748B] dark:text-[#94A3B8] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] focus:border-[#2563EB] rounded-lg px-2.5 py-1.5 outline-none"
              />
            </div>
          ) : (
            <div className="mb-2">
              <div className="flex items-center justify-center gap-2 mb-0.5">
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">{profile.name}</h2>
                <button
                  onClick={startEdit}
                  aria-label="Edit name"
                  className="p-1 rounded-full text-[#94A3B8] hover:text-[#2563EB] transition-colors"
                >
                  <Pencil size={13} />
                </button>
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{profile.email}</p>
            </div>
          )}

          <span className="text-xs font-semibold text-[#2563EB] bg-blue-50 dark:bg-blue-900/30 px-3 py-1 rounded-full mb-6 mt-1">
            {profile.plan}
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
            onClick={editMode ? saveEdit : startEdit}
            className="w-full border border-[#E2E8F0] dark:border-[#334155] text-[#0F172A] dark:text-[#F8FAFC] font-semibold py-2.5 rounded-xl text-sm hover:bg-[#F8FAFC] dark:hover:bg-[#334155] transition-colors"
          >
            {editMode ? 'Save Changes' : 'Edit Profile'}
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
                value={profile.mapStyle}
                onChange={e => updateProfile({ mapStyle: e.target.value as MapStyleOption })}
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
                on={profile.pushNotifs}
                onChange={val => updateProfile({ pushNotifs: val })}
              />
            </div>

            <div className="pt-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">Delay Alert Threshold</p>
                <span className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">{profile.delayThresh} min</span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                step={5}
                value={profile.delayThresh}
                onChange={e => updateProfile({ delayThresh: Number(e.target.value) })}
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
        </div>
      </div>
    </div>
  )
}
