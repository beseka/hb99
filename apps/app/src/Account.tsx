import { Confirmation } from './Confirmation'
import { useAppVisit } from './lib/visits'
import { Brand } from '@mandala/ui'
import { brandName, origin, setupPath, type accountPaths } from '@mandala/config'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Mail,
  Monitor,
  KeyRound,
  Trash2,
  LogOut,
} from 'lucide-react'
import { Drawer } from './ui'
import { hasBackend, supabase } from './lib/supabase'
import {
  clearAuthReason,
  hasPendingIntent,
  localizeAuthError,
  readAuthReason,
  useAuth,
} from './auth/AuthContext'
import { GoogleIcon } from './auth/AuthDialog'
import { clearUserCache, listOutbox, readSnapshot } from './data/idb'
import { saveReminderSettings, type ReminderSettings } from './data/sync'

const webUrl = origin(import.meta.env.VITE_WEB_URL, import.meta.env.PROD, 'web')

export const accountPages = {
  '/giris': ['Tekrar hoş geldin', 'Hedeflerine kaldığın yerden devam et.', 'Giriş yap', '/'],
  '/kayit': [
    'Hesabını oluştur',
    'İlk hedefini belirle ve ücretsiz panonu kur.',
    'Ücretsiz kayıt ol',
    '/eposta-dogrula',
  ],
  '/eposta-dogrula': [
    'E-postanı doğrula',
    'Hesabını açmak için e-postana gelen 6 haneli kodu gir.',
    'Doğrula',
    '/hesap-hazir',
  ],
  '/hesap-hazir': [
    'Başlamaya hazırsın',
    'İlk hedefini seç. Panonu kurarken adım adım yanında olacağız.',
    'Panomu kur',
    setupPath,
  ],
  '/sifremi-unuttum': [
    'Şifreni mi unuttun?',
    'Hesabına bağlı e-posta adresini gir. Şifreni yenilemen için sana bir bağlantı gönderelim.',
    'Sıfırlama bağlantısı gönder',
    '/sifre-baglantisi',
  ],
  '/sifre-baglantisi': [
    'E-postanı kontrol et',
    'Bu adrese bağlı bir hesap varsa şifre yenileme bağlantısı gelen kutunda görünecek. Spam klasörünü de kontrol edebilirsin.',
    'Giriş ekranına dön',
    '/giris',
  ],
  '/sifre-sifirla': [
    'Yeni şifreni belirle',
    'Daha önce kullanmadığın, en az 8 karakterli bir şifre seç.',
    'Şifreyi yenile',
    '/sifre-yenilendi',
  ],
  '/sifre-yenilendi': [
    'Şifren yenilendi',
    'Yeni şifrenle giriş yaparak kaldığın yerden devam edebilirsin.',
    'Giriş yap',
    '/giris',
  ],
  '/baglanti-suresi-doldu': [
    'Bağlantının süresi doldu',
    'Şifreni yenilemek için yeni bir bağlantı iste.',
    'Yeni bağlantı iste',
    '/sifremi-unuttum',
  ],
} as const satisfies Record<(typeof accountPaths)[number], readonly [string, string, string, string]>

type Route = keyof typeof accountPages

export function Password({
  label = 'Şifre',
  creating = false,
  autoComplete,
  value,
  onChange,
}: {
  creating?: boolean
  label?: string
  autoComplete?: 'current-password' | 'new-password'
  value?: string
  onChange?: (v: string) => void
}) {
  const [visible, set] = useState(false)
  const resolvedAutoComplete =
    autoComplete ?? (creating || label.startsWith('Yeni') ? 'new-password' : 'current-password')
  return (
    <div className="pass">
      <label>
        {label}
        <input
          autoComplete={resolvedAutoComplete}
          type={visible ? 'text' : 'password'}
          placeholder="••••••••"
          value={value}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        />
      </label>
      <button
        type="button"
        aria-label={visible ? 'Şifreyi gizle' : 'Şifreyi göster'}
        className="icon"
        onClick={() => set(!visible)}
      >
        {visible ? <EyeOff /> : <Eye />}
      </button>
    </div>
  )
}

