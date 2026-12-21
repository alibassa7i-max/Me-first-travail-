const el=id=>document.getElementById(id), log=s=>el('log').textContent+=s+'\n'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
function action([op,a,b]){
 const visible=n=>n.getClientRects().length&&getComputedStyle(n).visibility==='visible'
 if(op==='saisie'||op==='valide'){
 const google=/^(www\.)?google\.com$/.test(location.hostname)
 const fields=[...document.querySelectorAll('textarea[name=q],input[name=q],input[type=search],input[role=searchbox],input[name=search],form[role=search] input')].filter(n=>visible(n)&&['text','search','textarea'].includes(n.type)&&!n.disabled&&!n.readOnly&&!/password|cc-|one-time-code/i.test(n.autocomplete))
 if(fields.length!==1)return {error:'Barre de recherche absente ou ambiguë. Vérifie les fenêtres de consentement.'}
 const box=fields[0]
 if(op==='saisie'){
 box.focus()
 Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box),'value').set.call(box,a)
 box.dispatchEvent(new Event('input',{bubbles:true}))
 box.dispatchEvent(new Event('change',{bubbles:true}))
 return 'Texte saisi dans la barre de recherche.'
 }
 if(!google||!box.value.trim())return {error:'Pour valider automatiquement, utilise Google.com avec une recherche renseignée.'}
 location.assign('https://www.google.com/search?q='+encodeURIComponent(box.value))
 return 'Recherche lancée.'
 }
 if(op==='domaine'){
 const links=[...document.querySelectorAll('a[href]')].filter(n=>visible(n)&&n.protocol==='https:'&&!n.username&&!n.password&&!n.port&&n.hostname.replace(/^www\./,'')===a&&!n.hasAttribute('download'))
 const link=links.find(n=>n.pathname==='/')||links.find(n=>n.querySelector('h3'))||links[0]
 if(!link&&/^(www\.)?google\.com$/.test(location.hostname)&&location.pathname==='/'&&document.querySelector('[name=q]')?.value.trim())return {launch:true}
 if(!link)return {error:'Aucun lien HTTPS visible vers '+a+'.'}
 link.scrollIntoView({block:'center'})
 const href=link.href
 location.assign(href)
 return 'Lien ouvert vers '+a
 }
 if(op==='titre')return document.title
 if(op==='lien')return location.href
 if(op==='scroll'){scrollBy(0,a);return 'Défilement effectué'}
 if(op==='edge'){scrollTo(0,a==='haut'?0:document.documentElement.scrollHeight);return 'Défilement effectué'}
 if(op==='trouve'){
 const index=document.body.innerText.toLowerCase().indexOf(a.toLowerCase())
 if(index<0)return 'Texte absent'
 window.getSelection().removeAllRanges()
 window.find(a,false,false,true)
 return 'Texte trouvé'
 }
 const typing=op==='écris', norm=s=>(s||'').trim().replace(/\s+/g,' ').toLowerCase()
 const options=document.querySelectorAll(typing?'input,textarea':'a[href],button,[role=button]')
 const hits=[...options].filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility==='visible'&&!n.disabled&&
 [n.getAttribute('aria-label'),typing?n.placeholder:n.innerText,typing?n.labels?.[0]?.innerText:n.title].some(t=>norm(t)&&norm(t)===norm(a)))
 if(hits.length!==1)return {error:hits.length?'Plusieurs correspondances. Précise le libellé.':'Élément visible introuvable.'}
 const n=hits[0]
 n.scrollIntoView({block:'center'})
 if(typing){
 if(!['text','search','textarea'].includes(n.type)||n.readOnly||/password|cc-|one-time-code/i.test(n.autocomplete))return {error:'Champ non pris en charge.'}
 n.focus()
 Object.getOwnPropertyDescriptor(Object.getPrototypeOf(n),'value').set.call(n,b)
 n.dispatchEvent(new Event('input',{bubbles:true}))
 return 'Champ rempli'
 }
 if(n.tagName==='A'&&(!n.href.startsWith('https://')||n.target&&n.target!=='_self'||n.hasAttribute('download')))return {error:'Ouvre ce lien manuellement.'}
 n.click()
 return 'Clic effectué'
}
let stopped=false, cancel
function check(){if(stopped)throw Error('Arrêt demandé.')}
async function delay(ms){for(let i=0;i<ms;i+=100){check();await sleep(Math.min(100,ms-i))}check()}
function ask(label,fn){
 return new Promise((resolve,reject)=>{
 const btn=el('ask')
 btn.hidden=false;btn.textContent=label
 cancel=()=>{btn.hidden=true;btn.onclick=null;cancel=null;resolve(false)}
 btn.onclick=async()=>{btn.hidden=true;btn.onclick=null;cancel=null;try{resolve(await fn())}catch(e){reject(e)}}
 })
}
async function ready(id){
 for(let j=0;j<150;j++){
 check()
 const tab=await chrome.tabs.get(id)
 if(!tab.active)throw Error('Onglet changé. Séquence arrêtée.')
 if(tab.status==='complete')return tab
 await delay(100)
 }
 throw Error('Chargement trop long.')
}
el('stop').onclick=()=>{stopped=true;cancel?.()}
el('clear').onclick=()=>{el('cmd').value='';el('log').textContent=''}
el('run').onclick=async()=>{
 stopped=false;el('log').textContent=''
 el('ia').disabled=el('chat').disabled=el('verify').disabled=el('clear').disabled=el('run').disabled=el('cmd').disabled=true;el('stop').disabled=false
 try{
 const list=parse(el('cmd').value)
 for(let j=list.length-1;j>0;j--)if(list[j][0]==='domaine'&&list[j-1][0]==='saisie')list.splice(j,0,['valide'])
 let [tab]=await chrome.tabs.query({active:true,currentWindow:true}),origin
 for(const [index,item] of list.entries()){
 check()
 const [op,a]=item
 log((index+1)+' · '+({open:'Ouverture',wait:'Pause',edge:'Défilement',scroll:'Défilement'}[op]||op))
 if(op==='open'){
 origin=new URL(a).origin
 tab=await chrome.tabs.create({url:a,active:true})
 await delay(250);await ready(tab.id);continue
 }
 if(op==='wait'){await delay(1000*a);continue}
 tab=await ready(tab.id)
 if(!tab.url&&origin){
 const origins=[origin+'/*']
 if(!await ask('Autoriser Sora sur '+origin,()=>chrome.permissions.request({origins})))throw Error('Autorisation refusée.')
 check();tab=await ready(tab.id)
 }
 if(!tab.url?.startsWith('https://'))throw Error('Ouvre une page HTTPS et clique sur l’icône Sora dans cet onglet, ou utilise « ouvre ».')
 origin=new URL(tab.url).origin
 if(op==='actualise'||op==='retour'){
 if(op==='actualise')await chrome.tabs.reload(tab.id)
 else await chrome.tabs.goBack(tab.id)
 await delay(500);continue
 }
 if(['clique','écris','saisie','valide','domaine'].includes(op)){
 const google=/^https:\/\/(www\.)?google\.com$/.test(origin)
 if(/(^|\.)(linkvertise\.(com|net)|espadahub\.win)$/i.test(new URL(origin).hostname)||/captcha|skip ad|ignorer (la |l.)?pub/i.test(a))throw Error('Étape à réaliser manuellement.')
 const before=tab.url
 if(!(google&&['saisie','valide','domaine'].includes(op))&&!await ask('Confirmer « '+op+' » sur « '+(a||'recherche')+' » · '+origin,()=>true))throw Error('Annulé.')
 check()
 if((await ready(tab.id)).url!==before)throw Error('La page a changé.')
 }
 const [result]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:action,args:[item]})
 if(result?.result?.launch){
 if(item[2]==='retry')throw Error('Résultat absent.')
 list.splice(index+1,0,['valide'],['domaine',a,'retry'])
 continue
 }
 if(result?.result?.error)throw Error(result.result.error)
 log(result?.result??'Action envoyée')
 await delay(op==='valide'?1100:450)
 }
 log('Terminé.')
 }catch(e){log('Arrêt · '+e.message)}
 finally{el('ia').disabled=el('chat').disabled=el('verify').disabled=el('clear').disabled=el('run').disabled=el('cmd').disabled=false;el('stop').disabled=true}
}
