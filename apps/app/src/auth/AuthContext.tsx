import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@mandala/supabase'
import { hasBackend, supabase } from '../lib/supabase'

export type PendingIntent =
  | { kind: 'create_board'; board: unknown; theme?: string }
  | { kind: 'save_board'; board: unknown }
  | { kind: 'save_profile'; profile: unknown }
  | { kind: 'delete_board'; boardId: string }
  | { kind: 'tick'; actionId: string; boardId: string; b: number; a: number; day: string; done: boolean }

const PENDING_KEY = 'mandala-pending-intent'
const REASON_KEY = 'mandala-auth-reason'

export function storePendingIntent(intent: PendingIntent) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(intent))
  } catch {
    // Never replay an older request after a failed write.
    clearPendingIntent()
  }
}

export function hasPendingIntent(): boolean {
  try {
    return Boolean(sessionStorage.getItem(PENDING_KEY))
  } catch {
    return false
  }
}

// Bind before the first network read. A later login in this tab must not inherit the request.
export function claimPendingIntent(uid: string): boolean {
  try {
    const key = PENDING_KEY + ':' + uid
    const raw = sessionStorage.getItem(PENDING_KEY)
    if (raw) {
      sessionStorage.setItem(key, raw)
      sessionStorage.removeItem(PENDING_KEY)
    }
    return !!sessionStorage.getItem(key)
  } catch {
    clearPendingIntent()
    return false
  }
}

export function consumePendingIntent(uid: string): PendingIntent | null {
  try {
    const key = PENDING_KEY + ':' + uid
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    sessionStorage.removeItem(key)
    return JSON.parse(raw) as PendingIntent
  } catch {
    return null
  }
}

export function clearPendingIntent() {
  try {
    sessionStorage.removeItem(PENDING_KEY)
  } catch {
    /* ignore */
  }
}

export function readAuthReason(): string {
  try {
    return sessionStorage.getItem(REASON_KEY) ?? ''
  } catch {
    return ''
  }
}

export function clearAuthReason() {
  try {
    sessionStorage.removeItem(REASON_KEY)
  } catch {
    /* ignore */
  }
}

type AuthContextValue = {
  hasBackend: boolean
  loading: boolean
  session: Session | null
  user: User | null
  goToLogin: (reason?: string, pending?: PendingIntent) => void
  signOut: (scope?: 'local' | 'others' | 'global') => Promise<string | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(hasBackend)
  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return
        setSession(data.session)
        setLoading(false)
      })
      .catch(() => {
        if (active) setLoading(false)
      })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  function goToLogin(reason = 'Değişikliklerini kaydetmek için giriş yap.', pending?: PendingIntent) {
    if (pending) storePendingIntent(pending)
    else clearPendingIntent()
    try {
      if (reason) sessionStorage.setItem(REASON_KEY, reason)
    } catch {
      /* ignore */
    }
    location.assign(pending?.kind === 'create_board' ? '/kayit' : '/giris')
  }

  async function signOut(scope: 'local' | 'others' | 'global' = 'local') {
    if (!supabase) return null
    const { error } = await supabase.auth.signOut({ scope })
    return error ? localizeAuthError(error.message) : null
  }

  return (
    <AuthContext.Provider
      value={{
        hasBackend,
        loading,
        session,
        user: session?.user ?? null,
        goToLogin,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

export function localizeAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-posta veya şifre hatalı.'
  if (m.includes('email not confirmed')) return 'Önce e-postana gelen 6 haneli kodla hesabını doğrula.'
  if (m.includes('user already registered')) return 'Bu e-posta adresiyle zaten bir hesap var.'
  if (m.includes('password should be at least')) return 'Şifre en az 8 karakter olmalı.'
  if (m.includes('token has expired') || m.includes('invalid otp') || m.includes('otp'))
    return 'Doğrulama kodu geçersiz veya süresi dolmuş.'
  if (m.includes('rate limit') || m.includes('security purposes'))
    return 'Çok fazla deneme yapıldı. Bir dakika bekleyip tekrar dene.'
  if (m.includes('network') || m.includes('fetch')) return 'Bağlantını kontrol edip tekrar dene.'
  if (m.includes('email') && m.includes('invalid')) return 'Geçerli bir e-posta adresi gir.'
  return 'İşlem tamamlanamadı. Bilgilerini kontrol edip tekrar dene.'
}
