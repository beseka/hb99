import { defineConfig } from 'vite'
import { origin } from '@mandala/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'mandala-offline',
      apply: 'build',
      enforce: 'post',
      configResolved({ env }) {
        origin(env.VITE_WEB_URL, true, 'web')
        const key = env.VITE_SUPABASE_ANON_KEY?.trim()
        if (!env.VITE_SUPABASE_URL || !key)
          throw new Error('Üretim için VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY gerekli.')
        if (!env.VITE_SUPABASE_URL.startsWith('https://')) throw new Error('Supabase HTTPS adresi gerekli.')
        origin(env.VITE_SUPABASE_URL, true, 'app')
        if (!key.startsWith('sb_publishable_')) {
          let role
          try {
            role = JSON.parse(atob(key.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))).role
          } catch {
            /* Only client keys can be bundled. */
          }
          if (role !== 'anon') throw new Error('Supabase istemci anahtarı geçersiz.')
        }
      },
      generateBundle(_, bundle) {
        const files = Object.keys(bundle)
          .filter(
            (file) =>
              /\.(css|js|woff2)$/.test(file) && !/inter-(cyrillic|greek|vietnamese)/.test(file),
          )
          .map((file) => '/' + file)
        const version = files.filter((f) => f.endsWith('.js') || f.endsWith('.css')).join('-')
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: `
        const name='mandala-shell-'+${JSON.stringify(version)}
        const shell=['/index.html','/mark.svg','/manifest.webmanifest','/ink-840.webp','/deniz.jpg',...${JSON.stringify(files)}]
        self.addEventListener('install',event=>{
          self.skipWaiting()
          event.waitUntil(caches.open(name).then(c=>c.addAll(shell)))
        })
        self.addEventListener('activate', event => event.waitUntil((async () => {
          const keys = await caches.keys()
          await Promise.all(keys.filter(k => k.startsWith('mandala-shell-') && k !== name).map(k => caches.delete(k)))
          await self.clients.claim()
        })()))
        self.addEventListener('fetch',event=>{
          const r=event.request
          const u=new URL(r.url)
          if(r.method!=='GET'||u.origin!==location.origin)return
          if(r.mode==='navigate'){
            event.respondWith(fetch(r).catch(async()=>{
              const c=await caches.open(name)
              return (await c.match('/index.html',{ignoreVary:true}))||Response.error()
            }))
          }else if(shell.includes(u.pathname)&&!u.search){
            event.respondWith(caches.open(name).then(async c=>(await c.match(u.pathname,{ignoreVary:true}))||fetch(r)))
          }
        })
      `,
        })
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@supabase/')) return 'supabase'
        },
      },
    },
  },
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  preview: { host: '127.0.0.1', port: 5174, strictPort: true },
})
