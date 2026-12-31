export const brandName = 'Mandala Up'
export const domain = 'mandalaup.com'
export const productionOrigins = { web: 'https://' + domain, app: 'https://app.' + domain } as const

export const dashboardPaths = ['/', '/pano', '/bugun', '/analizler'] as const
export const setupPath = '/kurulum'
export const accountPaths = [
  '/giris',
  '/kayit',
  '/eposta-dogrula',
  '/hesap-hazir',
  '/sifremi-unuttum',
  '/sifre-baglantisi',
  '/sifre-sifirla',
  '/sifre-yenilendi',
  '/baglanti-suresi-doldu',
] as const

export function origin(value: string | undefined, production: boolean, site: 'web' | 'app') {
  const defaults = production
    ? productionOrigins
    : { web: 'http://127.0.0.1:4321', app: 'http://127.0.0.1:5174' }
  const local = site === 'web' ? 'http://127.0.0.1:4321' : 'http://127.0.0.1:5174'
  // A developer's .env.local must not override the published domain.
  const url = new URL(!value || (production && value === local) ? defaults[site] : value)
  if (
    url.username ||
    url.password ||
    (production && (url.protocol !== 'https:' || /^(localhost|127\.|0\.|\[::1\])/.test(url.hostname)))
  )
    throw new Error('Yayında geçerli bir HTTPS site adresi gerekli.')
  if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash)
    throw new Error('Geçerli bir HTTP(S) site adresi girin.')
  return url.origin
}
