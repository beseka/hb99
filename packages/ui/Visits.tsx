import { useEffect, useState } from 'react'
import './visits.css'

const cookie = 'mandala-analytics'
const changed = 'mandala-analytics-change'
const visitorId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/

function preference() {
  try {
    return document.cookie
      .split('; ')
      .find((entry) => entry.startsWith(cookie + '='))
      ?.slice(cookie.length + 1)
  } catch {
    return undefined
  }
}

export function visitConsent() {
  const value = preference()
  if (value === 'off') return 'denied'
  return value && visitorId.test(value) ? 'allowed' : 'unknown'
}

function cookieScope(domain?: string) {
  const host = location.hostname
  // Only share across known first-party hosts or an explicitly configured parent.
  const parent =
    domain?.trim().replace(/^\./, '').toLowerCase() ||
    (['mandalaup.com', 'www.mandalaup.com', 'app.mandalaup.com'].includes(host) ? 'mandalaup.com' : '')
  if (!parent || (host !== parent && !host.endsWith('.' + parent))) return ''
  return '; Domain=' + parent
}

export function useVisit(page: string | undefined, send: (visitor: string, page: string) => void) {
  useEffect(() => {
    if (!page) return
    function record() {
      const visitor = preference()
      if (visitor && visitorId.test(visitor)) send(visitor, page!)
    }
    record()
    window.addEventListener(changed, record)
    return () => window.removeEventListener(changed, record)
  }, [page, send])
}

export function Visits({
  page,
  url,
  apiKey,
  domain,
  privacy = '/gizlilik/',
}: {
  page?: 'landing'
  url?: string
  apiKey?: string
  domain?: string
  privacy?: string
}) {
  const [open, show] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const edit = () => {
      show(true)
      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.visit-choice button')?.focus())
    }
    if (visitConsent() === 'unknown') show(true)
    window.addEventListener('mandala-analytics-edit', edit)
    return () => window.removeEventListener('mandala-analytics-edit', edit)
  }, [])
  const [send] = useState(() => (visitor: string, name: string) => {
    if (!url || !apiKey) return
    void fetch(url.replace(/\/$/, '') + '/rest/v1/rpc/record_visit', {
      method: 'POST',
      keepalive: true,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { apikey: apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_visitor: visitor, p_page: name }),
    }).catch(() => {})
  })
  useVisit(page, send)

  function choose(allow: boolean) {
    setFailed(false)
    if (visitConsent() === (allow ? 'allowed' : 'denied')) {
      show(false)
      return
    }
    try {
      const value = allow ? crypto.randomUUID() : 'off'
      const secure = location.protocol === 'https:' ? '; Secure' : ''
      const scope = cookieScope(domain)
      if (scope) document.cookie = cookie + '=; Path=/; Max-Age=0; SameSite=Lax' + secure
      document.cookie = cookie + '=' + value + '; Path=/; Max-Age=7776000; SameSite=Lax' + scope + secure
      if (preference() !== value) {
        setFailed(true)
        return
      }
      window.dispatchEvent(new Event(changed))
      show(false)
    } catch {
      setFailed(true)
    }
  }
  return (
    <>
      {page && (
        <button type="button" onClick={() => show(true)}>
          Analiz tercihi
        </button>
      )}
      {open && (
        <div role="region" aria-label="Analiz tercihi" className="visit-choice">
          <strong>Ziyaret ölçümüne izin verir misin?</strong>
          <p>
            Sayfa ziyaretlerini ve kayıtları eşleştirmek için 90 günlük bir tarayıcı çerezi kullanıyoruz.{' '}
            <a href={privacy}>Gizlilik</a>
          </p>
          {failed && <p role="alert">Tercih kaydedilemedi. Tarayıcının çerez ayarlarını kontrol et.</p>}
          <div>
            {failed && (
              <button type="button" onClick={() => show(false)}>
                Kapat
              </button>
            )}
            <button type="button" onClick={() => choose(false)}>
              Reddet
            </button>
            <button type="button" onClick={() => choose(true)}>
              İzin ver
            </button>
          </div>
        </div>
      )}
    </>
  )
}
