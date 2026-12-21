function parse(input){
 const lines=input.replace(/[«»“”]/g,'"').split(/\r?\n/).flatMap(s=>s.split(/\s+puis\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/iu)).map(s=>s.trim()).filter(Boolean)
 if(!lines.length||lines.length>30)throw Error('Saisis entre 1 et 30 commandes.')
 return lines.map((s,i)=>{
 let m
 const fail=()=>{throw Error('Commande '+(i+1)+' non comprise. Consulte les exemples.')}
 s=s.replace(/^(?:peux-tu |je veux que tu |s’il te plaît,? )/i,'').replace(/^ouvrir /i,'ouvre ')
 s=s.replace(/^(?:va[s]?|aller|rends.toi) (?:sur|à) /i,'ouvre ').replace(/^cliq(?:ue|uer) sur /i,'clique sur ')
 if(m=s.match(/^(?:tape[r]?|[ée]cri[st]|saisis) (?:dans (?:la |le )?(?:barre|champ) de recherche\s*:?\s+)?(.+)$/i)){
 if(!/^"[^"]+" dans "/i.test(m[1]))return ['saisie',m[1].replace(/ (?:dans la barre de recherche|dans le champ de recherche)$/i,'').replace(/^"(.+)"$/,'$1')]
 }
 if(/^(?:appuie sur entr[ée]e|entr[ée]e|lance la recherche|valide la recherche)$/i.test(s))return ['valide']
 if(m=s.match(/^clique sur (?:le lien )?(?:https:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})\/?[.]?$/i))return ['domaine',m[1].toLowerCase()]
 if(m=s.match(/^clique sur ([^"]+)$/i))return ['clique',m[1]]
 if(m=s.match(/^ouvres? (?:le site )?(\S+)$/i)){
 let u
 try{u=new URL(/^https:\/\//i.test(m[1])?m[1]:'https://'+m[1])}catch{fail()}
 if(!u.hostname.includes('.')||u.username||u.password||u.port||u.protocol!=='https:'||m[1].includes('\\')||/^(?!https:)[a-z]+:/i.test(m[1]))fail()
 if(u.hostname==='google.com')u.hostname='www.google.com'
 return ['open',u.href]
 }
 if(m=s.match(/^(?:cherche|recherche) (.+)$/i))return ['open','https://www.google.com/search?q='+encodeURIComponent(m[1])]
 if(m=s.match(/^attends? (\d{1,2}) ?(?:s|secondes?)$/i))return ['wait',Number(m[1])]
 if(m=s.match(/^(monte|descends?)(?: (?:de )?(\d{1,4})(?: ?(?:px|pixels?))?)?$/i))return ['scroll',(/^m/i.test(s)?-1:1)*Number(m[2]||500)]
 if(m=s.match(/^va en (haut|bas)$/i))return ['edge',m[1].toLowerCase()]
 if(m=s.match(/^(?:donne |affiche )?(?:le )?(lien|titre|retour|actualise)$/i))return [m[1].toLowerCase()]
 if(m=s.match(/^(trouve|clique)(?: sur)? "([^"]+)"$/i))return [m[1].toLowerCase(),m[2]]
 if(m=s.match(/^[ée]cris "([^"]+)" dans "([^"]+)"$/i))return ['écris',m[2],m[1]]
 fail()
 })
}
if(typeof module!=='undefined')module.exports=parse
