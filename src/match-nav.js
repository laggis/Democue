const matchViews=(()=>{
 const work=$('work'),rail=el('div',''),body=el('div',''),review=el('div','')
 rail.id='matchRail';body.id='matchBody';review.id='reviewPage'
 rail.setAttribute('role','navigation');rail.ariaLabel=tr('Match navigation','Matchmeny')
 work.append(rail,body)
 const overview=el('div','');overview.id='moPage'
 body.append(overview,review,analysisBox,$('hlBox'),node,$('board'))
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
 add('overview',tr('Overview','Översikt'),'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',overview)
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
  if(key==='overview')paintOverview()
  remember()
  if(key==='review')paint()
  if(key==='replay')layout()
  if(scroll)window.scrollTo(0,0)
 }
 function sync(){
  for(const {b,area} of tabs.values())b.hidden=area.hidden
  if(ready&&active==='overview')paintOverview()
  if(active&&tabs.get(active).area.hidden)openView('review',false)
 }
 const resize=new ResizeObserver(()=>{if(work.hidden)return
  if(active==='review')paint()
  if(active==='replay')layout()
 })
 resize.observe(body)
 let ready=false,lastSaved=''
 function remember(visit=false){
  if(!ready||!data?.Key||!selected||work.hidden)return
  const key=data.Key,old=data.View||{}
  const state={Intel:intelFilter,IntelRound:intelRound?.Num||0,Event:old.Event||"",Utility:old.Utility||"",UtilityRound:old.UtilityRound||0,Page:active,Player:selected.ID,Tab:anTab,Side:+anSide.value,Layer:anLayer.value,Range:insightLimit,SameMap:insightMap,
   Analyst:analysis?rec?.IDs[+anPlayer.value]||'':old.Analyst||'',Opponent:analysis?rec?.IDs[+compare.value]||'':old.Opponent||''}
  data.View={...state}
  if(customSettings.ForgetPlayer)state.Player=state.Analyst=state.Opponent=''
  if(customSettings.ForgetFilters)Object.assign(state,{Tab:0,Side:0,Layer:'time',Range:5,SameMap:false,Intel:'all',IntelRound:0,Event:'',Utility:'',UtilityRound:0})
  const body=JSON.stringify(state)
  if(!visit&&lastSaved===body)return
  lastSaved=body
  pending=pending.then(()=>api('view?key='+key+(visit?'&visit=1':''),body)).catch(e=>{lastSaved='';problem(e)})
 }
 function resume(explicit){
  const s=customSettings.ForgetFilters?{}:data.View||{}
  if(customSettings.ForgetFilters&&data.View)Object.assign(data.View,{Event:'',Utility:'',UtilityRound:0})
  if(customSettings.ForgetPlayer&&data.View)data.View.Analyst=data.View.Opponent=''
  anTab=s.Tab||0;anSide.value=String(s.Side||0);anLayer.value=s.Layer||'time'
  intelFilter=s.Intel||'all';intelRound=rounds.find(r=>!r.before&&r.Num===s.IntelRound)||null
  insightLimit=s.Range??5;insightMap=!!s.SameMap
  const pref=customSettings.StartPage||'overview'
  let key=explicit?'review':pref==='resume'?(data.View?.Page||'overview'):pref
  if(!tabs.has(key)||tabs.get(key).area.hidden||key==='replay'&&!rec)key='overview'
  openView(key,false)
  ready=true;remember(true)
 }
 function resetView(){
  ready=false;lastSaved='';overview.replaceChildren()
 }
 function paintOverview(){
  overview.replaceChildren()
  if(!data||!selected)return
  const n=data.CT+data.T,list=Object.values(data.Players),p=selected
  const make=(tag,cls,s='')=>{const x=el(tag,s);x.className=cls;return x}
  const hero=make('section','moHero'),title=make('div','moTitle'),info=make('div','moInfo')
  const pic=art(data,true);pic.setAttribute('aria-hidden','true')
  title.append(el('small',tr('MATCH OVERVIEW','MATCHÖVERSIKT')),el('h2',mapName(data)),el('span',n+tr(' rounds',' rundor')+'  ·  '+list.length+tr(' players',' spelare')+'  ·  '+list.filter(v=>v.Seconds>0).length+tr(' voice tracks',' röstspår')))
  const scores=make('div','moScore')
  if(n)scores.append(el('b','CT '+data.CT),el('span','–'),el('b',data.T+' T'))
  info.append(title,scores);hero.append(pic,info)
  const actions=make('div','moActions')
  function quick(id,text,fn,primary=false){
   const b=make('button',primary?'primary':'',text);b.id=id;b.onclick=fn;actions.append(b)
  }
  if(rec)quick('moReplay','▶ Replay',()=>openView('replay'),true)
  if(!$('vsOpen').hidden)quick('moVoice',tr('Review voices','Granska röster'),()=>$('vsOpen').click())
  else quick('moVoice',tr('Voice tracks','Röstspår'),()=>openView('review'))
  if(!$('hlBox').hidden)quick('moHighlights',tr('Highlights','Höjdpunkter'),()=>openView('highlights'))
  if(!customSettings.Hidden?.report)quick('moReport',tr('Create report','Skapa rapport'),()=>{
   openView('review',false);$('reportUI').scrollIntoView({block:'center'});$('evCategory').focus({preventScroll:true})
  })
  const card=make('section','moCard'),head=make('div','riHead'),picker=el('select','')
  picker.id='moPlayer';picker.ariaLabel=tr('Player','Spelare')
  for(const u of list.sort((a,b)=>b.K-a.K))picker.add(new Option(u.Name,u.ID))
  picker.value=p.ID;picker.onchange=()=>{select(data.Players[picker.value]);$('moPlayer').focus({preventScroll:true})}
  head.append(el('b',tr('Player summary','Spelaröversikt')),picker)
  const stats=make('div','moStats')
  for(const [label,val] of [['K / D / A',p.K+' / '+p.D+' / '+p.A],['ADR',n?(p.Damage/n).toFixed(1):'—'],['HS',p.K?Math.round(p.HS*100/p.K)+'%':'—'],[tr('Voice','Röst'),p.Seconds?time(p.Seconds):'—'],[tr('Bookmarks','Bokmärken'),p.pins?.length||0]]){
   const c=el('div','');c.append(el('small',label),el('b',String(val)));stats.append(c)
  }
  card.append(head,stats)
  const links=make('div','moActions')
  if(!analysisBox.hidden&&rec?.IDs.includes(p.ID)){
   const b=make('button','',tr('Match Insights','Matchinsikter')+' ›')
   b.id='moInsights';b.onclick=()=>{
    anTab=7;anSide.value='0';data.View.Analyst=p.ID
    if(analysis)anPlayer.value=String(rec.IDs.indexOf(p.ID))
    openView('analytics');prepareAnalytics(true)
   };links.append(b)
  }
  if(p.ID&&p.ID!=='0'){
   const profile=make('button','',tr('Player profile','Spelarprofil')+' ›')
   profile.id='moProfile';profile.onclick=()=>playerProfiles.open(p.ID);links.append(profile)
  }
  const scoresBtn=make('button','',tr('Full scoreboard','Hela resultattavlan')+' ›')
  scoresBtn.onclick=()=>openView('stats');links.append(scoresBtn);card.append(links)
  const last=make('section','moCard'),top=make('div','riHead')
  top.append(el('b',tr('Round results','Rundresultat')),el('small',tr('Winning side · select a round for replay','Vinnande sida · välj en runda för repris')))
  const strip=make('div','riTrack')
  for(const r of rounds.filter(x=>!x.before&&x.Live&&x.End&&[2,3].includes(x.Winner))){
   const b=make('button',r.Winner===3?'moCT':'moT','R'+r.Num);b.append(el('small',r.Winner===3?'CT':'T'))
   b.onclick=()=>{study.endStudy();openView('replay');goTo(r.Live)};strip.append(b)
  }
  if(n!==strip.childElementCount)top.firstChild.append(' · '+strip.childElementCount+' / '+n+' '+tr('playable','spelbara'))
  last.append(top,strip)
  overview.append(hero,actions,card)
  if(strip.childElementCount)overview.append(last)
  if(data.Note){const note=make('section','moCard');note.append(el('b',tr('Match note','Matchanteckning')),el('p',data.Note));overview.append(note)}
  overview.append(make('small','moHint',tr('Choose your opening page and saved filters in Settings.','Välj startsida och vilka filter som sparas i Inställningar.')))
 }
 return {open:openView,sync,resetView,resume,remember,changed(){if(ready&&active==='overview')paintOverview();remember()}}
})()

