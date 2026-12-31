import { Component, Suspense, lazy, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { accountPaths, dashboardPaths, setupPath } from '@mandala/config'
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
        <img src="/mark.svg" alt="Mandala" height={48} width={48} />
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
const isDashboard = [...dashboardPaths, setupPath].some((p) => p === path)
const theme = initialTheme()
if (!route && !isDashboard) document.title = 'Sayfa bulunamadı · Mandala'

const fallback = (
  <div className="app session-start" data-theme={theme} role="status">
    <img src="/mark.svg" alt="Mandala" width={44} height={44} />
    Yükleniyor…
  </div>
)

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <AuthProvider>
      <Suspense fallback={fallback}>
        {route ? (
          <Account route={route} />
        ) : isDashboard ? (
          <App />
        ) : (
          <main className="app not-found" data-theme={theme}>
            <img src="/mark.svg" alt="Mandala" height={48} width={48} />
            <h1>404 · Sayfa bulunamadı</h1>
            <p>Bu bağlantı değişmiş olabilir.</p>
            <a className="primary" href="/">
              Mandala’ya dön
            </a>
          </main>
        )}
      </Suspense>
    </AuthProvider>
  </ErrorBoundary>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () =>
    navigator.serviceWorker.register('/sw.js').catch(() => console.warn('Çevrimdışı görünüm hazırlanamadı.')),
  )
}
