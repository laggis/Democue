// Timeline is measured in server ticks. Match audio is a separate, compact stream.
(()=>{
const sv=document.documentElement.lang==='sv',tr=(en,se)=>sv?se:en
const node=document.createElement('article')
node.id='replayBox'
node.innerHTML=`<details id=rpDetails><summary>Replay <small id=rpSummary></small></summary>
<div id=rpMessage><p id=rpMissing></p><button id=rpImport>${tr('Choose original demo','Välj originaldemo')}</button></div>
<div id=rpMain hidden>
<div id=rpViews><button id=rp2 aria-pressed=true>2D Replay</button><button id=rp3 aria-pressed=false>3D Replay · Beta</button><button id=rpNative aria-pressed=false>CS2 Replay · Beta</button>
<label id=rpNameTags hidden><input type=checkbox id=rpNames checked>${tr('Names','Namn')}</label><div id=rpFly hidden><label title="${tr('Smooth the follow camera','Mjuka upp följkameran')}"><input id=rpSmooth type=checkbox checked>${tr('Smooth follow','Mjuk följning')}</label><button id=rpClose>${tr('Close-up','Närvy')}</button><label><input id=rpFree type=checkbox>${tr('Free camera','Fri kamera')}</label><select id=rpFlySpeed aria-label="${tr('Camera speed','Kamerahastighet')}"><option value=".4">${tr('Slow','Långsam')}</option><option value="1" selected>${tr('Normal','Normal')}</option><option value="2.5">${tr('Fast','Snabb')}</option></select><small>WASD · Q/E ↕</small></div><small id=rp3msg role=status></small></div>
<div id=nativeView hidden></div><div id=rpStandard>
<div id=mapBar hidden>
<select id=mapSource aria-label="${tr('Map source','Kartkälla')}"><option value=routes>${tr('Recorded paths','Rörelsespår')}</option><option value=geometry>${tr('Local map','Lokal karta')}</option></select>
<button id=mapPick>${tr('Choose map','Välj karta')}</button><input id=mapFile type=file accept=".vpk,.obj" hidden>
<select id=mapCut aria-label="${tr('Floor view','Våningsvy')}"><option value=all>${tr('All floors','Alla våningar')}</option><option value=player>${tr("Player level","Spelarens nivå")}</option><option value=auto>${tr('Cut above player','Skär ovanför spelaren')}</option><option value=slice>${tr('Height slice','Höjdsnitt')}</option></select>
<input type=range id=mapSlice aria-label="${tr('Height','Höjd')}" step=1 hidden><small id=mapHeight hidden></small>
<small id=mapStatus role=status></small><button id=mapStop hidden>${tr('Cancel','Avbryt')}</button></div>
<div class=between id=rpBar><div class=tools>
<select id=rpRound aria-label="${tr('Round','Runda')}"></select>
<button id=rpLive>${tr('Skip freeze time','Hoppa över frystid')}</button>
<b id=rpTicks></b></div>
<div class=tools><label><input id=rpTrail type=checkbox checked>${tr('Trails','Spår')}</label>
<label><input id=rpLabels type=checkbox checked>${tr('Places','Platser')}</label>
<label><input id=rpFollow type=checkbox>${tr('Follow','Följ')}</label>
<select id=rpMode aria-label="${tr('Replay audio','Replayljud')}"><option value=off>${tr('Sound off','Ljud av')}</option><option value=solo>${tr('Selected voice','Vald röst')}</option><option value=ct>${tr('CT voices','CT-röster')}</option><option value=t>${tr('T voices','T-röster')}</option><option value=all>${tr('All voices','Alla röster')}</option></select>
<div class=camTools><button id=rpMinus aria-label="Zoom −">−</button><span id=rpZoom>100%</span><button id=rpPlus aria-label="Zoom +">+</button><button id=rpReset>${tr('Reset','Återställ')}</button></div><button id=rpFull>${tr('Fullscreen','Helskärm')}</button></div></div>
<div id=rpInsights><b id=rpCT></b><b id=rpT></b><span id=rpBomb></span><span id=rpFeed></span>
<label title="${tr('Show active weapon and utility','Visa aktivt vapen och granater')}"><input type=checkbox id=rpGear>${tr('Loadout','Utrustning')}</label>
<label><input type=checkbox id=rpMoney>${tr('Cash / gear value','Pengar / utrustningsvärde')}</label>
<label><input id=rpShow type=checkbox checked>Killfeed</label>
<button id=rpOnly aria-pressed=false title="${tr('Filter events and timeline only. Killfeed always shows all kills.','Filtrera händelser och tidslinje. Killfeeden visar alla typer av elimineringar.')}"></button>
<select id=rpEvents aria-label="${tr('Match events','Matchhändelser')}"></select><button id=rpNextEvent>${tr('Next event','Nästa händelse')}</button></div>
<p id=rpUpgrade hidden>${tr('Reimport this exact file to add events, scores and economy.','Importera samma fil igen för händelser, ställning och ekonomi.')}<button id=rpReload>${tr('Choose demo','Välj demo')}</button></p>
<div id=rpGrid><div id=rpMap><canvas id=rpCanvas aria-label="${tr('Movement map','Rörelsekarta')}"></canvas><div id=rpMovement hidden></div><div id=rpKills></div></div><div id=rpPeople></div></div>
<div id=rpLegend><span>Headshot</span><span>${tr('Other kill','Annan eliminering')}</span><span>${tr('Voice','Tal')}</span></div><div id=rpTimeline><canvas id=rpScale></canvas><input id=rpSeek type=range step=1 aria-label="${tr('Match time','Matchtid')}"></div>
<div class=between><div class=tools><button id=rpBack>−5 s</button><button id=rpPlay class=primary></button><button id=rpForward>+5 s</button>
<select id=rpRate aria-label="${tr('Replay speed','Uppspelningshastighet')}">${[.25,.5,1,2,4,8].map(x=>'<option '+(x===1?'selected':'')+' value="'+x+'">'+x+'×</option>').join('')}</select>
<span id=rpClock></span></div>
<div class=tools><span id=rpSilent hidden>${tr('No playable voice tracks','Inga spelbara röstspår')}</span><span id=rpPlayer></span><button id=rpVoice></button><button id=rpReport>${tr('+ Tick to report','+ Tick i rapport')}</button></div></div>
<p id=rpHint>${tr('Scroll to zoom, drag to pan. A green microphone marks recorded speech. Routes combine all floors and are not exact walls. Audio sync is approximate.','Skrolla för zoom och dra för att panorera. Grön mikrofon visar inspelat tal. Spåren visar alla våningar tillsammans utan exakta väggar. Ljudsynkningen är ungefärlig.')}</p>
<p id=rpEarlier hidden>${tr('P indicates an earlier attempt with a repeated round number. It is still available on the timeline.','P visar ett tidigare försök med upprepat rundnummer. Det finns kvar på tidslinjen.')}</p></div></div></details>`
$('board').before(node)
const panel=$('rpDetails'),cv=$('rpCanvas'),g=cv.getContext('2d'),base=document.createElement('canvas'),bg=base.getContext('2d')
const jump=el('button',tr('Show in replay','Visa i replay'));jump.id='rpJump';$('cite').before(jump)
let rec=null,frames=[],rounds=[],people=[],origin=0,end=0,tick=0,rate=64,moving=false,raf=0,previous=0,stage=null,now=[],scale=1,ox=0,oy=0,points=[],sideKey='',lastPaint=0
let bounds
const ct='#88c8ff',tt='#ffbd76',color=s=>s===3?ct:tt
function upper(list,key,value){
 let l=0,h=list.length
 while(l<h){let i=(l+h)>>1;if(key(list[i])<=value)l=i+1;else h=i}
 return l-1
}
let progressKey='',progressTimer=0,dirtyProgress=false,lastProgress=''
function saveProgress(closing=false){
 clearTimeout(progressTimer);progressTimer=0
 if(!dirtyProgress||!progressKey||!rec||progressKey!==data?.Key)return
 dirtyProgress=false
 const key=progressKey,atEnd=tick>=end||tick<=origin
 const body=JSON.stringify({Tick:atEnd?0:Math.round(tick),Seconds:atEnd?0:(tick-origin)/rate})
 if(body===lastProgress)return
 lastProgress=body
 const url='position?key='+key
 if(closing){fetch(url,{method:'POST',headers:{'X-DemoCue':'1'},body,keepalive:true}).catch(()=>{});return}
 pending=pending.then(()=>api(url,body)).catch(e=>{if(progressKey===key){lastProgress='';dirtyProgress=true};problem(e)})
}
function noteProgress(){
 if(!rec||$('work').dataset.view!=='replay'||!progressKey)return
 dirtyProgress=true
 if(!progressTimer)progressTimer=setTimeout(()=>{progressTimer=0;saveProgress()},1500)
}
window.addEventListener('pagehide',()=>saveProgress(true))
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveProgress(true)})
function halt(){
 saveProgress()
 moving=false;cancelAnimationFrame(raf);silence()
 $('rpPlay').textContent=tr('Play','Spela')
}
function reset(){
 setDemoRoomLink($('matchRoomLink'),'')
 context96.stop();review97.reset()
 chatMatch=null;chatResults=null;$('chat').replaceChildren();if($('chatTools'))$('chatTools').hidden=true
 voiceOwner=null;copySequence++;receipt.textContent=''
 cameraUI.reset()
 saveProgress();progressKey=lastProgress="";dirtyProgress=false
 matchViews.resetView();study.endStudy()
 clearTimeline();speechUI.reset();matchTools.clear()
 reelUI.reset()
 leaveNative()
 resetMap()
 exit3(false);engine?.dispose();engine=null
 clearClip();halt();geometry='';panel.open=false;rec=null;silence(true);dragMap=null
 people=[];frames=[];rounds=[];now=[];points=[];sideKey='';stage=null
 $('rpPeople').replaceChildren()
 incidents=[];filtered=[];balances=[];areas=[];analysis=null;anBase=null
 for(const id of ['anTable','anList','evList','cMixer'])$(id).replaceChildren()
 for(const canvas of [cv,base,$('cDraft')])canvas.width=canvas.height=1

}
let incidents=[],lastEvent='',balances=[]
const pick=$('rpEvents')
function describe(e){
 if(e.Kind==='kill')return (e.Actor||'—')+' → '+(e.Target||'—')+(e.HS?'   · Headshot':'')+[e.Item,...flags(e)].filter(Boolean).map(x=>' · '+x).join('')
 const label={plant:tr('Planted','Planterad'),defuse:tr('Defused','Desarmerad'),explode:tr('Exploded','Exploderad')}
 return [label[e.Kind],e.Site,e.Actor].filter(Boolean).join(' · ')
}
function setupEvents(){
 const audioOK=people.some(p=>p?.Marks?.length)
 mode.hidden=$('rpVoice').hidden=!audioOK
 $('rpSilent').hidden=audioOK
 $('rpUpgrade').hidden=!!rec.Version
 $('rpInsights').hidden=!rec.Version
 $('rpMoney').parentElement.hidden=!rec.Economy?.length
 $('rpMoney').checked=false
 incidents=(rec.Events||[]).filter(e=>e.Tick>=origin&&e.Tick<=end).sort((a,b)=>a.Tick-b.Tick)
 lastEvent='';balances=[]
 feed.replaceChildren()
 show.checked=!prefs.HideFeed
 $('rpLegend').hidden=!rec.Version
 $('rpLegend').lastElementChild.hidden=!audioOK
 const hasGear=!!rec.Gear?.length
 gearToggle.parentElement.hidden=!hasGear
 gearToggle.checked=hasGear&&!prefs.HideGear
 $('rpUpgrade').hidden=hasGear&&rec.Version>=5
 $('rpUpgrade').firstChild.textContent=hasGear?tr('Reimport this file for airborne and crouch data. ','Importera samma fil igen för att visa luftläge och hukning. '):tr('Reimport this exact file to add loadouts and any missing replay details. ','Importera samma fil igen för utrustning och andra saknade replaydetaljer. ')
 hsOnly=false;refreshEvents()
}
pick.onchange=()=>{if(pick.value!=='')goTo(filtered[+pick.value].Tick);pick.value=''}
$('rpNextEvent').onclick=()=>{let e=filtered.find(e=>e.Tick>tick);if(e)goTo(e.Tick)}
$('rpMoney').onchange=()=>draw()
const only=$('rpOnly'),feed=$('rpKills'),show=$('rpShow')
const targetIcon='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="M10 0v5m0 10v5M0 10h5m10 0h5"/><circle cx="10" cy="10" r="1.5" fill="currentColor"/></svg>'
const flags=e=>[e.Wall&&'▥ Wallbang',e.NoScope&&'◎ No scope',e.Flash&&'☀ Flash assist'].filter(Boolean)
let filtered=[],hsOnly=false
function refreshEvents(){
 filtered=hsOnly?incidents.filter(e=>e.HS):incidents
 only.setAttribute('aria-pressed',String(hsOnly))
 only.innerHTML=targetIcon
 only.append(document.createTextNode('Headshots · '+incidents.filter(e=>e.HS).length))
 pick.replaceChildren(new Option((hsOnly?'Headshots':tr('All events','Alla händelser'))+' ('+filtered.length+')',''))
 filtered.forEach((e,i)=>pick.add(new Option(time((e.Tick-origin)/rate)+'   '+describe(e),i)))
 pick.disabled=!filtered.length
 $('rpNextEvent').textContent=hsOnly?tr('Next headshot','Nästa headshot'):tr('Next event','Nästa händelse')
 lastEvent=''
}
only.onclick=()=>{hsOnly=!hsOnly;refreshEvents();drawScale();draw()}
show.onchange=()=>{prefs.HideFeed=!show.checked;saveSettings();lastEvent='';draw()}
const feedSeconds=8
function renderFeed(idx,expired){
 feed.replaceChildren()
 if(!show.checked)return
 for(let j=idx;j>expired&&feed.childElementCount<5;j--){
 let e=incidents[j]
 if(e.Tick<stage.Start)break
 if(e.Kind!=='kill')continue
 let row=el('div','');row.className='entry'+(e.HS?' hs':'')
 function name(n,s){
 let b=el('b',n||'—')
 if(!s){let ids=people.map((p,i)=>p.Name===n?i:-1).filter(i=>i>=0);if(ids.length===1)s=stage.sides[ids[0]]}
 if(s===2||s===3)b.style.color=color(s)
 return b
 }
 row.append(name(e.Actor,e.ActorSide))
 if(e.Item){let item=el('span',e.Item);item.className='item';row.append(item)}
 row.append(el('span','→'),name(e.Target,e.TargetSide))
 for(let flag of flags(e))row.append(el('span',flag.split(' ')[0]))
 if(e.HS){let mark=el('span','');mark.className='hsMark';mark.innerHTML=targetIcon;mark.append('Headshot');row.append(mark)}
 feed.prepend(row)
 }
}
function insights(){
 if(!rec.Version)return
 let idx=upper(incidents,e=>e.Tick,tick),active=incidents[idx]
 // Advance the left edge even when no new event arrives.
 const expired=upper(incidents,e=>e.Tick,tick-rate*feedSeconds)
 let key=stage.Start+'/'+idx+'/'+expired
 if(key!==lastEvent){
 lastEvent=key
 $('rpNextEvent').disabled=!filtered.length||tick>=filtered.at(-1).Tick;renderFeed(idx,expired)
 let score=stage.Score
 $('rpCT').textContent='CT  '+(score?.[0]??'–')
 $('rpT').textContent=(score?.[1]??'–')+'  T'
 let latest=active&&active.Tick>=stage.Start&&idx>expired
 $('rpFeed').textContent=latest?describe(active):tr('Round ','Runda ')+stage.label
 let bomb=incidents.slice(0,idx+1).reverse().find(e=>e.Tick>=stage.Start&&e.Kind!=='kill')
 $('rpBomb').textContent=bomb?.Kind==='plant'?tr('Planted ','Planterad ')+bomb.Site:''
 }
 if($('rpMoney').checked){
 let rows=rec.Economy||[],row=rows[upper(rows,v=>v[0],tick)]
 balances=[]
 if(row&&row[0]>=stage.Start)for(let i=1;i<row.length;i+=3)balances[row[i]]='$'+row[i+1]+' / $'+row[i+2]
 }
}

