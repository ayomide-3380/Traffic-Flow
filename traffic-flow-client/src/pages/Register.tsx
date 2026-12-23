import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Navigation, Mail, Lock, User, AlertCircle, CheckCircle } from 'lucide-react'
import { useAppState } from '../context/appState'
import { usePageMeta } from '../hooks/usePageMeta'
import { api } from '../lib/api'

export default function Register() {
  usePageMeta(
    'Create Account — TrafficFlow',
    'Create a free TrafficFlow account to report live traffic incidents, vote, and contribute to Community Watch.',
  )
  const navigate = useNavigate()
  const { updateProfile } = useAppState()
  const [name,        setName]        = useState('')
  const [email,       setEmail]       = useState('')
  const [password,    setPassword]    = useState('')
  const [confirm,     setConfirm]     = useState('')
  const [showPass,    setShowPass]    = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error,       setError]       = useState('')
  const [loading,     setLoading]     = useState(false)

  // Password strength indicator
  const strength = password.length === 0 ? 0
    : password.length < 6  ? 1
    : password.length < 10 ? 2
    : 3

  const strengthLabel = ['', 'Weak', 'Fair', 'Strong']
  const strengthColor = ['', '#EF4444', '#EAB308', '#22C55E']

  async function handleSubmit() {
    setError('')
    if (!name.trim())         return setError('Please enter your full name.')
    if (!email.trim())        return setError('Please enter your email.')
    if (password.length < 6)  return setError('Password must be at least 6 characters.')
    if (password !== confirm) return setError('Passwords do not match.')

    setLoading(true)
    try {
      const { accessToken, user } = await api.register({ name, email, password })
      localStorage.setItem('token', accessToken)
      localStorage.setItem('user', JSON.stringify(user))
      updateProfile({
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        pushNotifs: user.pushNotifs,
        delayThresh: user.delayThresh,
        plan: user.plan === 'Premium Fleet' ? 'Premium Fleet' : 'Pro Member',
        mapStyle:
          user.mapStyle === 'Satellite' || user.mapStyle === 'Standard'
            ? user.mapStyle
            : 'Vector Terrain',
      })
      navigate('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create account.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-10 relative overflow-hidden"
      style={{
        backgroundImage: `
          linear-gradient(to bottom, rgba(5,10,20,0.85) 0%, rgba(5,10,20,0.55) 45%, rgba(5,10,20,0.92) 100%),
          url('https://images.unsplash.com/photo-1771335125869-032a6c257866?fm=jpg&q=80&w=1920&auto=format&fit=crop')
        `,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Subtle grid overlay */}
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(rgba(59,130,246,1) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,1) 1px, transparent 1px)`,
          backgroundSize: '50px 50px',
        }}
      />

      <div className="relative z-10 w-full max-w-md">

        {/* Logo */}
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <div className="w-9 h-9 rounded-xl bg-[#2563EB] flex items-center justify-center">
            <Navigation size={18} className="text-white" />
          </div>
          <span className="text-2xl font-bold text-white tracking-tight">TrafficFlow</span>
        </Link>

        {/* Card */}
        <div className="bg-white/[0.07] backdrop-blur-xl border border-white/[0.12] rounded-3xl p-8 shadow-2xl">

          <h1 className="text-2xl font-bold text-white mb-1">Create your account</h1>
          <p className="text-sm text-gray-400 mb-8">Start navigating smarter today.</p>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 mb-5">
              <AlertCircle size={15} className="text-red-400 shrink-0" />
              <p className="text-xs text-red-400">{error}</p>
            </div>
          )}

          {/* Full name */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-300 mb-1.5">Full name</label>
            <div className="relative">
              <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Alex Mercer"
                aria-label="Full name"
                className="w-full pl-10 pr-4 py-3 bg-white/[0.06] border border-white/[0.12] rounded-xl text-sm text-white placeholder-gray-500 outline-none focus:border-[#2563EB] transition-colors"
              />
            </div>
          </div>

          {/* Email */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-300 mb-1.5">Email address</label>
            <div className="relative">
              <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email address"
                className="w-full pl-10 pr-4 py-3 bg-white/[0.06] border border-white/[0.12] rounded-xl text-sm text-white placeholder-gray-500 outline-none focus:border-[#2563EB] transition-colors"
              />
            </div>
          </div>

          {/* Password */}
          <div className="mb-2">
            <label className="block text-xs font-semibold text-gray-300 mb-1.5">Password</label>
            <div className="relative">
              <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                aria-label="Password"
                className="w-full pl-10 pr-11 py-3 bg-white/[0.06] border border-white/[0.12] rounded-xl text-sm text-white placeholder-gray-500 outline-none focus:border-[#2563EB] transition-colors"
              />
              <button
                onClick={() => setShowPass(p => !p)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
              >
                {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>

            {/* Password strength bar */}
            {password.length > 0 && (
              <div className="mt-2">
                <div className="flex gap-1 mb-1">
                  {[1, 2, 3].map(i => (
                    <div
                      key={i}
                      className="flex-1 h-1 rounded-full transition-all"
                      style={{ backgroundColor: i <= strength ? strengthColor[strength] : '#ffffff15' }}
                    />
                  ))}
                </div>
                <p className="text-[11px]" style={{ color: strengthColor[strength] }}>
                  {strengthLabel[strength]}
                </p>
              </div>
            )}
          </div>

          {/* Confirm password */}
          <div className="mb-6 mt-4">
            <label className="block text-xs font-semibold text-gray-300 mb-1.5">Confirm password</label>
            <div className="relative">
              <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') void handleSubmit() }}
                placeholder="Re-enter your password"
                aria-label="Confirm password"
                className={`w-full pl-10 pr-11 py-3 bg-white/[0.06] border rounded-xl text-sm text-white placeholder-gray-500 outline-none transition-colors ${
                  confirm.length > 0
                    ? confirm === password
                      ? 'border-[#22C55E]'
                      : 'border-[#EF4444]'
                    : 'border-white/[0.12] focus:border-[#2563EB]'
                }`}
              />
              <button
                onClick={() => setShowConfirm(p => !p)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
              >
                {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
              {/* Match checkmark */}
              {confirm.length > 0 && confirm === password && (
                <CheckCircle size={15} className="absolute right-10 top-1/2 -translate-y-1/2 text-[#22C55E]" />
              )}
            </div>
          </div>

          {/* Submit */}
          <button
            onClick={() => void handleSubmit()}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl text-sm transition-colors mb-6"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Creating account...
              </>
            ) : 'Create Account'}
          </button>

          {/* Login link */}
          <p className="text-center text-sm text-gray-400">
            Already have an account?{' '}
            <Link to="/login" className="text-[#2563EB] hover:text-blue-400 font-semibold transition-colors">
              Sign in
            </Link>
          </p>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-600 mt-6">
          © 2026 TrafficFlow Intelligence Systems
        </p>
      </div>
    </div>
  )
}