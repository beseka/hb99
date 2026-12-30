import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'mandala-offline',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        const files = Object.keys(bundle)
          .filter((file) => /\.(css|js|woff2)$/.test(file))
          .map((file) => '/' + file)
        const version = files.filter((f) => f.endsWith('.js') || f.endsWith('.css')).join('-')
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: `
        const name='mandala-shell-'+${JSON.stringify(version)}
        const shell=['/index.html','/mark.svg','/manifest.webmanifest','/ink-840.webp',...${JSON.stringify(files)}]
        self.addEventListener('install',event=>event.waitUntil(caches.open(name).then(c=>c.addAll(shell))))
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
            event.respondWith(fetch(r).catch(()=>caches.open(name).then(c=>c.match('/index.html',{ignoreVary:true}))))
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
