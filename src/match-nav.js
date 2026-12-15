const matchViews=(()=>{
 const work=$('work'),rail=el('div',''),body=el('div',''),review=el('div','')
 rail.id='matchRail';body.id='matchBody';review.id='reviewPage'
 rail.setAttribute('role','navigation');rail.ariaLabel=tr('Match navigation','Matchmeny')
 work.append(rail,body)
 body.append(review,analysisBox,$('hlBox'),node,$('board'))
 review.append($('vsPanel'),$('grid'))
 function button(id,label,path){
  const b=el('button','');b.id=id;b.title=b.ariaLabel=label
  b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
  b.append(el('span',label));rail.append(b);return b
 }
 const fold=button('foldRail',tr('Collapse menu','Fäll ihop menyn'),'M3 4h18v16H3z M9 4v16 M16 9l-3 3 3 3')
 function folding(mini){
  work.classList.toggle('folded',mini)
  fold.setAttribute('aria-expanded',String(!mini))
  fold.title=fold.ariaLabel=mini?tr('Expand menu','Visa menyn'):fold.lastChild.textContent
 }
 folding(!!prefs.FoldedMenu)
 fold.onclick=()=>{prefs.FoldedMenu=!prefs.FoldedMenu;folding(prefs.FoldedMenu);saveSettings()}
 const tabs=new Map()
 function add(key,label,icon,area,details){
  const b=button('view-'+key,label,icon)
  b.setAttribute('aria-controls',area.id)
  b.onclick=()=>openView(key)
  tabs.set(key,{b,area,details})
 }
 add('review',tr('Review & report','Granska & rapportera'),'M3 10v4m4-8v12m4-15v18m4-14v10m4-7v4',review)
 rail.append(el('small','Match'))
 add('analytics',tr('Match Analytics','Matchanalys'),'M3 3v18h18M8 16v-5m5 5V6m5 10V9',analysisBox,anPanel)
 add('highlights',tr('Highlights','Höjdpunkter'),'M12 2l3 6.5 7 .9-5.1 5 .9 7-5.8-3.3-6 3.3 1-7-5-5 7-.9Z',$('hlBox'),$('hlPanel'))
 add('replay','Replay','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M10 8l6 4-6 4Z',node,panel)
 add('stats',tr('Match stats','Matchstatistik'),'M3 4h18v16H3z M3 9h18M3 14h18M12 9v11',$('board'),$('stats'))
 let active=''
 function openView(key,scroll=true){
  if(tabs.get(key).area.hidden)key='review'
  if(active!==key){
   audio.pause()
   if(active==='replay'){halt();leaveNative();stopFlight();panel.open=false}
  }
  active=key;work.dataset.view=key
  for(const [name,{b,area,details}] of tabs){
   const on=name===key
   b.setAttribute('aria-pressed',String(on))
   area.classList.toggle('offPage',!on)
   area.inert=!on
   if(on&&details)details.open=true
  }
  if(key==='review')paint()
  if(key==='replay')layout()
  if(scroll)window.scrollTo(0,0)
 }
 function sync(){
  for(const {b,area} of tabs.values())b.hidden=area.hidden
  if(active&&tabs.get(active).area.hidden)openView('review',false)
 }
 const resize=new ResizeObserver(()=>{if(work.hidden)return
  if(active==='review')paint()
  if(active==='replay')layout()
 })
 resize.observe(body)
 return {open:openView,sync}
})()