$('rpReload').onclick=()=>$('file').click()
function mount(){
 reset()
 setDemoRoomLink($('matchRoomLink'),data.File)
 matchTools.mount()
 initAnalysis()
 rec=data.Replay
 matchViews.open('review',false)
 applyCustom();exportDefaults()
 let ok=!!rec?.Frames?.length
 $('rpMain').hidden=!ok;$('rpMessage').hidden=ok;jump.hidden=!ok
 $('rpSummary').textContent=ok?tr('Recorded movement','Inspelade rörelser'):tr('No positions saved','Inga positioner sparade')
 $('rpMissing').textContent=tr('For matches saved before v0.4, import the same demo file again. Demos without player positions support audio review only.','För äldre matcher, importera samma demofil igen. Om demon saknar spelarpositioner kan du bara granska ljud och matchdata.')
 if(!ok){rec=null;return}
 frames=rec.Frames;rate=rec.Rate||64;people=rec.IDs.map(id=>data.Players[id])
 origin=frames[0][0];end=frames.at(-1)[0]
 let parsed=cueRounds(rec.Rounds,origin,end)
 rounds=parsed.list
 $('rpEarlier').hidden=!parsed.earlier
 for(let r of rounds)r.sides=[]
 let ri=0
 for(let f of frames){
 while(ri+1<rounds.length&&rounds[ri+1].Start<=f[0])ri++
 for(let j=1;j<f.length;j+=7)rounds[ri].sides[f[j]]=f[j+4]
 }
 for(let i=0;i<people.length;i++){
 let side=people[i]?.Side
 for(let r of rounds){side=r.sides[i]||side;r.sides[i]=side}
 }
 areas=Object.entries(rec.Places||{}).filter(([k,a])=>a[2]&&k!=='undefined').sort((a,b)=>b[1][2]-a[1][2]).map(([k,[x,y,n]])=>[k.replace(/Bombsite([AB])/i,'$1').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^(CT|T)Spawn/,'$1 Spawn'),x/n,y/n])
 restoreReplay();setupEvents();buildTimeline()
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
 for(let f of frames)for(let j=1;j<f.length;j+=7){
 let x=f[j+1],y=f[j+2];minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
 bounds=[minX,maxX,minY,maxY]
 $('rpSeek').min=origin;$('rpSeek').max=end
 $('rpRound').replaceChildren(...rounds.map((s,i)=>new Option((s.before?s.label+' · R'+s.Num:tr('Round ','Runda ')+s.Num)+(s.Winner?'  ·  '+(s.Winner===3?'CT':'T'):''),i)))
 let first=rounds.find(r=>!r.before)||rounds[0];tick=clamp(first.Live||first.Start,origin,end)
 progressKey=data.Key;cameraUI.fill()
 if(data.ResumeTick>origin&&data.ResumeTick<end)tick=data.ResumeTick
 $('rpSummary').textContent=mapName(data)+'   ·   '+parsed.count+tr(' rounds',' rundor')+'   ·   '+time((end-origin)/rate)
}
let clipDensity=0
function fit(canvas){
 let w=canvas.clientWidth,h=canvas.clientHeight,d=canvas===cv&&clipDensity?clipDensity:Math.min(devicePixelRatio||1,2)
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 canvas.getContext('2d').setTransform(d,0,0,d,0,0)
}
let zoom=1,panX=0,panY=0,baseScale=1,baseX=0,baseY=0,dragMap=null,ignoreClick=false,areas=[],saveZoom
const follow=$('rpFollow'),mode=$('rpMode'),zoomOut=$('rpZoom')
let engine=null,view3=false,loading3=false
const hint2=$('rpHint').textContent
const free=$('rpFree'),keys=new Set()
let flight=0,previousFlight=0
function stopFlight(){
 keys.clear();cancelAnimationFrame(flight);flight=0;previousFlight=0
}
function disableFree(){free.checked=false;stopFlight()}
function fly(t){
 if(!view3||!free.checked||!panel.open||document.hidden||dialog.open||!keys.size){stopFlight();return}
 const dt=previousFlight?Math.min(.06,(t-previousFlight)/1000):.016
 previousFlight=t
 const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
 engine.move(axis('KeyD','KeyA'),axis('KeyW','KeyS'),axis('KeyE','KeyQ'),dt*Number($('rpFlySpeed').value))
 draw();flight=requestAnimationFrame(fly)
}
free.onchange=()=>{
 if(free.checked){follow.checked=false;persistReplay()}
 else stopFlight()
}
document.addEventListener('keydown',e=>{
 if(!view3||!free.checked||!panel.open||document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('textarea,select,input:not([type=checkbox]),[contenteditable]'))return
 if(!/^Key[WASDQE]$/.test(e.code))return
 e.preventDefault();keys.add(e.code);if(!flight)flight=requestAnimationFrame(fly)
})
document.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',stopFlight)
document.addEventListener('visibilitychange',stopFlight)
function lockPlayer(p){
 if(!view3||!p)return
 disableFree();select(p);follow.checked=true
 if(engine.zoom<3)engine.zoomTo(3)
 modeButtons();persistReplay();draw()
}
$('rpSmooth').onchange=()=>draw()
$('rpClose').onclick=()=>{
 if(!view3||!selected)return
 disableFree();follow.checked=true;engine.close();modeButtons();persistReplay();draw()
}
cv.ondblclick=e=>{
 if(!view3||ignoreClick)return
 const i=engine.hit(e.offsetX,e.offsetY)
 if(i!=null)lockPlayer(people[i])
}

