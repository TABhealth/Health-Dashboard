import { createHash } from 'node:crypto'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Only immutable build resources and the public application shell are available offline.
function strengthOffline(): Plugin {
  return {
    name: 'strength-offline-shell',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const paths = Object.keys(bundle)
        .filter((p) => /^assets\/[\w.-]+\.(js|css|woff2?)$/.test(p))
        .map((p) => '/' + p)
      const version = createHash('sha256').update(JSON.stringify(paths)).digest('hex')
      if (!paths.some((p) => p.endsWith('.js')))
        this.error('Offline build requires a JavaScript entry')
      this.emitFile({
        type: 'asset',
        fileName: 'strength-worker.js',
        source: `
const cacheName='health-strength-shell-'+${JSON.stringify(version)}
const paths=${JSON.stringify(paths)}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll(['/index.html',...paths])
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('health-strength-shell-')&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==self.location.origin)return
 if(req.mode==='navigate'&&u.pathname==='/krafttraining'){
 event.respondWith(fetch(req).catch(async()=>await (await caches.open(cacheName)).match('/index.html')||Response.error()))
 }else if(!u.search&&paths.includes(u.pathname))event.respondWith((async()=>await (await caches.open(cacheName)).match(u.pathname)||fetch(req))())
})
`,
      })
    },
  }
}
export default defineConfig({ plugins: [react(), tailwindcss(), strengthOffline()] })
