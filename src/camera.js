const cameraUI=(()=>{
 const trigger=el('button',tr('Camera','Kamera'))
 trigger.id='camToggle';trigger.setAttribute('aria-controls','camPanel');trigger.setAttribute('aria-expanded','false')
 $('rpFull').before(trigger)
 const box=el('div','')
 box.id='camPanel';box.hidden=true;$('rpBar').after(box)
 box.innerHTML=`<div class="camLine">
 <b>${tr('Camera','Kamera')}</b>
 <button id="camWide">${tr('Overview','Översikt')}</button>
 <button id="camTrack">${tr('Follow player','Följ spelare')}</button>
 <button id="camTop">${tr('Top down','Ovanifrån')}</button>
 <button id="camAngle">${tr('Angled','Sned vy')}</button>
 <div class="camLine camStep">
 <button id="camPrev" aria-label="${tr('Step back','Stega bakåt')}">‹</button>
 <select id="camUnit" aria-label="${tr('Step size','Steglängd')}">
 <option value="frame">${tr('Recorded frame','Inspelad bildruta')}</option>
 <option value="tick">1 tick</option><option value="0.1">0.1 s</option><option value="1">1 s</option>
 </select><button id="camNext" aria-label="${tr('Step forward','Stega framåt')}">›</button>
 </div></div>
 <div class="camLine"><input id="camName" type="text" maxlength="48" autocomplete="off" placeholder="${tr('Name this view','Namn på vyn')}" aria-label="${tr('Camera name','Kameranamn')}">
 <button id="camSave">${tr('Save view','Spara vy')}</button>
 <select id="camList" aria-label="${tr('Saved views','Sparade vyer')}"></select>
 <button id="camApply">${tr('Apply view','Använd vy')}</button>
 <button id="camJump">${tr('Go to tick','Gå till tick')}</button>
 <button id="camRemove">${tr('Delete','Ta bort')}</button></div>
 <div class="camLine" id="camQuick">
 <b>${tr('Quick views','Snabbvyer')}</b>
 <button id="camSetA">${tr('Set A','Sätt A')}</button><button id="camUseA" disabled>A</button>
 <button id="camSetB">${tr('Set B','Sätt B')}</button><button id="camUseB" disabled>B</button>
 <small>${tr('Switch at the same tick. Views last until you close this demo.','Byt vid samma tick. Vyerna finns kvar tills du stänger demot.')}</small></div>
 <div class="camLine" id="camRange">
 <b>${tr('Replay range','Reprisintervall')}</b>
 <button id="camLast5">${tr('Last 5 s','Senaste 5 s')}</button>
 <button id="camLast10">${tr('Last 10 s','Senaste 10 s')}</button>
 <button id="camIn">${tr('Set start','Sätt start')}</button>
 <button id="camOut">${tr('Set end','Sätt slut')}</button>
 <button id="camRun" class="primary" disabled>▶ ${tr('Replay range','Spela intervall')}</button>
 <label><input id="camLoop" type="checkbox"> ${tr('Loop','Upprepa')}</label>
 <button id="camClear" disabled>${tr('Clear','Rensa')}</button>
 <small id="camStatus" role="status"></small></div>
 <small id="camHint" role="status"></small>`
 const list=$('camList'),name=$('camName'),hint=$('camHint')
 const chosen=()=>data?.Cameras?.[list.selectedIndex]
 let writing=false,restoring=false
 const quick=new Map(),loop=$('camLoop'),summary=$('camStatus')
 const band=el('div',''),badge=el('button','')
 band.id='camBand';band.hidden=true;$('rpTimeline').append(band)
 badge.id='camBadge';badge.hidden=true;$('rpPlay').after(badge)
 badge.title=tr('End range playback','Avsluta intervalluppspelning')
 let start=null,stop=null,active=false
 function capture(){
  return {Player:selected.ID,Tick:Math.round(tick),Three:view3,Follow:follow.checked,Smooth:$('rpSmooth').checked,
   ...(view3?engine.snapshot():{Zoom:zoom,PanX:panX/cv.clientWidth,PanY:panY/cv.clientHeight})}
 }
 function quickControls(){
  for(const key of ['A','B']){
   const v=quick.get(key),btn=$('camUse'+key)
   btn.disabled=!v||restoring||loading3||writing
   $('camSet'+key).disabled=restoring||loading3||writing
   btn.textContent=v?key+' · '+(v.Three?'3D':'2D')+' · '+Math.round(v.Zoom*100)+'%':key
   btn.title=v?data?.Players?.[v.Player]?.Name||key:key
  }
  $('camRun').disabled=start==null||stop==null||stop<=start||restoring||loading3
 }
 for(const key of ['A','B']){
  $('camSet'+key).onclick=()=>{
   if(!rec||!selected||encoding||nativeActive||!cv.clientWidth)return
   quick.set(key,{...capture(),Quick:key,Name:tr('Quick ','Snabbvy ')+key});quickControls();director.refresh()
   hint.textContent=key+' · '+selected.Name+' · '+tr('View captured','Vy sparad tillfälligt')
  }
  $('camUse'+key).onclick=()=>restore(false,quick.get(key))
 }
 function clock(v){
  const tenths=Math.round((v-origin)*10/rate)
  return time(tenths/10)+'.'+tenths%10
 }
 function showRange(){
  const ready=start!=null&&stop!=null&&stop>start
  summary.textContent=ready?clock(start)+' – '+clock(stop)+' · '+((stop-start)/rate).toFixed(2)+' s':
   start!=null?clock(start)+' · '+tr('Choose a later end','Välj ett senare slut'):
   stop!=null?clock(stop)+' · '+tr('Choose an earlier start','Välj en tidigare start'):''
  const ok=ready&&stop-start>=rate&&stop-start<=60*rate
  $('cRange').disabled=!ok
  $('cRange').title=ok?summary.textContent:tr('Mark 1–60 seconds in Replay → Camera.','Markera 1–60 sekunder under Replay → Kamera.')
  $('camClear').disabled=start==null&&stop==null
  band.hidden=!ready
  if(ready){
   band.style.left=(start-origin)*100/(end-origin)+'%'
   band.style.width=(stop-start)*100/(end-origin)+'%'
  }
  badge.hidden=!active
  badge.textContent=active?(loop.checked?'↻ ':'')+clock(start)+' – '+clock(stop)+' ×':''
  quickControls()
 }
 function release(){
  if(active){active=false;showRange()}
 }
 function clearRange(){
  start=stop=null;active=loop.checked=false;showRange()
 }
 function mark(first){
  if(!rec||encoding)return
  halt();active=false
  if(first){start=Math.round(tick);if(stop!=null&&stop<=start)stop=null}
  else{stop=Math.round(tick);if(start!=null&&start>=stop)start=null}
  showRange()
 }
 function playRange(){
  if(!rec||encoding||restoring||loading3||nativeActive||start==null||stop==null||stop<=start)return
  halt();study.endStudy();active=true;showRange();goTo(start);toggle()
 }
 $('camIn').onclick=()=>mark(true)
 $('camOut').onclick=()=>mark(false)
 $('camRun').onclick=playRange
 $('camClear').onclick=clearRange
 badge.onclick=release
 loop.onchange=showRange
 for(const n of [5,10])$('camLast'+n).onclick=()=>{
  if(!rec||encoding||nativeActive||restoring||loading3)return
  const at=Math.round(tick)
  if(at<=origin){hint.textContent=tr('Move forward in the replay first.','Gå framåt i replayen först.');return}
  stop=at;start=Math.max(origin,stop-n*rate);playRange()
 }
 function boundary(t){
  if(!active||t<stop)return t
  if(loop.checked){
   for(const a of tracks.values())a.marker=-1
   lastPaint=-Infinity
   return start+(t-stop)%(stop-start)
  }
  release();halt();return stop
 }
 function seek(t){if(active&&(t<start||t>=stop))release()}
 function controls(){
  quickControls()
  const v=chosen()
  for(const id of ['camJump','camApply','camRemove'])$(id).disabled=!v||writing||restoring||loading3
  $('camSave').disabled=writing||restoring||loading3||(data?.Cameras?.length||0)>=12
  list.disabled=!v||writing||restoring
 }
 function help(){
  const v=chosen()
  hint.textContent=v?[v.Name,'Tick '+v.Tick,data.Players[v.Player]?.Name,v.Follow?tr('Following','Följer'):tr('Fixed camera','Fast kamera'),tr('Apply keeps the current time. Go to tick also restores the saved time.','Använd behåller aktuell tid. Gå till tick återställer även tiden.')].join(' · '):tr('Save up to 12 views per match. Use the arrows to pause and step through the replay.','Spara upp till 12 vyer per match. Pausa och stega i replayen med pilarna.')
 }
 function fill(index=0){
  const views=data?.Cameras||[]
  list.replaceChildren()
  for(const v of views)list.add(new Option((v.Three?'3D':'2D')+' · '+v.Name+' · '+time(Math.max(0,v.Tick-origin)/rate)))
  if(!views.length)list.add(new Option(tr('No saved views','Inga sparade vyer')))
  list.selectedIndex=clamp(index,0,Math.max(0,views.length-1))
  controls();help()
 }
 function mode(){
  $('camTop').hidden=$('camAngle').hidden=!view3
  controls()
 }
 function reset(){
  quick.clear();clearRange()
  box.hidden=true;trigger.setAttribute('aria-expanded','false')
  name.value='';hint.textContent='';list.replaceChildren()
 }
 trigger.onclick=()=>{
  box.hidden=!box.hidden;trigger.setAttribute('aria-expanded',String(!box.hidden))
  mode();help();layout()
 }
 list.onchange=help
 name.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();$('camSave').click()}}
 $('camWide').onclick=()=>$('rpReset').click()
 $('camTrack').onclick=()=>{
  if(view3)lockPlayer(selected)
  else{follow.checked=true;follow.onchange()}
 }
 for(const [id,preset] of [['camTop','top'],['camAngle','angle']])$(id).onclick=()=>{
  if(!view3)return
  engine.preset(preset);draw()
 }
 function stepBy(direction){
  if(!rec||encoding)return
  halt();audio.pause()
  const unit=$('camUnit').value
  if(unit==='frame'){
   const i=upper(frames,f=>f[0],tick)
   const target=direction>0?i+1:frames[i]?.[0]===tick?i-1:i
   goTo(frames[clamp(target,0,frames.length-1)][0])
  }else goTo(unit==='tick'?(direction>0?Math.floor(tick)+1:Math.ceil(tick)-1):tick+direction*rate*Number(unit))
  saveProgress()
 }
 $('camPrev').onclick=()=>stepBy(-1)
 $('camNext').onclick=()=>stepBy(1)
 async function save(remove){
  if(writing||encoding||!rec||loading3||restoring||!selected)return
  const m=data,view=chosen(),index=list.selectedIndex
  if(remove&&(!view||!confirm(tr('Delete this saved view?','Ta bort den sparade vyn?')+' '+view.Name)))return
  const title=name.value.trim()
  if(!remove&&!title){name.focus();hint.textContent=tr('Enter a name to save this view.','Ange ett namn för att spara vyn.');return}
  const value=remove?{Name:view.Name}:{Name:title,...capture()}
  writing=true;controls()
  const job=pending.then(()=>api('camera?key='+m.Key+(remove?'&remove=1':''),JSON.stringify(value)))
  pending=job.then(()=>{},()=>{})
  try{
   const state=await job
   if(m!==data)return
   m.Cameras=state.Cameras||[];director.changed()
   if(!remove)name.value=''
   fill(remove?index:m.Cameras.length-1)
  }catch(e){
   if(m===data)hint.textContent=e.message.includes('duplicate-camera')?tr('This name is in use. Choose another.','Namnet används redan. Välj ett annat.'):tr('Could not update saved views.','Kunde inte uppdatera sparade vyer.')
  }finally{writing=false;controls()}
 }
 $('camSave').onclick=()=>save(false)
 $('camRemove').onclick=()=>save(true)
 async function restore(jump,temporary){
  const v=temporary||chosen(),m=data,resume=!!temporary&&moving
  if(!v||!rec||encoding||restoring||loading3||writing)return
  restoring=true;controls()
  try{
   halt();audio.pause();disableFree()
   if(v.Three&&!view3)await enter3()
   if(data!==m||!panel.open||nativeActive)return
   if(v.Three&&!view3){hint.textContent=tr('3D is unavailable. The saved view is unchanged.','3D är inte tillgängligt. Den sparade vyn finns kvar.');return}
   if(!v.Three&&view3){exit3(false);layout()}
   if(!temporary||v.Player!==selected?.ID)study.endStudy()
   const p=m.Players[v.Player]
   if(p&&selected!==p)select(p)
   follow.checked=!!(p&&v.Follow)
   if(view3){engine.restore(v);$('rpSmooth').checked=v.Smooth}
   else{zoom=v.Zoom;panX=v.PanX*cv.clientWidth;panY=v.PanY*cv.clientHeight}
   modeButtons()
   if(jump){goTo(v.Tick);saveProgress()}else draw()
   help()
  }finally{
   restoring=false;controls()
   if(resume&&m===data&&rec&&panel.open&&!nativeActive&&!moving&&!encoding&&tick<end)toggle()
  }
 }
 $('camApply').onclick=()=>restore(false)
 $('camJump').onclick=()=>restore(true)
 return {reset,mode,fill,boundary,seek,release,range:()=>$('cRange').disabled?null:[start,stop],quick:key=>quick.get(key)}
})()
