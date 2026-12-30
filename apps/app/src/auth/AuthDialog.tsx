import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import { Drawer } from '../ui'
import { useAuth } from './AuthContext'

export function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  )
}

export function AuthDialog() {
  const {
    authModalOpen,
    authModalReason,
    authStart,
    closeAuthModal,
    signInWithPassword,
    signUp,
    verifyEmailOtp,
    resendSignupOtp,
    signInWithGoogle,
  } = useAuth()

  const [mode, setMode] = useState<'login' | 'signup' | 'verify'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  // Reset busy state if user navigates back from an OAuth redirect (bfcache)
  useEffect(() => {
    const reset = () => setBusy(false)
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])

  useEffect(() => {
    if (authModalOpen) {
      setMode(authStart)
      setPassword('')
      setCode('')
      setBusy(false)
      setError('')
      setInfo('')
    }
  }, [authModalOpen, authStart])

  if (!authModalOpen) return null

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    setBusy(true)
    try {
      if (mode === 'login') {
        const err = await signInWithPassword(email, password)
        if (err) setError(err)
      } else if (mode === 'signup') {
        if (password.length < 8) {
          setError('Şifre en az 8 karakter olmalı.')
          return
        }
        const res = await signUp(email, password, name)
        if (res.error) setError(res.error)
        else if (res.needsVerification) {
          setMode('verify')
          setInfo('E-postana 6 haneli doğrulama kodu gönderdik.')
        }
      } else {
        const err = await verifyEmailOtp(email, code)
        if (err) setError(err)
      }
    } finally {
      setBusy(false)
    }
  }

  async function google() {
    setError('')
    setBusy(true)
    const err = await signInWithGoogle()
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <Drawer
      title={mode === 'login' ? 'Giriş yap' : mode === 'signup' ? 'Hesap oluştur' : 'E-postanı doğrula'}
      close={closeAuthModal}
    >
      {authModalReason && <p className="explain">{authModalReason}</p>}

      {mode !== 'verify' && (
        <>
          <button
            type="button"
            className="secondary"
            style={{ width: '100%', justifyContent: 'center', gap: '0.6rem' }}
            disabled={busy}
            onClick={google}
          >
            <GoogleIcon />
            Google ile devam et
          </button>
          <p style={{ textAlign: 'center', opacity: 0.6, margin: '0.25rem 0' }}>veya e-posta ile</p>
        </>
      )}

      <form onSubmit={submit} style={{ display: 'grid', gap: '0.75rem' }}>
        {mode === 'signup' && (
          <label>
            Ad ve soyad
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Adın ve soyadın"
            />
          </label>
        )}

        {mode !== 'verify' && (
          <>
            <label>
              E-posta adresi
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ad@ornek.com"
              />
            </label>
            <label>
              Şifre
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </label>
          </>
        )}

        {mode === 'verify' && (
          <label>
            6 haneli doğrulama kodu ({email})
            <input
              className="verify-code"
              inputMode="numeric"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="000000"
            />
          </label>
        )}

        {error && (
          <p className="danger" role="alert">
            {error}
          </p>
        )}
        {info && <p role="status">{info}</p>}

        <button type="submit" className="primary" disabled={busy}>
          {busy
            ? 'İşleniyor…'
            : mode === 'login'
              ? 'Giriş yap'
              : mode === 'signup'
                ? 'Ücretsiz kayıt ol'
                : 'Doğrula ve devam et'}
          <ArrowRight />
        </button>
      </form>

      {mode === 'login' && (
        <p style={{ marginTop: '0.75rem' }}>
          Hesabın yok mu?{' '}
          <button
            type="button"
            className="text"
            onClick={() => {
              setMode('signup')
              setError('')
            }}
          >
            Ücretsiz kayıt ol
          </button>
        </p>
      )}
      {mode === 'signup' && (
        <p style={{ marginTop: '0.75rem' }}>
          Zaten hesabın var mı?{' '}
          <button
            type="button"
            className="text"
            onClick={() => {
              setMode('login')
              setError('')
            }}
          >
            Giriş yap
          </button>
        </p>
      )}
      {mode === 'verify' && (
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
          <button
            type="button"
            className="text"
            disabled={busy}
            onClick={async () => {
              const err = await resendSignupOtp(email)
              setInfo(err ? '' : 'Yeni kod gönderildi.')
              if (err) setError(err)
            }}
          >
            Kodu tekrar gönder
          </button>
          <button
            type="button"
            className="text"
            onClick={() => {
              setMode('signup')
              setError('')
            }}
          >
            E-postayı değiştir
          </button>
        </div>
      )}
    </Drawer>
  )
}
