const model='qwen2.5:1.5b'
const endpoint='http://127.0.0.1:11439/api/'
const schema={type:'object',properties:{commandes:{type:'array',maxItems:12,items:{type:'string'}}},required:['commandes'],additionalProperties:false}
const prompt=`Traduis la demande en commandes Sora en français. Réponds en JSON, champ commandes, une chaîne par action. Uniquement ces formes :
ouvre exemple.org
cherche mots à rechercher
tape mots dans la barre de recherche
appuie sur Entrée
clique sur exemple.org
clique sur "Libellé"
trouve "texte"
descends de 500 pixels
monte
attends 2 secondes
donne le titre
donne le lien
retour
Ne propose jamais de code. Ne devine aucun domaine, sauf google.com et roblox.com. Ne fais ni paiement, ni connexion, ni validation publicitaire. Si la demande est impossible, renvoie {"commandes":[]}.
Exemples :
Trouve Roblox sur Google puis ouvre son site officiel -> {"commandes":["ouvre google.com","tape Roblox","clique sur roblox.com"]}
Cherche des idées de maisons Minecraft -> {"commandes":["cherche idées de maisons Minecraft"]}
Ouvre wikipedia.org et va un peu plus bas -> {"commandes":["ouvre wikipedia.org","descends de 500 pixels"]}`
function readPlan(raw){
 let lines
 try{lines=JSON.parse(raw).commandes}catch{}
 if(!Array.isArray(lines)||!lines.length||lines.length>12)throw Error('Aucun plan valide. Reformule ta demande en précisant le site.')
 for(const line of lines){
 if(typeof line!=='string'||line.length>350||/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/u.test(line))throw Error('Commande invalide.')
 const result=parse(line)
 if(result.length!==1||result[0][0]==='écris')throw Error('Action non prise en charge.')
 }
 return lines.join('\n')
}
let pendingAI
async function localAI(mode){
 if(pendingAI)return
 const text=el('cmd').value.trim()
 const status=el('status')
 const controls=['ia','chat','verify','run','cmd','clear']
 const button=el('stop')
 const ctrl=pendingAI=new AbortController()
 const timeout=setTimeout(()=>ctrl.abort('timeout'),mode==='verify'?5000:180000)
 controls.forEach(id=>el(id).disabled=true)
 button.disabled=false
 status.textContent='Connexion…'
 el('log').textContent=''
 try{
 const request=async(path,body)=>{
 const response=await fetch(endpoint+path,{method:body?'POST':'GET',signal:ctrl.signal,redirect:'error',credentials:'omit',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined})
 if(!response.ok)throw Error('Ollama • erreur '+response.status+'. Vérifie la fenêtre Moteur Sora.')
 return response.json()
 }
 if(!(await request('tags')).models?.some(m=>m.name===model))throw Error('Modèle absent. Lance Demarrer-IA.cmd et attends la fin du téléchargement.')
 status.textContent='● Qwen 1,5B disponible'
 if(mode==='verify'){log('Ollama est connecté. Le modèle est installé.');return}
 if(!text||text.length>1500)throw Error('Écris une demande de 1 à 1 500 caractères.')
 el('log').textContent='Réflexion locale…'
 const plan=mode==='plan'
 const body={model,stream:false,keep_alive:'3m',options:{temperature:plan?0:0.45,num_ctx:2048,num_predict:plan?256:420},messages:[{role:'system',content:plan?prompt:'Réponds en français de manière claire et concise. Tu ne vois pas la page et ne contrôles pas le navigateur.'},{role:'user',content:text}]}
 if(plan)body.format=schema
 const answer=(await request('chat',body)).message?.content
 if(ctrl.signal.aborted)return
 if(!answer)throw Error('Réponse vide.')
 if(plan){
 const proposed=readPlan(answer)
 el('cmd').value=proposed
 el('log').textContent='Demande initiale\n'+text+'\n\nVérifie les commandes et les domaines ci-dessus, puis clique sur Exécuter.'
 }else el('log').textContent=answer
 }catch(e){
 if(ctrl.signal.aborted){status.textContent='Interrompu';el('log').textContent=ctrl.signal.reason==='timeout'?'Délai dépassé. Réessaie avec une demande plus courte.':'Arrêt demandé.'}
 else{
 if(status.textContent==='Connexion…')status.textContent='IA indisponible'
 el('log').textContent=e instanceof TypeError?'Lance Demarrer-IA.cmd sur le même ordinateur que Chrome, puis clique sur Vérifier. Les commandes directes restent utilisables.':e.message
 }
 }finally{
 clearTimeout(timeout);pendingAI=null;controls.forEach(id=>el(id).disabled=false);button.disabled=true
 }
}
el('ia').onclick=()=>localAI('plan')
el('chat').onclick=()=>localAI('chat')
el('verify').onclick=()=>localAI('verify')
el('stop').addEventListener('click',()=>pendingAI?.abort())
