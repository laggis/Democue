// Aggregate rates over rounds, not the unweighted mean of match percentages.
function comparisonStats(rows){
 const n=rows.length,sum=fn=>rows.reduce((s,r)=>s+fn(r),0)
 const k=sum(r=>r.k),d=sum(r=>r.deathTick<=r.end),op=sum(r=>r.opening>0),attempts=sum(r=>!!r.opening)
 const details=n&&rows.every(r=>r.kast!=null&&r.damage!=null)
 return {n,k,d,op,attempts,kd:d?k/d:k?Infinity:null,hs:k?sum(r=>r.hs)/k:null,
  win:n?sum(r=>r.won)/n:null,survival:n?1-d/n:null,opening:attempts?op/attempts:null,
  adr:details?sum(r=>r.damage)/n:null,kast:details?sum(r=>r.kast)/n:null}
}
function comparisonHeat(rows){
 const bins=new Map()
 let total=0
 for(const q of rows)for(const [key,n] of q.heat){bins.set(key,(bins.get(key)||0)+n);total+=n}
 for(const [key,n] of bins)bins.set(key,n/total)
 return bins
}
function comparisonTrend(rows){
 const groups=new Map()
 for(const q of rows){
  if(!groups.has(q.f))groups.set(q.f,[])
  groups.get(q.f).push(q)
 }
 return [...groups].sort(([a],[b])=>a.Imported-b.Imported).map(([f,g])=>({f,...comparisonStats(g)}))
}
;(()=>{
 const title=tr('Player Comparison','Spelarjämförelse'),names=['A','B'],colors=['#64dfd3','#ffb56e']
 const dialog=el('dialog','');dialog.id='compare';dialog.setAttribute('aria-labelledby','cpTitle')
 document.body.append(dialog)
 const button=el('button',title);button.id='compareLibrary';button.onclick=()=>open();$('studyLibrary').after(button)
 const fromStudy=el('button',tr('Compare','Jämför'));fromStudy.id='compareStudy';$('stClose').before(fromStudy)
 fromStudy.onclick=()=>{const id=$('stPlayer').value,map=$('stMap').value,side=$('stSide').value;study.close();open(id,map,side)}
 const both=tr('Both sides','Båda sidor'),all=tr('All maps','Alla kartor'),rounds=tr('rounds','rundor')
 const metricNames={adr:'ADR',kd:'K/D',hs:'HS',kast:'KAST',win:tr('Rounds won','Vunna rundor'),opening:tr('Opening duels won','Vunna öppningsdueller'),survival:tr('Survival','Överlevnad')}
 const fmt=(key,v)=>v==null?'—':v===Infinity?'∞':key==='kd'?v.toFixed(2):key==='adr'?v.toFixed(1):Math.round(100*v)+'%'
 dialog.innerHTML=`<div class=stTop><h2 id=cpTitle>${title}</h2><button id=cpClose>${tr('Close','Stäng')}</button></div>
 <div class=cpPair>${names.map((a,i)=>`<div class=cpPick style="--player:${colors[i]}"><b>${a}</b><input type=search autocomplete=off id=cpSearch${a} aria-label="${tr('Search','Sök')} ${a}" placeholder="${tr('Name or SteamID64','Namn eller SteamID64')}"><select id=cpPlayer${a} aria-label="${tr('Player','Spelare')} ${a}"></select></div>`).join('')}</div>
 <div class=cpFilters><select id=cpMap aria-label="${tr('Map','Karta')}"></select>
 <select id=cpSide aria-label="${tr('Side','Sida')}"><option value="">${both}</option><option value=3>CT</option><option value=2>T</option></select>
 <select id=cpLimit aria-label="${tr('Imports per player','Importer per spelare')}"></select></div>
 <div id=cpInfo role=status></div>
 <div id=cpContent hidden><div class=cpLayout>
 <section id=cpStats></section>
 <section><div class=stTop><select id=cpMode aria-label="${tr('Map view','Kartvy')}"><option value=heat>${tr('Heatmaps','Värmekartor')}</option><option value=routes>${tr('Opening routes','Rundstarter')}</option><option value=death>${tr('Death locations','Dödsplatser')}</option></select>
 <select id=cpTime aria-label="${tr('Duration','Längd')}"><option value=5>5 s</option><option selected value=10>10 s</option><option value=20>20 s</option></select><b id=cpMapName></b></div>
 <div class=cpPair>${names.map(a=>`<div><canvas id=cpPlot${a} width=640 height=600></canvas><small id=cpKey${a}></small></div>`).join('')}</div><small id=cpLegend></small></section></div>
 <section><div class=stTop><b>${tr('Performance by demo','Utveckling per demo')}</b><small>${tr('Import order · oldest first','Importordning · äldst först')}</small><select id=cpMetric aria-label="${tr('Metric','Mätvärde')}"></select></div>
 <div class=cpPair id=cpTrend></div></section>
 <small>${tr('Opening duels count the first enemy elimination of each round. Survival and K/D stop at the round decision. ADR and KAST use full round records. A dash means insufficient data.','Öppningsdueller räknar rundans första eliminering mellan lagen. Överlevnad och K/D räknas fram till avgörandet. ADR och KAST använder hela rundans statistik. Streck betyder otillräckliga data.')}</small></div>`
 for(const n of [5,10,20,0])$('cpLimit').add(new Option(n?tr('Last ','Senaste ')+n+tr(' imports per player',' importer per spelare'):tr('All imports','Alla importer'),n))
 for(const [key,label] of Object.entries(metricNames))$('cpMetric').add(new Option(label,key))
 let roster=[],rows=[[],[]],rev=0,cache=new Map(),initialMap=''
 const info=t=>$('cpInfo').textContent=t
 const players=()=>names.map(a=>roster.find(p=>p.id===$('cpPlayer'+a).value))
 function close(){
  rev++;dialog.close();roster=[];rows=[[],[]];cache.clear();info('')
  for(const a of names){
   $('cpPlayer'+a).replaceChildren();$('cpSearch'+a).value=''
   $('cpPlot'+a).getContext('2d').clearRect(0,0,640,600)
   $('cpKey'+a).textContent=''
  }
  $('cpStats').replaceChildren();$('cpTrend').replaceChildren();$('cpContent').hidden=true
 }
 $('cpClose').onclick=close
 dialog.onkeydown=e=>e.stopPropagation()
 dialog.oncancel=e=>{e.preventDefault();close()}
 async function open(id,map='',side=''){
  if(busy||encoding||dialog.open)return
  halt();audio.pause();stopFlight();initialMap=map
  $('cpMap').replaceChildren(new Option(all,''));$('cpSide').value=side;$('cpLimit').value='5'
  const token=++rev;dialog.showModal();info(tr('Reading library…','Läser biblioteket…'))
  try{
   const index=await api('index')
   if(token!==rev)return
   roster=studyRoster((index.Items||[]).sort((a,b)=>b.Imported-a.Imported))
   fill('A',id);fill('B');choose()
  }catch{if(token===rev)info(tr('Could not read library.','Kunde inte läsa biblioteket.'))}
 }
 function fill(a,id){
  const needle=$('cpSearch'+a).value.trim().toLowerCase(),sel=$('cpPlayer'+a)
  const list=roster.filter(p=>p.id.includes(needle)||[...p.aliases].some(n=>n.toLowerCase().includes(needle)))
  sel.replaceChildren(new Option(tr('Choose player ','Välj spelare ')+a,''))
  for(const p of list)sel.add(new Option(p.name+' · '+p.files.size+' · '+p.id,p.id))
  sel.value=id&&list.some(p=>p.id===id)?id:needle&&list.length===1?list[0].id:''
 }
 for(const a of names){
  $('cpSearch'+a).oninput=()=>{fill(a);choose()}
  $('cpPlayer'+a).onchange=choose
 }
 function choose(){
  const pair=players(),sel=$('cpMap'),old=sel.value||initialMap
  cache.clear();rev++;rows=[[],[]];$('cpContent').hidden=true
  sel.replaceChildren(new Option(all,''))
  if(roster.length<2)return info(tr('Import demos with at least two players.','Importera demos med minst två spelare.'))
  if(!pair.every(Boolean))return info(tr('Choose two players from your local library. Your profile stays unchanged.','Välj två spelare ur ditt lokala bibliotek. Din profil ändras inte.'))
  if(pair[0]===pair[1])return info(tr('Choose two different players.','Välj två olika spelare.'))
  const [a,b]=pair.map(p=>new Set([...p.files].map(mapName)))
  const common=[...a].filter(k=>b.has(k)).sort()
  for(const k of common)sel.add(new Option(k,k))
  sel.value=old&&common.includes(old)?old:common.length===1?common[0]:''
  initialMap='';load()
 }
 async function load(){
  const token=++rev,pair=players(),map=$('cpMap').value,limit=+$('cpLimit').value
  if(!pair.every(Boolean)||pair[0]===pair[1])return
  $('cpContent').hidden=true;rows=[[],[]]
  const jobs=new Map()
  pair.forEach((p,i)=>{
   for(const f of [...p.files].filter(f=>!map||mapName(f)===map).slice(0,limit||undefined)){
    if(!jobs.has(f))jobs.set(f,[])
    jobs.get(f).push(i)
   }
  })
  let done=0,skipped=0
  for(const [f,indices] of jobs){
   info(tr('Reading demos','Läser demos')+' · '+(++done)+' / '+jobs.size)
   let m
   for(const i of indices){
    const id=pair[i].id,key=id+'/'+f.Key
    try{
     if(!cache.has(key)){
      m=m||(data?.Key===f.Key?data:await api('open?key='+f.Key))
      if(token!==rev)return
      cache.set(key,studyRounds(m,id,f,true))
     }
     const batch=cache.get(key)
     if(!batch.length)skipped++
     rows[i].push(...batch)
    }catch{if(token!==rev)return;skipped++}
   }
  }
  info(skipped?tr('Some demos lack usable round data.','Vissa demos saknar användbara runddata.'):'')
  $('cpContent').hidden=false;render()
 }
 $('cpMap').onchange=$('cpLimit').onchange=load
 const filtered=()=>rows.map(list=>list.filter(q=>!$('cpSide').value||q.side===+$('cpSide').value))
 function render(){
  const lists=filtered(),stats=lists.map(comparisonStats),box=$('cpStats')
  box.replaceChildren()
  const header=el('div','');header.className='cpRow'
  players().forEach((p,i)=>{
   const b=el('button',p.name+' ↗');b.title=tr('Open Player Study','Öppna Spelarstudie')+' · '+p.id
   b.onclick=()=>{const opts={side:$('cpSide').value,map:$('cpMap').value,limit:$('cpLimit').value};close();study.open(p.id,opts)}
   if(i)header.append(el('small',tr('Study','Studera')))
   header.append(b)
  });box.append(header)
  function row(label,values){
   const line=el('div','');line.className='cpRow'
   line.append(el('b',values[0]),el('span',label),el('b',values[1]));box.append(line)
  }
  row(tr('Demos / rounds','Demos / rundor'),lists.map(g=>new Set(g.map(q=>q.f)).size+' / '+g.length))
  for(const [key,label] of Object.entries(metricNames))row(label,stats.map(s=>fmt(key,s[key])+(key==='opening'&&s.attempts?' ('+s.op+'/'+s.attempts+')':'')))
  row(tr('Kills / deaths','Kills / dödsfall'),stats.map(s=>s.n?s.k+' / '+s.d:'—'))
  if(stats.some(s=>!s.n))box.append(el('small',tr('No completed rounds for one or both players. Try a different side.','Avslutade rundor saknas för en eller båda spelarna. Prova en annan sida.')))
  plots(lists);trends(lists)
 }
 $('cpSide').onchange=render
 $('cpMetric').onchange=()=>trends(filtered())
 $('cpMode').onchange=$('cpTime').onchange=()=>plots(filtered())
 function trends(lists){
  const area=$('cpTrend'),key=$('cpMetric').value,groups=lists.map(comparisonTrend)
  const max=Math.max(key==='kd'||key==='adr'?0.01:1,...groups.flat().map(s=>Number.isFinite(s[key])?s[key]:0))
  area.replaceChildren()
  groups.forEach((g,i)=>{
   const part=el('div',''),strip=el('div','');strip.className='cpStrip';part.style.setProperty('--player',colors[i])
   part.append(el('b',names[i]+' · '+players()[i].name))
   if(!g.length)strip.append(el('small','—'))
   for(const s of g){
    const v=s[key],col=el('div',''),bar=el('i',''),date=new Date(s.f.Imported)
    bar.style.height=(v===Infinity?100:(v||0)*100/max)+'%'
    col.title=s.f.File+' · '+date.toLocaleDateString()+' · '+s.n+' '+rounds
    col.append(el('b',fmt(key,v)),bar,el('small',mapName(s.f)),el('small',date.toLocaleDateString(sv?'sv-SE':'en-GB',{day:'numeric',month:'short'})))
    strip.append(col)
   }
   part.append(strip);area.append(part)
  })
 }
 function plots(lists){
  const mode=$('cpMode').value,sec=+$('cpTime').value
  $('cpTime').hidden=mode!=='routes'
  const maps=new Set(lists.flat().map(q=>mapName(q.f))),one=maps.size===1
  $('cpMapName').textContent=one?[...maps][0]:''
  const cells=new Set()
  if(one)for(const set of new Set(lists.flat().map(q=>q.coverage)))for(const k of set)cells.add(k)
  const coords=(k,w)=>k.split(',').map(x=>+x*w)
  const points=[...cells].map(k=>coords(k,64))
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys)
  const scale=Math.min(604/Math.max(64,b-a),564/Math.max(64,d-c))
  const X=x=>320+(x-(a+b)/2)*scale,Y=y=>300-(y-(d+c)/2)*scale
  const heat=lists.map(comparisonHeat),peak=Math.max(0,...heat.flatMap(h=>[...h.values()]))
  const legend={heat:tr('Brighter areas show a higher share of recorded time alive. Both maps use the same scale.','Ljusare ytor visar en större andel av tiden vid liv. Kartorna har samma skala.'),
   routes:tr('Dots show the last recorded position in the opening interval.','Punkterna visar den sista registrerade positionen i intervallet.'),
   death:tr('Crosses show recorded death locations up to the round decision.','Kryss visar registrerade dödsplatser fram till avgörandet.')}
  $('cpLegend').textContent=points.length?legend[mode]+tr(' Grey combines recorded paths across floors.',' Grått visar inspelade vägar på alla plan.'):tr('Choose a common map with round data to see positions.','Välj en gemensam karta med runddata för att se positioner.')
  lists.forEach((list,i)=>{
   const canvas=$('cpPlot'+names[i]),g=canvas.getContext('2d'),key=$('cpKey'+names[i])
   canvas.hidden=!points.length;g.clearRect(0,0,640,600)
   key.textContent='';if(!points.length)return
   const w=Math.ceil(64*scale)+1
   g.fillStyle='#213947'
   for(const [x,y] of points)g.fillRect(X(x)-w/2,Y(y)-w/2,w,w)
   g.strokeStyle=g.fillStyle=colors[i];g.lineWidth=4;g.lineCap='round'
   let count=0
   if(mode==='heat'){
    for(const [k,v] of heat[i]){
     const [x,y]=coords(k,128),r=Math.max(5,140*scale),gradient=g.createRadialGradient(X(x),Y(y),0,X(x),Y(y),r)
     gradient.addColorStop(0,colors[i]);gradient.addColorStop(1,colors[i]+'00')
     g.globalAlpha=Math.sqrt(v/peak);g.fillStyle=gradient;g.fillRect(X(x)-r,Y(y)-r,2*r,2*r)
    }
    count=list.filter(q=>q.heat.size).length
   }else for(const q of list){
    if(mode==='death'){
     if(!q.death)continue
     const x=X(q.death[0]),y=Y(q.death[1])
     g.beginPath();g.moveTo(x-6,y-6);g.lineTo(x+6,y+6);g.moveTo(x+6,y-6);g.lineTo(x-6,y+6);g.stroke();count++
    }else{
     let last;g.beginPath();g.globalAlpha=.6
     for(const p of q.path){
      if(p[2]>q.live+sec*q.rate)break
      const x=X(p[0]),y=Y(p[1])
      if(!last||p[2]-last[2]>q.rate||Math.hypot(p[0]-last[0],p[1]-last[1])>300)g.moveTo(x,y)
      else g.lineTo(x,y)
      last=p
     }
     if(last){g.stroke();g.beginPath();g.arc(X(last[0]),Y(last[1]),6,0,7);g.fill();count++}
    }
   }
   g.globalAlpha=1
   key.style.color=colors[i];key.textContent=names[i]+' · '+players()[i].name+' · '+(mode==='death'?count+' / '+comparisonStats(list).d+tr(' located',' lokaliserade'):count+' '+rounds)
   canvas.setAttribute('aria-label',key.textContent+' · '+$('cpMode').selectedOptions[0].text)
  })
 }
})()
