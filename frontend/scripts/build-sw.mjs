import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const assets = await readdir('dist/assets')
const files=['/','/index.html',...assets.map(x=>'/assets/'+x)]
const version=createHash('sha256').update(await readFile('dist/index.html')).digest('hex').slice(0,12)
await writeFile('dist/sw.js', `
const CACHE='livestock-shell-${version}';
const FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('livestock-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api'))return;
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).catch(()=>caches.match('/index.html')));
  } else if(FILES.includes(u.pathname)){
    e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
  }
});
`)
console.log('Offline app shell generated.')
