const fs=require('fs'),http=require('http'),{spawn,execFile}=require('child_process')
const run=require('util').promisify(execFile),parse=require('./parse'),action=require('./action'),ia=require('./ia')
const sleep=require('timers/promises').setTimeout
const token=fs.readFileSync(process.env.SORA_KEY||'/etc/sora-bureau.key','utf8').trim()
if(token.length<32)throw Error('Clé absente')
const {prepare,interact,glide}=require('./pilot')
const clients=new Map()
let progress='',seq=0
function publish(){
 if(!frame)return
 for(const [res,state] of clients){
 if(res.destroyed||res.writableNeedDrain||state.seq===seq||Date.now()-state.sent<state.interval)continue
 state.sent=Date.now();state.seq=seq
 const head=Buffer.alloc(4);head.writeUInt32BE(frame.length)
 res.write(Buffer.concat([head,frame]))
 }
}
let current,context,job,frame,encoder,last=0
function screen(){
 last=Date.now()
 if(encoder)return
 frame=null
 const proc=encoder=spawn('ffmpeg',['-nostdin','-loglevel','error','-probesize','32','-analyzeduration','0','-f','x11grab','-draw_mouse','1','-framerate','12','-video_size','1920x1080','-i',process.env.DISPLAY,'-threads','2','-c:v','mjpeg','-pix_fmt','yuvj444p','-q:v','3','-f','image2pipe','pipe:1'],{stdio:['ignore','pipe','inherit']})
 let buf=Buffer.alloc(0)
 proc.stdout.on('data',d=>{
 buf=Buffer.concat([buf,d])
 let n
 while((n=buf.indexOf(Buffer.from([255,217])))>=0){const next=buf.subarray(0,n+2);if(!frame||!next.equals(frame)||Date.now()-last>1800){frame=next;if(clients.size)last=Date.now();seq++;publish()};buf=buf.subarray(n+2)}
 if(buf.length>8000000)proc.kill()
 })
 const timer=setInterval(()=>{if(!clients.size&&Date.now()-last>5000)proc.kill()},2000)
 proc.on('close',()=>{clearInterval(timer);for(const res of clients.keys())res.end();encoder=null;frame=null})
}
async function active(){
 for(const p of context.pages())if(await p.evaluate(()=>document.visibilityState==='visible').catch(()=>false))return p
 if(!current||current.isClosed())current=await context.newPage()
 return current
}
async function execute(text,signal,auto=false){
 let p=await active()
 progress='Lecture de la demande…'
 const list=auto?await prepare(text,p,signal):parse(text),out=[]
 for(let i=list.length-1;i>0;i--)if(list[i][0]==='domaine'&&list[i-1][0]==='saisie')list.splice(i,0,['valide'])
 for(const [index,item] of list.entries()){
 signal.throwIfAborted()
 const [op,a]=item
 console.log('[Sora] étape',index+1,'/',list.length,op)
 progress=(index+1)+' / '+list.length+' · '+({open:'Ouverture du site',saisie:'Saisie dans la recherche',valide:'Lancement de la recherche',domaine:'Ouverture de '+a,clique:'Clic sur '+a,wait:'Pause'}[op]||op)
 if(auto&&op==='wait'&&a>10)throw Error('Pause trop longue.')
 if(op==='wait'){await sleep(a*1000,null,{signal});continue}
 if(op==='open'){
 await p.bringToFront()
 await p.goto(a,{waitUntil:'domcontentloaded',timeout:30000})
 out.push('Ouvert · '+new URL(p.url()).hostname)
 }else if(op==='actualise'||op==='retour'){
 await (op==='retour'?p.goBack():p.reload())
 }else{
 if(!p.url().startsWith('https://'))throw Error('Commence par ouvrir un site HTTPS.')
 if(['clique','écris','saisie','valide','domaine'].includes(op)&&(/(^|\.)(linkvertise\.(com|net)|espadahub\.win)$/i.test(new URL(p.url()).hostname)||/captcha|skip ad|ignorer (la |l.)?pub/i.test(a)))throw Error('Étape manuelle dans le bureau.')
 if(auto&&await p.locator('iframe[src*="recaptcha"][title*="challenge"],iframe[src*="hcaptcha"],input[type="password"]').first().isVisible())throw Error('Vérification ou connexion manuelle requise.')
 if(op==='saisie'&&/^(www\.)?google\.com$/.test(new URL(p.url()).hostname))await p.locator('textarea[name=q],input[name=q]').first().waitFor({state:'visible',timeout:5000}).catch(()=>{})
 const result=['saisie','valide','clique','domaine'].includes(op)?await interact(p,item,signal,auto):await p.evaluate(action,item)
 if(result?.error)throw Error(result.error)
 if(result?.launch){
 if(item[2]==='retry')throw Error('Lien absent.')
 list.splice(index+1,0,['valide'],['domaine',a,'retry']);continue
 }
 out.push(String(result).slice(0,600))
 }
 await sleep(op==='valide'?1100:400,null,{signal})
 p=await active()
 await p.waitForLoadState('domcontentloaded',{timeout:20000})
 }
 return out.join('\n')||'Terminé.'
}
async function handle(req,res){
 const send=(data,type='text/plain; charset=utf-8',code=200)=>{res.writeHead(code,{'content-type':type,'cache-control':'no-store','x-frame-options':'DENY','referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; img-src 'self' blob:; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"});res.end(data)}
 if(req.headers.host!=='127.0.0.1:8765'||(req.headers.origin&&req.headers.origin!=='http://127.0.0.1:8765'))return send('Origine refusée',undefined,403)
 if(req.method==='GET'&&['/','/ui.js'].includes(req.url))return send(fs.readFileSync(req.url==='/'?'index.html':'ui.js'),req.url==='/'?'text/html; charset=utf-8':'application/javascript; charset=utf-8')
 if(req.headers.authorization!=='Bearer '+token)return send('Clé privée incorrecte',undefined,401)
 if(req.url==='/status')return send(progress)
 if(['/live','/eco'].includes(req.url)){
 res.writeHead(200,{'cache-control':'no-store','content-type':'application/octet-stream','x-accel-buffering':'no'})
 res.flushHeaders()
 clients.set(res,{sent:0,seq:-1,interval:req.url==='/eco'?310:0})
 res.on('close',()=>clients.delete(res))
 screen();publish();return
 }
 if(req.url==='/frame'){screen();return frame?send(frame,'image/jpeg'):send('',undefined,204)}
 if(req.method!=='POST')return send('Méthode refusée',undefined,405)
 let raw=''
 req.setEncoding('utf8')
 for await(const chunk of req){raw+=chunk;if(raw.length>6000)return send('Trop long',undefined,413)}
 const {cmd,x,y,key,text=''}=JSON.parse(raw)
 if(cmd==='stop'){job?.abort();return send('Arrêt demandé.')}
 if(['click','move'].includes(cmd)&&Number.isInteger(x)&&x>=0&&x<1920&&Number.isInteger(y)&&y>=0&&y<1080){
 if(cmd==='move')await run('xdotool',['mousemove',String(x),String(y)])
 else {await glide(x,y);await run('xdotool',['click','1'])}
 return send('OK')
 }
 if(cmd==='wheel'){await run('xdotool',['click','--repeat','3',y<0?'4':'5']);return send('OK')}
 if(cmd==='key'&&['Return','BackSpace','Escape','Tab','F5','alt+Left'].includes(key)){
 await run('xdotool',['key',key]);return send('OK')
 }
 if(cmd==='type'&&typeof text==='string'&&text.length<=500&&!/[\x00-\x1f]/.test(text)){
 await run('xdotool',['type','--delay','5','--',text]);return send('OK')
 }
 if(!['test','plan','chat','run','auto'].includes(cmd)||typeof text!=='string')return send('Commande incorrecte',undefined,400)
 if(job)return send('Une tâche est déjà en cours.',undefined,409)
 const task=job=new AbortController(),timer=setTimeout(()=>task.abort(),240000)
 console.log('[Sora] début',cmd)
 try{
 if(cmd==='test'){
 const report=await require('./diagnostic')(context,task.signal)
 console.log('[Sora]',report)
 return send(report)
 }
 send(await (['run','auto'].includes(cmd)?execute(text,task.signal,cmd==='auto'):ia(text,cmd==='plan',task.signal)))}
 catch(e){
 const label=task.signal.aborted?'arrêt':e.name==='TimeoutError'?'délai dépassé':/plan|Commande|Instruction|IA locale/.test(e.message)?'plan IA':'action bloquée'
 console.warn('[Sora]',cmd,label,e.name)
 send(task.signal.aborted?'Tâche interrompue.':e.message.slice(0,500),undefined,422)}
 finally{clearTimeout(timer);job=null;progress=''}
}
async function serve(ctx){
 context=ctx
 context.on('page',p=>current=p)
 current=await context.newPage()
 await current.setContent('<body style="background:#10202a;color:#abf2d7;font:24px system-ui;padding:10%"><h1>Sora</h1>Ton bureau est prêt. Écris une commande dans le panneau de pilotage.</body>')
 const server=http.createServer((req,res)=>handle(req,res).catch(()=>{if(!res.headersSent)res.writeHead(500);res.end('Action impossible.')}))
 return server.listen(8765,'127.0.0.1')
}
module.exports=serve
if(require.main===module)(async()=>{
 const browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:false,chromiumSandbox:true,args:['--start-maximized','--force-device-scale-factor=1.5','--disable-dev-shm-usage']})
 browser.on('disconnected',()=>process.exit(1))
 await serve(await browser.newContext({viewport:null,locale:'fr-FR',acceptDownloads:false}))
})().catch(e=>{console.error(e);process.exit(1)})
