import { origin } from '@mandala/config'
export function GET() {
  const web = origin(import.meta.env.PUBLIC_WEB_URL, import.meta.env.PROD, 'web')
  return new Response('User-agent: *\nAllow: /\nSitemap: ' + web + '/sitemap.xml\n')
}
