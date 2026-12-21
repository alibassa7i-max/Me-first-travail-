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
async function refresh(){
 if(!token){if(!$('auth').open)$('auth').showModal();$('state').textContent='Clé requise'}
 else if(!document.hidden)try{
 const blob=await api('frame')
 if(blob){
 sessionStorage.sora=token
 const old=image.src;image.src=URL.createObjectURL(blob)
 if(old)URL.revokeObjectURL(old)
 $('state').textContent='● En direct · 1280 × 720'
 }else $('state').textContent='Ouverture du bureau…'
 }catch(e){$('state').textContent=token?'Tunnel SSH déconnecté':'Clé incorrecte'}
 setTimeout(refresh,token?195:450)
}
refresh()
function direct(cmd,data){return api(cmd,data).catch(e=>log(e.message))}
image.onclick=e=>{
 if(!image.naturalWidth)return
 const r=image.getBoundingClientRect(),scale=Math.min(r.width/1280,r.height/720)
 const x=Math.floor((e.clientX-r.left-r.width/2)/scale+640),y=Math.floor((e.clientY-r.top-r.height/2)/scale+360)
 if(x>=0&&x<1280&&y>=0&&y<720)direct('click',{x,y})
}
$('full').onclick=()=>image.requestFullscreen().catch(()=>log('Utilise le zoom du navigateur.'))
$('up').onclick=()=>direct('wheel',{y:-1})
$('down').onclick=()=>direct('wheel',{y:1})
document.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>direct('key',{key:b.dataset.key}))
$('type').onclick=async()=>{if(await direct('type',{text:$('typing').value}))$('typing').value=''}
$('stop').onclick=()=>direct('stop').then(s=>s&&log(s))
const modes=['run','plan','chat']
for(const mode of modes)$(mode).onclick=async()=>{
 const text=$('cmd').value.trim()
 if(!text)return log('Écris une demande.')
 const busy=b=>[...modes,'cmd'].forEach(id=>$(id).disabled=b)
 busy(true);log(mode==='run'?'En cours…':'Réflexion locale…')
 try{
 const result=await api(mode,{text})
 if(mode==='plan'){$('cmd').value=result;log('Plan prêt. Vérifie les actions, puis clique sur Exécuter.')}else log(result)
 }catch(e){log(e.message)}finally{busy(false)}
}
