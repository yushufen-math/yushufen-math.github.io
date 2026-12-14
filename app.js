(()=>{
 const $=s=>document.querySelector(s),msg=$('#packStatus'),btn=$('#installApp')
 let promptEvent,reg,ok=false
 function show(t){if(msg)msg.textContent=t}
 function status(){show((navigator.onLine?'連線中':'目前離線')+' · '+(ok?'16 單元已備妥，可離線使用':'教材尚未備妥，請連網後重試'))}
 function check(){
 const sw=navigator.serviceWorker.controller
 if(!sw)return
 const pipe=new MessageChannel()
 pipe.port1.onmessage=e=>{ok=e.data;status();pipe.port1.close()}
 sw.postMessage('check',[pipe.port2])
 }
 if(location.protocol==='file:'){show('本機檔案版 · 安裝請使用 HTTPS 網址');return}
 if(!isSecureContext||!('serviceWorker' in navigator)){show('請用支援離線功能的瀏覽器開啟 HTTPS 網址');return}
 const url=new URL('sw.js',document.currentScript.src)
 if(btn){
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;btn.hidden=false})
 btn.onclick=async()=>{btn.hidden=true;await promptEvent.prompt();promptEvent=null}
 addEventListener('appinstalled',()=>btn.hidden=true)
 navigator.serviceWorker.addEventListener('controllerchange',check)
 addEventListener('offline',()=>{status();check()})
 addEventListener('online',()=>{check();if(!reg)location.reload()})
 addEventListener('pageshow',check)
 $('#retryPack').onclick=async()=>{
 if(!navigator.onLine){status();return}
 show('正在檢查教材…')
 try{
 if(!reg||!navigator.serviceWorker.controller){location.reload();return}
 await reg.update()
 if(!ok){
 const list=await (await fetch(new URL('assets.json',url))).json()
 for(const f of list)if(!(await fetch(new URL(f,url))).ok)throw Error()
 }
 check()
 }catch{show('無法完成檢查，請確認網路與可用空間。')}
 }
 }
 navigator.serviceWorker.register(url,{updateViaCache:'none'}).then(r=>{
 reg=r
 function watch(){
 const w=r.installing
 if(!w)return
 show('正在準備離線教材…')
 w.addEventListener('statechange',()=>{
 if(w.state==='redundant')show('教材更新未完成，請連網重試。')
 if(w.state==='activated')check()
 })
 }
 r.addEventListener('updatefound',watch);watch();check()
 }).catch(()=>show('無法準備離線教材，請確認網路與瀏覽器設定。'))
})()