function Email({
  label = 'E-posta adresi',
  value,
  onChange,
}: {
  label?: string
  value?: string
  onChange?: (v: string) => void
}) {
  return (
    <label>
      {label}
      <input
        type="email"
        placeholder="ad@ornek.com"
        autoComplete="email"
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      />
    </label>
  )
}

export function Account({ route }: { route: Route }) {
  const [title, copy, cta, next] = accountPages[route]
  const [accountTheme] = useState(() => {
    try {
      return localStorage.getItem('mandala-auth-theme') || 'ink'
    } catch {
      return 'ink'
    }
  })
  const login = route === '/giris',
    signup = route === '/kayit',
    verify = route === '/eposta-dogrula',
    waiting = route === '/sifre-baglantisi'
  const done = route === '/hesap-hazir' || route === '/sifre-yenilendi'

  const { loading, user } = useAuth()
  const navigating = useRef(false)
  const adminLogin = login && new URLSearchParams(location.search).get('yonetim') === '1'
  const destination = adminLogin ? '/admin' : '/'
  useAppVisit(loading || adminLogin ? '' : route)
  const [wait, setWait] = useState(0)
  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait((t) => t - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])
  useEffect(() => {
    if (loading || !hasBackend || navigating.current) return
    if (route === '/sifre-sifirla' && !user) location.replace('/baglanti-suresi-doldu')
    if (route === '/hesap-hazir' && !user) location.replace('/giris')
    if (route === '/sifre-yenilendi') {
      const stamp = Number(sessionStorage.getItem('mandala-reset-ok'))
      sessionStorage.removeItem('mandala-reset-ok')
      if (!stamp || Date.now() - stamp > 120000) location.replace('/giris')
    }
    if ((login || signup) && user) location.replace(destination)
  }, [loading, user])
  const [fullName, setFullName] = useState('')
  const [hadEmail] = useState(() => Boolean(sessionStorage.getItem('mandala-auth-email')))
  const [email, setEmail] = useState(() => sessionStorage.getItem('mandala-auth-email') ?? '')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [authReason] = useState(() => (login || signup ? readAuthReason() : ''))

  useEffect(() => {
    const reset = () => setBusy(false)
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])

  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) return
    meta.content = accountTheme === 'mono' ? '#000000' : accountTheme === 'night' ? '#10151c' : '#fffefa'
  }, [accountTheme])

  document.title = title + ' · ' + brandName

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setStatus('')

    if (!hasBackend || !supabase) {
      location.assign(waiting ? '/sifre-sifirla' : next)
      return
    }

    if (signup && !fullName.trim()) {
      setError('Adını ve soyadını yaz.')
      return
    }
    if (
      (login || signup || route === '/sifremi-unuttum') &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      setError('Geçerli bir e-posta adresi yaz.')
      return
    }
    if (login && !password) {
      setError('Şifreni yaz.')
      return
    }
    if (verify && (!email || !/^\d{6}$/.test(code))) {
      setError(email ? '6 haneli doğrulama kodunu yaz.' : 'Önce e-posta adresini gir.')
      return
    }
    let redirected = false
    navigating.current = true
    setBusy(true)
    try {
      if (login) {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (err) {
          setError(
            err.status === 429
              ? 'Çok fazla giriş denemesi yapıldı. Biraz bekleyip tekrar dene.'
              : localizeAuthError(err.message),
          )
          return
        }
        clearAuthReason()
        redirected = true
        location.assign(destination)
      } else if (signup) {
        if (password.length < 8) {
          setError('Şifre en az 8 karakter olmalı.')
          return
        }
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim() } },
        })
        if (err) {
          setError(localizeAuthError(err.message))
          return
        }
        if (data.user && !data.session && !data.user.identities?.length) {
          setError('Bu e-posta adresiyle zaten bir hesap var.')
          return
        }
        sessionStorage.setItem('mandala-auth-email', email.trim())
        if (data.session) clearAuthReason()
        redirected = true
        location.assign(data.session ? (hasPendingIntent() ? '/' : '/hesap-hazir') : '/eposta-dogrula')
      } else if (verify) {
        const { error: err } = await supabase.auth.verifyOtp({
          email: email.trim(),
          token: code.trim(),
          type: 'signup',
        })
        if (err) {
          setError(localizeAuthError(err.message))
          return
        }
        sessionStorage.removeItem('mandala-auth-email')
        clearAuthReason()
        redirected = true
        location.assign(hasPendingIntent() ? '/' : '/hesap-hazir')
      } else if (route === '/sifremi-unuttum') {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: location.origin + '/sifre-sifirla',
        })
        if (err) {
          setError(localizeAuthError(err.message))
          return
        }
        sessionStorage.setItem('mandala-auth-email', email.trim())
        redirected = true
        location.assign('/sifre-baglantisi')
      } else if (route === '/sifre-sifirla') {
        if (password.length < 8) {
          setError('Şifre en az 8 karakter olmalı.')
          return
        }
        if (password !== password2) {
          setError('Şifreler eşleşmiyor.')
          return
        }
        const { error: err } = await supabase.auth.updateUser({ password })
        if (err) {
          setError(localizeAuthError(err.message))
          return
        }
        sessionStorage.setItem('mandala-reset-ok', String(Date.now()))
        redirected = true
        location.assign('/sifre-yenilendi')
      } else {
        redirected = true
        location.assign(next)
      }
    } catch {
      setError('İşlem tamamlanamadı. Bağlantını kontrol edip tekrar dene.')
    } finally {
      if (!redirected) navigating.current = false
      setBusy(false)
    }
  }

  async function google() {
    if (!supabase) return
    clearAuthReason()
    setError('')
    setBusy(true)
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + destination },
    })
    if (err) {
      setError(localizeAuthError(err.message))
      setBusy(false)
    }
  }

  return (
    <main className="app account-page" data-theme={accountTheme}>
      <div className="account-left">
        <Brand href={webUrl} />
        <div className="auth-content">
          {(waiting || verify || done) && <span className="mail-glyph">{done ? <Check /> : <Mail />}</span>}
          <h1>
            {title}
            {!title.endsWith('?') && <span>.</span>}
          </h1>
          <p>{authReason || copy}</p>
          {(verify || waiting) && (
            <p className="mail-target">
              {email || 'E-posta adresi bulunamadı. Aşağıdan adresini yeniden gir.'}
            </p>
          )}

          {(login || signup) && hasBackend && (
            <button type="button" className="secondary" disabled={busy} onClick={google}>
              <GoogleIcon />
              Google ile devam et
            </button>
          )}

          {(login || signup) && hasBackend && <div className="or-line">veya e-posta ile</div>}
          <form onSubmit={submit} noValidate>
            {signup && (
              <label>
                Ad ve soyad
                <input
                  placeholder="Adın ve soyadın"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </label>
            )}
            {(login || signup || route === '/sifremi-unuttum' || (verify && !hadEmail)) && (
              <Email value={email} onChange={setEmail} />
            )}
            {(login || signup) && <Password creating={signup} value={password} onChange={setPassword} />}
            {signup && (
              <small className="pass-tip" aria-live="polite">
                {password.length >= 8 ? 'En az 8 karakter koşulu sağlandı.' : 'En az 8 karakter kullan.'}
              </small>
            )}
            {login && (
              <div className="line login-options">
                <span />
                <a href="/sifremi-unuttum">Şifremi unuttum</a>
              </div>
            )}
            {verify && (
              <label>
                Doğrulama kodu
                <input
                  className="verify-code"
                  maxLength={6}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </label>
            )}
            {route === '/sifre-sifirla' && (
              <>
                <Password label="Yeni şifre" value={password} onChange={setPassword} />
                <Password label="Yeni şifreyi tekrarla" value={password2} onChange={setPassword2} />
              </>
            )}
            {error && (
              <p className="danger" role="alert">
                {error}
              </p>
            )}
            {status && <p role="status">{status}</p>}
            <button className="public-cta" type="submit" disabled={busy}>
              {busy ? 'İşleniyor…' : waiting && !hasBackend ? 'Şifre yenilemeyi önizle' : cta}
              <ArrowRight />
            </button>
          </form>
          {(signup || login) && (
            <p className="alternative">
              {login ? 'Devam ederek ' : 'Hesap oluşturarak '}
              <a href={webUrl + '/kullanim/'} target="_blank" rel="noopener noreferrer">
                Kullanıcı sözleşmesini
              </a>{' '}
              kabul edersin.{' '}
              <a href={webUrl + '/gizlilik/'} target="_blank" rel="noopener noreferrer">
                Gizlilik
              </a>
            </p>
          )}
          {login && (
            <p className="alternative">
              Hesabın yok mu? <a href="/kayit">Ücretsiz kayıt ol</a>
            </p>
          )}
          {signup && (
            <p className="alternative">
              Zaten hesabın var mı? <a href="/giris">Giriş yap</a>
            </p>
          )}
          {(verify || waiting) && (
            <div className="resend">
              <button
                type="button"
                disabled={busy || !email || !!wait || !hasBackend}
                onClick={async () => {
                  if (!supabase || !email) return
                  setWait(60)
                  setStatus('')
                  setBusy(true)
                  setError('')
                  try {
                    if (verify) {
                      const { error: err } = await supabase.auth.resend({ type: 'signup', email })
                      if (err) setError(localizeAuthError(err.message))
                      else setStatus('Doğrulama kodu tekrar gönderildi.')
                    } else {
                      const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
                        redirectTo: location.origin + '/sifre-sifirla',
                      })
                      if (err) setError(localizeAuthError(err.message))
                      else setStatus('Sıfırlama bağlantısı tekrar gönderildi.')
                    }
                  } catch {
                    setError('Gönderim başarısız oldu. Bağlantını kontrol et.')
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                {wait ? 'Tekrar gönder (' + wait + ' sn)' : 'Tekrar gönder'}
              </button>
              <a href={verify ? '/kayit' : '/sifremi-unuttum'}>E-posta adresini değiştir</a>
            </div>
          )}
          {!login && !signup && !done && (
            <a className="back-link" href="/giris">
              <ArrowLeft />
              Girişe dön
            </a>
          )}
          {!hasBackend && (
            <small className="prototype">Önizleme · Hesap işlemleri etkin değil. Gerçek şifreni girme.</small>
          )}
        </div>
        <div className="auth-links">
          <a href={webUrl}>
            <ArrowLeft />
            Ana sayfa
          </a>
          <a href="/">
            Uygulamayı incele <ArrowRight />
          </a>
        </div>
      </div>
      <div className="auth-art" aria-hidden="true" />
    </main>
  )
}

