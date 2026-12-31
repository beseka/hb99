import { Component, Suspense, lazy, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { brandName, accountPaths, dashboardPaths, origin, setupPath } from '@mandala/config'
import { Visits } from '@mandala/ui/Visits'
import { measure } from './lib/visits'
import { AuthProvider } from './auth/AuthContext'
import '@mandala/ui/base.css'
import './style.css'
import './pages.css'
import './responsive.css'
import '@mandala/ui/brand.css'
import './public.css'
import './refinements.css'

const App = lazy(() => import('./App'))
const Account = lazy(() => import('./Account').then((m) => ({ default: m.Account })))

function initialTheme() {
  try {
    const param = new URLSearchParams(location.search).get('tema')
    if (param && ['ink', 'fuji', 'forest', 'sakura', 'night', 'mono'].includes(param)) return param
    return localStorage.getItem('mandala-auth-theme') || 'ink'
  } catch {
    return 'ink'
  }
}

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="app not-found" data-theme={initialTheme()} role="alert">
        <img src="/mark.svg" alt={brandName} height={48} width={48} />
        <h1>Bir sorun oluştu</h1>
        <p>Sayfa beklenmedik bir hatayla karşılaştı. Yenileyerek kaldığın yerden devam edebilirsin.</p>
        <button className="primary" onClick={() => location.reload()}>
          Sayfayı yenile
        </button>
      </main>
    )
  }
}

// Keep bookmarks from the single-origin version on this origin and retain localStorage.
const rawPath =
  location.pathname
    .replace(/^\/app(?=\/|$)/, '')
    .replace(/\/{2,}/g, '/')
    .replace(/\/+$/, '') || '/'
const path = rawPath === '/login' ? '/giris' : rawPath
if (path !== location.pathname) history.replaceState(null, '', path + location.search + location.hash)
const route = accountPaths.includes(path as (typeof accountPaths)[number])
  ? (path as (typeof accountPaths)[number])
  : null
const Admin = lazy(() => import('./admin/Admin'))
const admin = path === '/admin'
const adminLogin = route === '/giris' && new URLSearchParams(location.search).get('yonetim') === '1'
const isDashboard = [...dashboardPaths, setupPath].some((p) => p === path)
const theme = initialTheme()
if (!admin && !route && !isDashboard) document.title = 'Sayfa bulunamadı · ' + brandName

const fallback = (
  <div className="app session-start" data-theme={theme} role="status">
    <img src="/mark.svg" alt={brandName} width={44} height={44} />
    Yükleniyor…
  </div>
)

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <AuthProvider>
      <Suspense fallback={fallback}>
        {admin ? (
          <Admin />
        ) : route ? (
          <Account route={route} />
        ) : isDashboard ? (
          <App />
        ) : (
          <main className="app not-found" data-theme={theme}>
            <img src="/mark.svg" alt={brandName} height={48} width={48} />
            <h1>404 · Sayfa bulunamadı</h1>
            <p>Bu bağlantı değişmiş olabilir.</p>
            <a className="primary" href="/">
              Mandala Up’a dön
            </a>
          </main>
        )}
      </Suspense>
      {measure && !admin && !adminLogin && (!route || route === '/giris' || route === '/kayit') && (
        <Visits
          domain={import.meta.env.VITE_ANALYTICS_DOMAIN}
          privacy={origin(import.meta.env.VITE_WEB_URL, import.meta.env.PROD, 'web') + '/gizlilik/'}
        />
      )}
    </AuthProvider>
  </ErrorBoundary>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () =>
    navigator.serviceWorker.register('/sw.js').catch(() => console.warn('Çevrimdışı görünüm hazırlanamadı.')),
  )
}
