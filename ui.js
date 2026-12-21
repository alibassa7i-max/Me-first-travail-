const $=s=>document.getElementById(s),image=$('desktop')
let token=location.hash.slice(1)||sessionStorage.sora||''
history.replaceState(null,'','/')
function log(s){$('log').textContent=s}
async function api(cmd,data={}){
 const r=await fetch(cmd==='frame'?'/frame':'/api',{method:cmd==='frame'?'GET':'POST',headers:{Authorization:'Bearer '+token},body:cmd==='frame'?undefined:JSON.stringify({cmd,...data})})
 if(r.status===401){token='';sessionStorage.removeItem('sora');if(!$('auth').open)$('auth').showModal()}
 if(!r.ok)throw Error(await r.text())
 return cmd==='frame'?(r.status===204?null:r.blob()):r.text()
}
$('auth').querySelector('form').onsubmit=e=>{e.preventDefault();token=$('password').value.trim();$('password').value='';$('auth').close()}
let mode='live',stream
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function refresh(){
 while(true){
 if(!token||document.hidden){
 if(!token&&!$('auth').open)$('auth').showModal()
 await pause(400);continue
 }
 const controller=stream=new AbortController()
 try{
 const r=await fetch('/'+mode,{headers:{Authorization:'Bearer '+token},signal:controller.signal})
 if(r.status===401){token='';sessionStorage.removeItem('sora');$('state').textContent='Clé incorrecte';continue}
 if(!r.ok)throw Error()
 const reader=r.body.getReader()
 sessionStorage.sora=token
 let buf=new Uint8Array(0)
 while(!controller.signal.aborted){
 const {done,value}=await reader.read()
 if(done)break
 const next=new Uint8Array(buf.length+value.length);next.set(buf);next.set(value,buf.length);buf=next
 let latest
 while(buf.length>=4){
 const n=new DataView(buf.buffer,buf.byteOffset,4).getUint32(0)
 if(n>8000000)throw Error()
 if(buf.length<n+4)break
 latest=buf.subarray(4,n+4);buf=buf.subarray(n+4)
 }
 if(latest){
 const old=image.src;image.src=URL.createObjectURL(new Blob([latest],{type:'image/jpeg'}))
 if(old)URL.revokeObjectURL(old)
 $('state').textContent='● '+(mode==='live'?'Full HD':'Éco')+' · 1080p'
 }
 }
 }catch{if(!controller.signal.aborted)$('state').textContent='Reconnexion…'}
 finally{controller.abort()}
 await pause(350)
 }
}
document.addEventListener('visibilitychange',()=>stream?.abort())
$('quality').onclick=()=>{mode=mode==='live'?'eco':'live';$('quality').textContent=mode==='live'?'HD':'Éco';stream?.abort()}
$('zoom').onclick=()=>{$('zoom').textContent=$('zoomed').classList.toggle('large')?'Ajuster':'Zoom 1:1'}
refresh()
function direct(cmd,data){return api(cmd,data).catch(e=>log(e.message))}
function point(e,cmd){
 if(!image.complete&&!image.naturalWidth&&!image.src)return
 const r=image.getBoundingClientRect(),scale=Math.min(r.width/1920,r.height/1080)
 const x=Math.floor((e.clientX-r.left-r.width/2)/scale+960),y=Math.floor((e.clientY-r.top-r.height/2)/scale+540)
 if(x>=0&&x<1920&&y>=0&&y<1080){
 if(cmd==='click')log('Clic en cours…')
 direct(cmd,{x,y}).then(s=>{if(s&&cmd==='click')log('Clic envoyé au bureau.')})
 }
}
let moving=false
image.onclick=e=>point(e,'click')
image.onpointermove=e=>{
 if(e.pointerType!=='mouse'||moving||$('auto').disabled)return
 moving=true;point(e,'move');setTimeout(()=>moving=false,85)
}
$('full').onclick=()=>$('zoomed').requestFullscreen().catch(()=>log('Utilise le zoom du navigateur.'))
$('up').onclick=()=>direct('wheel',{y:-1})
$('down').onclick=()=>direct('wheel',{y:1})
document.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>direct('key',{key:b.dataset.key}))
$('type').onclick=async()=>{if(await direct('type',{text:$('typing').value}))$('typing').value=''}
$('stop').onclick=()=>direct('stop').then(s=>s&&log(s))
const modes=['test','auto','run','plan','chat']
for(const mode of modes)$(mode).onclick=async()=>{
 const text=$('cmd').value.trim()
 if(!text&&mode!=='test')return log('Écris une demande.')
 const busy=b=>[...modes,'cmd'].forEach(id=>$(id).disabled=b)
 busy(true);$('log').scrollIntoView({block:'nearest'});log(mode==='test'?'Test du pointeur et du navigateur…':mode==='run'?'En cours…':'Réflexion locale…')
 const timer=setInterval(async()=>{
 if(!['run','auto'].includes(mode))return
 try{const r=await fetch('/status',{headers:{Authorization:'Bearer '+token}});const msg=await r.text();if(msg&&$('auto').disabled)log(msg)}catch{}
 },550)
 try{
 const result=await api(mode,{text})
 if(mode==='plan'){$('cmd').value=result;log('Plan prêt. Vérifie les actions, puis clique sur Exécuter.')}else log(result)
 }catch(e){log('Arrêt · '+e.message);$('log').scrollIntoView({block:'nearest'})}finally{clearInterval(timer);busy(false)}
}
