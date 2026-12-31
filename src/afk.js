// Match only a continuous prefix of live play, never a later stationary hold.
function afkPeriods(r,stages){
 const hz=r.Rate||64,frames=r.Frames,ids=r.IDs,periods=[],checked=new Map()
 const events=[...(r.Activity||[]),...(r.Hits||[]),...(r.Actions||[]),
  ...(r.Events||[]).map(e=>({Tick:e.Tick,ID:e.ActorID,Kind:e.Kind}))].sort((a,b)=>a.Tick-b.Tick)
 let fi=0,ei=0
 for(const [index,s] of stages.entries()){
  if(s.before||!s.Live||s.Live<s.Start||!s.End||s.End<=s.Live)continue
  const stop=Math.min(s.End,s.Live+45*hz,(stages[index+1]?.Start??Infinity)-1)
  if(stop-s.Live<12*hz)continue
  const blocked=new Set(),firstAction=new Map()
  let limit=stop
  while(ei<events.length&&events[ei].Tick<=stop){
   const e=events[ei++]
   if(e.Tick<s.Start)continue
   if(e.Kind==='disconnect'){blocked.add(e.ID);continue}
   if(e.Tick<s.Live)continue
   if(e.Kind==='plant')limit=Math.min(limit,e.Tick)
   if(e.ID&&!firstAction.has(e.ID))firstAction.set(e.ID,e.Tick)
  }
  while(fi<frames.length&&frames[fi][0]<s.Live)fi++
  if(fi===frames.length||frames[fi][0]-s.Live>hz*.5)continue
  const start=frames[fi][0],players=new Map()
  let last=start
  for(;fi<frames.length&&frames[fi][0]<=limit;fi++){
   const f=frames[fi],t=f[0]
   if(t-last>hz*.55||t<last)break
   const far=[0,0,0,0],alive=[0,0,0,0]
   for(let j=1;j+6<f.length;j+=7){
    const i=f[j],side=f[j+4],id=ids[i]
    if(!id||blocked.has(id)||![2,3].includes(side)||f[j+5]<=0)continue
    alive[side]++
    if(t===start)players.set(i,{id,side,x:f[j+1],y:f[j+2],z:f[j+3],yaw:f[j+6],hp:f[j+5],lastX:f[j+1],lastY:f[j+2],lastYaw:f[j+6],path:0,turn:0,peak:0,away:0,apart:0,returns:0,end:t})
    const p=players.get(i)
    if(!p||p.side!==side)continue
    p.seen=t
    const x=f[j+1],y=f[j+2],dist=Math.hypot(x-p.x,y-p.y)
    if(dist>=450)far[side]++
    if(p.done)continue
    const step=Math.hypot(x-p.lastX,y-p.lastY)
    p.path+=step>1?step:0
    const yaw=f[j+6]
    p.turn+=Math.abs(((yaw-p.lastYaw+540)%360+360)%360-180)
    p.lastX=x;p.lastY=y;p.lastYaw=yaw
    if(dist>160||Math.abs(f[j+3]-p.z)>42||p.path>500||p.turn>=40||
       f[j+5]!==p.hp||t>=firstAction.get(id)){p.done=true;continue}
    if(dist>=32)p.out=true
    if(p.out&&dist<=12){p.returns++;p.out=false}
    p.peak=Math.max(p.peak,dist)
   }
   for(const p of players.values()){
    if(p.done)continue
    if(p.seen!==t||alive[p.side]<2||alive[5-p.side]===0){p.done=true;continue}
    p.away=far[p.side]>=2?p.away+t-last:0
    p.apart=Math.max(p.apart,p.away)
    p.end=t
   }
   last=t
  }
  for(const p of players.values()){
   if(last-start<12*hz)continue
   checked.set(p.id,(checked.get(p.id)||0)+1)
   const seconds=(p.end-start)/hz
   if(seconds<12||p.apart<hz*4)continue
   periods.push({id:p.id,side:p.side,round:s.Num,tick:start,end:p.end,seconds,
    radius:Math.ceil(p.peak),path:Math.round(p.path),turn:Math.round(p.turn),returns:p.returns,
    away:Math.floor(p.apart/hz),still:seconds>=25&&p.path<24&&p.turn<8})
  }
 }
 return {periods,checked}
}
function afkEvidence(h){
 return {type:'replay',round:h.round,tick:h.tick,voiceEnd:h.end,afk:true,
  note:'Stayed within '+h.radius+' units of the round-start position for '+h.seconds.toFixed(1)+' s (through tick '+h.end+'). Two or more teammates moved away.'}
}
function afkReview(){
 const page=el('article','');page.id='afkPage'
 let state=null,player='',picked=new Set()
 function reset(){page.replaceChildren();state=null;player='';picked.clear()}
 function snapshot(){
  if(!state&&rec?.Frames?.length&&rec.IDs?.length)state=afkPeriods(rec,rounds)
  if(state&&!state.bound97){
   state.bound97=true
   for(const h of state.periods)if(review97.bind(h,'a',[h.id,h.round,h.tick,h.end]))seen.add(h)
  }
  return state
 }
 const targets=new WeakMap(),seen=new WeakSet()
 function show(){
  snapshot()
  page.replaceChildren()
  page.append(el('h2',tr('AFK Review','AFK-granskning')))
  if(!state){page.append(el('p',tr('Import a demo with recorded movement to review starts.','Importera en demo med inspelade rörelser för att granska rundstarter.')));return}
  const {periods,checked}=state
  const rows=rec.IDs.filter(id=>data.Players[id]).map(id=>{
   const hits=periods.filter(h=>h.id===id)
   return {id,hits,total:hits.reduce((n,h)=>n+h.seconds,0)}
  }).sort((a,b)=>b.hits.length-a.hits.length||b.total-a.total)
  page.append(el('p',tr('Review slow starts near spawn. Holding an angle or waiting for the team can look similar.','Granska sena starter nära spawn. Att hålla en vinkel eller vänta på laget kan se likadant ut.')))
  const rules=el('details','')
  rules.append(el('summary',tr('What gets marked?','Vad markeras?')),el('p',tr('First 45 seconds after freeze time. At least 12 seconds within 160 units of the starting point, with two teammates at least 450 units away for 4 consecutive seconds. Repeated delays or small trips back and forth can suggest partial inactivity. Only recorded movement and actions are assessed. Missing data can hide real delays.','Första 45 sekunderna efter frystiden. Minst 12 sekunder inom 160 enheter från startpunkten, med två lagkamrater minst 450 enheter bort i 4 sekunder i följd. Flera sena starter eller korta turer fram och tillbaka kan tyda på delvis inaktivitet. Bara inspelade rörelser och handlingar bedöms. Dataluckor kan dölja sena starter.')))
  page.append(rules)
  if(!(rec.Version>=8))page.append(el('p',tr('Limited data. Import this demo again to check shots, scopes and disconnects.','Begränsade data. Importera demon igen för att kontrollera skott, kikarsikte och frånkopplingar.')))
  const columns=el('div',''),roster=el('div',''),detail=el('div','')
  columns.className='afLayout';detail.className='afDetail';roster.className='afRoster'
  page.append(columns);columns.append(roster,detail)
  roster.append(el('h3',tr('Players','Spelare')+' · '+rows.filter(x=>x.hits.length).length+' / '+rows.length))
  if(!player)player=rows[0]?.id
  for(const {id,hits,total} of rows){
   const b=el('button','')
   b.append(el('span',data.Players[id].Name),el('small',!checked.has(id)?'—':hits.length?hits.length+' · '+Math.round(total)+' s':'0'))
   b.setAttribute('aria-pressed',String(id===player))
   b.onclick=()=>{player=id;show();page.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}
   roster.append(b)
  }
  if(!player)return
  const p=data.Players[player],{hits,total}=rows.find(x=>x.id===player)
  detail.append(el('h3',p.Name))
  if(!hits.length){
   detail.append(el('p',checked.has(player)?tr('No qualifying delays found.','Inga sena starter hittades.'):tr('Insufficient round-start data.','Otillräckliga data från rundstarter.')))
   return
  }
  const label=hits.some(h=>h.still)?tr('Possible AFK','Möjlig AFK'):hits.length>1||hits.some(h=>h.returns>=2)?tr('Possible semi-AFK','Möjlig semi-AFK'):tr('Delayed start','Sen start')
  detail.append(el('strong',label+' · '+hits.length+tr(' rounds · ',' rundor · ')+total.toFixed(1)+' s'))
  const strip=el('div',''),cards=el('div',''),tools=el('div','')
  strip.className='afStrip';tools.className='afTools';cards.className='afCards'
  detail.append(strip,tools,cards)
  const add=el('button',tr('Add to draft','Lägg till i utkast')),save=el('button',tr('Export TXT','Exportera TXT')),count=el('small','')
  const chosen=()=>hits.filter(h=>picked.has(h)).map(afkEvidence)
  function sync(){
   const n=chosen().length
   count.textContent=n+' / '+hits.length+tr(' reviewed and selected',' granskade och valda')
   add.disabled=save.disabled=!n
  }
  tools.append(count,add,save);sync()
  tools.hidden=!!customSettings.Hidden?.report
  add.onclick=()=>{const entries=chosen();if(entries.length){select(p);reportUI.afkBatch(entries)}}
  save.onclick=()=>{
   const entries=chosen()
   if(!entries.length)return
   const text=reportText(p.Name,mapName(data),'delayed round starts','Recorded observations only. Please check the replay for context.',entries)
   const a=el('a','');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
   a.download='DemoCue-AFK-review.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  for(const h of hits){
   const card=el('section',''),head=el('div',''),actions=el('div','')
   const marker=el('button','R'+h.round+' · '+h.seconds.toFixed(1)+' s')
   strip.append(marker);card.tabIndex=-1;targets.set(h,card)
   marker.onclick=()=>{card.focus({preventScroll:true});card.scrollIntoView({block:'center'})}
   head.className=actions.className='afTools'
   head.append(el('b','R'+h.round+' · '+(h.side===2?'T':'CT')+' · '+h.seconds.toFixed(1)+' s'),el('small','Tick '+h.tick+' – '+h.end))
   const replay=el('button',tr('View replay','Visa repris'))
   replay.onclick=()=>{halt();audio.pause();leaveNative();select(p);matchViews.open('replay');layout();goTo(h.tick);lockPlayer(p);panel.scrollIntoView({block:'start'})}
   const check=el('input',''),lbl=el('label','')
   check.type='checkbox';check.checked=picked.has(h)
   const reviewed=el('input',''),reviewLabel=el('label','')
   reviewed.type='checkbox';reviewed.checked=seen.has(h)
   reviewed.onchange=()=>{
    review97.save([h],reviewed.checked)
    if(reviewed.checked)seen.add(h)
    else{seen.delete(h);picked.delete(h);check.checked=false;sync()}
   }
   reviewLabel.append(reviewed,tr('Reviewed','Granskad'))
   check.onchange=()=>{if(check.checked){picked.add(h);seen.add(h);reviewed.checked=true;review97.save([h],true)}else picked.delete(h);sync()}
   lbl.append(check,tr('Include in draft selection','Ta med i urval'))
   lbl.hidden=!!customSettings.Hidden?.report
   actions.append(replay,csButtons(h.tick),lbl,reviewLabel)
   const reason=tr('Max distance ','Största avstånd ')+h.radius+tr(' units · Horizontal aim change ',' enheter · Horisontell siktrörelse ')+h.turn+'° · '+h.away+tr(' s with teammates away',' s med lagkamrater på avstånd')
   card.append(head,el('small',reason))
   if(h.returns>=2)card.append(el('small',tr('Short trips back to start · ','Korta turer tillbaka till start · ')+h.returns))
   card.append(actions);cards.append(card)
  }
 }
 return {page,show,reset,snapshot,seen,jump(h){player=h.id;show();return targets.get(h)}}
}
