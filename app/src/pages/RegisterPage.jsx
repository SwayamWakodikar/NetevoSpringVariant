import { useState } from 'react'
import { Link, useNavigate, Navigate } from 'react-router-dom'
import { Mail, Lock, User, ArrowRight, Loader2 } from 'lucide-react'
import { useToast } from '../components/Toast'
import { useAuth } from '../context/AuthContext'
import { getErrorMessage } from '../lib/api'
import AuthLayout from '../layouts/AuthLayout'

export default function RegisterPage() {
  const navigate = useNavigate()
  const { addToast } = useToast()
  const { register, isAuthenticated } = useAuth()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!username.trim() || !email.trim() || !password) {
      addToast('Please fill in all fields.', 'warning')
      return
    }
    if (username.trim().length < 3) {
      addToast('Username must be at least 3 characters.', 'warning')
      return
    }
    if (password.length < 8) {
      addToast('Password must be at least 8 characters.', 'warning')
      return
    }

    setIsLoading(true)
    try {
      await register({ email: email.trim(), username: username.trim(), password })
      addToast(`Account created for ${username.trim()}!`, 'success')
      navigate('/dashboard')
    } catch (error) {
      addToast(getErrorMessage(error, 'Registration failed. Please try again.'), 'error')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthLayout>
      <div className="flex flex-col gap-6 animate-[fadeInUp_0.5s_ease_both]">
        <div className="mb-1.5">
          <h2 className="text-[1.625rem] font-bold text-text-primary mb-1.5 tracking-[-0.01em]">
            Create your account
          </h2>
          <p className="text-sm text-text-muted">Get started in less than a minute.</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-username" className="text-[0.8125rem] font-medium text-text-secondary">
              Username
            </label>
            <div className="relative flex items-center">
              <User size={16} className="absolute left-3 text-text-muted pointer-events-none" />
              <input
                id="register-username"
                type="text"
                autoComplete="username"
                className="w-full bg-bg-elevated border border-border-default rounded-md px-3 py-2 pl-9 text-sm text-text-primary placeholder:text-text-faint transition-colors focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus:outline-none"
                placeholder="janedoe"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <p className="text-xs text-text-faint">3–30 characters: letters, numbers, ., _, -</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-email" className="text-[0.8125rem] font-medium text-text-secondary">
              Work email
            </label>
            <div className="relative flex items-center">
              <Mail size={16} className="absolute left-3 text-text-muted pointer-events-none" />
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                className="w-full bg-bg-elevated border border-border-default rounded-md px-3 py-2 pl-9 text-sm text-text-primary placeholder:text-text-faint transition-colors focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus:outline-none"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-password" className="text-[0.8125rem] font-medium text-text-secondary">
              Password
            </label>
            <div className="relative flex items-center">
              <Lock size={16} className="absolute left-3 text-text-muted pointer-events-none" />
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                className="w-full bg-bg-elevated border border-border-default rounded-md px-3 py-2 pl-9 text-sm text-text-primary placeholder:text-text-faint transition-colors focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus:outline-none"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <p className="text-xs text-text-faint">Must be at least 8 characters</p>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-[0.9375rem] font-medium rounded-md bg-accent-primary text-white shadow-sm transition-all hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed mt-1"
          >
            {isLoading ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Creating account…
              </>
            ) : (
              <>
                Create account <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <p className="text-center text-[0.8125rem] text-text-muted mt-1">
          Already have an account?{' '}
          <Link to="/login" className="text-text-primary font-semibold transition-colors hover:text-accent-hover">
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  )
}