const mapBar=$('mapBar'),source=$('mapSource'),statusMap=$('mapStatus'),cut=$('mapCut'),slice=$('mapSlice')
let mapTask=null,heightReady=false,timeoutMap,metaMap=null
const mapID=()=>String(data.Map||'').replaceAll('\\','/').split('/').pop().toLowerCase()
function cancelMap(){
 clearTimeout(timeoutMap);mapTask?.terminate();mapTask=null;clipLabels()
 $('mapStop').hidden=true
}
function resetMap(){
 cancelMap();heightReady=false;metaMap=null;source.value='routes';
 statusMap.textContent='';cut.value='all';slice.hidden=true
}
function syncMap(){
 const on=source.value==='geometry'&&metaMap
 engine?.chooseMap(!!on)
 slice.hidden=cut.value!=='slice'
 $('mapHeight').textContent='Z '+slice.value
 if(view3)$('rpHint').textContent=tr('Double-click to follow. Drag to rotate. Right-drag to pan. Scroll to zoom. ','Dubbelklicka för att följa. Dra för att rotera. Högerdra för panorering. Skrolla för zoom. ')+(on?tr('Local geometry. Missing objects or different map versions may cause gaps.','Lokal geometri. Saknade objekt eller annan kartversion kan ge avvikelser.'):tr('Estimated paths only. No exact walls.','Uppskattade rörelsespår utan exakta väggar.'))
 $('mapHeight').hidden=slice.hidden
}
function showMapInfo(){
 statusMap.textContent=metaMap?metaMap.kind+' · '+metaMap.count.toLocaleString(sv?'sv-SE':'en-US')+tr(' triangles',' trianglar')+(metaMap.score!=null?' · '+tr('Floor match ','Golvträff ')+metaMap.score+'%':'')+(metaMap.low?tr(' · Low coverage',' · Låg täckning'):'')+(metaMap.partial?tr(' · Some objects missing',' · Vissa objekt saknas'):''):''
}
function mapError(reason){
 cancelMap()
 if(!metaMap)source.value='routes'
 const id=mapID()
 const text={
 missing:tr('Choose '+id+'.vpk from game/csgo/maps.','Välj '+id+'.vpk från game/csgo/maps.'),
 mismatch:tr('Map mismatch. Expected '+id+'.','Fel karta. Välj '+id+'.'),
 limit:tr('Map exceeds size limit.','Kartan överskrider storleksgränsen.'),
 timeout:tr('Loading timed out.','Tidsgränsen för inläsning nåddes.')
 }
 statusMap.textContent=(text[reason]||tr('Unable to decode this file. Select a trusted standalone map VPK or OBJ.','Filen kunde inte läsas. Välj en betrodd fristående VPK eller OBJ.'))
}
function readMap(file=null){
 cancelMap()
 const name=mapID()
 if(!/^[a-z0-9_-]+$/.test(name))return mapError('mismatch')
 if(file&&!file.name.toLowerCase().endsWith('.obj')&&file.name.toLowerCase()!==name+'.vpk')return mapError('mismatch')
 $('mapStop').hidden=false
 statusMap.textContent=tr('Reading local map…','Läser lokal karta…')
 let job
 try{job=mapTask=new Worker(new URL('mapworker.mjs',document.baseURI),{type:'module'})}catch{return mapError('invalid')}
 clipLabels()
 timeoutMap=setTimeout(()=>mapError('timeout'),120000)
 job.onerror=()=>{if(job===mapTask)mapError('invalid')}
 job.onmessage=({data:m})=>{
  if(mapTask!==job)return
  if(m.error)return mapError(m.error)
  if(m.files){statusMap.textContent=tr('Local resources · ','Lokala resurser · ')+m.files;return}
  cancelMap()
  if(!engine||encoding){statusMap.textContent=tr('Retry after export.','Försök igen efter export.');return}
  try{
   engine.loadMap(m)
   const low=m.score!=null&&m.score<55&&samples.size>=25
   metaMap={kind:m.kind,count:m.idx.length/3,partial:m.partial,score:m.score,low}
   source.value=low?'routes':'geometry';cut.value='all'
   syncMap();showMapInfo();draw()
  }catch{mapError('invalid')}
 }
 const samples=new Map()
 for(let n=0;n<frames.length;n+=Math.max(1,Math.floor(frames.length/2000))){
  const f=frames[n]
  for(let i=1;i<f.length;i+=7){
   const x=f[i+1],y=f[i+2],z=f[i+3],cell=Math.floor(x/128)*65536+Math.floor(y/128)
   if(!samples.has(cell))samples.set(cell,[x,y,z])
  }
 }
 job.postMessage({name,key:data.Key,file,bounds,points:[...samples.values()]})
}
$('mapPick').onclick=()=>$('mapFile').click()
$('mapFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)readMap(f)}
$('mapStop').onclick=()=>{
 cancelMap()
 if(!metaMap)source.value='routes'
 showMapInfo();syncMap();draw()
}
source.onchange=()=>{
 if(source.value==='geometry'&&!metaMap){readMap();return}
 if(mapTask)cancelMap()
 showMapInfo();syncMap();draw()
}
cut.onchange=slice.oninput=()=>{syncMap();draw()}
function enterMap(){
 if(!heightReady){
  let low=Infinity,high=-Infinity
  for(const f of frames)for(let j=4;j<f.length;j+=7){low=Math.min(low,f[j]);high=Math.max(high,f[j])}
  slice.min=Math.floor(low-64);slice.max=Math.ceil(high+128);slice.value=Math.round((low+high)/2)
  heightReady=true
 }
 syncMap()
}

function modeButtons(){
 cameraUI.mode()
 mapBar.hidden=!view3
 $('rpFly').hidden=!view3; $('rpMovement').hidden=!view3
 $('rp2').setAttribute('aria-pressed',String(!view3))
 $('rp3').setAttribute('aria-pressed',String(view3))
 $('rpNameTags').hidden=!view3
 $('rp3').disabled=loading3
 zoomOut.textContent=Math.round(100*(view3?engine.zoom:zoom))+'%'
 $('rpHint').textContent=view3?tr('Double-click a player to follow. Drag to rotate and tilt. Right-drag to pan. Scroll to zoom. Approximate surfaces from player routes. No exact walls.','Dubbelklicka för att följa en spelare. Dra för att rotera och luta. Dra med höger musknapp för panorering. Skrolla för zoom. Ytorna bygger på spelarnas spår och saknar exakta väggar.'):hint2
 if(view3)syncMap()
}
function exit3(error){
 disableFree()
 view3=false;loading3=false;dragMap=null
 modeButtons()
 $('rp3msg').textContent=error?tr('3D needs WebGL 2. Try hardware acceleration or continue in 2D.','3D kräver WebGL 2. Prova maskinvaruacceleration eller fortsätt i 2D.'):''
}
$('rp2').onclick=()=>{leaveNative();exit3(false);layout()}
$('rp3').onclick=enter3
async function enter3(){
 leaveNative();layout()
 if(!rec||view3||loading3)return
 const old=rec
 loading3=true;modeButtons()
 $('rp3msg').textContent=tr('Building 3D view…','Bygger 3D-vy…')
 try{
  const {createScene}=await import('./scene.js')
  if(old!==rec||!loading3)return
  if(!engine)engine=createScene(frames,bounds,people,rate)
  view3=true;loading3=false;dragMap=null
  $('rp3msg').textContent=''
  modeButtons();enterMap();draw()
 }catch(e){if(old===rec){console.warn(e);exit3(true);draw()}}
}
$('rpNames').onchange=draw
cv.oncontextmenu=e=>{if(view3)e.preventDefault()}

function persistReplay(){
 Object.assign(prefs,{Zoom:zoom,Follow:follow.checked,Labels:$('rpLabels').checked,Trails:$('rpTrail').checked,Mode:mode.value,Rate:$('rpRate').value})
 saveSettings()
}
function restoreReplay(){
 zoom=clamp(prefs.Zoom||1,1,5);panX=panY=0
 follow.checked=!!prefs.Follow;$('rpLabels').checked=prefs.Labels;$('rpTrail').checked=prefs.Trails
 mode.value=prefs.Mode||'off';if(!mode.value)mode.value='off'
 $('rpRate').value=prefs.Rate||'1';if(!$('rpRate').value)$('rpRate').value='1'
 zoomOut.textContent=Math.round(100*zoom)+'%'
}
function zoomAt(z,x=cv.clientWidth/2,y=cv.clientHeight/2){
 if(view3){engine.zoomTo(z);modeButtons();draw();return}
 let n=clamp(z,1,5),k=n/zoom
 panX=x-cv.clientWidth/2-(x-cv.clientWidth/2-panX)*k
 panY=y-cv.clientHeight/2-(y-cv.clientHeight/2-panY)*k
 zoom=n;zoomOut.textContent=Math.round(100*zoom)+'%';draw()
 clearTimeout(saveZoom);saveZoom=setTimeout(persistReplay,140)
}
$('rpMinus').onclick=()=>zoomAt((view3?engine.zoom:zoom)/1.25)
$('rpPlus').onclick=()=>zoomAt((view3?engine.zoom:zoom)*1.25)
$('rpReset').onclick=()=>{disableFree();follow.checked=false;if(view3)engine.reset();zoomAt(1);if(!view3){panX=panY=0;draw()}persistReplay()}
follow.onchange=()=>{if(follow.checked)disableFree();if(follow.checked&&(view3?engine.zoom:zoom)<1.5)zoomAt(2);draw();persistReplay()}
cv.onwheel=e=>{e.preventDefault();zoomAt((view3?engine.zoom:zoom)*Math.pow(1.16,-Math.sign(e.deltaY)),e.offsetX,e.offsetY)}
cv.onpointerdown=e=>{
 if((e.button!==0&&!(view3&&e.button===2))||dragMap)return
 ignoreClick=false;dragMap={pan:e.button===2||e.shiftKey,x:e.clientX,y:e.clientY,a:panX,b:panY,id:e.pointerId}
 cv.setPointerCapture(e.pointerId)
}
cv.onpointermove=e=>{
 if(!dragMap||dragMap.id!==e.pointerId)return
 let dx=e.clientX-dragMap.x,dy=e.clientY-dragMap.y
 if(!ignoreClick&&Math.hypot(dx,dy)<4)return
 if(view3){
  ignoreClick=true
  if(dragMap.pan){follow.checked=false;engine.pan(dx,dy)}else engine.rotate(dx,dy)
  dragMap.x=e.clientX;dragMap.y=e.clientY;draw();return
 }
 ignoreClick=true;follow.checked=false;panX=dragMap.a+dx;panY=dragMap.b+dy;cv.style.cursor='grabbing';draw()
}
cv.onpointerup=cv.onpointercancel=e=>{
 if(dragMap?.id!==e.pointerId)return
 dragMap=null;cv.style.cursor='grab';if(ignoreClick)persistReplay()
}
const full=$('rpFull')
function fullText(){
 let active=document.fullscreenElement===node||node.classList.contains('expanded')
 full.textContent=active?tr('Exit fullscreen','Lämna helskärm'):tr('Fullscreen','Helskärm')
 $('nativeFull').textContent=full.textContent
 full.setAttribute('aria-pressed',active);requestAnimationFrame(layout)
}
async function leaveFull(){
 if(document.fullscreenElement===node)await document.exitFullscreen()
 node.classList.remove('expanded');fullText()
}
full.onclick=async()=>{
 if(document.fullscreenElement||node.classList.contains('expanded'))return leaveFull()
 try{await node.requestFullscreen()}catch{node.classList.add('expanded')}
 fullText()
}
document.addEventListener('fullscreenchange',fullText)
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&node.classList.contains('expanded'))leaveFull()

})
let fixedMap=null
function camera(f,next,exportFrame,subject){
 let w=cv.clientWidth,h=cv.clientHeight,id=people.indexOf(subject)
 if(follow.checked){
 for(let j=1;j<f.length;j+=7)if(f[j]===id){
 let x=f[j+1],y=f[j+2]
 if(next&&next[0]-f[0]<rate/2)for(let k=1;k<next.length;k+=7)if(next[k]===id){
 let a=(tick-f[0])/(next[0]-f[0]),dx=next[k+1]-x,dy=next[k+2]-y
 if(Math.hypot(dx,dy)<150){x+=a*dx;y+=a*dy}break}
 panX=(w/2-baseX-x*baseScale)*zoom;panY=(h/2-baseY+y*baseScale)*zoom;break
 }}
 panX=clamp(panX,-w*zoom*.5,w*zoom*.5);panY=clamp(panY,-h*zoom*.5,h*zoom*.5)
 let x=w*(1-zoom)/2+panX,y=h*(1-zoom)/2+panY
 ox=x+baseX*zoom;oy=y+baseY*zoom;scale=baseScale*zoom
 const reuse=exportFrame&&!follow.checked
 if(reuse&&fixedMap){
  g.save();g.resetTransform();g.drawImage(fixedMap,0,0);g.restore();return
 }
 g.fillStyle='#080f17';g.fillRect(0,0,w,h)
 g.fillStyle='#101e2a'
 for(let i=x%30;i<w;i+=30)g.fillRect(i,0,1,h)
 for(let i=y%30;i<h;i+=30)g.fillRect(0,i,w,1)
 g.drawImage(base,x,y,w*zoom,h*zoom)
 if(reuse){
  fixedMap=document.createElement('canvas');fixedMap.width=cv.width;fixedMap.height=cv.height
  fixedMap.getContext('2d',{alpha:false}).drawImage(cv,0,0)
 }
}
function areaLabels(){
 if(!$('rpLabels').checked)return
 let used=[],w=cv.clientWidth,h=cv.clientHeight
 g.save();g.textAlign='center';g.textBaseline='middle'
 for(let [name,x,y] of areas){
 let u=X(x),v=Y(y),major=/^(A|B|CT Spawn|T Spawn|Middle)$/.test(name)
 g.font=(major?'700 13':'500 12')+'px Segoe UI,sans-serif'
 let width=g.measureText(name).width+14
 if(u<width/2||u>w-width/2||v<14||v>h-14)continue
 if(used.some(([a,b,c])=>Math.abs(a-u)<(width+c)/2&&Math.abs(v-b)<25))continue
 if(now.some(p=>p&&Math.abs(p.x-u)<width/2+12&&Math.abs(p.y-v)<24))continue
 used.push([u,v,width])
 g.fillStyle=major?'#0c1826e8':'#0a1119a8'
 g.beginPath();g.roundRect(u-width/2,v-10,width,20,4);g.fill()
 if(major){g.lineWidth=1;g.strokeStyle='#668498';g.stroke()}
 g.fillStyle=major?'#b4f2ee':'#ccd9e5';g.fillText(name,u,v)
 }
 g.restore()
}

