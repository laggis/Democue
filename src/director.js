// Source-relative camera cuts travel with the clip, including when the queue is reordered.
function shotAt(cuts,offset){
 let shot=null
 for(const cut of cuts){
  if(cut.offset>offset+1e-7)break
  shot=cut.view
 }
 return shot
}
function editShots(cuts,offset,view){
 return [...cuts.filter(c=>c.offset!==offset),{offset,view}].sort((a,b)=>a.offset-b.offset)
}
function makeDirector(){
 const toggle=el('button',tr('Camera cuts','Kamerabyten')),box=el('div','')
 toggle.id='dcToggle';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','dcPanel')
 $('cMix').before(toggle)
 box.id='dcPanel';box.hidden=true;$('cMixer').after(box)
 box.innerHTML=`<div class="cRow">
 <select id="dcClip" aria-label="${tr('Clip','Klipp')}"></select>
 <label>${tr('At','Vid')} <input id="dcOffset" type="number" step="0.01" min="0" value="0"> s</label>
 <button id="dcHere">${tr('Use playhead','Använd spelposition')}</button>
 <select id="dcView" aria-label="${tr('Camera view','Kameravy')}"></select>
 <button id="dcSaved">${tr('Use saved tick','Använd sparad tick')}</button>
 <button id="dcAdd">${tr('Set view','Ange vy')}</button>
 <button id="dcA" disabled>${tr('Use A','Använd A')}</button>
 <button id="dcB" disabled>${tr('Use B','Använd B')}</button>
 <button id="dcClear" >${tr('Clear cuts','Rensa byten')}</button></div>
 <div id="dcStrip"></div><small id="dcHint" role="status"></small>`
 const clip=$('dcClip'),offset=$('dcOffset'),view=$('dcView'),strip=$('dcStrip'),hint=$('dcHint')
 let target=null,lastSelection=null,shots=new WeakMap()
 const get=range=>shots.get(range)||[]
 const current=tr('Current view','Aktuell vy')
 const label=v=>v?(v.Three?'3D · ':'2D · ')+v.Name:current
 function fillViews(){
  const old=view.value
  view.replaceChildren(new Option(current,''))
  for(const v of data?.Cameras||[])view.add(new Option(label(v),v.Name))
  if(old&&[...view.options].some(o=>o.value===old))view.value=old
 }
 function tickButton(){
  const v=data?.Cameras?.find(v=>v.Name===view.value)
  $('dcSaved').disabled=!target||!v||v.Tick<target[0]||v.Tick>=target[1]
  $('dcSaved').title=tr('Use the view’s saved time if it falls inside this clip.','Använd vyns sparade tid om den ligger i klippet.')
 }
 view.onchange=tickButton
 $('dcSaved').onclick=()=>{
  const v=data.Cameras.find(v=>v.Name===view.value)
  offset.value=((v.Tick-target[0])/rate).toFixed(2)
 }
 function paint(){
  tickButton()
  strip.replaceChildren()
  const cuts=target?get(target):[]
  const n=edits().reduce((sum,r)=>sum+get(r).length,0)
  toggle.textContent=tr('Camera cuts','Kamerabyten')+(n?' · '+n:'')
  for(const k of ['A','B']){
   const btn=$('dc'+k)
   btn.disabled=!target||!cameraUI.quick(k)
   btn.title=btn.disabled?tr('Set a quick view in Replay → Camera and select a clip.','Ange en snabbvy i Replay → Kamera och välj ett klipp.'):tr('Insert this view at the chosen time','Lägg in vyn vid vald tid')
  }
  $('dcClear').disabled=!cuts.length
  for(const control of [offset,clip,view,$('dcHere'),$('dcAdd')])control.disabled=!target
  if(!target){hint.textContent=tr('Set start and end, or choose Last 15 s.','Sätt start och slut eller välj Senaste 15 s.');return}
  const length=target[1]-target[0]
  offset.max=Math.max(0,Math.ceil(length/rate*100)/100-.01).toFixed(2)
  const show=cuts[0]?.offset===0?cuts:[{offset:0,view:null,auto:true},...cuts]
  for(const cut of show){
   const entry=el('div',''),choose=el('button',(cut.offset/rate).toFixed(2)+' s · '+label(cut.view))
   choose.onclick=()=>{offset.value=(cut.offset/rate).toFixed(2);view.value=cut.view?.Quick?'':cut.view?.Name||'';tickButton()}
   entry.append(choose)
   if(!cut.auto){
    const remove=el('button','×');remove.setAttribute('aria-label',tr('Remove cut','Ta bort byte')+' '+choose.textContent)
    remove.onclick=()=>{shots.set(target,get(target).filter(c=>c!==cut));paint()}
    entry.append(remove)
   }
   strip.append(entry)
  }
  hint.textContent=(data?.Cameras?.length||cameraUI.quick('A')||cameraUI.quick('B'))?tr('Seconds from clip start before slow motion. Set 0 for the opening view. Voice and subtitles keep their original player.','Sekunder från klippstart före slow motion. Ange 0 för första vyn. Röst och undertexter behåller ursprunglig spelare.'):tr('Save a view in Replay → Camera first.','Spara först en vy under Replay → Kamera.')
 }
 function refresh(){
  const ranges=edits(),old=target
  if(selection&&ranges.includes(selection)&&selection!==lastSelection)target=selection
  else if(!ranges.includes(target))target=ranges.at(-1)||null
  lastSelection=selection
  clip.replaceChildren()
  ranges.forEach((range,i)=>clip.add(new Option(tr('Clip ','Klipp ')+(i+1)+' · '+time((range[0]-origin)/rate)+' · '+((range[1]-range[0])/rate).toFixed(2)+' s',i)))
  clip.selectedIndex=ranges.indexOf(target)
  if(old!==target)offset.value=0
  fillViews();paint()
 }
 clip.onchange=()=>{target=edits()[+clip.value];offset.value=0;paint()}
 toggle.onclick=()=>{box.hidden=!box.hidden;toggle.setAttribute('aria-expanded',String(!box.hidden));refresh()}
 $('dcHere').onclick=()=>{
  if(!target||tick<target[0]||tick>=target[1]){hint.textContent=tr('Move the playhead inside this clip.','Flytta spelpositionen in i klippet.');return}
  halt();offset.value=((Math.floor(tick)-target[0])/rate).toFixed(2)
 }
 $('dcAdd').onclick=()=>addCut()
 for(const k of ['A','B'])$('dc'+k).onclick=()=>addCut(cameraUI.quick(k))
 function addCut(quick){
  if(!target)return
  const at=Math.round(offset.valueAsNumber*rate),cuts=get(target)
  if(!Number.isFinite(at)||offset.valueAsNumber<0||at>=target[1]-target[0]){
   hint.textContent=tr('Choose a time inside this clip.','Välj en tid inom klippet.');return
  }
  const saved=quick||data.Cameras?.find(v=>v.Name===view.value)||null
  const updated=editShots(cuts,at,saved)
  if(updated.length>12){hint.textContent=tr('Up to 12 cuts per clip.','Högst 12 byten per klipp.');return}
  shots.set(target,updated);paint()
 }
 $('dcClear').onclick=()=>{shots.delete(target);offset.value=0;paint()}
 function changed(){
  const names=new Set((data?.Cameras||[]).map(v=>v.Name))
  for(const range of edits())shots.set(range,get(range).filter(c=>!c.view||c.view.Quick||names.has(c.view.Name)))
  refresh()
 }
 function reset(){
  shots=new WeakMap();target=null;box.hidden=true;toggle.setAttribute('aria-expanded','false')
 }
 return {get,refresh,reset,changed}
}

