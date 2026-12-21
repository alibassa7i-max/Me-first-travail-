const assert=require('node:assert/strict'),parse=require('./parse.js')
for(const [s,r] of [
 ['ouvre wikipedia.org',[['open','https://wikipedia.org/']]],
 ['Ouvre https://example.org/A puis descends de 400 pixels',[['open','https://example.org/A'],['scroll',400]]],
 ['écris «Paris puis Lyon» dans «Ville»',[['écris','Ville','Paris puis Lyon']]],
 ['attends 2 secondes\nmonte',[['wait',2],['scroll',-500]]],
 ['clique sur "Contact"',[['clique','Contact']]],
 ['donne le titre puis va en bas',[['titre'],['edge','bas']]],
 ['cherche été',[['open','https://www.google.com/search?q=%C3%A9t%C3%A9']]],
 ['actualise puis retour',[['actualise'],['retour']]]
])assert.deepEqual(parse(s),r)
for(const s of ['ouvre javascript:alert(1)','ouvre http://example.org','ouvre https://u:p@example.com','ouvre example.org puis invente','', 'monte\n'.repeat(31)])assert.throws(()=>parse(s))
console.log('14 tests OK')
const fs=require('node:fs'),vm=require('node:vm')
const nodes={},getElementById=id=>nodes[id]??={textContent:''}
const tab={id:12,active:true,status:'complete',url:'https://example.org/'}
let offset=0,clicks=0
const context={parse,URL,document:{getElementById,title:'Essai',querySelectorAll:()=>[{getClientRects:()=>[1],getAttribute:()=>'',innerText:'Contact',scrollIntoView(){},click(){clicks++}}]},getComputedStyle:()=>({visibility:'visible'}),scrollBy:(x,y)=>offset+=y,setTimeout:fn=>setImmediate(fn),chrome:{tabs:{query:async()=>[tab],get:async()=>tab,create:async()=>tab},scripting:{executeScript:async({func,args})=>[{result:func(...args)}]}}}
vm.runInNewContext(fs.readFileSync('panel.js','utf8'),context)
;(async()=>{
 getElementById('cmd').value='ouvre example.org puis descends puis donne le titre'
 await nodes.run.onclick()
 assert.equal(offset,500);assert.match(nodes.log.textContent,/Essai\nTerminé/)
 nodes.cmd.value='clique sur "Contact"'
 const run=nodes.run.onclick()
 await new Promise(r=>setImmediate(r))
 assert.equal(clicks,0)
 await nodes.ask.onclick()
 await run
 assert.equal(clicks,1)
 nodes.cmd.value='attends 2 secondes puis monte'
 const pending=nodes.run.onclick()
 nodes.stop.onclick()
 await pending
 assert.equal(offset,500)
 console.log('Simulation OK')
})()
assert.deepEqual(parse('vas sur google.com puis tape dans la barre de recherche Roblox puis clique sur Roblox.com'),[['open','https://www.google.com/'],['saisie','Roblox'],['domaine','roblox.com']])
assert.deepEqual(parse('Va sur Google.com\nTape Roblox\nAppuie sur Entrée\nClique sur www.Roblox.com'),[['open','https://www.google.com/'],['saisie','Roblox'],['valide'],['domaine','roblox.com']])
assert.deepEqual(parse('tape Roblox dans la barre de recherche'),[['saisie','Roblox']])
