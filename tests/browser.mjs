// Use a separate local-mode app for the demo flows even if .env.local contains live account settings.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const app = new URL('../apps/app/', import.meta.url)
const { createServer } = createRequire(app)('vite')
const server = await createServer({
  root: fileURLToPath(app),
  envFile: false,
  server: { port: 5198, strictPort: false },
})
await server.listen()
try {
  process.env.MANDALA_DEMO_URL = server.resolvedUrls.local[0]
  await import('./flows.mjs')
  await import('./public.mjs')
} finally {
  await server.close()
}
