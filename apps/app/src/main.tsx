import { createRoot } from 'react-dom/client'
import { dashboardPaths, setupPath } from '@mandala/config'
import App from './App'
import { Account, accountPages } from './Account'
import { AuthProvider } from './auth/AuthContext'
import '@mandala/ui/base.css'
import './style.css'
import './pages.css'
import './responsive.css'
import '@mandala/ui/brand.css'
import './public.css'
import './refinements.css'

// Keep bookmarks from the single-origin version on this origin and retain localStorage.
const rawPath =
  location.pathname
    .replace(/^\/app(?=\/|$)/, '')
    .replace(/\/{2,}/g, '/')
    .replace(/\/+$/, '') || '/'
const path = rawPath === '/login' ? '/giris' : rawPath
if (path !== location.pathname) history.replaceState(null, '', path + location.search + location.hash)
const route = Object.hasOwn(accountPages, path) ? (path as keyof typeof accountPages) : null
createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    {route ? (
      <Account route={route} />
    ) : [...dashboardPaths, setupPath].some((p) => p === path) ? (
      <App />
    ) : (
      <main className="app not-found">
        <img src="/mark.svg" alt="Mandala" height={48} width={48} />
        <h1>404 · Sayfa bulunamadı</h1>
        <p>Bu bağlantı değişmiş olabilir.</p>
        <a className="primary" href="/">
          Mandala’ya dön
        </a>
      </main>
    )}
  </AuthProvider>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () =>
    navigator.serviceWorker.register('/sw.js').catch(() => console.warn('Çevrimdışı görünüm hazırlanamadı.')),
  )
}
