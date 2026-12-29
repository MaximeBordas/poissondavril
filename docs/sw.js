/* Garde les pages de l'application sur l'appareil, jamais les données des enfants. En ligne, la page vient toujours du site. */
const C='poisson-40d5dd3bfa',L=["./", "app.html", "icone.png", "pages.css?v=40d5dd3bfa", "config.js?v=40d5dd3bfa", "base.js?v=40d5dd3bfa", "app.js?v=40d5dd3bfa", "lib/autotable.js?v=40d5dd3bfa", "lib/icones.js?v=40d5dd3bfa", "lib/jspdf.js?v=40d5dd3bfa", "lib/b700.woff2", "lib/n400.woff2", "lib/n700.woff2", "lib/n800.woff2"];
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(L.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(K=>Promise.all(K.filter(k=>k.startsWith('poisson-')&&k!==C).map(k=>caches.delete(k)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
 if(r.mode==='navigate'){const p=/\/app\.html$/.test(u.pathname)?'app.html':/\/(index\.html)?$/.test(u.pathname)?'./':null;if(!p)return;
  e.respondWith((async()=>{const garde=await(await caches.open(C)).match(p),net=fetch(r);if(!garde)return net;net.catch(()=>{});
   return Promise.race([net.then(x=>x.status<500?x:garde).catch(()=>garde),new Promise(f=>setTimeout(()=>f(garde),5000))])})());return}
 e.respondWith(caches.open(C).then(c=>c.match(r)).then(x=>x||fetch(r)))});
