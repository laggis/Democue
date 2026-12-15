const analysisBox=el('article','')
analysisBox.id='analysisBox'
analysisBox.innerHTML=`<details id=analytics><summary>${tr('Match Analytics','Matchanalys')} <small id=anTitle></small></summary>
<div id=anBody>
<div id=anControls>
<div id=anTabs></div>
<select id=anPlayer aria-label="${tr('Player','Spelare')}"></select>
<select id=anSide aria-label="${tr('Side','Sida')}"><option value=0>${tr('Both sides','Båda sidor')}</option><option value=3>CT</option><option value=2>T</option></select>
</div>
<div id=anWarning hidden></div>
<div id=anMetrics></div>
<div id=anOverview><div class=anCard><div class=anTop><b>${tr('Heatmap','Värmekarta')}</b>
<select id=anLayer aria-label="${tr('Heatmap','Värmekarta')}"><option value=time>${tr('Time spent','Tid på plats')}</option><option value=k>Kills</option><option value=d>${tr('Deaths','Dödsfall')}</option></select></div>
<canvas id=anMap width=800 height=560></canvas><div class=anLegend><small id=anSamples></small><small>${tr('Low','Låg')}</small><i></i><small>${tr('High','Hög')}</small></div></div>
<div class=anCard><div class=anTop><b>Highlights</b><small id=anCount></small></div><div id=anList></div></div></div>
<div id=anTable hidden></div>
<small id=anHelp></small>
</div></details>`
node.before(analysisBox)
const anPanel=$('analytics'),anPlayer=$('anPlayer'),anSide=$('anSide'),anLayer=$('anLayer'),compare=el('select','')
compare.id='anCompare';compare.setAttribute('aria-label',tr('Compare with','Jämför med'));anPlayer.after(compare)
let analysis=null,anTab=0,anBase=null
const anFields={rounds:tr('Rounds','Rundor'),k:'Kills',d:tr('Deaths','Dödsfall'),a:'Assists',adr:'ADR',kast:'KAST',hs:'HS %',op:tr('Opening kills','Första kills'),od:tr('Opening deaths','Första dödsfall'),multi:'2K+',clutch:tr('Clutches won / played','Vunna / spelade clutches')}
for(const [i,t] of [tr('Overview','Översikt'),tr('Rounds','Rundor'),tr('Compare','Jämför'),tr('Player vs Player','Spelardueller'),tr('Economy','Ekonomi')].entries()){
 const b=el('button',t);b.onclick=()=>{anTab=i;showAnalytics()};$('anTabs').append(b)
}
function initAnalysis(){
 analysis=null;anBase=null;analysisBox.hidden=!rec?.Frames?.length;anPanel.open=false
 anTab=0;anSide.value=0;anLayer.value='time'
 anPlayer.replaceChildren();compare.replaceChildren()
 $('anTitle').textContent=tr('Rounds, duels and economy','Rundor, dueller och ekonomi')
}
function prepareAnalytics(force=false){
 if(!rec||(!anPanel.open&&force!==true))return
 if(!analysis){
  analysis=cueAnalysis(rec,rounds,people)
  for(const [i,p] of people.entries())if(p){
   for(const box of [anPlayer,compare])box.add(new Option(p.Name,i))
  }
  const i=people.indexOf(selected)
  if(i>=0)anPlayer.value=String(i)
  $('anTitle').textContent=analysis.total+tr(' completed live rounds',' avslutade liverundor')
  const warn=$('anWarning');warn.replaceChildren()
  if(!analysis.detailed){
   warn.append(el('span',tr('Reimport this demo for assists, ADR, KAST and SteamID matching.','Läs in samma demo igen för assist, ADR, KAST och SteamID-matchning.')),actionButton(tr('Choose demo','Välj demo'),()=>$('file').click()))
  }
  if(analysis.ambiguous)warn.append(el('span',tr('Unmatched events','Omatchade händelser')+' · '+analysis.ambiguous))
  warn.hidden=!warn.childElementCount
 }
 showAnalytics()
}
anPanel.ontoggle=prepareAnalytics
anPlayer.onchange=anSide.onchange=compare.onchange=anLayer.onchange=showAnalytics
function showAnalytics(){
 if(!analysis||!anPanel.open)return
 const i=+anPlayer.value,side=+anSide.value
 for(const o of compare.options)o.disabled=o.value===anPlayer.value
 if(compare.value===anPlayer.value)compare.selectedIndex=[...compare.options].findIndex(o=>!o.disabled)
 const subset=id=>(analysis.rows[id]||[]).filter(q=>!side||q.side===side)
 const rows=subset(i),a=cueSummary(rows,analysis.detailed)
 for(const [n,b] of [...$('anTabs').children].entries())b.setAttribute('aria-pressed',String(n===anTab))
 compare.hidden=anTab!==2
 $('anOverview').hidden=anTab!==0
 const table=$('anTable'),metrics=$('anMetrics')
 table.hidden=anTab===0;table.replaceChildren();metrics.hidden=anTab===2;metrics.replaceChildren()
 for(const [k,v] of Object.entries(anFields)){
  const item=el('div','');item.append(el('small',v),el('b',rows.length?a[k]:'—'));metrics.append(item)
 }
 const help=$('anHelp')
 help.textContent=tr('Completed live rounds only. KAST counts a kill, assist, survival or trade within 5 s. Clutches require a full 5v5 roster.','Endast avslutade liverundor. KAST räknar kill, assist, överlevnad eller trade inom 5 s. Clutches kräver fullt 5v5-lag.')
 if(!anTab){
  heatmap(i,rows);highlights(rows)
  help.textContent+=' '+tr('Paths combine all floors. Heat scales to this selection.','Spåren kombinerar alla våningar. Färgerna anpassas till urvalet.')
  return
 }
 const grid=el('table','');table.append(grid)
 function line(cells,header=false){
  const row=el('tr','')
  for(const v of cells){const cell=el(header?'th':'td','');cell.append(v??'—');row.append(cell)}
  grid.append(row);return row
 }
 const dollar=v=>v==null?'—':'$'+v.toLocaleString(sv?'sv-SE':'en-US')
 const result=q=>{const b=el('b',q.won?tr('Win','Vinst'):tr('Loss','Förlust'));b.className=q.won?'anWin':'anLoss';return b}
 const roundLabel=q=>'R'+q.r.Num+' · '+(q.side===3?'CT':'T')
 function controlsFor(q,t,lead=0){
  const box=el('span','');box.className='anActions'
  box.append(actionButton('▶ '+time(Math.max(0,(t-origin)/rate)),()=>analysisJump(q,Math.max(q.r.Start,t-lead*rate))),csButtons(t))
  return box
 }
 const empty=()=>table.append(el('p',tr('No completed live rounds for this filter.','Inga avslutade liverundor med detta filter.')))
 if(anTab===3){
  const opponents=cueOpponents(rows,analysis.rows)
  help.textContent=tr('Direct enemy kills and deaths only, including after the round decision. Expand a row to review each encounter with a 5 s lead.','Endast direkta elimineringar mellan motståndare, även efter rundans avgörande. Öppna en rad för att se varje duell med 5 s försprång.')
  if(!opponents.length){empty();return}
  line([tr('Opponent','Motståndare'),tr('Shared rounds','Gemensamma rundor'),'K','D','K/D','HS',tr('Difference','Skillnad'),tr('Encounters','Dueller')],true)
  for(const x of opponents){
   const diff=el('b',(x.k>x.d?'+':'')+(x.k-x.d))
   diff.className=x.k>x.d?'anWin':x.k<x.d?'anLoss':''
   const toggle=el('button',x.events.length+' ▾')
   toggle.disabled=!x.events.length;toggle.setAttribute('aria-expanded','false')
   line([people[x.i].Name,x.rounds,x.k,x.d,x.d?(x.k/x.d).toFixed(2):'—',x.hs,diff,toggle])
   const details=el('div','');details.className='anMeet'
   for(const d of x.events){
    const row=el('div',''),tag=el('b',d.win?'Kill':tr('Death','Död'))
    tag.className=d.win?'anWin':'anLoss'
    row.append(el('span',roundLabel(d.q)),tag,el('small',(d.hs?'HS · ':'')+'Tick '+d.tick),controlsFor(d.q,d.tick,5));details.append(row)
   }
   const sub=line([details]);sub.firstChild.colSpan=8;sub.hidden=true
   toggle.onclick=()=>{sub.hidden=!sub.hidden;toggle.setAttribute('aria-expanded',String(!sub.hidden));toggle.textContent=x.events.length+(sub.hidden?' ▾':' ▴')}
  }
  return
 }
 if(anTab===4){
  const types={pistol:tr('Pistol','Pistol'),eco:'Eco',force:'Force buy',partial:tr('Partial buy','Delköp'),full:'Full buy'}
  metrics.hidden=true
  help.textContent=tr('Estimates for five players within 0.6 s of live start. Pistol assumes R1 and R13 after a side switch. Eco below $6,000 gear, full buy from $20,000. Between those, under $5,000 cash left suggests a force buy. Missing samples are excluded.','Uppskattning för fem spelare inom 0,6 s från rundstart efter frystid. Pistol antas i R1 och vid sidbyte i R13. Eco under 6 000 $ i utrustning, full buy från 20 000 $. Däremellan räknas under 5 000 $ kvar som trolig force buy. Saknade värden räknas bort.')
  if(!rows.length){empty();return}
  const cards=el('div','');cards.className='anBuys';table.prepend(cards)
  for(const [key,name] of Object.entries(types)){
   const group=rows.filter(q=>q.teamBuy?.kind===key),n=group.length,w=group.filter(q=>q.won).length
   const c=el('div','');c.append(el('small',name),el('b',n?Math.round(100*w/n)+'%':'—'),el('small',w+' / '+n+tr(' won',' vunna')));cards.append(c)
  }
  if(!rows.some(q=>q.teamBuy))cards.after(el('p',tr('No full team samples. Try reimporting the original demo.','Inga kompletta lagvärden. Prova att importera originaldemot igen.')))
  const max=Math.max(1,...rows.flatMap(q=>[q.teamBuy?.gear||0,q.enemyBuy?.gear||0]))
  function bar(b,side){
   if(!b)return '—'
   const value=el('div',dollar(b.gear)),fill=el('i','')
   value.className='anBar';fill.style.width=100*b.gear/max+'%';fill.style.background=side===3?'#88c8ff':'#ffbd76';value.append(fill);return value
  }
  line([tr('Round','Runda'),tr('Result','Resultat'),tr('My gear','Egen utrustning'),tr('Team buy ≈','Lagköp ≈'),tr('Team gear','Lagvärde'),tr('Team cash','Lagkassa'),tr('Enemy buy ≈','Motköp ≈'),tr('Enemy gear','Motståndarvärde'),'Replay'],true)
  for(const q of rows)line([roundLabel(q),result(q),dollar(q.money?.gear),types[q.teamBuy?.kind],bar(q.teamBuy,q.side),dollar(q.teamBuy?.cash),types[q.enemyBuy?.kind],bar(q.enemyBuy,5-q.side),controlsFor(q,q.r.Live)])
  return
 }
 if(anTab===1){
  line([tr('Round','Runda'),tr('Side','Sida'),tr('Result','Resultat'),'K','D','A',tr('Damage','Skada'),'HS','KAST',tr('Opening','Öppning'),'Clutch',tr('Gear','Utrustning'),'Replay'],true)
  for(const q of rows){
   const button=controlsFor(q,q.r.Live)
   const detail=x=>analysis.detailed?x:'—'
   const row=line(['R'+q.r.Num,q.side===3?'CT':'T',q.won?tr('Win','Vinst'):tr('Loss','Förlust'),q.k,q.d,detail(q.a),detail(q.dmg),q.hs,detail(q.kast?'✓':'×'),q.op?'K':q.od?'D':'—',q.attempt?'1v'+q.attempt+(q.clutch?' ✓':' ×'):'—',dollar(q.money?.gear),button])
   row.children[2].style.color=q.won?'#76dfbc':'#ff9b9e'
  }
  if(!rows.length)table.append(el('p',tr('No completed live rounds for this filter.','Inga avslutade liverundor med detta filter.')))
 }else{
  if(compare.selectedIndex<0){table.textContent=tr('Two players required.','Två spelare krävs.');return}
  const other=subset(+compare.value),b=cueSummary(other,analysis.detailed)
  line([tr('Statistic','Statistik'),people[i].Name,people[+compare.value].Name],true)
  if(!rows.length||!other.length)table.append(el('p',tr('No completed live rounds for one or both players on this side.','En eller båda spelarna saknar avslutade liverundor på denna sida.')))
  for(const [k,v] of Object.entries(anFields))line([v,rows.length?a[k]:'—',other.length?b[k]:'—'])
 }
}
function analysisJump(q,t){
 leaveNative()
 halt();audio.pause();select(people[q.i]);matchViews.open('replay');layout();goTo(t);panel.scrollIntoView({block:'start'})
}
function highlights(rows){
 const box=$('anList');box.replaceChildren()
 const list=rows.flatMap(q=>q.high.map(h=>({q,...h}))).sort((a,b)=>a.from-b.from)
 $('anCount').textContent=list.length
 for(const {q,label,from,to,kind} of list){
  const start=Math.max(origin,q.r.Start,Math.floor(from-rate*4)),finish=Math.min(end,Math.ceil(to+rate*3),rounds[rounds.indexOf(q.r)+1]?.Start??end)
  const a=Math.max(start,finish-Math.floor(rate*60)),long=a>start
  const row=el('div',''),tag=el('b',label),text=el('span','R'+q.r.Num+'  ·  '+time(Math.max(0,(from-origin)/rate)))
  tag.className=kind
  const watch=actionButton('▶︎ '+tr('Replay','Visa'),()=>analysisJump(q,start))
  const send=actionButton(long?tr('Last 60 s','Sista 60 s'):'+ Clip Creator',()=>{
   if(queue.some(([x,y])=>x===a&&y===finish)){analysisJump(q,a);bar.scrollIntoView({block:'center'});return}
   const range=[a,finish],newList=[...edits(),range]
   if(newList.length>6||planClips(newList).duration>180){$('anCount').textContent=tr('Clip limit reached','Klippgränsen är nådd');return}
   if(finish-a<rate)return
   queue.push(range)
   clipLabels();analysisJump(q,a);bar.scrollIntoView({block:'center'})
   
  })
  if(finish-a<rate)send.disabled=true
  send.hidden=!!customSettings.Hidden?.clip;row.append(tag,text,watch,send);box.append(row)
 }
 if(!list.length)box.append(el('p',tr('No 3K+, won 1v2–1v5 or consecutive headshots in this selection.','Inga 3K+, vunna 1v2–1v5 eller headshots i följd i urvalet.')))
}
function heatmap(id,rows){
 const canvas=$('anMap'),c=canvas.getContext('2d'),[l,r,b,t]=bounds,W=800,H=560
 const z=Math.min(730/Math.max(1,r-l),490/Math.max(1,t-b)),X=x=>400+(x-(l+r)/2)*z,Y=y=>280-(y-(b+t)/2)*z
 if(!anBase){
  anBase=document.createElement('canvas');anBase.width=W;anBase.height=H
  const g=anBase.getContext('2d'),last=[],path=new Path2D()
  g.fillStyle='#080f18';g.fillRect(0,0,W,H)
  g.fillStyle='#13202b'
  for(let j=0;j<W;j+=32)g.fillRect(j,0,1,H)
  for(let j=0;j<H;j+=32)g.fillRect(0,j,W,1)
  for(const f of frames)for(let k=1;k<f.length;k+=7){
   const i=f[k],x=f[k+1],y=f[k+2],p=last[i]
   if(p&&f[0]-p[2]<rate*.5&&Math.hypot(p[0]-x,p[1]-y)<170&&(p[0]!==x||p[1]!==y)){
    path.moveTo(X(p[0]),Y(p[1]));path.lineTo(X(x),Y(y))
   }
   last[i]=[x,y,f[0]]
  }
  g.lineCap='round'
  for(const [size,col] of [[152,'#40586a'],[136,'#203345']]){
   g.lineWidth=Math.max(2,z*size);g.strokeStyle=col;g.stroke(path)
  }
 }
 c.drawImage(anBase,0,0)
 const cells=new Float32Array(200*140),grid=new Float32Array(cells.length),layer=anLayer.value
 let total=0
 function hit(x,y,w){
  const u=Math.floor(X(x)/4),v=Math.floor(Y(y)/4)
  if(u>=0&&u<200&&v>=0&&v<140){cells[v*200+u]+=w;total+=w}
 }
 if(layer==='time'){
  let j=0
  for(let k=0;k<frames.length&&j<rows.length;k++){
   const f=frames[k]
   while(j<rows.length&&f[0]>=rows[j].r.End)j++
   if(j===rows.length||f[0]<rows[j].r.Live)continue
   const dt=Math.min(.35,(Math.min(frames[k+1]?.[0]??rows[j].r.End,rows[j].r.End)-f[0])/rate)
   for(let n=1;n<f.length;n+=7)if(f[n]===id)hit(f[n+1],f[n+2],dt)
  }
 }else for(const q of rows)for(const p of layer==='k'?q.kills.map(x=>x.xy):q.deaths)if(p)hit(p[0],p[1],1)
 let peak=0
 cells.forEach((v,k)=>{
  if(!v)return
  const x=k%200,y=Math.floor(k/200)
  for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
   if(x+i<0||x+i>=200||y+j<0||y+j>=140)continue
   const o=k+j*200+i
   grid[o]+=v*Math.exp(-(i*i+j*j)/24);peak=Math.max(peak,grid[o])
  }
 })
 const heat=document.createElement('canvas');heat.width=200;heat.height=140
 const h=heat.getContext('2d'),pixels=h.createImageData(200,140),colors=[[23,122,216],[42,221,207],[255,205,87],[255,77,80]]
 if(peak)grid.forEach((v,k)=>{
  if(!v)return
  const f=Math.sqrt(v/peak)*3,n=Math.min(2,Math.floor(f))
  for(let j=0;j<3;j++)pixels.data[k*4+j]=colors[n][j]+(colors[n+1][j]-colors[n][j])*(f-n)
  pixels.data[k*4+3]=Math.min(243,f*230)
 })
 h.putImageData(pixels,0,0);c.drawImage(heat,0,0,W,H)
 c.font='600 15px Segoe UI, sans-serif';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#07111e';c.fillStyle='#f0f6ff'
 const labels=[]
 for(const [name,x,y] of areas.slice(0,24)){
  const a=X(x),b=Y(y),w=c.measureText(name).width/2
  if(labels.some(([u,v,r])=>Math.abs(a-u)<w+r+6&&Math.abs(b-v)<20))continue
  labels.push([a,b,w]);c.strokeText(name,a,b);c.fillText(name,a,b)
 }
 $('anSamples').textContent=!total?tr('No recorded positions','Inga inspelade positioner'):layer==='time'?time(total)+tr(' alive',' vid liv'):total+' '+anLayer.selectedOptions[0].text
}

