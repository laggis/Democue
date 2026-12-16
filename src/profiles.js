// Keep numerical totals only. Never retain replay frames or transcripts in a profile.
function profileTotals(rows){
 const total={n:rows.length,k:0,d:0,a:0,hs:0,dmg:0,kast:0,op:0,od:0,won:0,multi:0,attempts:0,clutch:0}
 for(const q of rows){
  for(const key of ['k','d','a','hs','dmg','kast','op','od','won','clutch'])total[key]+=Number(q[key]||0)
  if(q.k>=2)total.multi++
  if(q.attempt)total.attempts++
 }
 return total
}
function profileMerge(totals){
 const s=profileTotals([])
 for(const t of totals)for(const k of Object.keys(s))s[k]+=t[k]
 const pct=(x,y)=>y?100*x/y:null
 return {...s,kd:s.d?s.k/s.d:s.k?Infinity:null,adr:s.n?s.dmg/s.n:null,
  hs:pct(s.hs,s.k),kast:pct(s.kast,s.n),win:pct(s.won,s.n),opening:pct(s.op,s.op+s.od)}
}
// Aggregate by side, phase and 160-unit cell. Keep a single replay example per bin.
function positionSamples(rec,index,rounds){
 const rate=rec.Rate||64,coverage=new Set(),bins=new Map()
 const add=(q,kind,x,y,tick,value)=>{
  const seconds=(tick-q.r.Live)/rate
  const phase=seconds<20?'early':seconds<60?'mid':'late'
  const a=Math.round(x/160),b=Math.round(y/160)
  const key=[kind,q.side,phase,a,b].join('/')
  if(!bins.has(key))bins.set(key,{kind,phase,side:q.side,x:a*160,y:b*160,value:0,tick,round:q.r.Num,live:q.r.Live,rate})
  bins.get(key).value+=value
 }
 for(const q of rounds){
  for(const k of q.kills)if(k.t<=q.r.End&&k.xy)add(q,'kills',k.xy[0],k.xy[1],k.t,1)
  const d=q.deaths[0]
  if(d&&q.deathTick<=q.r.End)add(q,'deaths',d[0],d[1],q.deathTick,1)
 }
 let ri=0
 for(let i=0;i<rec.Frames.length;i++){
  const f=rec.Frames[i],t=f[0]
  while(ri<rounds.length&&t>rounds[ri].r.End)ri++
  const q=rounds[ri]
  if(!q)break
  if(t<q.r.Live)continue
  for(let j=1;j<f.length;j+=7){
   const x=f[j+1],y=f[j+2]
   coverage.add(Math.round(x/64)+','+Math.round(y/64))
   if(f[j]!==index||f[j+4]!==q.side||f[j+5]<=0)continue
   const stop=Math.min(rec.Frames[i+1]?.[0]??t,t+rate*.5,q.deathTick??Infinity,q.r.End)
   // Never assign pauses or long gaps to the last observed position.
   for(let start=t;start<stop;){
    const limit=start<q.r.Live+20*rate?q.r.Live+20*rate:start<q.r.Live+60*rate?q.r.Live+60*rate:stop
    const end=Math.min(stop,limit)
    add(q,'time',x,y,start,(end-start)/rate)
    start=end
   }
  }
 }
 return {coverage,bins:[...bins.values()],places:rec.Places||{}}
}
function positionGrid(rows,side,kind,phase){
 const cells=new Map(),coverage=new Set(),places=new Map()
 let total=0
 for(const {f,parts} of rows){
  const pos=parts.positions
  for(const key of pos.coverage)coverage.add(key)
  for(const [name,[x,y,n]] of Object.entries(pos.places)){
   if(!n||name==='undefined')continue
   const old=places.get(name)||[0,0,0]
   places.set(name,[old[0]+x,old[1]+y,old[2]+n])
  }
  for(const sample of pos.bins){
   if(sample.kind!==kind||side&&sample.side!==side||phase&&sample.phase!==phase)continue
   const key=sample.x+','+sample.y
   if(!cells.has(key))cells.set(key,{...sample,f,value:0})
   cells.get(key).value+=sample.value;total+=sample.value
  }
 }
 const sorted=[...cells.values()].sort((a,b)=>b.value-a.value)
 for(const point of sorted){
  let nearest=440
  for(const [name,[x,y,n]] of places){
   const dist=Math.hypot(point.x-x/n,point.y-y/n)
   if(dist<nearest){point.place=name.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^(CT|T)([A-Z])/,'$1 $2');nearest=dist}
  }
 }
 return {sorted,total,coverage}
}