// Match-only UI. Photos never leave this document or enter the match store.
const matchTools=(()=>{
 const search=el('input',''),empty=el('p',tr('No players found','Inga spelare hittades'))
 search.type='search';search.id='playerFind';search.autocomplete='off'
 search.ariaLabel=search.placeholder=tr('Player or SteamID64','Spelare eller SteamID64')
 $('count').after(search);$('people').after(empty);empty.id='playerEmpty'
 const players=()=>Object.values(data?.Players||{}).filter(p=>p.btn)
 // Reuse Voice review's fixed team membership, including players without audio.
 // Keep the original controls alive when the profile changes.
 let groups=[],profile=null
 function orderTeams(){
  const my=window.deviceOptions.Custom.MyID||''
  if(profile===my)return
  profile=my
  const mine=groups.find(g=>my&&g.members.some(p=>String(p.ID)===my))
  for(const g of groups){
   const own=g===mine&&g.side!==0
   g.mine.hidden=!own
   if(own)$('people').prepend(g.node)
  }
  if(!mine?.side&&groups.length)$('people').append(...groups.map(g=>g.node))
 }
 function groupPlayers(){
  const {sides,starting}=voiceTeams(data)
  const list=players().sort((a,b)=>a.Slot-b.Slot)
  groups=[];profile=null
  for(const side of [3,2,0]){
   const members=list.filter(p=>{
    const value=sides.get(p.ID)
    return side?value===side:value!==2&&value!==3
   })
   if(!members.length)continue
   const node=el('div',''),head=el('div',''),mine=el('span',tr('My team','Mitt lag')),count=el('span','')
   const name=side?tr('Team ','Lag ')+(side===3?'1':'2'):tr('Unknown team','Okänt lag')
   node.className='playerTeam';node.dataset.side=side
   node.setAttribute('role','group');node.ariaLabel=name
   head.className='playerTeamHead';mine.className='ownTeam';count.className='teamSize'
   head.append(el('b',name),mine,count)
   if(side){
    const code=side===3?'CT':'T'
    head.append(el('small',(starting?tr('Started as ','Började som '):tr('Match stats · ','Matchstatistik · '))+code))
   }
   node.append(head,...members.map(p=>p.btn.closest('.person')))
   groups.push({side,node,members,count,mine})
  }
  $('people').replaceChildren(...groups.map(g=>g.node))
  orderTeams()
 }
 function filter(){
  const q=search.value.trim().toLowerCase(),list=players()
  let n=0
  for(const p of list){
   const show=p.Name.toLowerCase().includes(q)||String(p.ID).includes(q)
   p.btn.closest('.person').hidden=!show
   if(show)n++
  }
  for(const {node,members,count} of groups){
   const visible=members.filter(p=>!p.btn.closest('.person').hidden).length
   node.hidden=!visible
   count.textContent=(q?visible+' / ':'')+members.length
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
  orderTeams()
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
   m.Note=r.Note||'';label();editor.close();matchViews.sync()
  }catch{msg.textContent=tr('Could not save. Try again.','Kunde inte spara. Försök igen.')}
  finally{save.disabled=cancel.disabled=txt.disabled=false}
 }
 function clear(){groups=[];profile=null;images.clear();target=null;photo.replaceChildren();file.value='';txt.value='';search.value='';editor.close()}
 function mount(){label();groupPlayers();filter()}
 return {clear,mount,update}
})()

