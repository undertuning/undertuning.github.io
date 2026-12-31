import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Escribe dist/sw.js con la lista real de archivos: el juego abre sin conexión tras la primera visita. */
function serviceWorker(): Plugin {
  return {
    name: 'undertuning-sw', apply: 'build',
    closeBundle() {
      const raiz = 'dist', lista: string[] = [];
      const anda = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) anda(p); else lista.push('./' + relative(raiz, p).replaceAll('\\', '/')); } };
      anda(raiz); const archivos = lista.filter((f) => f !== './sw.js').sort(), v = createHash('sha256'); for (const f of archivos) v.update(f).update(readFileSync(join(raiz, f)));
      writeFileSync(join(raiz, 'sw.js'), `const V='undertuning-${v.digest('hex').slice(0, 12)}',A=${JSON.stringify(['./', ...archivos])};
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(A)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('undertuning-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
if(r.mode==='navigate'){e.respondWith(fetch(r).catch(()=>caches.match('./index.html')));return;}
e.respondWith(caches.match(r,{ignoreSearch:true,ignoreVary:true}).then(c=>c||fetch(r)));});
`);
    },
  };
}

// base './' => todas las rutas quedan relativas y el build funciona en
// https://usuario.github.io/cualquier-repo/ sin configurar nada.
export default defineConfig({
  base: './',
  plugins: [serviceWorker()],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 120000 },
});
