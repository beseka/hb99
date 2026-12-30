import { createRoot } from 'react-dom/client'
import App from './App'
import { Account, accountPages } from './Account'
import { AuthProvider } from './auth/AuthContext'
import '@mandala/ui/base.css'
import './style.css'
import './pages.css'
import './responsive.css'
import '@mandala/ui/brand.css'
import './public.css'

// Keep bookmarks from the single-origin version on this origin and retain localStorage.
const path =
  location.pathname
    .replace(/^\/app(?=\/|$)/, '')
    .replace(/\/{2,}/g, '/')
    .replace(/\/+$/, '') || '/'
if (path !== location.pathname) history.replaceState(null, '', path + location.search + location.hash)
const route = Object.hasOwn(accountPages, path) ? (path as keyof typeof accountPages) : null
createRoot(document.getElementById('root')!).render(
  <AuthProvider>{route ? <Account route={route} /> : <App />}</AuthProvider>,
)