// Keep the original controls so existing visibility rules and callbacks still apply.
function mountQuickNavigation(){
 const tools=el('div','')
 tools.id='playerTools'
 tools.setAttribute('role','group')
 tools.ariaLabel=tr('Player tools','Spelarverktyg')
 $('filters').before(tools)
 for(const [id,path,hint] of [
  ['ppLibrary','M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v2',tr('Track stats across matches','Följ statistik över flera matcher')],
  ['studyLibrary','M4 19V6l6-3 5 3 6-3v15l-6 3-5-3-6 3z M10 3v15m5-12v15',tr('Explore movement and positions','Studera rörelser och positioner')],
  ['compareLibrary','M12 3v18M8 7H3v10h5zM16 10h5v7h-5z',tr('Compare two players side by side','Jämför två spelare sida vid sida')]
 ]){
  const b=$(id),label=b.textContent
  b.setAttribute('aria-label',label)
  b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
  const copy=el('span','');copy.append(el('b',label),el('small',hint))
  b.append(copy);tools.append(b)
 }
 const title=tr('Quick actions','Snabbval'),trigger=el('button',title)
 trigger.id='quickOpen';trigger.append(el('kbd','Ctrl K'));trigger.setAttribute('aria-haspopup','dialog')
 trigger.setAttribute('aria-keyshortcuts','Control+k Meta+k')
 $('trail').append(trigger)
 const modal=el('dialog',''),field=el('input',''),list=el('div',''),close=el('button','×'),bar=el('div','')
 modal.id='quickMenu';modal.ariaLabel=title
 field.placeholder=tr('Find a view or action…','Sök efter en vy eller åtgärd…')
 field.ariaLabel=field.placeholder;field.autocomplete='off';field.autofocus=true
 close.ariaLabel=tr('Close','Stäng');close.onclick=()=>modal.close()
 bar.append(field,close);modal.append(bar,list);document.body.append(modal)
 const ids=['view-overview','view-review','view-analytics','view-highlights','view-replay','view-stats','find','open','ppLibrary','studyLibrary','compareLibrary','navlib','navDash','navReports','favs','navdl','navFaceit','openCS2','helpOpen','settingsButton']
 const available=b=>b&&!b.disabled&&b.getClientRects().length&&!b.closest('[inert],[hidden]')
 function refresh(){
  list.replaceChildren()
  const query=field.value.trim().toLowerCase()
  for(const id of ids){
   const b=$(id)
   if(!available(b))continue
   const label=id==='view-overview'?tr('Match overview','Matchöversikt'):id==='navDash'?tr('Dashboard','Personlig översikt'):id==='find'?tr('Search library','Sök i biblioteket'):id==='settingsButton'?tr('Settings','Inställningar'):(b.getAttribute('aria-label')||b.textContent.trim())
   const keywords=id==='view-review'?'voice röster rapport':id==='view-replay'?'camera kamera clips klipp repris':''
   if(![label,keywords,b.textContent].join(' ').toLowerCase().includes(query))continue
   const row=el('button',label)
   row.dataset.target=id
   row.append(el('small',b.getAttribute('aria-pressed')==='true'?tr('Current view','Aktuell vy'):'↗'))
   row.onclick=()=>{
    if(!available(b)){refresh();return}
    modal.close()
    if(id==='find'){b.focus();b.select()}
    else b.click()
   }
   list.append(row)
  }
  if(!list.children.length)list.append(el('p',tr('No matching actions','Inga matchande snabbval')))
  list.scrollTop=0
 }
 trigger.onclick=()=>{
  if(document.querySelector('dialog[open]')||document.fullscreenElement)return
  field.value='';refresh();modal.showModal();field.focus()
 }
 field.oninput=refresh
 modal.onkeydown=e=>{
  e.stopPropagation()
  const rows=[...list.querySelectorAll('button')]
  if(e.key==='Enter'&&e.target===field){e.preventDefault();rows[0]?.click()}
  if(!['ArrowDown','ArrowUp'].includes(e.key)||!rows.length)return
  e.preventDefault()
  const i=rows.indexOf(e.target)
  if(i<0)rows[e.key==='ArrowDown'?0:rows.length-1].focus()
  else (rows[i+(e.key==='ArrowDown'?1:-1)]||field).focus()
 }
 document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='k'&&available(trigger)&&!document.querySelector('dialog[open]')&&!document.fullscreenElement){
   e.preventDefault();trigger.click()
  }
 })
}
