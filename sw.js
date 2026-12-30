const C='still-fasting-pages-v24';const A=['./','./index.html','./manifest.webmanifest','./icon-v2.svg','./icon-180-v2.png','./icon-192-v2.png','./icon-512-v2.png','./icon-180.png','./icon-192.png','./icon-512.png','./anatomy-xray.jpg'];self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(A.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('still-fasting-pages-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Prefer the network, but open the saved copy if a full response has not arrived within WAIT.
const WAIT=2000;
const saved=r=>caches.open(C).then(c=>c.match(r).then(m=>m||(r.mode==='navigate'?c.match('./index.html'):undefined))).catch(()=>undefined);
async function respond(request){
 // Read a clone to the end: on a weak signal the headers can arrive and the body still stall.
 const stop=new AbortController();
 const network=fetch(request,{signal:stop.signal,...(request.mode==='navigate'?{cache:'no-store'}:{})}).then(async r=>{await r.clone().arrayBuffer();return r});
 let timer;const slow=new Promise(done=>{timer=setTimeout(done,WAIT)});
 const fresh=await Promise.race([network.catch(()=>undefined),slow]);clearTimeout(timer);
 if(fresh)return fresh;
 const copy=await saved(request);
 // With nothing saved, keep waiting for the network. Otherwise drop the stuck request so it does not hold a connection.
 if(!copy)return network;
 stop.abort();return copy;
}
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(respond(e.request))});
