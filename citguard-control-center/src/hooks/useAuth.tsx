import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { authService } from '../api/services'
import { setAccessToken } from '../api/client'
import type { AuthSession, AuthUser } from '../types'

type AuthState = 'loading' | 'authenticated' | 'guest'
type AuthContextValue = {
  state: AuthState; user: AuthUser | null; token: string | null
  login: (username: string, password: string) => Promise<void>; logout: () => Promise<void>
}
const AuthContext = createContext<AuthContextValue | null>(null)
let pendingRefresh: Promise<AuthSession> | null = null
const refreshOnce = () => {
  if (!pendingRefresh) pendingRefresh = authService.refresh().finally(() => { pendingRefresh = null })
  return pendingRefresh
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>('loading')
  const [user, setUser] = useState<AuthUser | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const refreshTimer = useRef<number | null>(null)

  const applySession: (session: AuthSession) => void = useCallback((session: AuthSession) => {
    setAccessToken(session.access_token); setToken(session.access_token); setUser(session.user); setState('authenticated')
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current)
    refreshTimer.current = window.setTimeout(async () => {
      try { applySession(await refreshOnce()) } catch { setAccessToken(null); setToken(null); setUser(null); setState('guest') }
    }, Math.max(30, session.expires_in - 60) * 1000)
  }, [])

  useEffect(() => {
    let active = true
    refreshOnce().then(session => { if (active) applySession(session) }).catch(() => { if (active) setState('guest') })
    return () => { active = false }
  }, [applySession])

  const login = useCallback(async (username: string, password: string) => applySession(await authService.login(username, password)), [applySession])
  const logout = useCallback(async () => {
    try { await authService.logout() } finally {
      if (refreshTimer.current) window.clearTimeout(refreshTimer.current)
      setAccessToken(null); setToken(null); setUser(null); setState('guest')
    }
  }, [])
  return <AuthContext.Provider value={{ state, user, token, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth harus digunakan di dalam AuthProvider')
  return value
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const auth = useAuth(); const location = useLocation()
  if (auth.state === 'loading') return <div className="grid min-h-screen place-items-center bg-[#f3f6fb]"><div className="text-center"><div className="mx-auto size-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600"/><p className="mt-3 text-xs text-slate-500">Memverifikasi sesi…</p></div></div>
  if (auth.state === 'guest') return <Navigate to="/login" replace state={{ from: location.pathname }}/>
  return children
}
