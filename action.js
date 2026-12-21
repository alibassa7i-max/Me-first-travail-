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
module.exports=action