type Section = 'security' | 'reminders' | 'logout'
const headings = {
  security: 'Hesap ve güvenlik',
  reminders: 'Hatırlatmalar',
  logout: 'Çıkış yap',
  password: 'Şifreyi değiştir',
  email: 'E-postayı değiştir',
  remove: 'Hesabı sil',
  sessions: 'Açık oturumlar',
}

export function AccountPanel({
  timezone,
  section,
  close,
  back,
  reminders,
  onRemindersSaved,
}: {
  timezone: string
  section: Section
  close: () => void
  back: () => void
  reminders?: ReminderSettings
  onRemindersSaved?: (r: ReminderSettings) => void
}) {
  const { user, signOut, goToLogin } = useAuth()
  const [page, set] = useState<keyof typeof headings>(section)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirm, allow] = useState(false)

  // Form fields
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newPassword2, setNewPassword2] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [emailStep, setEmailStep] = useState<'idle' | 'new_code' | 'old_code'>('idle')

  // Reminders state
  const [dailyEnabled, setDailyEnabled] = useState(reminders?.daily_enabled ?? true)
  const [dailyTime, setDailyTime] = useState(reminders?.daily_time ?? '09:00')
  const [weeklySummary, setWeeklySummary] = useState(reminders?.weekly_summary ?? false)

  useEffect(() => {
    if (reminders) {
      setDailyEnabled(reminders.daily_enabled)
      setDailyTime(reminders.daily_time)
      setWeeklySummary(reminders.weekly_summary)
    }
  }, [reminders])

  const hasPasswordIdentity = (user?.identities ?? []).some((i) => i.provider === 'email')

  function change(n: keyof typeof headings) {
    setPendingLogout(false)
    set(n)
    setError('')
    setNotice('')
    allow(false)
    setCodeSent(false)
    setEmailStep('idle')
    setOtpCode('')
    setCurrentPassword('')
    setNewPassword('')
    setNewPassword2('')
  }

  const security = page === 'security'
  const logout = page === 'logout'
  const danger = page === 'remove'

  const [pendingLogout, setPendingLogout] = useState(false)
  async function handleAction(proceed = false) {
    setError('')
    setNotice('')

    if (!hasBackend) {
      if (logout) location.assign('/giris')
      else setNotice('Önizleme modunda hesap değişiklikleri kaydedilmez.')
      return
    }
    if (!user || !supabase) {
      goToLogin('Hesap ayarlarını değiştirmek için giriş yap.')
      return
    }

    setBusy(true)
    try {
      if (logout) {
        const pending = await listOutbox(user.id)
        if (pending.length && !proceed) {
          setPendingLogout(true)
          return
        }
        setPendingLogout(false)
        const err = await signOut('local')
        if (err) {
          setError(err)
          return
        }
        if (!pending.length) await clearUserCache(user.id)
        close()
        location.assign('/giris')
      } else if (page === 'sessions') {
        const err = await signOut('others')
        if (err) setError(err)
        else setNotice('Diğer cihazlardaki tüm oturumlar kapatıldı.')
      } else if (page === 'password') {
        if (newPassword.length < 8) {
          setError('Yeni şifre en az 8 karakter olmalı.')
          return
        }
        if (newPassword !== newPassword2) {
          setError('Yeni şifreler eşleşmiyor.')
          return
        }
        if (hasPasswordIdentity && user.email) {
          const { error: checkErr } = await supabase.auth.signInWithPassword({
            email: user.email,
            password: currentPassword,
          })
          if (checkErr) {
            setError('Mevcut şifre hatalı.')
            return
          }
        }
        const { error: updErr } = await supabase.auth.updateUser({ password: newPassword })
        if (updErr) setError(localizeAuthError(updErr.message))
        else setNotice('Şifren güncellendi.')
      } else if (page === 'email') {
        const targetEmail = newEmail.trim()
        if (emailStep === 'idle') {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
            setError('Geçerli bir e-posta adresi yaz.')
            return
          }
          const { error: updErr } = await supabase.auth.updateUser({ email: targetEmail })
          if (updErr) setError(localizeAuthError(updErr.message))
          else {
            setEmailStep('new_code')
            setOtpCode('')
            setNotice('Yeni e-posta adresine doğrulama kodu gönderildi.')
          }
        } else if (emailStep === 'new_code') {
          if (!/^\d{6}$/.test(otpCode.trim())) {
            setError('6 haneli doğrulama kodunu yaz.')
            return
          }
          const { error: verErr } = await supabase.auth.verifyOtp({
            email: targetEmail,
            token: otpCode.trim(),
            type: 'email_change',
          })
          if (verErr) {
            setError(localizeAuthError(verErr.message))
            return
          }
          const { data: fresh } = await supabase.auth.getUser()
          if (fresh.user?.email?.toLowerCase() === targetEmail.toLowerCase()) {
            setEmailStep('idle')
            setOtpCode('')
            setNotice('E-posta adresin güncellendi.')
          } else {
            setEmailStep('old_code')
            setOtpCode('')
            setNotice(
              'Yeni adres doğrulandı. Değişikliği tamamlamak için mevcut e-posta adresine (' +
                (user.email ?? '') +
                ') gelen 6 haneli kodu gir.',
            )
          }
        } else {
          if (!/^\d{6}$/.test(otpCode.trim())) {
            setError('Mevcut e-posta adresine gelen 6 haneli kodu yaz.')
            return
          }
          if (!user.email) {
            setError('Mevcut e-posta adresi okunamadı.')
            return
          }
          const { error: verErr } = await supabase.auth.verifyOtp({
            email: user.email,
            token: otpCode.trim(),
            type: 'email_change',
          })
          if (verErr) {
            setError(localizeAuthError(verErr.message))
            return
          }
          const { data: fresh } = await supabase.auth.getUser()
          if (fresh.user?.email?.toLowerCase() === targetEmail.toLowerCase()) {
            setEmailStep('idle')
            setOtpCode('')
            setNotice('E-posta adresin güncellendi.')
          } else {
            setError('E-posta değişikliği tamamlanamadı. Lütfen kodu kontrol edip tekrar dene.')
          }
        }
      } else if (page === 'reminders') {
        if (dailyEnabled && !/^\d{2}:\d{2}$/.test(dailyTime.trim())) {
          setError('Günlük hatırlatma için geçerli bir saat seç.')
          return
        }
        const next: ReminderSettings = {
          daily_enabled: dailyEnabled,
          daily_time: dailyTime.trim() || '09:00',
          weekly_summary: weeklySummary,
        }
        await saveReminderSettings(user.id, next)
        onRemindersSaved?.(next)
        setNotice(
          navigator.onLine
            ? 'Hatırlatma tercihleri kaydedildi.'
            : 'Tercihlerin bağlantı sağlandığında eşitlenecek.',
        )
      } else if (danger) {
        if (!hasPasswordIdentity && !codeSent) {
          if (!user.email) {
            setError('Doğrulama için hesabında bir e-posta adresi bulunmalı.')
            return
          }
          const { error: reauthErr } = await supabase.auth.signInWithOtp({
            email: user.email,
            options: { shouldCreateUser: false },
          })
          if (reauthErr) {
            setError(localizeAuthError(reauthErr.message))
            return
          }
          setCodeSent(true)
          setNotice('E-postana 6 haneli doğrulama kodu gönderdik. Kodu girip silmeyi onayla.')
          return
        }
        const { error: fnErr } = await supabase.functions.invoke('delete-account', {
          body: hasPasswordIdentity ? { password: currentPassword } : { reauth_token: otpCode.trim() },
        })
        if (fnErr) {
          setError('Hesap silinemedi. Şifre veya doğrulama kodunu kontrol et.')
          return
        }
        const cached = await readSnapshot(user.id).catch(() => null)
        try {
          for (const b of [cached?.board, ...(cached?.archives ?? [])] as ({ id?: string } | null)[])
            if (b?.id) localStorage.removeItem('mandala-days-' + b.id)
          localStorage.removeItem('mandala-draft-' + user.id)
          localStorage.removeItem('mandala-draft-' + user.id + '-restore')
        } catch {
          /* Local storage disabled */
        }
        await clearUserCache(user.id)
        await signOut('local')
        location.assign('/giris')
      }
    } catch {
      setError('İşlem tamamlanamadı. Bağlantını kontrol ederek yeniden dene.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer
      title={headings[page]}
      close={close}
      footer={
        <>
          <button className="secondary" onClick={() => (page === section ? back() : change(section))}>
            <ArrowLeft />
            Geri
          </button>
          {!security && !pendingLogout && (
            <button
              className={'primary' + (danger ? ' remove' : '')}
              disabled={busy || (danger && !confirm)}
              onClick={() => handleAction()}
            >
              {busy
                ? 'İşleniyor…'
                : logout
                  ? 'Çıkış yap'
                  : danger
                    ? !hasPasswordIdentity && !codeSent
                      ? 'Doğrulama kodu gönder'
                      : 'Hesabı sil'
                    : page === 'sessions'
                      ? 'Diğer oturumları kapat'
                      : page === 'email'
                        ? emailStep === 'old_code'
                          ? 'Değişikliği tamamla'
                          : emailStep === 'new_code'
                            ? 'Adresi doğrula'
                            : 'Doğrulama kodu gönder'
                        : 'Değişiklikleri kaydet'}
            </button>
          )}
        </>
      }
    >
      {error && (
        <div className="explain danger" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="explain" role="status">
          {notice}
        </div>
      )}

      {security && (
        <div className="menu account-menu">
          <button onClick={() => change('email')}>
            <Mail />
            <span>
              E-posta adresi<small>{user?.email ?? 'Giriş yapılmadı'}</small>
            </span>
            <ChevronRight />
          </button>
          <button onClick={() => change('password')}>
            <KeyRound />
            Şifreyi değiştir
            <ChevronRight />
          </button>
          <button onClick={() => change('sessions')}>
            <Monitor />
            Açık oturumlar
            <ChevronRight />
          </button>
          <button className="danger" onClick={() => change('remove')}>
            <Trash2 />
            Hesabı sil
            <ChevronRight />
          </button>
        </div>
      )}

      {page === 'password' && (
        <>
          {hasPasswordIdentity && (
            <Password label="Mevcut şifre" value={currentPassword} onChange={setCurrentPassword} />
          )}
          <Password label="Yeni şifre" value={newPassword} onChange={setNewPassword} />
          <Password label="Yeni şifreyi tekrarla" value={newPassword2} onChange={setNewPassword2} />
          <a className="text" href="/sifremi-unuttum">
            Şifremi unuttum
          </a>
        </>
      )}

      {page === 'email' && (
        <>
          <p>
            {emailStep === 'old_code'
              ? 'Güvenlik için mevcut e-posta adresine (' + (user?.email ?? '') + ') gönderilen 6 haneli kodu gir.'
              : 'Yeni adresini doğruladıktan sonra bu adresle giriş yapabilirsin.'}
          </p>
          {emailStep !== 'old_code' && (
            <Email label="Yeni e-posta adresi" value={newEmail} onChange={setNewEmail} />
          )}
          {emailStep !== 'idle' && (
            <label>
              {emailStep === 'old_code' ? 'Mevcut e-posta doğrulama kodu' : 'Yeni e-posta doğrulama kodu'}
              <input
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </label>
          )}
        </>
      )}

      {page === 'sessions' && (
        <>
          <h3>
            <Monitor />
            Bu cihaz
          </h3>
          <p>Şu anda açık olan oturumun, diğer cihazlardan çıkış yaptığında açık kalır.</p>
        </>
      )}

      {page === 'reminders' && (
        <>
          <h3>Günlük plan</h3>
          <p>Saat dilimi · {timezone}. Tarih ve saat ayarlarından değiştirebilirsin.</p>
          <label className="toggle">
            <input
              type="checkbox"
              checked={dailyEnabled}
              onChange={(e) => setDailyEnabled(e.target.checked)}
            />
            Günün eylemlerini e-postayla hatırlat
          </label>
          <label>
            Hatırlatma saati
            <input type="time" value={dailyTime} onChange={(e) => setDailyTime(e.target.value)} />
          </label>
          <h3>Haftalık özet</h3>
          <label className="toggle">
            <input
              type="checkbox"
              checked={weeklySummary}
              onChange={(e) => setWeeklySummary(e.target.checked)}
            />
            Pazar akşamı ilerleme raporu gönder
          </label>
        </>
      )}

      {pendingLogout && (
        <Confirmation
          logout
          title="Eşitleme sürüyor"
          description="Henüz eşitlenmemiş değişikliklerin var. Çıkış yaparsan bu kayıtlar yalnızca bu cihazda kalacak."
          action="Çıkış yap"
          onCancel={() => setPendingLogout(false)}
          onConfirm={() => handleAction(true)}
        />
      )}
      {logout && !pendingLogout && (
        <>
          <h3>
            <LogOut />
            Çıkış yapmak istiyor musun?
          </h3>
          <p>Bu cihazdaki oturumun kapanacak. Verilerin hesabında güvenle saklanır.</p>
        </>
      )}

      {danger && (
        <>
          <p role="alert">
            Hesabın, panon ve tüm ilerleme geçmişin kalıcı olarak silinecek. Bu işlem geri alınamaz.
          </p>
          {hasPasswordIdentity ? (
            <Password label="Mevcut şifre" value={currentPassword} onChange={setCurrentPassword} />
          ) : (
            codeSent && (
              <label>
                E-postana gelen 6 haneli kod
                <input
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                />
              </label>
            )
          )}
          <label className="toggle">
            <input type="checkbox" checked={confirm} onChange={() => allow(!confirm)} />
            Hesabımı silmek istediğimi onaylıyorum.
          </label>
        </>
      )}
    </Drawer>
  )
}
