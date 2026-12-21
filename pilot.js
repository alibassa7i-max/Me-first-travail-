const run=require('util').promisify(require('child_process').execFile)
const sleep=require('timers/promises').setTimeout
const parse=require('./parse'),ia=require('./ia')
const domains=['google.com','roblox.com','wikipedia.org','youtube.com','github.com','minecraft.net']
const plain=s=>s.toLowerCase().replace(/^www\./,'')
function permitted(host,goal){
 const d=plain(host)
 return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(d)&&
 !/\.(local|internal|localhost|lan)$/.test(d)&&
 (goal.toLowerCase().split(/[^a-z0-9.-]+/).some(w=>plain(w.replace(/\.$/,''))===d)||
 domains.includes(d)&&goal.toLowerCase().includes(d.split('.')[0]))
}
async function prepare(text,p,signal){
 let plan
 const normalized=text.trim().replace(/\s+/g,' ').replace(/[.!]$/,'')
 if(/^(?:cherche|recherche|trouve) roblox sur google (?:et|puis) ouvre (?:son site officiel|roblox\.com)$/i.test(normalized)){
 plan=parse('ouvre google.com\ntape Roblox\nclique sur roblox.com')
 }else if(/^(?:va[s]? sur|ouvre) (?:https:\/\/)?[\w.-]+\.[a-z]{2,}$/i.test(normalized)){
 plan=parse(normalized)
 }else if(/[\n]| puis /i.test(text)&&!/^(?:cherche|recherche) /i.test(text)){
 try{plan=parse(text)}catch{}
 }
 if(!plan){
 const observation=await p.evaluate(()=>({
 site:location.hostname,
 recherche:!!document.querySelector('input[name=q],textarea[name=q],input[type=search]'),
 liens:[...document.links].filter(n=>n.getClientRects().length&&n.innerText.trim()).slice(0,10).map(n=>n.innerText.trim().slice(0,42))
 }))
 plan=parse(await ia(text,true,signal,observation))
 }
 if(plan.length>10)throw Error('Limite de dix actions par demande.')
 for(const [op,a] of plan){
 if(op==='open'){
 const u=new URL(a)
 if(u.hostname!=='www.google.com'&&(!permitted(u.hostname,text)||u.pathname!=='/'||u.search||u.hash))throw Error('Précise le domaine à ouvrir, par exemple roblox.com.')
 if(u.hostname==='www.google.com'&&!['/','/search'].includes(u.pathname))throw Error('Adresse hors périmètre.')
 }
 if(op==='domaine'&&!permitted(a,text))throw Error('Indique le nom du site dans ta demande.')
 if(!['open','saisie','valide','domaine','clique','scroll','edge','titre','lien','trouve','retour','actualise','wait'].includes(op))throw Error('Passe en mode manuel pour cette action.')
 }
 return plan
}
async function glide(x,y,signal){
 const {stdout}=await run('xdotool',['getmouselocation','--shell'])
 const [sx,sy]=['X','Y'].map(k=>Number(stdout.match(new RegExp(k+'=(\\d+)'))?.[1]||0))
 const args=[]
 for(let i=1;i<=20;i++){
 const t=i/20,f=t*t*(3-2*t)
 args.push('mousemove',String(Math.round(sx+(x-sx)*f)),String(Math.round(sy+(y-sy)*f)),'sleep','0.026')
 }
 signal?.throwIfAborted()
 await run('xdotool',args,{signal})
}
async function pointer(handle,signal){
 await handle.scrollIntoViewIfNeeded({timeout:3500})
 const point=await handle.evaluate(n=>{
 const r=n.getBoundingClientRect(),x=Math.min(innerWidth-2,Math.max(2,r.left+r.width/2)),y=Math.min(innerHeight-2,Math.max(2,r.top+r.height/2))
 if(!n.contains(document.elementFromPoint(x,y)))return null
 const border=(outerWidth-innerWidth)/2
 return [Math.round((screenX+border+x)*devicePixelRatio),Math.round((screenY+outerHeight-innerHeight-border+y)*devicePixelRatio)]
 })
 if(!point)throw Error('Une fenêtre masque la cible. Interviens dans le bureau.')
 await glide(Math.max(0,Math.min(1919,point[0])),Math.max(0,Math.min(1079,point[1])),signal)
 signal.throwIfAborted()
}
async function interact(p,[op,a],signal,auto){
 if(op==='saisie'||op==='domaine'){
 const selector=op==='saisie'?'input[name=q],textarea[name=q],input[type=search],input[role=searchbox],input[name=search],form[role=search] input':'a[href]'
 await p.locator(selector).first().waitFor({state:'attached',timeout:4000}).catch(()=>{})
 signal.throwIfAborted()
 }
 const el=await p.evaluateHandle(([op,a,auto])=>{
 const visible=n=>n.getClientRects().length&&getComputedStyle(n).visibility==='visible'&&!n.disabled
 if(op==='saisie'||op==='valide'){
 const fields=[...document.querySelectorAll('textarea[name=q],input[name=q],input[type=search],input[role=searchbox],input[name=search],form[role=search] input')].filter(n=>visible(n)&&['text','search','textarea'].includes(n.type)&&!n.readOnly)
 return fields.length===1?fields[0]:null
 }
 const links=[...document.links].filter(n=>visible(n)&&n.protocol==='https:'&&!n.port&&!n.username&&!n.password&&!n.hasAttribute('download'))
 if(op==='domaine'){
 const choices=links.filter(n=>n.hostname.replace(/^www\./,'')===a)
 return choices.find(n=>n.pathname==='/')||choices.find(n=>n.querySelector('h3'))||choices[0]||null
 }
 const pool=auto?links:links.concat([...document.querySelectorAll('button,[role=button]')].filter(visible))
 const hits=pool.filter(n=>[n.innerText,n.title,n.getAttribute('aria-label')].some(t=>t&&t.trim().toLowerCase()===a.toLowerCase()))
 return hits.length===1?hits[0]:null
 },[op,a,auto])
 try{
 const target=el.asElement()
 if(!target)throw Error('Cible introuvable ou ambiguë. Vérifie le site et les fenêtres de consentement.')
 if(op==='valide'){
 if(!/^(www\.)?google\.com$/.test(new URL(p.url()).hostname))throw Error('Valide cette recherche manuellement.')
 signal.throwIfAborted()
 await target.press('Enter',{timeout:5000})
 return 'Recherche lancée'
 }
 const href=await target.evaluate(n=>n.href||'')
 if(auto&&op==='clique'&&(new URL(href).origin!==new URL(p.url()).origin||/logout|delete|signout|checkout|subscribe/i.test(href)))throw Error('Lien à confirmer manuellement.')
 await pointer(target,signal)
 if(href&&await target.evaluate(n=>n.href)!==href)throw Error('Le lien a changé.')
 signal.throwIfAborted()
 await target.click({timeout:4500})
 if(op==='saisie'){
 signal.throwIfAborted()
 await target.fill('',{timeout:3000})
 for(const c of a){signal.throwIfAborted();await p.keyboard.insertText(c);await sleep(52)}
 return 'Recherche saisie'
 }
 return 'Clic sur '+a
 }finally{await el.dispose().catch(()=>{})}
}
module.exports={prepare,glide,interact}