const X=x=>ox+x*scale,Y=y=>oy-y*scale
let geometry=''
function layout(){
 if(!rec||!panel.open||!cv.clientWidth)return
 let key=[data.Key,cv.clientWidth,cv.clientHeight,devicePixelRatio,$('rpLabels').checked,$('rpScale').clientWidth].join('-')
 if(key===geometry){drawScale();draw();return}
 fixedMap=null;geometry=key;fit(cv);fit($('rpScale'))
 let w=cv.clientWidth,h=cv.clientHeight
 let density=Math.min(2.5,3200/Math.max(w,h));base.width=Math.round(w*density);base.height=Math.round(h*density);bg.setTransform(density,0,0,density,0,0)
 let [l,r,b,t]=bounds
 scale=Math.min((w-55)/Math.max(1,r-l),(h-55)/Math.max(1,t-b));ox=(w-(r+l)*scale)/2;oy=(h+(b+t)*scale)/2
 baseScale=scale;baseX=ox;baseY=oy
 // Union of recorded paths. No game textures or prebuilt map data.
 let paths=[],last=[]
 for(let f of frames)for(let j=1;j<f.length;j+=7){
 let id=f[j],x=f[j+1],y=f[j+2],a=last[id]
 if(a&&f[0]-a[0]<rate*.4&&Math.hypot(x-a[1],y-a[2])<180){if(Math.abs(a[1]-x)+Math.abs(a[2]-y)>0)paths.push([X(a[1]),Y(a[2]),X(x),Y(y)])}
 last[id]=[f[0],x,y]
 }
 bg.lineCap='round'
 for(let [width,shade] of [[154,'#456273'],[137,'#192b3b'],[105,'#263d50'],[54,'#2f495d']]){bg.lineWidth=Math.max(2,width*scale);bg.strokeStyle=shade;bg.beginPath()
 for(let i=0;i<paths.length;i++){let [x,y,a,b]=paths[i];bg.moveTo(x,y);bg.lineTo(a,b);if(i%96===95){bg.stroke();bg.beginPath()}}bg.stroke()}
 drawScale();draw()
}
function drawScale(){
 if(!rec||!panel.open)return
 let c=$('rpScale'),a=c.getContext('2d'),w=c.clientWidth
 a.clearRect(0,0,w,30);let px=k=>(k-origin)*w/Math.max(1,end-origin)
 for(let [i,s] of rounds.entries()){
 let x=px(s.Start),next=px(rounds[i+1]?.Start??end)
 a.fillStyle=s.before?'#4a465a':s.Winner===3?'#285680':s.Winner===2?'#775437':'#374656';a.fillRect(x,0,next-x-2,14)
 if(next-x>27){a.fillStyle='#ecf4ff';a.font='11px sans-serif';a.fillText(s.label,x+5,11)}
 }
 for(let e of filtered)if(e.Kind==='kill'){a.fillStyle=e.HS?'#ff7886':'#d2dfec';a.fillRect(px(e.Tick)-1,e.HS?16:18,e.HS?3:2,e.HS?7:4)}
 for(let m of audibleMarks()){a.fillStyle='#6fe4d8';a.fillRect(px(m.Tick),25,3,4)}
}
function draw(exportFrame=false,focusPlayer=selected){
 exportFrame=exportFrame===true
 if(!rec||!panel.open||!cv.clientWidth)return
 let index=Math.max(0,upper(frames,f=>f[0],tick)),f=frames[index],next=frames[index+1],r=Math.max(0,upper(rounds,s=>s.Start,tick))
 stage=rounds[r]
 if(!exportFrame){
 insights()
 $('rpRound').value=r;$('rpSeek').value=tick
 $('rpLive').disabled=!stage.Live
 $('rpTicks').textContent='Tick '+Math.floor(tick)
 $('rpClock').textContent=time((tick-origin)/rate)+' / '+time((end-origin)/rate)
 }
 if(!view3)camera(f,next,exportFrame,focusPlayer)
 now=[];points=[]
 for(let j=1;j<f.length;j+=7){
 let velocity={speed:0,sideways:0,forward:0},[i,x,y,z,side,hp,yaw]=f.slice(j,j+7)
 if(next&&next[0]-f[0]<rate/2){
 for(let k=1;k<next.length;k+=7)if(next[k]===i){
 let a=(tick-f[0])/(next[0]-f[0]),dx=next[k+1]-x,dy=next[k+2]-y
 if(Math.hypot(dx,dy)<150){
 if(!view3){x+=dx*a;y+=dy*a;z+=(next[k+3]-z)*a}
 else{
  const path=engine.motionSample(frames,index,j,k,a,rate,stage.Start,rounds[r+1]?.Start??Infinity)
  if(!path)break
  ;({x,y,z,dx,dy}=path)
  yaw=engine.angle(yaw,next[k+6],a)
  velocity=engine.localVelocity(dx,dy,(next[0]-f[0])/rate,yaw)
 }}
 break
 }}
 let pose={}
 if(view3){
  const hist=rec.Gear?.[i]||[],n=upper(hist,a=>a.Tick,tick)
  pose=engine.stance(hist,n,tick,rate)
 }
 now[i]={wx:x,wy:y,...pose,...velocity,motion:clamp(velocity.speed/220,0,1),x:X(x),y:Y(y),z,side,hp,yaw}
 }
 if(view3){
  try{
   engine.render({smooth:$('rpSmooth').checked,stageEnd:rounds[r+1]?.Start??Infinity,cutMode:cut.value,cutZ:Number(slice.value),g,cv,now,index,tick,rate,stage,chosen:people.indexOf(focusPlayer),following:follow.checked,names:$('rpNames').checked,areas:$('rpLabels').checked?areas:[],trails:$('rpTrail').checked,talking:i=>!!liveSegment(people[i],tick),mic})
   if(exportFrame)return
   const subject=now[people.indexOf(selected)]
   if(cut.value==='player'){
    $('mapHeight').hidden=false
    $('mapHeight').textContent=subject?'Z '+Math.round(subject.z)+' · ±96':tr('No player position · All floors','Spelarposition saknas · Alla våningar')
   }
   const badge=$('rpMovement')
   badge.hidden=!subject
   if(subject){
    const u=subject
    const label=u.landing>.35?tr('Landing','Landar'):u.air>.45?tr('Airborne','I luften'):u.duck>.5?tr('Crouched','Hukar'):u.speed<9?tr('Still','Stilla'):Math.abs(u.sideways)>.75?tr('Sidestep','Sidosteg'):u.forward<-.75?tr('Backwards','Bakåt'):u.speed>155?tr('Running','Springer'):tr('Walking','Går')
    const value=selected.Name.slice(0,20)+'  ·  '+label+'  ·  '+Math.round(u.speed)+' u/s'
    if(badge.textContent!==value)badge.textContent=value
   }
   $('rpClose').disabled=!subject
   roster();return
  }catch(e){if(exportFrame)throw Error(tr("Could not render 3D. Try a 2D view.","Kunde inte rendera 3D. Prova en 2D-vy."));console.warn(e);exit3(true);resetMap();engine.dispose();engine=null;draw();return}
 }
 areaLabels()
 let chosen=people.indexOf(focusPlayer)
 if($('rpTrail').checked){
 let previous=[]
 for(let k=index;k>=0&&frames[k][0]>=Math.max(stage.Start,tick-3*rate);k--){
 let row=frames[k]
 for(let j=1;j<row.length;j+=7){
 let id=row[j],x=X(row[j+1]),y=Y(row[j+2]),a=previous[id]
 if(a&&a[2]-row[0]<rate*.4&&Math.hypot(a[0]-x,a[1]-y)<180*scale){
 g.strokeStyle=color(row[j+4]);g.globalAlpha=(1-(tick-row[0])/(3*rate))*(id===chosen?1:.6)
 g.lineWidth=id===chosen?3:2;g.beginPath();g.moveTo(x,y);g.lineTo(a[0],a[1]);g.stroke()}
 previous[id]=[x,y,row[0]]
 }}
 g.globalAlpha=1
 }
 for(let id of [...people.keys()].sort((a,b)=>(a===chosen)-(b===chosen))){
 let u=now[id];if(!u)continue
 let {x,y,side,yaw}=u,rad=chosen===id?11:9
 if(chosen===id){g.beginPath();g.arc(x,y,16,0,Math.PI*2);g.strokeStyle='#6be4ed';g.lineWidth=1.5;g.stroke()}
 points.push([x,y,id]);g.save();g.translate(x,y);g.rotate(-yaw*Math.PI/180)
 g.fillStyle=color(side);g.beginPath();g.moveTo(rad+8,0);g.lineTo(rad-1,-5);g.lineTo(rad-1,5);g.fill();g.restore()
 g.beginPath();g.arc(x,y,rad,0,Math.PI*2);g.fillStyle=color(side);g.fill()
 g.lineWidth=2;g.strokeStyle=id===chosen?'#f4fcff':'#06121c';g.stroke()
 g.textAlign='center';g.fillStyle='#0a1622';g.font='bold 11px sans-serif';g.fillText(id+1,x,y+4)
 if(id===chosen){
 let label=people[id].Name.slice(0,22),w=g.measureText(label).width+12,dx=clamp(x,w/2,cv.clientWidth-w/2),dy=y<35?y+30:y-19
 g.fillStyle='#07101cee';g.fillRect(dx-w/2,dy-13,w,18);g.fillStyle='#fff';g.fillText(label,dx,dy)
 }}
 for(let [x,y,id] of points)if(liveSegment(people[id],tick))mic(x+16,y-14)
 if(!exportFrame)roster()
}
const gearToggle=$('rpGear')
gearToggle.onchange=()=>{prefs.HideGear=!gearToggle.checked;saveSettings();draw()}
const icons=[
 [1,tr('Smoke','Rök'),'#a9caff','M5 15C0 15 1 8 5 8C4 1 14 1 14 7C21 6 21 15 16 15Z'],
 [2,'Flash','#ffe997','M12 1L4 11H9L8 19L16 8H11Z'],
 [8,'HE','#ff9186','M8 5H12V2H8ZM10 6A6 6 0 1 0 10.1 6ZM12 3H16L18 6'],
 [16,'Molotov','#ffae62','M9 1Q18 7 15 14Q13 19 8 17Q1 15 6 7L8 10Q11 7 9 1Z'],
 [32,tr('Incendiary','Brandgranat'),'#ffae62','M9 1Q18 7 15 14Q13 19 8 17Q1 15 6 7L8 10Q11 7 9 1Z'],
 [64,tr('Decoy','Lockgranat'),'#b9a2ff','M4 10H6L8 4L11 16L13 10H17M2 5V15M18 5V15']
]
function paintGear(b,p,i,visible){
 const line=b.querySelector('.gearLine')
 line.hidden=!visible
 if(!visible){b.title=p.Name;line.sample=null;return}
 const history=rec.Gear[i]||[],s=now[i]?history[upper(history,x=>x.Tick,tick)]:null
 if(line.sample===s)return
 line.sample=s
 const active=s?.Active||'—',labels=[p.Name,active]
 line.replaceChildren(el('span',active))
 for(const [bit,label,tint,path] of icons){
 if(!(s?.Utility&bit))continue
 const n=bit===2&&(s.Utility&4)?2:1,tag=el('em','')
 tag.style.color=tint;tag.title=label+(n>1?' ×2':'');labels.push(tag.title)
 tag.innerHTML='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg>'
 if(n===2)tag.append('2')
 line.append(tag)
 }
 b.title=labels.join(' · ')
}
function roster(){
 const gearOn=gearToggle.checked
 $('rpPeople').classList.toggle('hasGear',gearOn)

 let sides=people.map((p,i)=>now[i]?.side||stage.sides[i]||p.Side)
 let id=stage.Start+'-'+sides.join(',')
 if(sideKey!==id){
 sideKey=id;$('rpPeople').replaceChildren()
 for(let s of [3,2]){
 let team=el('div',''),title=el('h3',s===3?'CT':'T');title.style.color=color(s);team.append(title)
 for(let [i,p] of people.entries()){
 if(sides[i]!==s)continue
 p.rpSide=s;let b=el('button','');b.style.setProperty('--side',color(s))
 let icon=el('i','');icon.innerHTML='<svg fill="none" stroke="currentColor" stroke-width="1.8" width="15" height="17" viewBox="0 0 16 20"><rect x="5" y="1" width="6" height="11" rx="3"/><path d="M2 8a6 6 0 0 0 12 0M8 14v5M5 19h6"/></svg>'
 const box=el('div',''),line=el('div','');box.className='identity';line.className='gearLine'
 box.append(el('span',p.Name),line)
 b.append(el('b',i+1),box,icon,el('small',''));b.title=p.Name
 b.ondblclick=()=>lockPlayer(p);b.onclick=()=>select(p);p.rpButton=b;team.append(b)}
 $('rpPeople').append(team)
 }}
 for(let [i,p] of people.entries()){
 let b=p.rpButton;if(!b)continue;paintGear(b,p,i,gearOn)
 b.classList.toggle('talking',!!liveSegment(p,tick));b.classList.toggle('active',p===selected);b.classList.toggle('out',!now[i])
 let cash=$('rpMoney').checked;b.classList.toggle('cash',cash)
 let text=cash?(balances[i]||'—'):now[i]?now[i].hp+' HP':'—'
 if(b.lastChild.textContent!==text)b.lastChild.textContent=text
 }
}
const tracks=new Map()
function silence(release=false){
 for(let a of tracks.values()){a.pause();if(release){a.removeAttribute('src');a.load();a.remove()}}
 if(release)tracks.clear()
}
function liveSegment(p,t){
 let list=p?.Marks;if(!list?.length)return null
 let i=upper(list,m=>m.Tick,t),m=list[i]
 if(!m)return null
 let pos=m.Offset+(t-m.Tick)/rate
 return pos<(list[i+1]?.Offset??p.Seconds)?[i,pos]:null
}
function teamAt(i,t){
 let r=rounds[Math.max(0,upper(rounds,s=>s.Start,t))]
 return r?.sides?.[i]||people[i]?.Side
}
function included(p,i,t){
 let m=mode.value
 return m==='solo'?p===selected:m==='all'||(m==='ct'&&teamAt(i,t)===3)||(m==='t'&&teamAt(i,t)===2)
}
function audibleMarks(){
 let list=[]
 people.forEach((p,i)=>{
 if(!p?.Marks)return
 for(let m of p.Marks)if(m.Tick>=origin&&m.Tick<=end&&(mode.value==='off'?p===selected:included(p,i,m.Tick)))list.push(m)
 })
 return list.sort((a,b)=>a.Tick-b.Tick)
}
function voiceControls(){
 let marks=audibleMarks()
 $('rpVoice').disabled=!marks.length
 $('rpVoice').textContent=marks.length?tr('Next voice','Nästa röst'):tr('No voice','Inget ljud')
 drawScale()
}
function setPlayer(){
 matchViews.changed();study.changed()
 matchTools.update()
 jump.nextElementSibling.hidden=!selected?.Marks?.length
 speechUI.refresh()
 reelUI.refresh()
 if(!rec||!selected)return
 $('rpPlayer').textContent=selected.Name
 voiceControls();draw();sync()
}
function sync(){
 if(!moving||mode.value==='off'){silence();return}
 let active=[]
 people.forEach((p,i)=>{
 if(!included(p,i,tick)||!p.vol)return
 let seg=liveSegment(p,tick)
 if(seg)active.push([p,seg])
 })
 for(let [id,a] of tracks)if(!active.some(([p])=>p.ID===id))a.pause()
 for(let [p,[i,pos]] of active){
 let a=tracks.get(p.ID)
 if(!a){
 a=document.createElement('audio');a.preload='auto';a.hidden=true;a.dataset.player=p.ID
 a.src='voice/'+p.ID+'?key='+data.Key;node.append(a);tracks.set(p.ID,a)
 }
 if(a.failed)continue
 a.volume=p.vol/Math.sqrt(active.length);a.playbackRate=Number($('rpRate').value)
 if(a.marker!==i||Math.abs(a.currentTime-pos)>.20){a.currentTime=pos;a.marker=i}
 if(a.paused&&!a.waitingForPlay){
 a.waitingForPlay=true
 a.play().catch(e=>{if(e.name!=='AbortError'&&tracks.get(p.ID)===a){a.failed=true;$('rpPlayer').textContent=tr('Audio unavailable · ','Ljud saknas · ')+p.Name}}).finally(()=>a.waitingForPlay=false)
 }
 }
}
function mic(x,y){
 g.save();g.translate(x,y)
 g.fillStyle='#103a35';g.strokeStyle='#72ffcc';g.lineWidth=1.5;g.beginPath();g.arc(0,0,10,0,7);g.fill();g.stroke()
 g.fillStyle='#9fffe0';g.beginPath();g.roundRect(-2,-6,4,8,2);g.fill()
 g.beginPath();g.arc(0,-1,4.4,0,Math.PI);g.moveTo(0,3);g.lineTo(0,6);g.stroke();g.restore()
}

