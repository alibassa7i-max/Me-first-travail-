const {interact}=require('./pilot')
module.exports=async function diagnostic(context,signal){
 const result=[]
 let p,step='Chrome'
 try{
 p=await context.newPage()
 await p.setContent('<body style="padding:8%;font:24px system-ui;color:white;background:#172433"><h2>Test de Sora</h2><input type="search" style="font:inherit"><button style="font:inherit" onclick="document.title=document.querySelector(&quot;input&quot;).value">Confirmer</button></body>')
 await p.bringToFront()
 result.push('Chrome OK')
 step='Pointeur et saisie'
 await interact(p,['saisie','Sora51'],signal,false)
 if(await p.locator('input').inputValue()!=='Sora51')throw Error()
 result.push('Pointeur et saisie OK')
 step='Clic'
 await interact(p,['clique','Confirmer'],signal,false)
 if(await p.title()!=='Sora51')throw Error()
 result.push('Clic OK')
 }catch{result.push(step+' en échec')}
 finally{if(p)await p.close().catch(()=>{})}
 try{
 const r=await fetch('http://127.0.0.1:11439/api/tags',{signal:AbortSignal.timeout(4000),redirect:'error'})
 result.push((await r.json()).models.some(m=>m.name==='qwen2.5:1.5b')?'Qwen installé':'Qwen absent ou en téléchargement')
 }catch{result.push('Ollama inaccessible')}
 return result.join(' · ')
}