// A player's reel is independent of the manual Clip Creator queue.
const reelUI=(()=>{
 const box=el('article','')
 box.id='hlBox'
 box.innerHTML=`<details id=hlPanel><summary>${tr('Highlights','Höjdpunkter')} <small id=hlSummary></small></summary>
 <div id=hlBody>
 <div class=hlLine>
 <select id=hlPlayer aria-label="${tr('Player','Spelare')}"></select>
 <button id=hlMe>${tr('My highlights','Mina höjdpunkter')}</button>
 <select id=hlKind aria-label="${tr('Highlight type','Typ av höjdpunkt')}"></select>
 <select id=hlPad aria-label="${tr('Seconds around each event','Tid runt varje händelse')}"></select>
 <button id=hlBest>${tr('Pick best rounds','Välj bästa rundorna')}</button>
 </div>
 <div id=hlList></div>
 <div id=hlEdit>
 <div class=hlLine><b id=hlTotal></b><button id=hlClear>${tr('Clear','Rensa')}</button>
 <label><input id=hlAudio type=checkbox>${tr('Selected voice','Vald röst')}</label>
 <label hidden><input type=checkbox id=hlSubs>${tr('Subtitles','Undertexter')}</label>
 <button id=hlQueue>+ Clip Creator</button><button id=hlPreview>${tr('Preview','Förhandsvisa')}</button>
 <button class=primary id=hlExport>${tr('Export MP4','Exportera MP4')}</button></div>
 <small id=hlStatus role=status></small></div>
 <small id=hlHelp></small>
 </div></details>`
 analysisBox.after(box)
 const panelH=$('hlPanel'),picker=$('hlPlayer'),kind=$('hlKind'),pad=$('hlPad'),list=$('hlList'),sound=$('hlAudio')
 for(const [k,v] of [['all',tr('All highlights','Alla höjdpunkter')],['multi','2K+'],['three','3K+'],['ace','ACE'],['clutch',tr('Won clutches','Vunna clutches')],['hs','Headshots'],['open',tr('Opening kills','Första kills')]])kind.add(new Option(v,k))
 for(const n of [2,3,5,8])pad.add(new Option('± '+n+' s',n))
 let owner=null,items=[],picked=new Set(),shown=[],hidden={}
 const say=s=>$('hlStatus').textContent=s
 const duration=cuts=>cuts.reduce((s,[x,y])=>s+y-x,0)/rate
 const allowed=cuts=>cuts.length<=6&&duration(cuts)<=180
 const cuts=()=>cueReel([...picked])
 const me=()=>people.find(p=>p&&p.ID===window.deviceOptions.Custom.MyID)
 function reset(){
  panelH.open=false;owner=null;items=[];picked.clear();shown=[];sound.checked=false
  picker.replaceChildren();list.replaceChildren();kind.value='all';pad.value='3';say('')
  $('hlSummary').textContent=tr('Multikills, clutches and personal reels','Multikills, clutches och egna klipp')
 }
 function settings(h){
  hidden=h;box.hidden=!!h.highlights||!rec?.Frames?.length
  if(box.hidden)panelH.open=false
  $('hlEdit').hidden=$('hlBest').hidden=$('hlPad').hidden=!!h.clip
  $('hlMe').hidden=!me();$('hlMe').disabled=me()===selected
  if(panelH.open&&owner)refresh()
 }
 function refresh(){
  if(!panelH.open||!rec?.Frames?.length||!selected||box.hidden)return
  if(!analysis)prepareAnalytics(true)
  if(!picker.options.length)for(const [i,p] of people.entries())if(p)picker.add(new Option(p.Name,i))
  picker.value=String(people.indexOf(selected))
  $('hlMe').hidden=!me();$('hlMe').disabled=me()===selected
  if(owner!==selected){owner=selected;kind.value='all';sound.checked=false}
  sound.disabled=!owner.Marks?.length||!gain(owner)
  if(sound.disabled)sound.checked=false
  items=cueMoments(analysis.rows[people.indexOf(owner)]||[],rounds,origin,end,rate,+pad.value)
  $('hlSummary').textContent=owner.Name+' · '+items.length+tr(' rounds',' rundor')
  filter()
 }
 function filter(){
  picked.clear();say('')
  shown=items.filter(m=>({all:true,multi:m.count>=2,three:m.count>=3,ace:m.count===5,clutch:m.clutch,hs:m.hs,open:m.opening})[kind.value])
  list.replaceChildren()
  $('hlBest').disabled=!shown.length
  for(const m of shown){
   const row=el('div',''),check=el('input',''),tags=el('div',''),round='R'+m.q.r.Num
   row.className='hlRow';tags.className='hlBadges'
   check.type='checkbox';check.ariaLabel=round;check.hidden=!!hidden.clip;m.check=check
   check.onchange=()=>{
    say('')
    if(check.checked)picked.add(m);else picked.delete(m)
    if(!allowed(cuts())){picked.delete(m);say(tr('Maximum 6 clips and 180 s. Try a shorter interval.','Max 6 klipp och 180 s. Prova ett kortare intervall.'))}
    updateList()
   }
   function badge(label,c){const b=el('b',label);b.className=c;tags.append(b)}
   if(m.count>=2)badge(m.count===5?'ACE':m.count+'K','multi')
   if(m.clutch)badge('1v'+m.clutch+' ✓','clutch')
   if(m.hs)badge(m.hs+' HS','hs')
   if(m.opening)badge(tr('Opening','Öppning'),'opening')
   const info=el('small',m.cuts.length+tr(m.cuts.length===1?' clip':' clips',' klipp')+' · '+duration(m.cuts).toFixed(1)+' s')
   const watch=el('button',tr('View replay','Visa replay'))
   watch.onclick=()=>analysisJump(m.q,m.cuts[0][0])
   row.append(check,el('strong',round+' · '+(m.q.side===3?'CT':'T')),el('small',time((m.cuts[0][0]-origin)/rate)),tags,info,watch,csButtons(m.focus))
   list.append(row)
  }
  if(!shown.length)list.append(el('p',tr('No highlights here. Try another player or filter.','Inga höjdpunkter här. Prova en annan spelare eller ett annat filter.')))
  $('hlHelp').textContent=tr('Completed rounds only. HS shows the longest headshot streak. Won clutches require a full 5v5 roster.','Endast avslutade rundor. HS visar längsta följden av huvudskott. Vunna clutches kräver fulla 5v5-lag.')+(hidden.clip?'':tr(' Gaps are cut. Direct exports use normal speed. Changing player, padding or filter clears the selection.',' Pauser klipps bort. Direktexport sker i normal hastighet. Byte av spelare, tidsmarginal eller filter rensar urvalet.'))
  updateList()
 }
 function updateList(){
  for(const m of shown){m.check.checked=picked.has(m);m.check.parentElement.classList.toggle('picked',m.check.checked)}
  const all=cuts()
  $('hlTotal').textContent=all.length+' / 6 '+tr('clips','klipp')+' · '+duration(all).toFixed(1)+' / 180 s'
  $('hlQueue').disabled=$('hlExport').disabled=$('hlPreview').disabled=$('hlClear').disabled=!all.length
 }
 $('hlBest').onclick=()=>{picked=new Set(cueBest(shown,allowed));say(tr('Ranked by aces, clutch size, kills and headshots. Playback follows round order.','Prioriterar ace, clutchens storlek, kills och huvudskott. Uppspelningen följer rundordningen.'));updateList()}
 $('hlClear').onclick=()=>{picked.clear();say('');updateList()}
 $('hlQueue').onclick=()=>{
  const existing=edits()
  const fresh=cuts().filter(([x,y])=>!existing.some(([a,b])=>a===x&&b===y))
  if(!fresh.length){say(tr('Already in Clip Creator.','Finns redan i Clip Creator.'));return}
  const merged=[...existing,...fresh]
  if(merged.length>6||planClips(merged).duration>180||((startClip!=null||endClip!=null)&&!validRange())){say(tr('Check the clip limit and start/end markers. Your queue is unchanged.','Kontrollera klippgränsen och start- och slutmarkeringarna. Kön är oförändrad.'));return}
  queue.push(...fresh);clipLabels();analysisJump(picked.values().next().value.q,fresh[0][0])
  say(tr('Added time ranges. Clip Creator uses its own audio and speed settings.','Tidsintervall tillagda. Clip Creator använder egna ljud- och hastighetsval.'))
  bar.scrollIntoView({block:'center'})
 }
 async function exportReel(draftOnly){
  if(encoding||!picked.size||owner!==selected)return
  if(mapTask){say(tr('Wait for the map to load.','Vänta tills kartan har laddats.'));return}
  const oldMode=mode.value,oldSlow=$('cSlow').checked,opened=panel.open
  halt();audio.pause();leaveNative();panel.open=true
  try{
   mode.value=sound.checked?'solo':'off';$('cSlow').checked=false;layout()
   await createMovie(draftOnly,cuts(),[],$('hlSubs').checked)
  }finally{
   mode.value=oldMode;$('cSlow').checked=oldSlow
   panel.open=opened;voiceControls();clipLabels()
  }
 }
 $('hlPreview').onclick=()=>exportReel(true)
 $('hlExport').onclick=()=>exportReel(false)
 picker.onchange=()=>select(people[+picker.value])
 $('hlMe').onclick=()=>{if(me())select(me())}
 kind.onchange=filter;pad.onchange=refresh
 panelH.ontoggle=()=>{if(panelH.open&&(owner!==selected||!owner||$('hlBest').hidden!==!!hidden.clip))refresh()}
 reset()
 return {refresh,reset,settings}
})()