function goTo(t){
 if(!rec)return
 tick=clamp(t,origin,end);cameraUI.seek(tick);noteProgress();previous=performance.now();draw();sync()
}
function step(t){
 if(!moving)return
 tick=cameraUI.boundary(study.boundary(Math.min(end,tick+Math.max(0,t-previous)*rate*Number($('rpRate').value)/1000)));previous=t
 noteProgress();if(t-lastPaint>(view3?14:30)||tick>=end){draw();sync();lastPaint=t}
 if(!moving){draw();return}
 if(tick>=end){halt();return}
 raf=requestAnimationFrame(step)
}
function toggle(){
 if(moving){halt();return}
 if(!rec)return
 audio.pause();if(tick>=end)tick=origin
 moving=true;previous=performance.now();$('rpPlay').textContent=tr('Ⅱ Pause','Ⅱ Pausa');sync();raf=requestAnimationFrame(step)
}
$('rpPlay').onclick=toggle
$('rpRate').onchange=()=>{sync();persistReplay()}
mode.onchange=()=>{for(let a of tracks.values())a.failed=false;voiceControls();sync();persistReplay()}
$('rpBack').onclick=()=>goTo(tick-5*rate);$('rpForward').onclick=()=>goTo(tick+5*rate)
$('rpSeek').oninput=e=>goTo(Number(e.target.value))
$('rpScale').onclick=e=>{
 let span=(end-origin)/e.target.clientWidth,target=origin+span*e.offsetX
 if(e.offsetY>=14&&e.offsetY<25){
 let near=filtered.filter(v=>v.Kind==='kill'&&Math.abs(v.Tick-target)<=span*5).sort((a,b)=>Math.abs(a.Tick-target)-Math.abs(b.Tick-target))[0]
 if(near)target=near.Tick
 }
 goTo(target)
}
$('rpRound').onchange=e=>{let s=rounds[Number(e.target.value)];goTo(s.Live||s.Start)}
$('rpLive').onclick=()=>goTo(stage.Live||stage.Start)
$('rpLabels').onchange=$('rpTrail').onchange=()=>{draw();persistReplay()}
$('rpImport').onclick=()=>$('file').click()
$('rpVoice').onclick=()=>{
 let active=audibleMarks(),m=active.find(m=>m.Tick>tick+1)||active[0]
 if(!m){$('rpPlayer').textContent=tr('Voice outside recorded rounds','Röst utanför inspelade rundor');return}
 if(mode.value==='off'){mode.value='solo';voiceControls()};goTo(m.Tick);if(!moving)toggle()
}
jump.onclick=()=>{
 leaveNative()
 const target=voiceTarget(selected,audio.currentTime,"cursor",rate)
 if(target==null||target<origin||target>end){$('note').textContent=tr('No replay at this time.','Ingen replay vid denna tid.');return}
 halt();audio.pause();matchViews.open('replay');mode.value='solo';voiceControls();layout();goTo(target);panel.scrollIntoView({block:'start'})
}
cv.onclick=e=>{
 if(ignoreClick)return
 if(view3){const i=engine.hit(e.offsetX,e.offsetY);if(i!=null)select(people[i]);return}
 let hit=points.map(([x,y,i])=>[Math.hypot(e.offsetX-x,e.offsetY-y),i]).sort((a,b)=>a[0]-b[0])[0]
 if(hit&&hit[0]<20)select(people[hit[1]])
}
panel.ontoggle=()=>{if(panel.open)layout();else{leaveNative();halt();if(document.fullscreenElement===node||node.classList.contains('expanded'))leaveFull()}}
new ResizeObserver(()=>layout()).observe(cv)
audio.addEventListener('play',halt)
document.addEventListener('visibilitychange',()=>{if(document.hidden)halt()})
function csCommand(t,hz,lead){
 if(!Number.isFinite(t)||t<0||!Number.isFinite(hz)||hz<=0||![0,5].includes(lead))return ''
 const k=Math.max(0,Math.floor(t)-Math.round(hz*lead))
 return Number.isSafeInteger(k)?'demo_gototick '+k:''
}
function chatChannelLabel(channel){
 if(channel==='team')return tr('Team chat','Lagchatt')
 if(channel==='all')return tr('All chat','Allmän chatt')
 return tr('Unknown channel','Okänd kanal')
}
function chatPlaybackHint(channel){
 if(channel==='team')return tr('CS2 hides team chat in demos. Review the message in DemoCue.','CS2 döljer lagchatt i demor. Granska meddelandet i DemoCue.')
 if(!channel)return tr('Reimport the original demo to identify the channel. CS2 hides team chat.','Importera originaldemon igen för att se kanalen. CS2 döljer lagchatt.')
 if(channel!=='all')return tr('Channel unrecognized. CS2 may hide this message.','Okänd kanal. CS2 kan dölja meddelandet.')
 return tr('Paste the command in CS2 and play through the message tick.','Klistra in kommandot i CS2 och spela förbi meddelandets tick.')
}
function csButtons(source,chat=false){
 const box=el('span','');box.className='csPair'
 const read=()=>typeof source==='function'?source():source
 for(const lead of (chat?[5,0]:[0,5])){
  const label=chat?(lead?'CS2 −5 s':tr('Exact','Exakt')):(lead?'−5 s':'CS2'),b=el('button',label)
  b.type='button'
  const hint=tr('Copy CS2 command','Kopiera CS2-kommando')+' · '+(lead?tr('5 seconds earlier','5 sekunder tidigare'):tr('Exact tick','Exakt tick'))
  b.title=b.ariaLabel=(chat?label+' · ':'')+hint+(typeof source==='function'?'':' · '+csCommand(read(),data.Replay?.Rate||64,lead))
  let timer
  b.onclick=async()=>{
   const cmd=csCommand(read(),data.Replay?.Rate||64,lead)
   if(!cmd)return
   try{await navigator.clipboard.writeText(cmd)}
   catch{prompt(hint,cmd);return}
   clearTimeout(timer);b.textContent='✓ '+label;b.title=cmd
   timer=setTimeout(()=>{b.textContent=label;b.title=b.ariaLabel},1600)
  }
  box.append(b)
 }
 return box
}
$('rpTicks').after(csButtons(()=>tick))
// Display and copy the same snapshot. A media clock can advance while the
// browser waits for a click, or round a seek to the previous microsecond.
function voiceTarget(p,position,mode,hz){
 const marks=p?.Marks
 if(!marks?.length||!Number.isFinite(hz)||hz<=0)return null
 const t=mode==='selection'?p.clip?.[0]:position
 if(!Number.isFinite(t)||t<0)return null
 const m=voiceMarker(marks,t)
 if(!Number.isSafeInteger(m.Tick)||m.Tick<0)return null
 const tick=mode==='segment'?m.Tick:m.Tick+Math.max(0,Math.round((t-m.Offset)*hz))
 return Number.isSafeInteger(tick)?tick:null
}
const voiceMode=el('select','')
voiceMode.id='csVoiceMode'
voiceMode.ariaLabel=tr('CS2 jump target','Hoppa till i CS2')
voiceMode.add(new Option(tr('Segment start','Segmentstart'),'segment'))
voiceMode.add(new Option(tr('Playhead','Spelposition'),'cursor'))
voiceMode.add(new Option(tr('Selection start','Markeringens start'),'selection'))
let voiceOwner=null,shownTick=null,shownRate=null,copySequence=0
const voicePair=el('span',''),receipt=el('small','')
voicePair.className='csPair voicePair'
receipt.id='csVoiceReceipt';receipt.setAttribute('role','status')
const voiceKeys=[0,5].map(lead=>{
 const b=el('button','')
 b.type='button'
 b.onclick=async()=>{
  if(voiceOwner!==selected||b.disabled)return
  const cmd=b.dataset.command
  if(!cmd)return
  const seq=++copySequence
  receipt.textContent=''
  try{
   await navigator.clipboard.writeText(cmd)
   if(seq===copySequence){
    receipt.textContent=tr('Copied · ','Kopierat · ')+cmd
    setTimeout(()=>{if(seq===copySequence)receipt.textContent=''},4000)
   }
  }catch{
   if(seq===copySequence){
    receipt.textContent=tr('Copy manually · ','Kopiera manuellt · ')+cmd
    prompt(tr('Copy CS2 command','Kopiera CS2-kommando'),cmd)
   }
  }
 }
 voicePair.append(b)
 return b
})
const csVoice=el('div','')
csVoice.id='csVoice';csVoice.append(voiceMode,voicePair,receipt)
jump.after(csVoice)
function showVoiceTick(position){
 if(voiceOwner!==selected){
  voiceOwner=selected;voiceMode.value='segment';shownTick=undefined
  copySequence++;receipt.textContent=''
 }
 if(voiceMode.options[2].disabled!==!selected?.clip)voiceMode.options[2].disabled=!selected?.clip
 if(!selected?.clip&&voiceMode.value==='selection')voiceMode.value='segment'
 const hz=data?.Replay?.Rate||64
 const next=voiceTarget(selected,position,voiceMode.value,hz)
 if(next===shownTick&&hz===shownRate)return
 shownTick=next;shownRate=hz
 for(const [i,b] of voiceKeys.entries()){
  const cmd=csCommand(next,hz,i*5)
  b.disabled=!cmd;b.dataset.command=cmd
  b.textContent=i?'−5 s':'CS2 · '+(next??'—')
  b.title=b.ariaLabel=cmd?tr('Copy ','Kopiera ')+cmd:tr('Tick unavailable','Tick saknas')
 }
}
voiceMode.onchange=()=>showVoiceTick(audio.currentTime)
const stream=el('details','')
stream.id='reviewStream'
stream.innerHTML=`<summary>${tr('Incident timeline','Händelsetidslinje')} <small id=incN></small></summary>
<div class=tools><select id=incKind aria-label="${tr('Event type','Händelsetyp')}">
<option value=all>${tr('All events','Alla händelser')}</option><option value=voice>${tr('Voice','Röst')}</option><option value=chat>${tr('Chat','Chatt')}</option><option value=kill>${tr('Kills','Elimineringar')}</option><option value=bomb>${tr('Bomb events','Bombhändelser')}</option></select>
<input type=search id=incText placeholder="${tr('Player or chat text','Spelare eller chatttext')}">
<small>${tr('For chat, copy CS2 −5 s and play through the tick. CS2 hides team chat. Other CS2 buttons copy the exact tick.','För chatt, kopiera CS2 −5 s och spela förbi tickvärdet. CS2 döljer lagchatt. Övriga CS2-knappar kopierar exakt tick.')}</small></div>
<div id=incList></div><button id=incMore>${tr('Show more','Visa fler')}</button>`
$('rpHint').before(stream)
let timeline=[]
function clearTimeline(){
 timeline=[];stream.open=false;$('incKind').value='all';$('incText').value='';$('incList').replaceChildren()
}
function buildTimeline(){
 const push=(kind,t,label,p)=>{if(t>=origin&&t<=end)timeline.push({kind,t,label,p})}
 for(const e of incidents)push(e.Kind==='kill'?'kill':'bomb',e.Tick,describe(e))
 for(const x of data.Chat||[])push('chat',x.Tick,x.Name+' · '+x.Text)
 for(const p of Object.values(data.Players))for(const m of p.Marks||[])push('voice',m.Tick,p.Name,p)
 timeline.sort((a,b)=>a.t-b.t)
 $('incN').textContent=timeline.length
}
function showTimeline(more=false){
 if(!stream.open)return
 const kind=$('incKind').value,q=$('incText').value.trim().toLowerCase(),list=$('incList')
 const hits=timeline.filter(x=>(kind==='all'||kind===x.kind)&&x.label.toLowerCase().includes(q))
 $('incN').textContent=hits.length+' / '+timeline.length
 if(!more){list.replaceChildren();list.scrollTop=0}
 const start=list.childElementCount
 for(const x of hits.slice(start,start+50)){
  const line=el('div',''),view=el('button',time((x.t-origin)/rate)+' · R'+rounds[Math.max(0,upper(rounds,r=>r.Start,x.t))].Num)
  view.title=tr('View 5 s earlier in DemoCue','Visa 5 s tidigare i DemoCue')
  view.onclick=()=>{
   halt();audio.pause()
   if(x.p){select(x.p);mode.value='solo';voiceControls()}
   goTo(x.t-5*rate);cv.scrollIntoView({block:'center'})
  }
  line.append(view,el('b',({voice:tr('Voice','Röst'),chat:tr('Chat','Chatt'),kill:'Kill',bomb:'Bomb'})[x.kind]),el('span',x.label),el('small','Tick '+x.t),csButtons(x.t,x.kind==='chat'))
  list.append(line)
 }
 if(!hits.length)list.textContent=tr('No matches','Inga träffar')
 $('incMore').hidden=list.childElementCount>=hits.length
}
stream.ontoggle=()=>showTimeline()
$('incText').oninput=$('incKind').onchange=()=>showTimeline()
$('incMore').onclick=()=>showTimeline(true)

/*DIRECTOR*/
/*CLIP*/
/*NATIVE*/
/*ANALYTICS*/
/*REPORT*/
/*SPEECH*/
/*MATCHNAV*/
/*CUSTOM*/
/*STUDY*/
/*COMPARE*/
/*PROFILES*/
/*CAMERA*/
mountQuickNavigation()
/*HELP*/
window.replay={renderMatchChat,showVoiceTick,resume:matchViews.resume,study:study.open,paintFlags:speechUI.paintFlags,openView:matchViews.open,report:reportUI,reset,mount,setPlayer,halt,leaveNative}
})()
