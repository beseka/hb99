import { origin } from '@mandala/config'

export function GET() {
  const web = origin(import.meta.env.PUBLIC_WEB_URL, import.meta.env.PROD, 'web')
  const urls = ['/', '/gizlilik/', '/kullanim/']
    .map((path) => `<url><loc>${web}${path}</loc></url>`)
    .join('')
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  )
}
