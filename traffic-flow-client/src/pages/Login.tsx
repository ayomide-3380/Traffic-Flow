import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Navigation, Mail, Lock, AlertCircle, CheckCircle, X } from 'lucide-react'
import { useAppState } from '../context/appState'
import { usePageMeta } from '../hooks/usePageMeta'
import { api } from '../lib/api'

export default function Login() {
  usePageMeta(
    'Sign In — TrafficFlow',
    'Sign in to your TrafficFlow account to report incidents, vote, comment, and save your preferences.',
  )
  const navigate = useNavigate()
  const { updateProfile } = useAppState()

  const [email,      setEmail]      = useState('')
  const [password,   setPassword]   = useState('')
  const [showPass,   setShowPass]   = useState(false)
  const [error,      setError]      = useState('')
  const [loading,    setLoading]    = useState(false)

  const [showReset,  setShowReset]  = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetSent,  setResetSent]  = useState(false)

  async function handleSubmit() {
    setError('')
    if (!email.trim())    return setError('Please enter your email.')
    if (!password.trim()) return setError('Please enter your password.')

    setLoading(true)
    try {
      const { accessToken, user } = await api.login({ email, password })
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
      setError(err instanceof Error ? err.message : 'Could not sign in.')
    } finally {
      setLoading(false)
    }
  }

  function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!resetEmail.trim()) return
    setResetSent(true)
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 relative overflow-hidden"
      style={{
        backgroundImage: `
          linear-gradient(to bottom, rgba(5,10,20,0.85) 0%, rgba(5,10,20,0.55) 45%, rgba(5,10,20,0.92) 100%),
          url('https://images.unsplash.com/photo-1771335125869-032a6c257866?fm=jpg&q=80&w=1920&auto=format&fit=crop')
        `,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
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

          <h1 className="text-2xl font-bold text-white mb-1">Welcome back</h1>
          <p className="text-sm text-gray-400 mb-8">Sign in to your account to continue.</p>

          {error && (
            <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 mb-5">
              <AlertCircle size={15} className="text-red-400 shrink-0" />
              <p className="text-xs text-red-400">{error}</p>
            </div>
          )}

          {/* Email */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-300 mb-1.5">
              Email address
            </label>
            <div className="relative">
              <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') void handleSubmit() }}
                placeholder="you@example.com"
                aria-label="Email address"
                className="w-full pl-10 pr-4 py-3 bg-white/[0.06] border border-white/[0.12] rounded-xl text-sm text-white placeholder-gray-500 outline-none focus:border-[#2563EB] transition-colors"
              />
            </div>
          </div>

          {/* Password */}
          <div className="mb-2">
            <label className="block text-xs font-semibold text-gray-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') void handleSubmit() }}
                placeholder="Enter your password"
                aria-label="Password"
                className="w-full pl-10 pr-11 py-3 bg-white/[0.06] border border-white/[0.12] rounded-xl text-sm text-white placeholder-gray-500 outline-none focus:border-[#2563EB] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPass(p => !p)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
              >
                {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Forgot password */}
          <div className="flex justify-end mb-6">
            <button
              type="button"
              onClick={() => {
                setResetEmail(email)
                setResetSent(false)
                setShowReset(true)
              }}
              className="text-xs text-[#2563EB] hover:text-blue-400 transition-colors"
            >
              Forgot password?
            </button>
          </div>

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl text-sm transition-colors mb-6"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Signing in...
              </>
            ) : 'Sign In'}
          </button>

          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-xs text-gray-500">or</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <p className="text-center text-sm text-gray-400">
            Don't have an account?{' '}
            <Link to="/register" className="text-[#2563EB] hover:text-blue-400 font-semibold transition-colors">
              Create one
            </Link>
          </p>
        </div>

        <p className="text-center text-xs text-gray-600 mt-6">
          © 2026 TrafficFlow Intelligence Systems
        </p>
      </div>

      {/* Password reset modal */}
      {showReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#111827] border border-white/15 rounded-2xl max-w-sm w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-white">Reset password</h2>
              <button
                onClick={() => setShowReset(false)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-gray-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            {resetSent ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 bg-green-500/10 border border-green-500/30 rounded-xl p-3 text-xs text-green-300">
                  <CheckCircle size={15} className="shrink-0" />
                  <span>Reset instructions prepared for <strong>{resetEmail}</strong> (backend email delivery pending).</span>
                </div>
                <button
                  onClick={() => setShowReset(false)}
                  className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-xs font-semibold text-white"
                >
                  Back to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <p className="text-xs text-gray-400">
                  Enter the email address associated with your TrafficFlow account.
                </p>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={e => setResetEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 bg-white/[0.06] border border-white/[0.12] rounded-xl text-sm text-white placeholder-gray-500 outline-none focus:border-[#2563EB]"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-xs font-semibold text-white"
                >
                  Send Reset Link
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
