const files=["paper.js","angle-trisection-origami/index.html", "angle-trisection-origami/simulator.html", "angle-trisection-origami/worksheet.html", "app.js", "conic-origami/index.html", "conic-origami/simulator.html", "conic-origami/worksheet.html", "doubling-cube-origami/index.html", "doubling-cube-origami/simulator.html", "doubling-cube-origami/worksheet.html", "dragon-curve-origami/index.html", "dragon-curve-origami/simulator.html", "dragon-curve-origami/worksheet.html", "equilateral-triangle-origami/index.html", "fold-180.png", "fold-192.png", "fold-512.png", "fold-and-cut-star-origami/index.html", "fold-and-cut-star-origami/simulator.html", "fold-and-cut-star-origami/worksheet.html", "hexaflexagon-origami/index.html", "hexaflexagon-origami/simulator.html", "hexaflexagon-origami/worksheet.html", "index.html", "kelvin-cell-origami/index.html", "kelvin-cell-origami/simulator.html", "kelvin-cell-origami/worksheet.html", "manifest.webmanifest", "materials.csv", "miura-ori-origami/index.html", "miura-ori-origami/simulator.html", "miura-ori-origami/worksheet.html", "pentagon-knot-origami/index.html", "pentagon-knot-origami/simulator.html", "pentagon-knot-origami/worksheet.html", "platonic-solids-1-origami/index.html", "platonic-solids-1-origami/simulator.html", "platonic-solids-1-origami/worksheet.html", "platonic-solids-2-origami/index.html", "platonic-solids-2-origami/simulator.html", "platonic-solids-2-origami/worksheet.html", "platonic-solids-3-origami/index.html", "platonic-solids-3-origami/simulator.html", "platonic-solids-3-origami/worksheet.html", "pythagorean-origami/index.html", "pythagorean-origami/simulator.html", "pythagorean-origami/worksheet.html", "silver-golden-ratio-origami/index.html", "silver-golden-ratio-origami/simulator.html", "silver-golden-ratio-origami/worksheet.html", "square-trisection-origami/index.html", "student.html", "teacher.html", "print.html", "assets.json"]
const base=self.registration.scope
const prefix='fold-math:'+base+':'
const cacheName=prefix+'v14-clear-paper'
const keys=new Set(files.map(f=>new URL(f,base).href))
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(cacheName)
 await c.addAll([...keys].map(u=>new Request(u,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim()
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName)await caches.delete(k)
})()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||!u.href.startsWith(base))return
 u.search=''
 u.hash=''
 if(u.pathname.endsWith('/'))u.pathname+='index.html'
 if(!keys.has(u.href))return
 e.respondWith((async()=>{
 const c=await caches.open(cacheName),r=await c.match(u.href)
 if(r)return r
 const res=await fetch(u.href)
 if(res.ok)await c.put(u.href,res.clone())
 return res
 })())
})
self.addEventListener('message',e=>{
 if(e.data==='check')e.waitUntil((async()=>{
 const c=await caches.open(cacheName)
 const have=new Set((await c.keys()).map(k=>k.url))
 e.ports[0].postMessage([...keys].every(k=>have.has(k)))
 })())
})
