import { createContext, useContext, useEffect, useState } from 'react'
import { api } from './api/client.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    api('/api/auth/me', { signal: controller.signal })
      .then((session) => setUser(session.user))
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  async function login(loginId, password) {
    const session = await api('/api/auth/login', { method: 'POST', body: { loginId, password } })
    setUser(session.user)
    return session.user
  }

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' })
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
