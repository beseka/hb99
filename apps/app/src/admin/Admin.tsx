import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react'
import { brandName, origin } from '@mandala/config'
import { Brand } from '@mandala/ui'
import { useAuth } from '../auth/AuthContext'
import { Dashboard } from './Dashboard'
import { checkAdminAccess, type Access } from './access'
import './admin.css'

const webUrl = origin(import.meta.env.VITE_WEB_URL, import.meta.env.PROD, 'web')

function Gate({
  title,
  alert = false,
  children,
}: {
  title: string
  alert?: boolean
  children?: ReactNode
}) {
  const [theme] = useState(() => {
    try {
      return localStorage.getItem('mandala-auth-theme') || 'ink'
    } catch {
      return 'ink'
    }
  })
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) return
    meta.content = theme === 'mono' ? '#000000' : theme === 'night' ? '#10151c' : '#fffefa'
  }, [theme])
  const punctuate = !title.endsWith('?') && !title.endsWith('…') && !title.endsWith('.')
  return (
    <main className="app account-page adm-gate" data-theme={theme}>
      <div className="account-left">
        <Brand href={webUrl} />
        <div className="auth-content">
          <span className="mail-glyph">{alert ? <ShieldAlert /> : <ShieldCheck />}</span>
          <span className="eyebrow adm-gate-kicker">Yönetici erişimi</span>
          <h1>
            {title}
            {punctuate && <span>.</span>}
          </h1>
          {children}
        </div>
        <div className="auth-links">
          <a href={webUrl}>
            <ArrowLeft />
            Ana sayfa
          </a>
          <a href="/">
            Uygulamaya dön <ArrowRight />
          </a>
        </div>
      </div>
      <div className="auth-art" aria-hidden="true" />
    </main>
  )
}

export default function Admin() {
  const { loading, user, hasBackend } = useAuth()
  useEffect(() => {
    document.title = 'Yönetim · ' + brandName
  }, [])
  if (!hasBackend)
    return (
      <Gate title="Bağlantı kurulmadı" alert>
        <p>Yönetim paneli için Supabase yapılandırması gerekiyor.</p>
        <div className="adm-gate-actions">
          <a className="public-cta" href="/">
            Uygulamaya dön <ArrowRight />
          </a>
        </div>
      </Gate>
    )
  if (loading) return <Gate title="Oturum kontrol ediliyor…" />
  if (!user)
    return (
      <Gate title="Yönetim paneli">
        <p>Devam etmek için yönetici hesabınla giriş yap.</p>
        <div className="adm-gate-actions">
          <a className="public-cta" href="/giris?yonetim=1">
            Giriş yap <ArrowRight />
          </a>
          <a className="secondary" href="/">
            Uygulamaya dön
          </a>
        </div>
      </Gate>
    )
  return <Authorized key={user.id} />
}

function Authorized() {
  const { signOut } = useAuth()
  const [state, set] = useState<Access>({ access: 'loading' })
  const [attempt, retry] = useState(0)
  const [logoutError, fail] = useState(false)
  function reload() {
    set({ access: 'loading' })
    retry((n) => n + 1)
  }
  useEffect(() => {
    let active = true
    let inFlight = false
    async function refresh() {
      if (inFlight || document.hidden || !navigator.onLine) return
      inFlight = true
      const result = await checkAdminAccess()
      inFlight = false
      if (!active || document.hidden || !navigator.onLine) return
      set(result)
    }
    if (!navigator.onLine) set({ access: 'error' })
    else void refresh()
    const poll = window.setInterval(() => void refresh(), 60000)
    const hide = () => {
      set({ access: navigator.onLine ? 'loading' : 'error' })
    }
    function visibility() {
      if (document.hidden) set((previous) => (previous.access === 'ok' ? { access: 'loading' } : previous))
      else void refresh()
    }
    window.addEventListener('offline', hide)
    window.addEventListener('online', reload)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', refresh)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      active = false
      window.clearInterval(poll)
      window.removeEventListener('offline', hide)
      window.removeEventListener('online', reload)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', refresh)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [attempt])

  async function logout() {
    set({ access: 'loading' })
    try {
      if (!(await signOut())) return
    } catch {
      /* Offer another attempt. */
    }
    fail(true)
    set({ access: 'error' })
  }
  const leave = (
    <button type="button" onClick={logout}>
      <LogOut /> Çıkış yap
    </button>
  )
  const gateLeave = (
    <button type="button" className="secondary" onClick={logout}>
      <LogOut /> Çıkış yap
    </button>
  )
  if (state.access === 'ok') return <Dashboard lock={reload} leave={leave} />
  if (state.access === 'loading') return <Gate title="Yetki kontrol ediliyor…" />
  if (state.access === 'error')
    return (
      <Gate title="İşlem tamamlanamadı" alert>
        <p className="danger" role="alert">
          {logoutError ? 'Oturum kapatılamadı.' : 'Yönetim servisine ulaşılamadı.'} Bağlantını kontrol et.
        </p>
        <div className="adm-gate-actions">
          <button type="button" className="public-cta" onClick={reload}>
            Tekrar dene <ArrowRight />
          </button>
          {gateLeave}
        </div>
      </Gate>
    )
  if (state.access === 'outdated')
    return (
      <Gate title="Güncelleme gerekiyor" alert>
        <p>Yönetici giriş ayarları henüz güncellenmedi. Güncelleme tamamlandığında tekrar dene.</p>
        <div className="adm-gate-actions">
          <button type="button" className="public-cta" onClick={reload}>
            Yenile <ArrowRight />
          </button>
          {gateLeave}
        </div>
      </Gate>
    )
  if (state.access === 'signin')
    return (
      <Gate title="Yeniden giriş gerekiyor">
        <p>Oturumu kapatıp şifrenle veya Google ile giriş yap.</p>
        <div className="adm-gate-actions">
          <button type="button" className="public-cta" onClick={logout}>
            <LogOut /> Çıkış yap
          </button>
        </div>
      </Gate>
    )
  return (
    <Gate title="Erişim izni yok" alert>
      <p>Bu hesap için yönetici erişimi doğrulanamadı.</p>
      <div className="adm-gate-actions">
        <a className="public-cta" href="/">
          Uygulamaya dön <ArrowRight />
        </a>
        {gateLeave}
      </div>
    </Gate>
  )
}
