// Player study keeps compact round summaries for one player, never the demo frames.
function studyRoster(files){
 const byID=new Map()
 for(const f of files)for(const entry of f.Names||[]){
  const at=entry.lastIndexOf(' '),id=entry.slice(at+1),name=entry.slice(0,at)
  if(at<1||!/^\d{1,20}$/.test(id)||id==='0')continue
  if(!byID.has(id))byID.set(id,{id,name,aliases:new Set(),files:new Set()})
  const p=byID.get(id);p.aliases.add(name);p.files.add(f)
 }
 return [...byID.values()].sort((a,b)=>b.files.size-a.files.size||a.name.localeCompare(b.name))
}
function studyRoutes(rec,idx,rounds,compare){
 const hz=rec.Rate||64,coverage=new Set()
 let n=0,last=-Infinity
 for(const q of rounds){q.path=[];q.coverage=coverage;if(compare)q.heat=new Map()}
 for(const f of rec.Frames){
  if(f[0]-last<hz/4)continue
  last=f[0]
  while(n<rounds.length&&rounds[n].end<f[0])n++
  const q=rounds[n]
  if(!q||f[0]<q.live)continue
  for(let j=1;j<f.length;j+=7){
   const x=f[j+1],y=f[j+2]
   coverage.add(Math.round(x/64)+','+Math.round(y/64))
   if(f[j]!==idx||f[j+4]!==q.side||f[0]>=q.deathTick)continue
   if(f[0]<=q.live+20*hz)q.path.push([x,y,f[0]])
   if(compare){
    const bin=Math.round(x/128)+','+Math.round(y/128)
    q.heat.set(bin,(q.heat.get(bin)||0)+1)
   }
  }
 }
 return rounds
}
function studyRounds(m,id,f,compare=false){
 const rec=m.Replay,i=rec?.IDs?.indexOf(id)
 if(!rec?.Frames?.length||!(i>=0)||!m.Players[id])return []
 const first=rec.Frames[0][0],last=rec.Frames.at(-1)[0]
 const ordered=cueRounds(rec.Rounds,first,last).list
 const a=cueAnalysis(rec,ordered,rec.IDs.map(key=>m.Players[key]))
 if(a.ambiguous)return []
 const parsed=a.rows[i].filter(q=>q.r.Live>=first&&q.r.Live<last&&q.r.End<=last+(rec.Rate||64)).map(q=>{
  const duels=q.duels.filter(d=>d.tick<=q.r.End)
  const kills=duels.filter(d=>d.win)
  return {f,id,name:m.Players[id].Name,rate:rec.Rate||64,num:q.r.Num,live:q.r.Live,end:Math.min(q.r.End,last),side:q.side,won:q.won,
   k:kills.length,d:duels.some(d=>!d.win)?1:0,hs:kills.filter(d=>d.hs).length,
   deathTick:q.deathTick??Infinity,death:q.deathTick<=q.r.End?q.deaths[0]:null,
   places:rec.Places,firstWon:duels[0]?.win,opening:q.op-q.od,duel:duels[0]?.tick,multi:kills[1]?.tick,attempt:q.attempt,since:q.since,
   kast:a.detailed?q.kast:null,damage:a.detailed?q.dmg:null}
 })
 return studyRoutes(rec,i,parsed,compare)
}
// Use the latest live sample at or before the checkpoint. Avoid stale positions.
function studyArea(q,seconds){
 const at=q.live+seconds*q.rate
 if(at>=q.end||at>=q.deathTick)return null
 const pt=q.path.findLast(p=>p[2]<=at)
 if(!pt||at-pt[2]>q.rate*.5)return null
 const [x,y]=pt
 let name='',dist=440
 for(const [place,[sx,sy,n]] of Object.entries(q.places||{})){
  if(!n||place==='undefined')continue
  const d=Math.hypot(x-sx/n,y-sy/n)
  if(d<dist){dist=d;name=place}
 }
 const cell=Math.round(x/320)+', '+Math.round(y/320)
 const label=name?name.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^(CT|T)([A-Z])/,'$1 $2'):'['+cell+']'
 const map=String(q.f.Map||'').trim().toLowerCase()
 return {at,label,key:JSON.stringify([map||q.f.Key,q.side,name||'@'+cell])}
}
function studyGroups(rounds,seconds){
 const groups=new Map(),sampled=[]
 for(const q of rounds){
  const area=studyArea(q,seconds)
  if(!area)continue
  if(!groups.has(area.key))groups.set(area.key,{...area,items:[],wins:0,duels:0,firstWins:0})
  const g=groups.get(area.key)
  g.items.push(q);sampled.push(q)
  if(q.won)g.wins++
  if(q.firstWon!=null){g.duels++;if(q.firstWon)g.firstWins++}
 }
 return {sampled,groups:[...groups.values()].sort((a,b)=>b.items.length-a.items.length)}
}
function studyPoint(q,kind,lead,seconds=20){
 let at=q.live
 switch(kind){
 case 'opening':if(!q.opening)return null;at=q.duel;break
 case 'position':at=q.live+seconds*q.rate;break
 case 'wonDuel':if(q.firstWon!==true)return null;at=q.duel;break
 case 'lostDuel':if(q.firstWon!==false)return null;at=q.duel;break
 case 'duel':at=q.duel;break
 case 'multi':at=q.multi;break
 case 'clutch':at=q.since;break
 }
 if(!Number.isFinite(at)||at<q.live||at>q.end)return null
 const start=Math.max(q.live,at-lead*q.rate)
 const stop=Math.min(q.end,at+(kind==='start'?seconds:8)*q.rate)
 return stop>start?{...q,at,start,stop}:null
}
const study=(()=>{
 const title=tr('Player Study','Spelarstudie')
 const pop=el('dialog','');pop.id='study';pop.setAttribute('aria-labelledby','stHeading')
 document.body.append(pop)
 const button=(s,fn)=>{const b=el('button',s);b.onclick=fn;return b}
 const trigger=button(title,()=>open(selected?.ID));trigger.id='studyPlayer';$('cmd').before(trigger)
 const tab=button(title,()=>open());tab.id='studyLibrary';$('filters').append(tab)
 const replayBtn=button(title,()=>open(selected?.ID));replayBtn.id='studyReplay';$('rpLive').after(replayBtn)
 const bar=el('div','');bar.className='stBar';bar.hidden=true;$('rpBar').before(bar)
 bar.innerHTML=`<button id=stReturn>‹ ${title}</button><strong id=stFocus></strong>
 <button id=stBack>‹ ${tr('Previous','Föregående')}</button><button id=stNext>${tr('Next','Nästa')} ›</button>
 <button id=stRepeat>↺ ${tr('Replay','Spela igen')}</button>
 <label><input id=stLoop type=checkbox> ${tr('Loop','Upprepa')}</label>
 <button id=stExit aria-label="${tr('End study','Avsluta studie')}">×</button>`
 pop.innerHTML=`<div class=stTop><h2 id=stHeading>${title}</h2><button id=stClose>${tr('Close','Stäng')}</button></div>
 <p>${tr('Study one player across imported demos. Your profile stays unchanged.','Studera en spelare i dina importerade demos. Din profil ändras inte.')}</p>
 <div class=stControls><input type=search autocomplete=off id=stSearch placeholder="${tr('Name or SteamID64','Namn eller SteamID64')}">
 <select id=stPlayer aria-label="${tr('Player','Spelare')}"></select>
 <select id=stMap aria-label="${tr('Map','Karta')}"></select>
 <select id=stLimit aria-label="${tr('Import range','Importurval')}"></select></div>
 <div id=stInfo role=status></div>
 <div id=stContent hidden>
 <div class=stControls><select id=stSide aria-label="${tr('Side','Sida')}"><option value="">${tr('Both sides','Båda sidor')}</option><option value=3>CT</option><option value=2>T</option></select>
 <select id=stType aria-label="${tr('Moment','Händelse')}"></select>
 <select id=stResult aria-label="${tr('Result','Resultat')}"><option value="">${tr('All results','Alla resultat')}</option><option value=w>${tr('Won rounds','Vunna rundor')}</option><option value=l>${tr('Lost rounds','Förlorade rundor')}</option></select>
 <select id=stLead aria-label="${tr('Start before event','Start före händelse')}"></select></div>
 <section id=stPatterns hidden>
 <div class=stTop><strong>${tr('Opening positions','Öppningspositioner')}</strong>
 <label>${tr('Time after freeze','Tid efter frystid')} <select id=stCheckpoint><option value=5>5 s</option><option value=10 selected>10 s</option><option value=20>20 s</option></select></label>
 <button id=stAllAreas>${tr('All areas','Alla områden')}</button></div>
 <small id=stSample role=status></small>
 <div id=stGroups></div>
 <small>${tr('Select an area to filter replays. Locations are approximate and may combine floors. Brackets indicate grid cells. First duel refers to the first elimination involving the player anywhere in the round.','Välj område för att filtrera repriserna. Platser är ungefärliga och kan omfatta flera våningar. Hakparenteser visar kartrutor. Första duellen avser spelarens första kill eller död under hela rundan.')}</small></section>
 <div id=stMetrics></div><div class=stTop><strong id=stCount></strong><button class=primary id=stFirst>${tr('Watch selection','Se urvalet')}</button></div>
 <div id=stBody><div id=stPaths><div class=stTop><b id=stCaption></b><select id=stSeconds aria-label="${tr('Opening length','Öppningens längd')}"><option value=5>5 s</option><option value=10>10 s</option><option selected value=20>20 s</option></select></div><canvas width=900 height=520 id=stCanvas></canvas>
 <small id=stKey><b style="color:#88c8ff">● CT</b>　<b style="color:#ffbd76">● T</b>　${tr('Dots mark the last sample. Grey shows recorded areas across floors.','Punkterna visar sista positionen. Grått visar inspelade områden på alla plan.')}</small></div>
 <div id=stList></div></div>
 <small>${tr('Round starts cover up to 20 s. Duel means a recorded elimination involving this player. K/D and HS exclude events after the round decision. ADR and KAST use full round records.','Rundstarter visar upp till 20 s. Duell avser en registrerad eliminering där spelaren deltog. K/D och HS räknas fram till avgörandet. ADR och KAST använder hela rundans statistik.')}</small></div>`
 const kinds={start:tr('Round starts','Rundstarter'),position:tr('Opening positions','Öppningspositioner'),wonDuel:tr('First duel won','Första duellen vunnen'),lostDuel:tr('First duel lost','Första duellen förlorad'),duel:tr('First duel','Första duellen'),opening:tr('Opening kill or death','Första kill eller död i rundan'),multi:tr('Multikills • 2+','Multikills • 2+'),clutch:tr('Clutch attempts','Clutchförsök')}
 for(const [k,v] of Object.entries(kinds))$('stType').add(new Option(v,k))
 for(const n of [5,10,20,0])$('stLimit').add(new Option(n?tr('Last ','Senaste ')+n+tr(' imports',' importer'):tr('All imports','Alla importer'),n))
 for(const n of [3,5,10,15])$('stLead').add(new Option(n+tr(' s before',' s före'),n))
 $('stLead').value='5'
 let areaKey=''
 let peopleList=[],rows=[],queue=[],session=null,revision=0,cache=new Map(),count=0
 const info=s=>$('stInfo').textContent=s
 const player=()=>$('stPlayer').value
 const matches=()=>peopleList.find(p=>p.id===player())
 function clear(){
  revision++;cache.clear();peopleList=[];rows=[];queue=[]
  for(const id of ['stPlayer','stMap','stList','stMetrics','stGroups','stSample'])$(id).replaceChildren()
  const list=$('stList')
  list.onmouseover=list.onfocusin=list.onmouseleave=list.onfocusout=null
  $('stCanvas').getContext('2d').clearRect(0,0,900,520)
  $('stSearch').value='';$('stContent').hidden=true;info('')
 }
 function close(){pop.close();clear()}
 $('stClose').onclick=close
 pop.oncancel=e=>{e.preventDefault();close()}
 pop.onkeydown=e=>e.stopPropagation()
 function endStudy(){
  if(pop.open)close()
  session=null;bar.hidden=true;$('stLoop').checked=false;$('stFocus').textContent=''
 }
 async function open(id,restore){
  if(busy||encoding||pop.open)return
  halt();audio.pause();stopFlight();clear()
  const token=revision
  $('stCheckpoint').value=restore?.checkpoint||'10'
  $('stSeconds').value=restore?.seconds||'20'
  $('stType').value=restore?.kind||'start';$('stSide').value=restore?.side||'';$('stResult').value=restore?.result||''
  $('stLimit').querySelector('[value=current]')?.remove()
  if(data?.Key)$('stLimit').add(new Option(tr('Current demo','Aktuell demo'),'current'))
  $('stLimit').value=restore?.limit||'5';$('stLead').value=restore?.lead||'5'
  info(tr('Reading library…','Läser biblioteket…'));pop.showModal()
  try{
   const index=await api('index')
   if(token!==revision)return
   const files=(index.Items||[]).sort((a,b)=>b.Imported-a.Imported)
   if(data?.Key&&id&&!restore&&files.some(f=>f.Key===data.Key))$('stLimit').value='current'
   peopleList=studyRoster(files)
   fill(id,restore)
  }catch{if(token===revision)info(tr('Could not read the library.','Kunde inte läsa biblioteket.'))}
 }
 function fill(id,restore){
  const needle=$('stSearch').value.toLowerCase().trim(),list=peopleList.filter(p=>p.id.includes(needle)||[...p.aliases].some(s=>s.toLowerCase().includes(needle)))
  const picker=$('stPlayer')
  picker.replaceChildren(new Option(tr('Choose a player…','Välj en spelare…'),''))
  for(const p of list)picker.add(new Option(p.name+' · '+p.files.size+' · '+p.id,p.id))
  picker.value=list.some(p=>p.id===id)?id:needle&&list.length===1?list[0].id:''
  choose(restore)
 }
 $('stSearch').oninput=()=>fill()
 $('stPlayer').onchange=()=>choose()
 function choose(restore){
  areaKey=restore?.area||''
  const p=matches(),map=$('stMap')
  map.replaceChildren(new Option(tr('All maps','Alla kartor'),''))
  cache.clear()
  if(p){
   for(const name of [...new Set([...p.files].map(mapName))].sort())map.add(new Option(name,name))
   if(restore?.map)map.value=restore.map
  }
  load()
 }
 async function load(){
  const token=++revision,p=matches()
  rows=[];queue=[];$('stContent').hidden=true
  if(!p){info(peopleList.length?tr('Select a player from the local library.','Välj en spelare ur det lokala biblioteket.'):tr('Import a demo with player IDs first.','Importera en demo med spelar-ID först.'));return}
  const files=[...p.files].filter(f=>($('stLimit').value!=='current'||f.Key===data?.Key)&&(!$('stMap').value||mapName(f)===$('stMap').value)).slice(0,+$('stLimit').value||undefined)
  if(!files.length){info(tr('No matches in this selection. Change map or import range.','Inga matcher i urvalet. Byt karta eller importurval.'));return}
  let skipped=0
  for(const [i,f] of files.entries()){
   info(p.name+' · '+(i+1)+' / '+files.length)
   try{
    if(!cache.has(f.Key)){
     const m=data?.Key===f.Key?data:await api('open?key='+f.Key)
     if(token!==revision)return
     cache.set(f.Key,studyRounds(m,p.id,f))
    }
    const items=cache.get(f.Key)
    if(!items.length)skipped++
    rows.push(...items)
   }catch{if(token!==revision)return;skipped++}
  }
  if(token!==revision)return
  info(p.name+' · '+(files.length-skipped)+' / '+files.length+tr(' demos · completed rounds',' demos · avslutade rundor')+(skipped?tr(' · Some recordings lack usable round data.',' · Vissa inspelningar saknar användbara runddata.'):''))
  $('stContent').hidden=!rows.length
  paintList()
 }
 $('stMap').onchange=$('stLimit').onchange=()=>{areaKey='';load()}
 function filters(){return {area:areaKey,checkpoint:$('stCheckpoint').value,kind:$('stType').value,lead:$('stLead').value,seconds:$('stSeconds').value,side:$('stSide').value,result:$('stResult').value,limit:$('stLimit').value,map:$('stMap').value}}
 function patterns(pool,seconds){
  const {sampled,groups}=studyGroups(pool,seconds)
  const chosen=groups.find(g=>g.key===areaKey)
  if(!chosen)areaKey=''
  $('stAllAreas').disabled=!chosen
  $('stSample').textContent=sampled.length+' / '+pool.length+tr(' rounds with a live position · ',' rundor med registrerad position vid liv · ')+seconds+' s'+(chosen?' · '+chosen.label:'')
  const box=$('stGroups');box.replaceChildren()
  if(!sampled.length)return []
  const head=el('div','')
  for(const name of [tr('Map / Side','Karta / Sida'),tr('Area ≈','Område ≈'),tr('Frequency','Frekvens'),tr('Rounds won','Vunna rundor'),tr('First duel won','Första duellen vunnen')])head.append(el('small',name))
  box.append(head)
  for(const g of groups){
   const q=g.items[0],n=g.items.length
   const b=button('',()=>{
    areaKey=areaKey===g.key?'':g.key
    const scroll=box.scrollTop
    paintList();box.scrollTop=scroll
    box.children[groups.indexOf(g)+1]?.focus({preventScroll:true})
   })
   b.setAttribute('aria-pressed',String(g.key===areaKey))
   const freq=el('span',n+' / '+sampled.length+' · '+Math.round(100*n/sampled.length)+'%')
   freq.style.setProperty('--freq',100*n/sampled.length+'%')
   const team=el('b',mapName(q.f)+' · '+(q.side===3?'CT':'T'))
   team.style.color=color(q.side)
   b.append(team,el('span',g.label),freq,el('span',g.wins+' / '+n),el('span',g.duels?g.firstWins+' / '+g.duels:'—'))
   box.append(b)
  }
  return chosen?.items||sampled
 }
 $('stAllAreas').onclick=()=>{areaKey='';paintList()}
 function paintList(){
  const {kind,lead,side,result}=filters()
  $('stLead').disabled=kind==='start'
  const pool=rows.filter(q=>(!side||q.side===+side)&&(!result||q.won===(result==='w')))
  const byArea=kind==='position',seconds=byArea?+$('stCheckpoint').value:+$('stSeconds').value
  $('stPatterns').hidden=!byArea
  const filtered=byArea?patterns(pool,seconds):pool
  queue=filtered.map(q=>studyPoint(q,kind,+lead,seconds)).filter(Boolean)
  const sum=k=>queue.reduce((n,q)=>n+q[k],0),n=queue.length,k=sum('k'),d=sum('d'),detailed=n&&queue.every(q=>q.kast!=null)
  const metrics=$('stMetrics');metrics.replaceChildren()
  for(const [name,value] of [[tr('Rounds','Rundor'),n],[tr('Won','Vunna'),n?Math.round(sum('won')*100/n)+'%':'—'],['K/D',d?(k/d).toFixed(2):k?'∞':'—'],['ADR',detailed?(sum('damage')/n).toFixed(1):'—'],['KAST',detailed?Math.round(sum('kast')*100/n)+'%':'—'],['HS',k?Math.round(sum('hs')*100/k)+'%':'—']]){
   const card=el('div','');card.append(el('small',name),el('b',value));metrics.append(card)
  }
  $('stFirst').disabled=!n;$('stCount').textContent=n?kinds[kind]+' · '+n:tr('No matching rounds. Try a different filter.','Inga matchande rundor. Prova ett annat filter.')
  $('stList').replaceChildren();count=0;more();showRoutes()
 }
 for(const id of ['stType','stSide','stResult','stCheckpoint'])$(id).onchange=()=>{areaKey='';paintList()}
 $('stLead').onchange=$('stSeconds').onchange=paintList
 function showRoutes(){
  const area=$('stPaths'),canvas=$('stCanvas'),g=canvas.getContext('2d')
  g.clearRect(0,0,canvas.width,canvas.height)
  area.hidden=!queue.length
  const one=new Set(queue.map(q=>mapName(q.f))).size===1
  canvas.hidden=!one
  const byArea=$('stType').value==='position'
  $('stSeconds').hidden=byArea||!one&&$('stType').value!=='start'
  $('stCaption').textContent=one?tr('Opening routes','Rundstarter'):tr('Choose one map to compare opening routes.','Välj en karta för att jämföra rundstarter.')
  $('stKey').hidden=!one
  const old=$('stList')
  old.onmouseover=old.onfocusin=old.onmouseleave=old.onfocusout=null
  if(!one||!queue.length)return
  const cells=new Set()
  for(const set of new Set(queue.map(q=>q.coverage)))for(const k of set)cells.add(k)
  const points=[...cells].map(k=>k.split(',').map(v=>Number(v)*64))
  if(!points.length)return
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys)
  const scale=Math.min(860/Math.max(64,b-a),480/Math.max(64,d-c))
  const X=x=>450+(x-(a+b)/2)*scale,Y=y=>260-(y-(d+c)/2)*scale
  const w=Math.ceil(64*scale)+1
  g.fillStyle='#253b4b'
  for(const [x,y] of points)g.fillRect(X(x)-w/2,Y(y)-w/2,w,w)
  const base=g.getImageData(0,0,900,520)
  function drawRoutes(highlight){
   g.putImageData(base,0,0)
   g.lineCap='round';g.lineJoin='round'
   for(const q of queue){
    if(!q.path.length)continue
    g.strokeStyle=g.fillStyle=color(q.side)
    g.lineWidth=q===highlight?6:3
    g.globalAlpha=highlight&&highlight!==q?0.12:highlight?1:.8
    g.beginPath()
    let last=null
    for(const p of q.path){
     if(p[2]>(byArea?q.at:q.live+(+$('stSeconds').value)*q.rate))break
     const x=X(p[0]),y=Y(p[1])
     if(!last||p[2]-last[2]>q.rate||Math.hypot(p[0]-last[0],p[1]-last[1])>300)g.moveTo(x,y)
     else g.lineTo(x,y)
     last=p
    }
    if(!last)continue
    g.stroke()
    g.beginPath();g.arc(X(last[0]),Y(last[1]),6,0,2*Math.PI);g.fill()
   }
   g.globalAlpha=1
  }
  drawRoutes()
  const list=$('stList')
  const highlight=e=>{const btn=e.target.closest('button[data-path]');drawRoutes(btn?queue[+btn.dataset.path]:null)}
  list.onmouseover=list.onfocusin=highlight
  list.onmouseleave=list.onfocusout=()=>drawRoutes()
 }
 function more(){
  const list=$('stList'),until=Math.min(count+40,queue.length)
  for(;count<until;count++){
   const i=count,q=queue[i],b=button('',()=>watch(i)),label=el('b',q.side===3?'CT':'T')
   label.style.color=color(q.side);b.title=q.f.File;b.dataset.path=i
   const date=new Date(q.f.Imported).toLocaleDateString(sv?'sv-SE':'en-GB')
   const outcome=el('span',q.won?tr('Won','Vinst'):tr('Lost','Förlust'))
   if(q.won)outcome.className='stWin'
   b.append(label,el('strong',mapName(q.f)+' · R'+q.num),el('small',date+' · '+q.name),el('span',q.k+'K / '+q.d+'D'+(q.attempt?' · 1v'+q.attempt:'')),outcome,el('b','▶ +'+time((q.at-q.live)/q.rate)))
   list.append(b)
  }
  if(count<queue.length){const b=button(tr('Show more','Visa fler'),()=>{b.remove();more()});list.append(b)}
 }
 $('stFirst').onclick=()=>watch(0)
 function watch(i){
  if(!queue[i])return
  const next={items:queue,i,options:filters()}
  close();jumpTo(next)
 }
 async function jumpTo(next){
  const q=next.items[next.i],repeat=$('stLoop').checked
  if(!q||busy||encoding)return
  if(data?.Key!==q.f.Key){
   if(document.fullscreenElement)await document.exitFullscreen()
   await loadFile({name:q.f.File},'open?key='+q.f.Key,q.id)
  }
  if(data?.Key!==q.f.Key||!rec||!data.Players[q.id])return
  cameraUI.release();halt();audio.pause();disableFree();select(data.Players[q.id])
  session=next;bar.hidden=false;$('stLoop').checked=repeat
  $('stBack').disabled=next.i===0;$('stNext').disabled=next.i===next.items.length-1
  const where=next.options.kind==='position'?studyArea(q,+next.options.checkpoint)?.label:''
  $('stFocus').textContent=q.name+(where?' · '+where+' · '+next.options.checkpoint+' s':'')+' · '+kinds[next.options.kind]+' · R'+q.num+' · '+(q.side===3?'CT':'T')+' · '+(next.i+1)+' / '+next.items.length
  matchViews.open('replay');follow.checked=true
  if(view3){engine.zoomTo(2);modeButtons()}
  else{zoom=2;zoomOut.textContent='200%'}
  goTo(q.start)
 }
 $('stBack').onclick=()=>jumpTo({...session,i:session.i-1})
 $('stNext').onclick=()=>jumpTo({...session,i:session.i+1})
 $('stReturn').onclick=()=>open(session.items[session.i].id,session.options)
 $('stRepeat').onclick=()=>{halt();goTo(session.items[session.i].start);toggle()}
 $('stLoop').onchange=()=>{if($('stLoop').checked) $('stRepeat').click()}
 $('stExit').onclick=()=>{halt();endStudy();restoreReplay();draw()}
 function boundary(t){
  if(!session)return t
  const q=session.items[session.i]
  if($('stLoop').checked)return t>=q.stop||t<q.start?q.start:t
  if(t>=q.stop&&tick<q.stop){halt();return q.stop}
  return t
 }
 return {open,close,endStudy,boundary,changed(){if(session&&session.items[session.i].id!==selected?.ID)endStudy()}}
})()