function profileDemo(m,id){
 const r=m.Replay,i=r?.IDs?.indexOf(id)
 if(!(r?.Version>=6)||!(i>=0)||!m.Players[id]||!r.Frames?.length)return null
 const first=r.Frames[0][0],last=r.Frames.at(-1)[0]
 const a=cueAnalysis(r,cueRounds(r.Rounds,first,last).list,r.IDs.map(key=>m.Players[key]))
 if(a.ambiguous)return null
 const rows=a.rows[i].filter(q=>q.r.Live>=first&&q.r.Live<last&&q.r.End<=last+(r.Rate||64))
 if(!rows.length)return null
 return {positions:positionSamples(r,i,rows),0:profileTotals(rows),2:profileTotals(rows.filter(q=>q.side===2)),3:profileTotals(rows.filter(q=>q.side===3))}
}

// Rows are newest first. Compare equally sized groups, leaving an odd middle
// match on the plot but out of the comparison. Merge counts before dividing.
function profileTrend(rows,side,key){
 const merge=list=>profileMerge(list.map(x=>x.parts[side]))
 const n=Math.floor(rows.length/2)
 const newest=merge(rows.slice(0,n)),older=merge(rows.slice(rows.length-n))
 const points=rows.map((x,i)=>({f:x.f,index:i,stats:merge([x]),
  rolling:i+3<=rows.length?merge(rows.slice(i,i+3))[key]:null})).reverse()
 return {n,newest,older,points}
}
function trendDelta(key,a,b){
 if(!Number.isFinite(a)||!Number.isFinite(b))return '—'
 const diff=Number((a-b).toFixed(key==='kd'?2:1))
 return (diff>0?'+':'')+diff.toFixed(key==='kd'?2:1)+(['adr','kd'].includes(key)?'':' pp')
}