// Rendering only changes the camera. The voice mixer and transcript always use selected.
function clipCameraSession(list){
 const cuts=list.map(director.get)
 if(!cuts.some(c=>c.length))return null
 const original={Three:view3,Player:selected.ID,Follow:follow.checked,Smooth:$('rpSmooth').checked,
  ...(view3?engine.snapshot():{Zoom:zoom,PanX:panX/cv.clientWidth,PanY:panY/cv.clientHeight})}
 const sceneBefore=engine?.snapshot()
 let last=null
 const needs3=cuts.some(l=>l.some(c=>c.view?.Three))
 async function prepare(){
  if(!needs3||engine)return
  try{
   const {createScene}=await import('./scene.js')
   checkClip()
   engine=createScene(frames,bounds,people,rate)
  }catch{throw Error(tr('3D camera unavailable. Choose a 2D view.','3D-kameran är inte tillgänglig. Välj en 2D-vy.'))}
 }
 function apply(index,t){
  const v=shotAt(cuts[index],t-list[index][0])||original
  if(last!==v){fixedMap=null;last=v}
  view3=v.Three
  if(view3)engine.restore(v,cv.clientWidth,cv.clientHeight)
  else{zoom=v.Zoom;panX=v.PanX*cv.clientWidth;panY=v.PanY*cv.clientHeight}
  follow.checked=v.Follow;$('rpSmooth').checked=v.Smooth
  return {subject:data.Players[v.Player]||selected,label:(view3?'3D':'2D')+' · '+(v.Name||tr('Current view','Aktuell vy'))}
 }
 function restore(){
  view3=original.Three;follow.checked=original.Follow;$('rpSmooth').checked=original.Smooth
  if(sceneBefore&&engine)engine.restore(sceneBefore,cv.clientWidth,cv.clientHeight)
  else if(engine){engine.dispose();engine=null}
 }
 return {prepare,apply,restore}
}
