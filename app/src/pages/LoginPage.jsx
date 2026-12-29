import { useState } from 'react'
import { Link, useNavigate, Navigate } from 'react-router-dom'
import { User, Lock, ArrowRight, Loader2 } from 'lucide-react'
import { useToast } from '../components/Toast'
import { useAuth } from '../context/AuthContext'
import { getErrorMessage } from '../lib/api'
import AuthLayout from '../layouts/AuthLayout'

export default function LoginPage() {
  const navigate = useNavigate()
  const { addToast } = useToast()
  const { login, isAuthenticated } = useAuth()
  const [identity, setIdentity] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!identity.trim() || !password) {
      addToast('Please fill in all fields.', 'warning')
      return
    }

    setIsLoading(true)
    try {
      await login({ identity: identity.trim(), password })
      addToast('Signed in successfully!', 'success')
      navigate('/dashboard')
    } catch (error) {
      addToast(getErrorMessage(error, 'Login failed. Please try again.'), 'error')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthLayout>
      <div className="flex flex-col gap-6 animate-[fadeInUp_0.5s_ease_both]">
        <div className="mb-1.5">
          <h2 className="text-[1.625rem] font-bold text-text-primary mb-1.5 tracking-[-0.01em]">
            Welcome back
          </h2>
          <p className="text-sm text-text-muted">Sign in to continue to your workspace.</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-identity" className="text-[0.8125rem] font-medium text-text-secondary">
              Email or username
            </label>
            <div className="relative flex items-center">
              <User size={16} className="absolute left-3 text-text-muted pointer-events-none" />
              <input
                id="login-identity"
                type="text"
                autoComplete="username"
                className="w-full bg-bg-elevated border border-border-default rounded-md px-3 py-2 pl-9 text-sm text-text-primary placeholder:text-text-faint transition-colors focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus:outline-none"
                placeholder="you@company.com or username"
                value={identity}
                onChange={(e) => setIdentity(e.target.value)}
                disabled={isLoading}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-password" className="text-[0.8125rem] font-medium text-text-secondary">
              Password
            </label>
            <div className="relative flex items-center">
              <Lock size={16} className="absolute left-3 text-text-muted pointer-events-none" />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                className="w-full bg-bg-elevated border border-border-default rounded-md px-3 py-2 pl-9 text-sm text-text-primary placeholder:text-text-faint transition-colors focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus:outline-none"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-[0.9375rem] font-medium rounded-md bg-accent-primary text-white shadow-sm transition-all hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed mt-1"
          >
            {isLoading ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Signing in…
              </>
            ) : (
              <>
                Sign in <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <p className="text-center text-[0.8125rem] text-text-muted mt-1">
          New to Netevo?{' '}
          <Link to="/register" className="text-text-primary font-semibold transition-colors hover:text-accent-hover">
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}