const playerProfiles=(()=>{
 const title=tr('Player Profiles','Spelarprofiler'),all=tr('All maps','Alla kartor'),roundLabel=tr('Rounds','Rundor')
 const labels={kd:'K/D',adr:'ADR',hs:'HS %',kast:'KAST',win:tr('Rounds won','Vunna rundor'),opening:tr('Opening duels won','Vunna öppningsdueller')}
 const fmt=(k,n)=>n==null?'—':n===Infinity?'∞':k==='kd'?n.toFixed(2):k==='adr'?n.toFixed(1):Math.round(n)+'%'
 const when=f=>new Date(f.Imported).toLocaleDateString(sv?'sv-SE':'en-GB',{day:'numeric',month:'short',year:'numeric'})
 const dlg=el('dialog','');dlg.id='ppDialog';dlg.setAttribute('aria-labelledby','ppTitle');document.body.append(dlg)
 const trigger=el('button',title);trigger.id='ppLibrary';trigger.onclick=()=>open();$('studyLibrary').before(trigger)
 dlg.innerHTML=`<div class="stTop"><h2 id="ppTitle">${title}</h2><button id="ppClose">${tr('Close','Stäng')}</button></div>
 <div class="ppControls"><input id="ppSearch" type="search" autocomplete="off" placeholder="${tr('Name or SteamID64','Namn eller SteamID64')}" aria-label="${tr('Search players','Sök spelare')}">
 <select id="ppPlayer" aria-label="${tr('Player','Spelare')}"></select>
 <select id="ppMap" aria-label="${tr('Map','Karta')}"></select>
 <select id="ppSide" aria-label="${tr('Side','Sida')}"><option value="0">${tr('Both sides','Båda sidor')}</option><option value="3">CT</option><option value="2">T</option></select>
 <select id="ppLimit" aria-label="${tr('Import range','Importurval')}"></select></div>
 <div id="ppStatus" role="status"></div>
 <div id="ppContent" hidden>
 <div class="stTop"><div><h2 id="ppName"></h2><small id="ppAliases"></small></div><button id="ppStudy">${tr('Player Study','Spelarstudie')} ↗</button></div>
 <div id="ppViews"><button id="ppStatsTab" aria-pressed="true">${tr('Overview','Översikt')}</button><button id="ppTrendTab" aria-pressed="false">${tr('Trends','Trender')}</button><button id="ppHeatTab"  aria-pressed="false">${tr('Position Analysis','Positionsanalys')}</button></div>
 <div id="ppTrends" hidden>
 <div id="ptCards"></div>
 <section>
 <div class="stTop"><b>${tr('Performance by import order','Utveckling i importordning')}</b>
 <label><input id="ptAverage" type="checkbox" checked> ${tr('3-match average','Snitt över 3 matcher')}</label></div>
 <div id="ptScroll"><div id="ptGraph"></div></div>
 <div id="ptDetail" class="stTop" aria-live="polite"></div>
 <small id="ptNote"></small></section>
 <div id="ptTables"></div>
 <small>${tr('Select a metric and a point to inspect a match. Imports run from oldest to newest, regardless of play date. Percent changes are in percentage points (pp). Missing values and K/D with zero deaths have no line point.','Välj ett mått och en punkt för att se en match. Importerna visas från äldst till nyast oavsett speldatum. Procenttal jämförs i procentenheter (pp). Saknade värden och K/D utan dödsfall saknar punkt på linjen.')}</small>
 </div>
 <section id="ppPositions"  hidden>
 <div class="stTop"><b id="ppCaption" role="status"></b>
 <select id="ppKind" aria-label="${tr('Position type','Positionstyp')}"><option value="time">${tr('Time alive','Tid vid liv')}</option><option value="kills">Kills</option><option value="deaths">${tr('Deaths','Dödsfall')}</option></select>
 <select id="ppPhase" aria-label="${tr('Round phase','Rundfas')}"><option value="">${tr('Whole round','Hela rundan')}</option><option value="early">0–20 s</option><option value="mid">20–60 s</option><option value="late">60+ s</option></select></div>
 <div id="ppPlot"><canvas width="780" height="530" id="ppHeat" aria-label="${tr('Heatmap of recorded positions','Värmekarta över inspelade positioner')}"></canvas>
 <div><b>${tr('Top map cells','Vanligaste kartrutor')}</b><div id="ppAreas"></div><div id="ppExample"></div></div></div>
 <small>${tr('Select a colored area to review an example. Warm colors indicate higher values within this view. Paths combine all floors. Names are approximate. Only recorded positions up to the round decision are included.','Välj ett färgat område för att se ett exempel. Varmare färger visar högre värden i denna vy. Spår från alla våningar kombineras. Platsnamn är ungefärliga. Endast inspelade positioner fram till rundans avgörande räknas.')}</small></section>
 <div id="ppOverview"><div id="ppMetrics"></div>
 <section><div class="stTop"><b>${tr('Performance by import date','Utveckling efter importdatum')}</b><select id="ppMetric" aria-label="${tr('Metric','Mätvärde')}"></select></div>
 <div id="ppBars"></div><small>${tr('Oldest to newest. Select a bar to see the match below.','Äldst till nyast. Välj en stapel för att se matchen nedan.')}</small></section>
 <div id="ppSplits"></div>
 <section><b>${tr('Match history','Matchhistorik')}</b><div id="ppHistory"></div></section>
 <small>${tr('Local imports only. Stats include completed live rounds and post-decision events. Older or ambiguous demos are skipped. Win percentage refers to rounds.','Endast lokala importer. Statistiken omfattar avslutade liverundor och händelser efter avgörandet. Äldre eller tvetydiga demos hoppas över. Vinstprocent gäller rundor.')}</small>
 </div></div>`
 const player=$('ppPlayer'),side=$('ppSide'),map=$('ppMap'),limit=$('ppLimit'),metric=$('ppMetric'),search=$('ppSearch'),content=$('ppContent')
 for(const n of [5,10,20,0])limit.add(new Option(n?tr('Last ','Senaste ')+n+tr(' imports',' importer'):tr('All imports','Alla importer'),n))
 for(const [k,v] of Object.entries(labels))metric.add(new Option(v,k))
 let roster=[],person,results=[],rev=0,skips=0
 const cache=new Map()
 const status=s=>$('ppStatus').textContent=s
 const pos=$('ppPositions'),overview=$('ppOverview'),canvas=$('ppHeat'),g=canvas.getContext('2d',{willReadFrequently:true})
 let activeHeat=false,activeTrend=false
 function clearHeat(){
  g.clearRect(0,0,canvas.width,canvas.height);canvas.onclick=null
  $('ppAreas').replaceChildren();$('ppExample').replaceChildren();$('ppCaption').textContent=''
 }
 function switchPane(on,trend=false){
  activeTrend=trend;$('ppTrends').hidden=!trend
  $('ppTrendTab').setAttribute('aria-pressed',String(trend))
  activeHeat=on;pos.hidden=!on;overview.hidden=on||trend
  $('ppHeatTab').setAttribute('aria-pressed',String(on))
  $('ppStatsTab').setAttribute('aria-pressed',String(!on&&!trend))
  if(on)drawHeat();else clearHeat()
  if(trend)showTrends()
 }
 $('ppStatsTab').onclick=()=>switchPane(false)
 $('ppTrendTab').onclick=()=>switchPane(false,true)
 $('ptAverage').onchange=showTrends
 $('ppHeatTab').onclick=()=>switchPane(true)
 $('ppKind').onchange=$('ppPhase').onchange=drawHeat
 function drawHeat(){
  clearHeat()
  const rows=results.filter(x=>x.parts[side.value].n)
  const maps=new Set(rows.map(x=>mapName(x.f)))
  const caption=$('ppCaption'),kind=$('ppKind').value
  $('ppPlot').hidden=true
  if(!rows.length)return
  if(maps.size!==1){
   caption.textContent=tr('Choose one map above to view positions.','Välj en karta ovan för att visa positioner.')
   return
  }
  const {sorted,total,coverage}=positionGrid(rows,+side.value,kind,$('ppPhase').value)
  if(!sorted.length||!coverage.size){
   caption.textContent=tr('No recorded positions for these filters.','Inga inspelade positioner för dessa filter.')
   return
  }
  $('ppPlot').hidden=false
  const amount=v=>kind==='time'?(v>=60?time(v):v.toFixed(1)+' s'):String(v)
  const percent=v=>(v*100/total).toFixed(1)+'%'
  caption.textContent=[...maps][0]+' · '+amount(total)+' '+(kind==='time'?tr('recorded alive','registrerad tid vid liv'):tr('located events','händelser med position'))
  const points=[...coverage].map(k=>k.split(',').map(Number).map(n=>n*64))
  let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity
  for(const [x,y] of points){a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,y);d=Math.max(d,y)}
  const scale=Math.min(710/Math.max(320,b-a),465/Math.max(320,d-c))
  const X=x=>390+(x-(a+b)/2)*scale,Y=y=>265-(y-(d+c)/2)*scale
  const w=Math.ceil(64*scale)+1
  g.fillStyle='#08111b';g.fillRect(0,0,780,530)
  g.fillStyle='#223748'
  for(const [x,y] of points)g.fillRect(X(x)-w/2,Y(y)-w/2,w,w)
  const radius=Math.max(7,184*scale)
  for(let i=sorted.length-1;i>=0;i--){
   const p=sorted[i],x=X(p.x),y=Y(p.y),strength=Math.sqrt(p.value/sorted[0].value)
   const gradient=g.createRadialGradient(x,y,0,x,y,radius)
   const color=strength>.75?'#ff7754':strength>.45?'#ffd775':'#52e0cc'
   gradient.addColorStop(0,color);gradient.addColorStop(1,color+'00')
   g.fillStyle=gradient;g.globalAlpha=.10+strength*.90;g.fillRect(x-radius,y-radius,2*radius,2*radius)
  }
  g.globalAlpha=1
  // Label the same five cells that the keyboard-accessible area list exposes.
  g.textAlign='center';g.textBaseline='middle';g.font='bold 14px system-ui'
  for(const [i,p] of sorted.slice(0,5).entries()){
   const x=X(p.x),y=Y(p.y)
   g.fillStyle='#061320';g.beginPath();g.arc(x,y,10,0,Math.PI*2);g.fill()
   g.fillStyle='white';g.fillText(String(i+1),x,y)
  }
  const base=g.getImageData(0,0,780,530),buttons=[]
  const name=p=>p.place?'≈ '+p.place:'X '+p.x+' · Y '+p.y
  function selectCell(p){
   g.putImageData(base,0,0)
   g.strokeStyle='white';g.lineWidth=2;g.beginPath();g.arc(X(p.x),Y(p.y),Math.max(13,scale*86),0,Math.PI*2);g.stroke()
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(sorted[i]===p)))
   const example=$('ppExample'),go=el('button',tr('Replay · up to 5 s before','Replay · upp till 5 s före'))
   go.onclick=async()=>{
    const id=person.id
    close()
    if(data?.Key!==p.f.Key)await loadFile({name:p.f.File},'open?key='+p.f.Key,id)
    if(data?.Key!==p.f.Key||!rec||!data.Players[id])return
    study.endStudy();halt();audio.pause();disableFree();select(data.Players[id])
    matchViews.open('replay');follow.checked=true;goTo(Math.max(p.live,p.tick-5*p.rate))
   }
   example.replaceChildren(el('b',name(p)+' · '+amount(p.value)+' · '+percent(p.value)),el('small',p.f.File+' · R'+p.round+' · '+time((p.tick-p.live)/p.rate)),go)
  }
  for(const [i,p] of sorted.slice(0,5).entries()){
   const button=el('button','')
   button.append(el('span',(i+1)+'  '+name(p)),el('b',amount(p.value)+' · '+percent(p.value)))
   button.onclick=()=>selectCell(p);buttons.push(button);$('ppAreas').append(button)
  }
  canvas.onclick=e=>{
   const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*780/rect.width,y=(e.clientY-rect.top)*530/rect.height
   let near=null,dist=Math.max(radius,14)
   for(const p of sorted){
    const r=Math.hypot(x-X(p.x),y-Y(p.y))
    if(r<dist){near=p;dist=r}
   }
   if(near)selectCell(near)
  }
  selectCell(sorted[0])
 }

 function close(){
  switchPane(false);$("ppPhase").value="";$("ppKind").value="time"
  rev++;cache.clear();roster=[];person=null;results=[];dlg.close()
  for(const id of ['ptGraph','ptCards','ptDetail','ptNote','ptTables','ppName','ppAliases','ppBars','ppHistory','ppMetrics','ppSplits','ppPlayer','ppMap'])$(id).replaceChildren()
  search.value='';content.hidden=true
 }
 $('ppClose').onclick=close
 dlg.onkeydown=e=>e.stopPropagation()
 dlg.oncancel=e=>{e.preventDefault();close()}
 async function open(id){
  if(busy||encoding||dlg.open)return
  halt();audio.pause();stopFlight()
  const token=++rev
  map.replaceChildren(new Option(all,''));player.replaceChildren(new Option(tr('Choose a player','Välj spelare'),''))
  side.value='0';limit.value='10';metric.value='adr';content.hidden=true
  dlg.showModal();dlg.scrollTop=0;search.focus();status(tr('Reading library…','Läser biblioteket…'))
  try{
   const index=await api('index')
   if(token!==rev)return
   roster=studyRoster(index.Items||[])
   fill(id)
  }catch{if(token===rev)status(tr('Could not read the library.','Kunde inte läsa biblioteket.'))}
 }
 function fill(id){
  const needle=search.value.trim().toLowerCase()
  const list=roster.filter(p=>p.id.includes(needle)||[...p.aliases].some(n=>n.toLowerCase().includes(needle)))
  player.replaceChildren(new Option(tr('Choose a player','Välj spelare')+' · '+list.length,''))
  for(const p of list)player.add(new Option(p.name+' · '+p.files.size+' · '+p.id,p.id))
  player.value=id&&list.some(p=>p.id===id)?id:list.length===1?list[0].id:''
  choose()
 }
 search.oninput=()=>fill()
 player.onchange=choose
 function choose(){
  rev++;cache.clear();content.hidden=true;results=[]
  person=roster.find(p=>p.id===player.value)
  map.replaceChildren(new Option(all,''))
  if(!person){
   status(!roster.length?tr('Import a demo to start.','Importera en demo för att börja.'):player.options.length===1?tr('No matching player.','Ingen matchande spelare.'):tr('Choose a player from your demos. Matches are linked by SteamID64.','Välj en spelare från dina demos. Matcherna kopplas ihop med SteamID64.'))
   return
  }
  for(const m of [...new Set([...person.files].map(mapName))].sort())map.add(new Option(m,m))
  $('ppName').textContent=person.name
  $('ppAliases').textContent=['SteamID64 · '+person.id,...[...person.aliases].filter(n=>n!==person.name)].join('  ·  ')
  load()
 }
 async function load(){
  if(!person)return
  const token=++rev,id=person.id
  content.hidden=true;results=[];skips=0
  const files=[...person.files].sort((a,b)=>b.Imported-a.Imported).filter(f=>!map.value||mapName(f)===map.value).slice(0,+limit.value||undefined)
  for(const [i,f] of files.entries()){
   status(tr('Reading matches','Läser matcher')+' · '+(i+1)+' / '+files.length)
   try{
    if(!cache.has(f.Key)){
     const m=data?.Key===f.Key?data:await api('open?key='+f.Key)
     if(token!==rev)return
     cache.set(f.Key,profileDemo(m,id))
    }
    const parts=cache.get(f.Key)
    if(parts)results.push({f,parts});else skips++
   }catch{if(token!==rev)return;skips++}
  }
  content.hidden=false;render()
 }
 map.onchange=limit.onchange=load
 side.onchange=metric.onchange=()=>{if(!content.hidden)render()}
 $('ppStudy').onclick=()=>{
  const id=person.id,opts={map:map.value,side:+side.value?side.value:'',limit:limit.value}
  close();study.open(id,opts)
 }
 function render(){
  const rows=results.filter(x=>x.parts[side.value].n)
  const sum=(list,s=side.value)=>profileMerge(list.map(x=>x.parts[s]))
  const total=sum(rows)
  status([rows.length+(rows.length===1?' match':tr(' matches',' matcher')),total.n+' '+(total.n===1?tr('round','runda'):roundLabel.toLowerCase()),skips?skips+tr(' skipped',' överhoppade'):'',!total.n?(results.length?tr('No rounds for this side. Select Both sides.','Inga rundor för denna sida. Välj Båda sidor.'):tr('No usable rounds. Try a different selection or reimport older demos.','Inga användbara rundor. Ändra urvalet eller importera äldre demos igen.')):''].filter(Boolean).join(' · '))
  if(activeHeat)drawHeat()
  const metrics=$('ppMetrics');metrics.replaceChildren()
  metrics.hidden=!total.n
  $('ppStudy').disabled=!total.n
  $('ppBars').parentElement.hidden=$('ppHistory').parentElement.hidden=!total.n
  $('ppSplits').hidden=!results.length
  for(const [k,label] of Object.entries(labels)){
   const tile=el('div','')
   if(k==='kast')tile.title=tr('Rounds with a kill, assist, survival or traded death','Rundor med kill, assist, överlevnad eller tradad död')
   if(k==='adr')tile.title=tr('Average damage per round','Genomsnittlig skada per runda')
   tile.append(el('small',label),el('strong',fmt(k,total[k])))
   if(k==='kd')tile.append(el('small',total.k+' / '+total.d+' / '+total.a+' K/D/A'))
   if(k==='opening')tile.append(el('small',total.op+' / '+(total.op+total.od)))
   if(k==='win')tile.append(el('small',total.won+' / '+total.n))
   if(k==='adr')tile.append(el('small',total.dmg+' HP'))
   if(k==='hs')tile.append(el('small',rows.reduce((s,x)=>s+x.parts[side.value].hs,0)+' / '+total.k))
   if(k==='kast')tile.append(el('small',rows.reduce((s,x)=>s+x.parts[side.value].kast,0)+' / '+total.n))
   metrics.append(tile)
  }
  const splits=$('ppSplits');splits.replaceChildren()
  function table(parent,label,entries){
   const section=el('section',''),wrap=el('div',''),grid=el('table',''),head=el('tr','')
   wrap.className='ppScroll'
   for(const name of [label,roundLabel,'K/D','ADR','HS %',labels.win])head.append(el('th',name))
   grid.append(head)
   for(const [name,s] of entries){
    const row=el('tr','')
    for(const v of [name,s.n,...['kd','adr','hs','win'].map(k=>fmt(k,s[k]))])row.append(el('td',String(v)))
    grid.append(row)
   }
   wrap.append(grid);section.append(wrap);parent.append(section)
  }
  table(splits,tr('Side · both','Sida · båda'),[['CT',sum(results,3)],['T',sum(results,2)]])
  const maps=[...new Set(rows.map(x=>mapName(x.f)))]
  table(splits,tr('Map','Karta'),maps.map(m=>[m,sum(rows.filter(x=>mapName(x.f)===m))]))
  const history=$('ppHistory'),bars=$('ppBars'),k=metric.value
  history.replaceChildren();bars.replaceChildren()
  const stats=rows.map(x=>sum([x]))
  const max=['adr','kd'].includes(k)?stats.reduce((v,s)=>Number.isFinite(s[k])?Math.max(v,s[k]):v,1):100
  rows.forEach(({f},i)=>{
   const s=stats[i],row=el('div',''),name=el('div',''),v=s[k]
   row.className='ppRow'
   name.append(el('b',mapName(f)+' · '+when(f)),el('small',f.File))
   const jump=el('button',tr('Open match','Öppna match')+' ↗')
   jump.onclick=async()=>{
    const id=person.id,which=side.value
    close()
    if(data?.Key!==f.Key)await loadFile({name:f.File},'open?key='+f.Key,id)
    if(data?.Key!==f.Key||!data.Players[id])return
    if(selected?.ID!==id)select(data.Players[id])
    if(analysisBox.hidden||!rec?.IDs.includes(id)){matchViews.open('review');return}
    anTab=0;anSide.value=which
    if(analysis)anPlayer.value=String(rec.IDs.indexOf(id))
    data.View={...data.View,Analyst:id}
    matchViews.open('analytics');prepareAnalytics(true)
   }
   row.append(name,el('span',s.n+' '+roundLabel.toLowerCase()),el('span',s.k+' / '+s.d+' / '+s.a+' K/D/A'),el('span',fmt('adr',s.adr)+' ADR'),jump)
   history.append(row)
   const bar=el('button',''),fill=el('span','')
   bar.title=mapName(f)+' · '+when(f)+' · '+labels[k]+' '+fmt(k,v)
   bar.setAttribute('aria-label',bar.title)
   fill.style.height=(v===Infinity?84:Math.max(0,84*v/max))+'px'
   bar.append(el('b',fmt(k,v)),fill,el('small',mapName(f)),el('small',new Date(f.Imported).toLocaleDateString(sv?'sv-SE':'en-GB',{day:'numeric',month:'short'})))
   bar.onclick=()=>{
    for(const r of history.children)r.classList.toggle('ppSelected',r===row)
    row.scrollIntoView({block:'nearest'});jump.focus({preventScroll:true})
   }
   bars.prepend(bar)
  })
  bars.scrollLeft=bars.scrollWidth
  if(activeTrend)showTrends()
 }
 function showTrends(){
  const rows=results.filter(x=>x.parts[side.value].n)
  const key=metric.value,wrap=$('ptScroll'),graph=$('ptGraph'),detail=$('ptDetail'),cards=$('ptCards'),tables=$('ptTables')
  for(const node of [graph,detail,cards,tables])node.replaceChildren()
  $('ptNote').textContent=''
  if(!rows.length){detail.textContent=tr('No matches for these filters.','Inga matcher med dessa filter.');return}
  const {n,newest,older,points}=profileTrend(rows,side.value,key)
  const total=list=>profileMerge(list.map(x=>x.parts[side.value]))
  const overall=total(rows)
  for(const [k,name] of Object.entries(labels)){
   const tile=el('button','')
   tile.setAttribute('aria-pressed',String(k===key))
   tile.append(el('small',name),el('strong',fmt(k,overall[k])))
   if(n){
    const change=trendDelta(k,newest[k],older[k]),badge=el('span',change)
    badge.className=change.startsWith('+')?'ptUp':change.startsWith('-')?'ptDown':''
    tile.append(badge)
   }
   tile.onclick=()=>{metric.value=k;render();cards.children[Object.keys(labels).indexOf(k)].focus({preventScroll:true})}
   cards.append(tile)
  }
  $('ptNote').textContent=n?tr('Change compares the oldest and newest groups','Förändringen jämför äldsta och senaste gruppen')+' · '+n+' + '+n+' · '+labels[key]+' '+fmt(key,older[key])+' → '+fmt(key,newest[key])+(rows.length%2?tr(' · Middle match excluded from change',' · Mittenmatchen ingår inte i förändringen'):''):tr('Import another match for this player to see change.','Importera en match till med spelaren för att se förändring.')
  const width=Math.max(360,wrap.clientWidth,points.length*58),height=200
  graph.style.width=width+'px'
  const avg=$('ptAverage').checked
  let max=['adr','kd'].includes(key)?1:100
  for(const p of points)for(const v of [p.stats[key],avg?p.rolling:null])if(Number.isFinite(v))max=Math.max(max,v)
  if(key==='adr')max=Math.ceil(max/20)*20
  if(key==='kd')max=Math.ceil(max*2)/2
  const X=i=>54+(width-70)*(i+.5)/points.length,Y=v=>16+(1-v/max)*144
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('width',width);svg.setAttribute('height',height);svg.setAttribute('aria-hidden','true')
  graph.append(svg)
  function path(d,color,dash=''){
   const line=document.createElementNS(svg.namespaceURI,'path')
   line.setAttribute('d',d);line.setAttribute('fill','none');line.setAttribute('stroke',color)
   line.setAttribute('stroke-width',dash?'1.5':'2');if(dash)line.setAttribute('stroke-dasharray',dash)
   svg.append(line)
  }
  for(const r of [0,.5,1]){
   const y=Y(r*max),tick=el('small',fmt(key,r*max))
   tick.style.top=(y-9)+'px';graph.append(tick);path('M52 '+y+' H'+(width-6),'#233545','3 4')
  }
  function series(get,color,dash){
   let d='',prev=false
   points.forEach((p,i)=>{
    const v=get(p)
    if(Number.isFinite(v))d+=(prev?'L':'M')+X(i)+' '+Y(v)+' '
    prev=Number.isFinite(v)
   })
   if(d)path(d,color,dash)
  }
  series(p=>p.stats[key],'var(--accent)')
  if(avg)series(p=>p.rolling,'#f1bc72','6 4')
  const buttons=[]
  function inspect(i){
   const {f,stats,rolling,index}=points[i]
   buttons.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(i===j)))
   const name=el('div',''),jump=el('button',tr('Open match','Öppna match')+' ↗')
   name.append(el('b',mapName(f)+' · '+when(f)),el('small',f.File))
   jump.onclick=()=>$('ppHistory').children[index].querySelector('button').click()
   detail.replaceChildren(name,el('b',labels[key]+' '+fmt(key,stats[key])),el('span',stats.n+' '+roundLabel.toLowerCase()))
   if(avg&&i>=2){const mean=el('span',tr('Last 3','Senaste 3')+' · '+fmt(key,rolling));mean.className='ptMean';detail.append(mean)}
   detail.append(jump)
  }
  points.forEach(({f,stats},i)=>{
   const btn=el('button',''),dot=el('span',''),v=stats[key]
   btn.className='ptPoint';btn.style.left=X(i)+'px'
   btn.title=mapName(f)+' · '+when(f)+' · '+labels[key]+' '+fmt(key,v)
   btn.setAttribute('aria-label',btn.title+' · '+f.File)
   dot.style.top=(Number.isFinite(v)?Y(v):160)+'px'
   if(!Number.isFinite(v)){dot.className='ptNA';dot.textContent=fmt(key,v)}
   btn.append(dot,el('small',String(i+1)))
   btn.onclick=btn.onfocus=()=>inspect(i)
   btn.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return
    e.preventDefault();buttons[i+(e.key==='ArrowRight'?1:-1)]?.focus()
   }
   buttons.push(btn);graph.append(btn)
  })
  inspect(points.length-1);wrap.scrollLeft=width
  function ranking(title,entries){
   const section=el('section',''),table=el('table',''),head=el('tr','')
   for(const s of [title,tr('Matches','Matcher'),roundLabel,labels[key]])head.append(el('th',s))
   table.append(head)
   for(const {name,count,stats} of entries){
    const line=el('tr','')
    for(const text of [name,count,stats.n,fmt(key,stats[key])])line.append(el('td',String(text)))
    table.append(line)
   }
   section.className='ppScroll';section.append(table);tables.append(section)
  }
  const groups=new Map()
  for(const row of rows){const m=mapName(row.f);if(!groups.has(m))groups.set(m,[]);groups.get(m).push(row)}
  const maps=[...groups].map(([name,list])=>({name,count:list.length,stats:total(list)}))
  maps.sort((a,b)=>(b.stats[key]??-1)-(a.stats[key]??-1))
  ranking(tr('Map ranking','Kartrankning'),maps)
  ranking(tr('Both sides','Båda sidor'),[3,2].map(s=>({name:s===3?'CT':'T',count:results.filter(x=>x.parts[s].n).length,stats:profileMerge(results.map(x=>x.parts[s]))})))
 }
 return {open}
})()
