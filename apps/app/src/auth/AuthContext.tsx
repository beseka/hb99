import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@mandala/supabase'
import { hasBackend, supabase } from '../lib/supabase'

export type PendingIntent =
  | { kind: 'create_board'; board: unknown }
  | { kind: 'save_board'; board: unknown }
  | { kind: 'save_profile'; profile: unknown }
  | { kind: 'delete_board'; boardId: string }
  | { kind: 'tick'; actionId: string; boardId: string; b: number; a: number; day: string; done: boolean }

const PENDING_KEY = 'mandala-pending-intent'

export function storePendingIntent(intent: PendingIntent) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(intent))
  } catch {
    /* ignore storage quota errors */
  }
}

export function consumePendingIntent(): PendingIntent | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY)
    if (!raw) return null
    sessionStorage.removeItem(PENDING_KEY)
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

type AuthContextValue = {
  hasBackend: boolean
  loading: boolean
  session: Session | null
  user: User | null
  authModalOpen: boolean
  authModalReason: string
  authStart: 'login' | 'signup'
  openAuthModal: (reason?: string, pending?: PendingIntent) => void
  closeAuthModal: () => void
  signInWithPassword: (email: string, password: string) => Promise<string | null>
  signUp: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<{ error: string | null; needsVerification: boolean }>
  verifyEmailOtp: (email: string, token: string) => Promise<string | null>
  resendSignupOtp: (email: string) => Promise<string | null>
  signInWithGoogle: (redirectPath?: string) => Promise<string | null>
  signOut: (scope?: 'local' | 'others' | 'global') => Promise<string | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(hasBackend)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authStart, setAuthStart] = useState<'login' | 'signup'>('login')
  const [authModalReason, setAuthModalReason] = useState('')

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setLoading(false)
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (nextSession) setAuthModalOpen(false)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  function openAuthModal(reason = 'Değişikliklerini kaydetmek için giriş yap.', pending?: PendingIntent) {
    setAuthStart(pending?.kind === 'create_board' ? 'signup' : 'login')
    if (pending) storePendingIntent(pending)
    setAuthModalReason(reason)
    setAuthModalOpen(true)
  }

  function closeAuthModal() {
    if (!session) clearPendingIntent()
    setAuthModalOpen(false)
    setAuthModalReason('')
  }

  async function signInWithPassword(email: string, password: string) {
    if (!supabase) return 'Backend yapılandırılmamış.'
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    return error ? localizeAuthError(error.message) : null
  }

  async function signUp(email: string, password: string, fullName: string) {
    if (!supabase) return { error: 'Backend yapılandırılmamış.', needsVerification: false }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim() } },
    })
    if (error) return { error: localizeAuthError(error.message), needsVerification: false }
    return { error: null, needsVerification: !data.session }
  }

  async function verifyEmailOtp(email: string, token: string) {
    if (!supabase) return 'Backend yapılandırılmamış.'
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: 'signup',
    })
    return error ? localizeAuthError(error.message) : null
  }

  async function resendSignupOtp(email: string) {
    if (!supabase) return 'Backend yapılandırılmamış.'
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
    })
    return error ? localizeAuthError(error.message) : null
  }

  async function signInWithGoogle(redirectPath?: string) {
    if (!supabase) return 'Backend yapılandırılmamış.'
    const target = redirectPath ?? location.pathname + location.search
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + target },
    })
    return error ? localizeAuthError(error.message) : null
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
        authModalOpen,
        authModalReason,
        authStart,
        openAuthModal,
        closeAuthModal,
        signInWithPassword,
        signUp,
        verifyEmailOtp,
        resendSignupOtp,
        signInWithGoogle,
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
  return message
}
