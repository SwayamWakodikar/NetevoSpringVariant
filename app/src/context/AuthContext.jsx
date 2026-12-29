import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authAPI, userAPI, getStoredToken, setAuthToken } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => getStoredToken())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    const bootstrap = async () => {
      const savedToken = getStoredToken()
      if (!savedToken) {
        if (active) setLoading(false)
        return
      }

      setAuthToken(savedToken)
      try {
        const res = await userAPI.getMe()
        if (active) {
          setToken(savedToken)
          setUser(res.data)
        }
      } catch {
        setAuthToken(null)
        if (active) {
          setToken(null)
          setUser(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    bootstrap()
    return () => {
      active = false
    }
  }, [])

  const applyTokenAndFetchMe = useCallback(async (newToken) => {
    setAuthToken(newToken)
    setToken(newToken)
    try {
      const meRes = await userAPI.getMe()
      setUser(meRes.data)
      return meRes.data
    } catch (err) {
      setAuthToken(null)
      setToken(null)
      setUser(null)
      throw err
    }
  }, [])

  const register = useCallback(
    async ({ email, username, password }) => {
      const res = await authAPI.register({ email, username, password })
      const newToken = res.data?.token
      if (!newToken) {
        throw new Error('No token returned from registration.')
      }
      return applyTokenAndFetchMe(newToken)
    },
    [applyTokenAndFetchMe]
  )

  const login = useCallback(
    async ({ identity, password }) => {
      const res = await authAPI.login({ identity, password })
      const newToken = res.data?.token
      if (!newToken) {
        throw new Error('No token returned from login.')
      }
      return applyTokenAndFetchMe(newToken)
    },
    [applyTokenAndFetchMe]
  )

  const logout = useCallback(() => {
    setAuthToken(null)
    setToken(null)
    setUser(null)
  }, [])

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser)
  }, [])

  const isAuthenticated = !!token && !!user

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated,
        register,
        login,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
