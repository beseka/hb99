import { useEffect, useState, type ReactNode } from 'react'
import { ArrowRight, LogOut, ShieldCheck } from 'lucide-react'
import { Brand } from '@mandala/ui'
import { useAuth } from '../auth/AuthContext'
import { Dashboard } from './Dashboard'
import { checkAdminAccess, type Access } from './access'
import './admin.css'

function Gate({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="adm adm-gate">
      <section>
        <Brand />
        <div className="adm-badge">
          <ShieldCheck /> Yönetici erişimi
        </div>
        <h1>{title}</h1>
        {children}
      </section>
    </main>
  )
}

export default function Admin() {
  const { loading, user, hasBackend } = useAuth()
  useEffect(() => {
    document.title = 'Yönetim · Mandala'
  }, [])
  if (!hasBackend)
    return (
      <Gate title="Bağlantı kurulmadı">
        <p>Yönetim paneli için Supabase yapılandırması gerekiyor.</p>
      </Gate>
    )
  if (loading) return <Gate title="Oturum kontrol ediliyor…" />
  if (!user)
    return (
      <Gate title="Yönetim paneli">
        <p>Devam etmek için yönetici hesabınla giriş yap.</p>
        <a className="adm-action" href="/giris?yonetim=1">
          Giriş yap <ArrowRight />
        </a>
        <a href="/">Uygulamaya dön</a>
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
  if (state.access === 'ok') return <Dashboard lock={reload} leave={leave} />
  if (state.access === 'loading') return <Gate title="Yetki kontrol ediliyor…" />
  if (state.access === 'error')
    return (
      <Gate title="İşlem tamamlanamadı">
        <p role="alert">
          {logoutError ? 'Oturum kapatılamadı.' : 'Yönetim servisine ulaşılamadı.'} Bağlantını kontrol et.
        </p>
        <button className="adm-action" onClick={reload}>
          Tekrar dene
        </button>
        {leave}
      </Gate>
    )
  if (state.access === 'outdated')
    return (
      <Gate title="Güncelleme gerekiyor">
        <p>Yönetici giriş ayarları henüz güncellenmedi. Güncelleme tamamlandığında tekrar dene.</p>
        <button className="adm-action" onClick={reload}>
          Yenile
        </button>
        {leave}
      </Gate>
    )
  if (state.access === 'signin')
    return (
      <Gate title="Yeniden giriş gerekiyor">
        <p>Oturumu kapatıp şifrenle veya Google ile giriş yap.</p>
        {leave}
      </Gate>
    )
  return (
    <Gate title="Erişim izni yok">
      <p>Bu hesap için yönetici erişimi doğrulanamadı.</p>
      <a className="adm-action" href="/">
        Uygulamaya dön
      </a>
      {leave}
    </Gate>
  )
}
