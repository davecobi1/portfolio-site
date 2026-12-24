/* Launchpad offline support. The app and its fonts are kept on the device; your data never passes through here. */
const V='lp-6a4b10914fbc',SHELL=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','favicon-64.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('lp-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  // sign-in and your database always go straight to Firebase, never to a cache
  if(/googleapis\.com$|firebaseio\.com$|firebasedatabase\.app$/.test(u.hostname)&&!/^fonts\./.test(u.hostname))return;
  if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(r);const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}).catch(()=>hit);return hit||net}));return}
  if(u.origin!==location.origin)return;
  // the app itself: the newest copy when online, the saved copy when offline
  e.respondWith((async()=>{const c=await caches.open(V);try{const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),4000);const res=await fetch(r,{signal:ctl.signal});clearTimeout(t);if(res.ok)c.put(r.mode==='navigate'?'index.html':r,res.clone());return res}
    catch(err){return (await c.match(r.mode==='navigate'?'index.html':r))||(await c.match('index.html'))||Response.error()}})())});