// Match-only UI. Photos never leave this document or enter the match store.
const matchTools=(()=>{
 const search=el('input',''),empty=el('p',tr('No players found','Inga spelare hittades'))
 search.type='search';search.id='playerFind';search.autocomplete='off'
 search.ariaLabel=search.placeholder=tr('Player or SteamID64','Spelare eller SteamID64')
 $('count').after(search);$('people').after(empty);empty.id='playerEmpty'
 const players=()=>Object.values(data?.Players||{}).filter(p=>p.btn)
 function filter(){
  const q=search.value.trim().toLowerCase(),list=players()
  let n=0
  for(const p of list){
   const show=p.Name.toLowerCase().includes(q)||String(p.ID).includes(q)
   p.btn.closest('.person').hidden=!show
   if(show)n++
  }
  empty.hidden=n>0
  $('count').textContent=tr('Players','Spelare')+' · '+(q?n+' / ':'')+list.length
 }
 search.oninput=filter
 search.onkeydown=e=>{
  if(e.key==='Enter'){
   const found=players().filter(p=>!p.btn.closest('.person').hidden)
   if(found.length===1)found[0].btn.click()
  }
 }
 const photo=el('button',''),file=el('input','')
 photo.id='playerPhoto';file.id='playerImage';file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true
 $('name').before(photo,file)
 const initials=p=>Array.from(p.Name.trim()).slice(0,2).join('').toUpperCase()||'?'
 const images=new Map()
 function avatar(p){
  if(!images.has(p))return document.createTextNode(initials(p))
  const c=el('canvas','');c.width=c.height=80;c.getContext('2d').drawImage(images.get(p),0,0);return c
 }
 function update(){
  if(!data||!selected?.btn)return
  const my=window.deviceOptions.Custom.MyID
  for(const p of players()){
   p.btn.querySelector('.youTag')?.remove()
   if(my&&String(p.ID)===my){
    const tag=el('b',tr('YOU','DU'));tag.className='youTag';p.btn.lastChild.before(tag)
   }
  }
  $('name').querySelector('.youTag')?.remove()
  if(my&&String(selected.ID)===my){
   const tag=el('b',tr('YOU','DU'));tag.className='youTag';$('name').append(tag)
  }
  photo.replaceChildren(avatar(selected))
  photo.title=photo.ariaLabel=images.has(selected)?tr('Remove local photo','Ta bort lokal bild'):tr('Choose local photo for this match only','Välj lokal bild endast för denna match')
  if(selected.btn.closest('.person').hidden){search.value='';filter()}
 }
 let target
 photo.onclick=()=>{
  if(images.delete(selected)){selected.btn.querySelector('canvas')?.remove();update();return}
  target=selected;file.click()
 }
 file.onchange=async()=>{
  const f=file.files[0],p=target;file.value=''
  if(!f||!p)return
  try{
   if(f.size>5242880||!['image/png','image/jpeg','image/webp'].includes(f.type))throw Error()
   const bmp=await createImageBitmap(f),c=el('canvas',''),s=Math.min(bmp.width,bmp.height)
   c.width=c.height=80;c.getContext('2d').drawImage(bmp,(bmp.width-s)/2,(bmp.height-s)/2,s,s,0,0,80,80);bmp.close()
   if(data?.Players[p.ID]!==p)return
   images.set(p,c);p.btn.querySelector('canvas')?.remove();p.btn.prepend(avatar(p));update()
  }catch{if(p===selected)$('note').textContent=tr('Choose a PNG, JPEG or WebP up to 5 MB.','Välj PNG, JPEG eller WebP på högst 5 MB.')}
 }
 const note=el('button',''),editor=el('dialog',''),title=tr('Match note','Matchanteckning')
 note.id='matchNote';$('vsOpen').before(note)
 editor.id='noteEditor';editor.setAttribute('aria-labelledby','noteHeading')
 editor.innerHTML='<h2 id=noteHeading></h2><p></p><textarea id=noteText rows=5 maxlength=500 autocomplete=off></textarea><div class=between><small role=status id=noteCount></small><div class=tools><button id=noteCancel></button><button id=noteSave class=primary></button></div></div>'
 document.body.append(editor)
 const txt=$('noteText'),cancel=$('noteCancel'),save=$('noteSave'),msg=$('noteCount')
 $('noteHeading').textContent=txt.ariaLabel=title
 editor.querySelector('p').textContent=tr('Saved on this device with the match. Leave blank to delete. Never included in reports.','Sparas med matchen på den här datorn. Lämna tomt för att radera. Ingår aldrig i rapporter.')
 cancel.textContent=tr('Cancel','Avbryt');save.textContent=tr('Save note','Spara anteckning')
 const label=()=>{note.textContent=title+(data?.Note?' ●':'')}
 txt.oninput=()=>msg.textContent=txt.value.length+' / 500'
 note.onclick=()=>{txt.value=data.Note||'';txt.oninput();editor.showModal();txt.focus()}
 cancel.onclick=()=>editor.close()
 editor.oncancel=e=>{if(save.disabled)e.preventDefault()}
 save.onclick=async()=>{
  const m=data
  save.disabled=cancel.disabled=txt.disabled=true
  try{
   const r=await api('note?key='+m.Key,JSON.stringify(txt.value))
   m.Note=r.Note||'';label();editor.close()
  }catch{msg.textContent=tr('Could not save. Try again.','Kunde inte spara. Försök igen.')}
  finally{save.disabled=cancel.disabled=txt.disabled=false}
 }
 function clear(){images.clear();target=null;photo.replaceChildren();file.value='';txt.value='';search.value='';editor.close()}
 function mount(){label();filter()}
 return {clear,mount,update}
})()
