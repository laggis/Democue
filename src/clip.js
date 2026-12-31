// The same edit list drives preview, video frames and voice mixing.
const bar=el('div',''),dialog=el('dialog','')
bar.id='clipBar';dialog.id='clipDialog'
bar.innerHTML=`<div class="cRow"><strong>Clip Creator 3.0</strong><button id=cIn></button><button id=cOut></button><button id=cLast></button>
<button id=cRange disabled>${tr('Use replay range','Använd reprisintervall')}</button>
<button id=cAdd>＋ ${tr('Add clip','Lägg till klipp')}</button><small id=cNote role=status></small>
<button id=cPreview>${tr('Preview','Förhandsvisa')}</button><button class=primary id=cMake>${tr('Export MP4','Exportera MP4')}</button></div>
<div id=cQueue></div>
<div class="cRow cSettings">
<select id=cPreset aria-label="${tr('Export preset','Exportprofil')}"><option value=manual>${tr('Custom','Anpassad')}</option><option value=youtube>YouTube · 1080p60</option><option value=short>Shorts · 1080p30</option><option value=tiktok>TikTok · 9:16</option><option value=discord>Discord · 720p30</option><option value=compact>${tr('Small file','Liten fil')} · 720p30</option></select>
<select id=cSize aria-label="${tr('Resolution','Upplösning')}"><option value=720>720p</option><option value=1080>1080p</option></select>
<select id=cFPS aria-label="FPS"><option>30 FPS</option><option>60 FPS</option></select>
<select id=cFormat aria-label="Format"><option value=wide>16:9 · ${tr('Landscape','Liggande')}</option><option value=tall>9:16 · ${tr('Portrait','Stående')}</option></select>
<select id=cQuality aria-label="${tr('Video quality','Videokvalitet')}"><option value=small>${tr('Smaller file','Mindre fil')}</option><option value=standard selected>Standard</option><option value=high>${tr('High quality','Hög kvalitet')}</option></select>
<select id=cStyle aria-label="Layout"><option value=classic>${tr('Classic','Klassisk')}</option><option value=show>${tr('Full frame','Helskärm')}</option></select>
<label>${tr('Target MB','Mål i MB')} <input type=number min=1 max=1000 step=1 id=cBudget placeholder="${tr('Off','Av')}" title="${tr('Approximate size for manual MP4 exports only','Ungefärlig storlek för manuella MP4-exporter')}"></label>
<input id=cTitle maxlength=56 hidden autocomplete=off placeholder="${tr('Optional title · first 4 s','Valfri titel · första 4 s')}">
</div><div class="cRow cSettings">
<label hidden><input id=cInset type=checkbox>${tr('Extra text margins','Extra textmarginaler')}</label>
<label><input id=cFeed type=checkbox checked> Killfeed</label>
<label><input id=cRoster type=checkbox checked> ${tr('Players','Spelare')}</label>
<label><input id=cStats type=checkbox> ${tr('Match stats','Matchstatistik')}</label>
<label><input id=cSlow type=checkbox> Headshot · 0.5×</label>
<label hidden><input type=checkbox id=cSubs>${tr('Subtitles','Undertexter')}</label>
<button id=cMix aria-expanded=false>${tr('Voice mix','Röstmix')}</button></div><div id=cMixer hidden></div><div class=cReadout><b id=cInfo></b><small id=cCaution></small></div>`
$('rpHint').before(bar)
dialog.innerHTML='<div class=between><strong>DemoCue · Clip Creator 3.0</strong><button id=cStop></button></div><p role=status id=cState></p><progress id=cProgress max=100></progress><video hidden id=cVideo controls playsinline></video><canvas hidden id=cDraft></canvas><div id=cTransport hidden><button id=cPlay></button><input id=cScrub type=range min=0 step=0.01 aria-label="Preview"><small id=cTime></small></div><a hidden id=cSave>'+tr('Download MP4','Ladda ner MP4')+'</a>'
const guides=el('label','')
guides.id='cGuides';guides.hidden=true
guides.innerHTML='<input id=cGuide type=checkbox> '+tr('Framing guides · preview only','Stödlinjer · bara i förhandsvisning')
dialog.querySelector('#cTransport').append(guides)
const srtSave=el('a',tr('Download SRT','Ladda ner SRT'))
srtSave.id='cSrt';srtSave.hidden=true;dialog.append(srtSave)
node.append(dialog)
let startClip=null,endClip=null,clipURL='',encoding=false,aborted=false,queue=[],gains=new Map(),draftEnd=null
const preview=$('cVideo'),saveClip=$('cSave'),progress=$('cProgress'),state=$('cState')
const director=makeDirector()
let selection=null
let clipAbort=null
function clearClip(){
 if(encoding||dialog.open||clipURL)stopClip()
 director.reset();selection=null;$('cTitle').value=''
 startClip=endClip=null;queue=[];gains.clear()
 $('cMixer').hidden=true;$('cMix').setAttribute('aria-expanded','false');clipLabels()
}
const gain=p=>gains.get(p.ID)??p.vol??1
$('cMix').onclick=()=>{
 const box=$('cMixer');box.hidden=!box.hidden;$('cMix').setAttribute('aria-expanded',String(!box.hidden))
 box.replaceChildren()
 const msg=el('small',tr('Uses replay audio selection. Volumes apply to preview and export only.','Följer replayens ljudval. Volymerna gäller bara förhandsvisning och export.'))
 box.append(msg)
 for(const p of people){
  if(!p?.Marks?.length)continue
  const label=el('label',''),slider=document.createElement('input'),out=el('output','')
  slider.type='range';slider.min=0;slider.max=100;slider.value=Math.round(gain(p)*100)
  out.textContent=slider.value+'%'
  slider.oninput=()=>{gains.set(p.ID,+slider.value/100);out.textContent=slider.value+'%'}
  label.append(el('span',p.Name),slider,out);box.append(label)
 }
 if(box.children.length===1)msg.textContent=tr('No recorded voices in this match.','Inga inspelade röster i matchen.')
}
function planClips(list){
 let duration=0,parts=[]
 for(const [index,[a,b]] of list.entries()){
  let pos=a
  function add(to,speed){
   if(to<=pos)return
   const at=duration;duration+=(to-pos)/(rate*speed)
   parts.push({a:pos,b:to,at,until:duration,speed,index});pos=to
  }
  if($('cSlow').checked){
   let last=a
   for(const e of incidents){
    if(!e.HS||e.Kind!=='kill'||e.Tick<a||e.Tick>=b)continue
    const l=Math.max(a,e.Tick-rate*.5),r=Math.min(b,e.Tick+rate*.75)
    if(l>last){add(last,.5);add(l,1)}
    last=Math.max(last,r)
   }
   add(last,.5)
  }
  add(b,1)
 }
 return {parts,duration}
}
function clipSpec(size,fps,tall,quality){
 const mbps=({small:[2,4.5],standard:[3.6,7.5],high:[6,12]})[quality][size===1080?1:0]*(fps===60?1.5:1)
 return {width:tall?size:size*16/9,height:tall?size*16/9:size,bitrate:Math.round(mbps*1e6),fps}
}
// Reserve headroom for 96 kb/s audio, MP4 overhead and variable encoder output.
function clipBudget(bitrate,duration,mb){
 if(!mb||!duration||!Number.isInteger(mb)||mb<1||mb>1000)return {bitrate,low:false}
 const available=Math.floor(mb*8e6*.93/duration-96000)
 return {bitrate:Math.min(bitrate,Math.max(500000,available)),low:available<500000}
}
function exportInfo(){
 const show=$('cStyle').value==='show'
 $('cTitle').hidden=!show
 $('cInset').parentElement.hidden=!show||$('cFormat').value!=='tall'
 for(const id of ['cRoster','cStats'])$(id).parentElement.hidden=show
 const {width,height,bitrate:base,fps}=clipSpec(+$('cSize').value,parseInt($('cFPS').value),$('cFormat').value==='tall',$('cQuality').value)
 const {duration}=planClips(edits())
 const {bitrate,low}=clipBudget(base,duration,+$('cBudget').value)
 $('cInfo').textContent=width+' × '+height+' · '+fps+' FPS · '+bitrate/1e6+' Mbps'+(duration?' · ≈ '+(bitrate*duration/8e6).toFixed(1)+tr(' MB video',' MB video'):'')
 $('cCaution').textContent=!$('cBudget').validity.valid?tr('Enter 1–1000 whole MB.','Ange 1–1000 hela MB.'):low?tr('Target too small. Shorten the clip or raise the target.','För lågt mål. Korta klippet eller höj målet.'):duration*bitrate>1200e6?tr('Large export. Shorter clips use less memory.','Stor export. Kortare klipp kräver mindre minne.'):$('cBudget').value?tr('Size is approximate. Check the exported file.','Storleken är uppskattad. Kontrollera den exporterade filen.'):''
}
$('cBudget').oninput=()=>clipLabels()
function resetProfile(){
 $('cBudget').value='';$('cInset').checked=false
 $('cStyle').value='classic';$('cQuality').value='standard';$('cTitle').value=''
 $('cPreset').value='manual';exportInfo()
}
$('cPreset').onchange=()=>{
 const key=$('cPreset').value
 if(key==='manual')return
 $('cInset').checked=key==='tiktok'
 const compact=key==='compact'||key==='discord'
 $('cBudget').value=key==='discord'?'10':''
 $('cSize').value=compact?'720':'1080'
 $('cFPS').value=key==='youtube'?'60 FPS':'30 FPS'
 $('cFormat').value=['short','tiktok'].includes(key)?'tall':'wide'
 $('cStyle').value=key==='compact'?'classic':'show'
 $('cQuality').value=key==='discord'?'standard':compact?'small':'high'
 clipLabels()
}
for(const id of ['cSize','cFormat','cFPS','cQuality','cStyle'])$(id).onchange=()=>{
 $('cPreset').value='manual';exportInfo()
}
function validRange(){
 return startClip!=null&&endClip!=null&&endClip-startClip>=rate&&endClip-startClip<=60*rate
}
function edits(){
 if(!validRange()){selection=null;return [...queue]}
 if(!selection||selection[0]!==startClip||selection[1]!==endClip)selection=[startClip,endClip]
 return [...queue,selection]
}
function clipLabels(){
 exportInfo();director.refresh()
 const sec=t=>time((t-origin)/rate)
 $('cIn').textContent=tr('Set start','Sätt start')+(startClip==null?'':' · '+sec(startClip))
 $('cOut').textContent=tr('Set end','Sätt slut')+(endClip==null?'':' · '+sec(endClip))
 const list=edits(),{duration}=planClips(list),marked=startClip!=null||endClip!=null
 const bad=marked&&!validRange()
 $('cAdd').disabled=!validRange()||queue.length>=6
 $('cMake').disabled=$('cPreview').disabled=!list.length||bad||duration>180||list.length>6||!!mapTask
 $('cNote').textContent=bad||!list.length?tr('Mark 1–60 s or use Last 15 s.','Markera 1–60 s eller använd Senaste 15 s.'):list.length>6||duration>180?tr('Maximum 6 clips and 180 s including slow motion.','Max 6 klipp och 180 s med slow motion.'):list.length+' '+tr(list.length===1?'clip':'clips','klipp')+' · '+duration.toFixed(2)+' s'+(queue.length&&marked?tr(' incl. selection',' inkl. markering'):'')
 if(!$('cBudget').validity.valid)$('cMake').disabled=true
 const box=$('cQueue');box.replaceChildren()
 function button(text,title,fn){
  const b=el('button',text);b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;return b
 }
 queue.forEach(([a,b],i)=>{
  const item=el('span','')
  item.append(button((i+1)+'  ·  '+sec(a)+' – '+sec(b),tr('Jump to clip ','Gå till klipp ')+(i+1),()=>{halt();goTo(a)}))
  if(i)item.append(button('←',tr('Move earlier','Flytta tidigare'),()=>{queue.splice(i-1,0,queue.splice(i,1)[0]);clipLabels()}))
  item.append(button('×',tr('Remove clip ','Ta bort klipp ')+(i+1),()=>{queue.splice(i,1);clipLabels()}));box.append(item)
 })
 if(marked)box.append(button(tr('Clear selection','Rensa markering'),tr('Clear selection','Rensa markering'),()=>{startClip=endClip=null;clipLabels()}))
}
$('cRange').onclick=()=>{
 const range=cameraUI.range()
 if(!range||encoding)return
 const [a,b]=range
 if(startClip===a&&endClip===b)return
 if((startClip!=null||endClip!=null)&&!confirm(tr('Replace the current selection and its camera cuts? Queued clips stay unchanged.','Ersätt markeringen och dess kamerabyten? Klipp i kön behålls.')))return
 halt();cameraUI.release();startClip=a;endClip=b;clipLabels()
}
$('cAdd').onclick=()=>{queue.push(selection);startClip=endClip=null;clipLabels()}
$('cSlow').onchange=clipLabels
$('cIn').onclick=()=>{startClip=Math.floor(tick);clipLabels()}
$('cOut').onclick=()=>{endClip=Math.floor(tick);clipLabels()}
$('cLast').title=tr('Select last 15 seconds','Välj senaste 15 sekunderna')
$('cLast').onclick=()=>{endClip=Math.max(Math.floor(tick),Math.min(end,origin+rate));startClip=Math.max(origin,endClip-15*rate);clipLabels()}
$('cLast').textContent=tr('Last 15 s','Senaste 15 s')
clipLabels()
function stopClip(){
 guides.hidden=true
 if(encoding){aborted=true;clipAbort?.abort();draftEnd?.();return}
 $('cPlay').onclick=$('cScrub').oninput=$('cGuide').onchange=null
 saveClip.removeAttribute('href')
 $('cDraft').width=$('cDraft').height=1
 preview.pause();preview.removeAttribute('src');preview.load()
 if(clipURL)URL.revokeObjectURL(clipURL)
 clipURL=''
 if(srtSave.hasAttribute('href'))URL.revokeObjectURL(srtSave.href)
 srtSave.removeAttribute('href');srtSave.hidden=true;dialog.close()
}
$('cStop').onclick=stopClip
dialog.oncancel=e=>{e.preventDefault();stopClip()}
for(const event of ['keydown','drop'])document.addEventListener(event,e=>{
 if(!dialog.open)return
 if(event==='drop')e.preventDefault()
 e.stopImmediatePropagation()
},true)
function checkClip(){if(aborted)throw Error(tr('Export cancelled.','Export avbruten.'))}
const yieldClip=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0))
async function mixClip({duration,parts,spans,voice}){
 if(!voice&&(mode.value==='off'||mode.hidden))return null
 const length=Math.ceil(duration*48000),mix=new Float32Array(length),count=voice?null:new Uint8Array(length)
 let sound=false
 for(const [i,p] of people.entries()){
  checkClip()
  if(!p?.Marks?.length||(voice?p!==voice:!gain(p)))continue
  let pcm
  for(const s of parts)for(const [j,m] of p.Marks.entries()){
   const next=p.Marks[j+1]
   const from=Math.max(s.a,m.Tick),to=Math.min(s.b,next?.Tick??Infinity,m.Tick+((next?.Offset??p.Seconds)-m.Offset)*rate)
   if(to<=from||(!voice&&!included(p,i,from)))continue
   if(!pcm){
    const res=await fetch('voice/'+p.ID+'?key='+data.Key,{signal:clipAbort.signal})
    if(!res.ok)throw Error(tr('Voice unavailable','Röstspåret saknas'))
    const buffer=await new OfflineAudioContext(1,1,48000).decodeAudioData(await res.arrayBuffer())
    checkClip();pcm=buffer.getChannelData(0)
   }
   const dst=Math.round((s.at+(from-s.a)/(rate*s.speed))*48000),src=Math.round((m.Offset+(from-m.Tick)/rate)*48000)
   const stop=Math.min(length,Math.round((s.at+(to-s.a)/(rate*s.speed))*48000)),vol=voice?1:gain(p)
   if(spans&&p===(voice||selected)&&src<pcm.length)spans.push({mark:j,index:s.index,lo:src/48000,hi:Math.min(pcm.length,src+(stop-dst)*s.speed)/48000,at:dst/48000,speed:s.speed})
   for(let k=dst;k<stop;k++){
    const x=src+(k-dst)*s.speed,n=Math.floor(x)
    if(n>=pcm.length)break
    mix[k]+=(pcm[n]+((pcm[n+1]??pcm[n])-pcm[n])*(x-n))*vol
    if(count)count[k]++;sound=true
   }
  }
 }
 if(!sound)return null
 for(let k=0;k<length;k++)if(!count||count[k])mix[k]=clamp(count?mix[k]/Math.sqrt(count[k]):mix[k],-1,1)
 return mix
}
function clipTrack(codec){
 // Keep encoded bytes in immutable chunks instead of live JS arrays
 // for the full duration of a long render.
 const t={codec,samples:[],keys:[],payload:[]}
 let pending=[],size=0
 t.seal=()=>{if(pending.length)t.payload.push(new Blob(pending));pending=[];size=0}
 t.callbacks={output(chunk,meta){
  const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes)
  if(meta?.decoderConfig?.description)t.config=new Uint8Array(meta.decoderConfig.description)
  if(chunk.type==='key')t.keys.push(t.samples.length+1)
  t.samples.push(bytes.byteLength);pending.push(bytes);size+=bytes.byteLength
  if(size>=2*1024*1024)t.seal()
 },error(e){t.error=e}}
 return t
}
async function encodeSound(pcm){
 if(!pcm)return null
 const cfg={codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:1,bitrate:96000}
 if(!(await AudioEncoder.isConfigSupported(cfg)).supported)cfg.codec='opus'
 const t=clipTrack(cfg.codec),enc=new AudioEncoder(t.callbacks)
 try{
 enc.configure(cfg)
 const n=cfg.codec==='opus'?960:1024
 for(let j=0;j<pcm.length;j+=n){
  checkClip()
  const block=new Float32Array(n);block.set(pcm.subarray(j,j+n))
  const frame=new AudioData({format:'f32',sampleRate:48000,numberOfFrames:n,numberOfChannels:1,timestamp:Math.round(j*1e6/48000),data:block})
  enc.encode(frame);frame.close()
  if(enc.encodeQueueSize>48)await enc.flush()
  if(t.error)throw t.error
 }
 await enc.flush()
 if(t.error)throw t.error
 if(!t.samples.length)throw Error(tr('Audio encoding failed','Ljudkodningen misslyckades'))
 return t
 }finally{if(enc.state!=='closed')enc.close()}
}
function paintClip(c,withAudio,s,quotes,caption,plan,seconds,subject=selected){
 const tall=c.canvas.height>c.canvas.width,W=tall?720:1280,H=tall?1280:720
 const rosterOn=!plan.show&&$('cRoster').checked,stats=$('cStats').checked
 const scale=c.canvas.width/W
 c.setTransform(scale,0,0,scale,0,0)
 function text(str,x,y,size,color='#e8f1fa',max=300){
  c.font='600 '+size+'px Arial, sans-serif';c.fillStyle=color;c.fillText(str,x,y,max)
 }
 function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 box(0,0,W,H,'#080f18')
 const mw=rosterOn&&!tall?914:W-32,mh=tall?(rosterOn?712:1110):570
 if(plan.show){
  // The replay is rendered at the output aspect ratio before compositing.
  c.drawImage(cv,0,0,W,H)
  const wash=c.createLinearGradient(0,0,0,H)
  for(const [p,v] of [[0,.89],[.17,0],[.74,0],[1,.9]])wash.addColorStop(p,'rgba(3,10,19,'+v+')')
  box(0,0,W,H,wash)
  const left=tall?40:36,top=tall?105:45
  box(left,top-18,4,22,'#76e1d4')
  text(mapName(data).toUpperCase()+'   /   '+tr('ROUND ','RUNDA ')+stage.label,left+14,top,19,'#def4ff',295)
  if(stage.Score){
   text('CT  '+stage.Score[0],left+14,top+32,18,'#8dccff')
   text('T  '+stage.Score[1],left+100,top+32,18,'#ffc079')
  }
  const base=plan.inset?H-270:tall?H-204:H-75
  if(plan.title){
   const fade=Math.min(1,Math.max(0,(4-seconds)*2))
   c.globalAlpha=fade
   text(plan.title,left,base,tall?34:38,'#f1f8ff',tall?W-165:W-90)
   c.globalAlpha=1
  }
  text('DemoCue   /   '+(view3?'3D':'2D')+' REPLAY     '+time((tick-origin)/rate),left,base+34,16,'#a8cbd8')
  box(0,H-5,W,5,'#213340');box(0,H-5,W*Math.min(1,seconds/plan.duration),5,'#6be3d3')
 }else{
 box(0,0,W,68,'#101f2d')
 text('DemoCue',22,43,25,'#78dee4')
 text(mapName(data)+'   /   '+tr('Round ','Runda ')+stage.label,180,42,20,'#e1edf6',tall?286:500)
 text(time((tick-origin)/rate)+'   ·   Tick '+Math.floor(tick),W-225,42,18)
 const f=Math.min(mw/cv.width,mh/cv.height),dw=cv.width*f,dh=cv.height*f
 let y=80+(mh-dh)/2
 c.drawImage(cv,16+(mw-dw)/2,y,dw,dh)
 }
 const overlayY=plan.show?(tall?170:98):86
 if(s.speed<1){box(plan.inset?40:20,overlayY,94,34,'#163945');text('0.5×',plan.inset?63:43,overlayY+24,21,'#93f1ec')}
 if($('cFeed').checked){
  let row=0
  for(let i=upper(incidents,e=>e.Tick,tick);i>=0&&row<5;i--){
   const e=incidents[i]
   if(e.Tick<Math.max(stage.Start,tick-feedSeconds*rate,s.a))break
   if(e.Kind!=='kill')continue
   const x=mw-394-(plan.inset?100:plan.show&&tall?80:0),top=overlayY+row++*36
   box(x,top,400,32,'#07111ef0')
   box(x,top,3,32,e.HS?'#ff8a99':'#8cb9ce')
   text((e.Actor||'—')+'  '+(e.Item||'')+' → '+(e.Target||'—')+(e.HS?'  · HS':''),x+12,top+22,16,e.HS?'#ffabb5':'#eaf5fb',378)
  }
 }
 if(rosterOn){
  for(const side of [3,2]){
   const x=tall?(side===3?16:364):946,top=tall?810:(side===3?80:368),w=tall?340:318
   const step=tall?58:45
   box(x,top,w,step*5+52,'#101e2b')
   text((side===3?'CT':'T')+'   '+(stage.Score?.[side===3?0:1]??''),x+13,top+32,20,color(side))
   let n=0
   for(const [i,p] of people.entries()){
    if(!p||teamAt(i,tick)!==side||n>=5)continue
    const ty=top+44+n++*step
    if(subject===p)box(x+4,ty,w-8,step-2,'#204555')
    text(i+1,x+12,ty+step*.63,16,color(side))
    text(p.Name,x+44,ty+step*.63,17,now[i]?'#f0f7ff':'#8fa2b2',w-150)
    text(now[i]?now[i].hp+' HP':'—',x+w-74,ty+step*.63,15,'#bcd3de',70)
    if(withAudio&&(plan.voice?p===plan.voice:gain(p)&&included(p,i,tick))&&liveSegment(p,tick))text('●',x+w-98,ty+step*.63,17,'#65e6be')
   }
  }
 }
 // Only user-selected messages, never the full chat or the draft.
 let bottom=plan.inset?945:plan.show?(tall?1010:595):tall?(rosterOn?785:1150):642
 if(caption){
  c.save()
  const size=tall?24:25,limit=plan.inset?500:mw-72
  c.font='600 '+size+'px Arial, sans-serif'
  const lines=['']
  for(const word of caption.text.split(' ')){
   if(c.measureText((lines.at(-1)+' '+word).trim()).width<=limit)lines[lines.length-1]=(lines.at(-1)+' '+word).trim()
   else{
    if(lines.at(-1))lines.push('')
    for(const ch of word){
     if(c.measureText(lines.at(-1)+ch).width>limit)lines.push('')
     lines[lines.length-1]+=ch
    }
   }
  }
  const h=46+lines.length*31,mid=plan.inset?320:16+mw/2
  const w=Math.min(plan.inset?550:mw-12,Math.max(330,...lines.map(x=>c.measureText(x).width+44)))
  box(mid-w/2,bottom-h,w,h,'#040c15f2')
  box(mid-w/2,bottom-h,4,h,'#72deda')
  c.textAlign='center'
  text((plan.voice||selected).Name+'  ·  '+tr('Transcript ≈','Utskrift ≈'),mid,bottom-h+23,16,'#92e2df',w-26)
  lines.forEach((v,i)=>text(v,mid,bottom-h+55+i*31,size,'#ffffff',w-28))
  bottom-=h+8;c.restore()
 }
 const visible=(quotes||[]).filter(q=>q.tick<=tick&&tick<q.tick+4*rate)
 for(const q of visible.slice(-3).reverse()){
  const lines=['']
  c.font='600 17px Arial, sans-serif'
  for(const ch of q.text.replace(/[\r\n\u202a-\u202e\u2066-\u2069]/g,' ')){
   if(c.measureText(lines.at(-1)+ch).width>mw-48)lines.push('')
   lines[lines.length-1]+=ch
  }
  if(lines.length>5){lines.length=5;lines[4]+='…'}
  const height=40+lines.length*21
  box(20,bottom-height,mw-10,height,'#081622f5')
  text('CHAT   ·   '+q.name+'   ·   Tick '+q.tick,34,bottom-height+22,15,'#80e6da',mw-42)
  lines.forEach((v,i)=>text(v,34,bottom-height+46+i*21,17,'#f3f6f9',mw-38))
  bottom-=height+5
 }
 if(plan.show)return
 box(0,H-(tall?110:60),W,tall?110:60,'#101f2d')
 if(subject&&(plan.voice||rosterOn||stats))text(subject.Name,22,H-(tall?70:24),20,'#8bdde7',260)
 if(stats&&subject)text(tr('Match','Match')+'   K / D / A    '+[subject.K,subject.D,subject.A].join(' / ')+'     HS  '+(subject.K?Math.round(subject.HS*100/subject.K):0)+'%',306,H-(tall?70:24),17,'#e8f2f8',385)
 text(withAudio?(plan.voice?tr('Player voice','Spelarröst'):mode.selectedOptions[0].text):tr('No audio','Utan ljud'),tall?22:737,H-24,17,'#bcd3de',225)
 text((view3?'3D':'2D')+tr(' replay · approximate timing','-replay · ungefärlig tid'),W-300,H-24,16,'#99adbf',285)
}
function renderTime(c,plan,seconds,sound){
 const s=plan.parts[Math.max(0,upper(plan.parts,p=>p.at,seconds))]
 tick=Math.min(s.b-.00001,s.a+(seconds-s.at)*rate*s.speed)
 const cue=plan.cues[upper(plan.cues,x=>x.start,seconds)]
 const shot=plan.camera?.apply(s.index,tick)
 draw(true,plan.voice||shot?.subject);paintClip(c,sound,s,plan.quotes,sound&&cue&&seconds<cue.stop?cue:null,plan,seconds,plan.voice||shot?.subject)
 if(plan.draft&&!guides.hidden&&$('cGuide').checked){
  const w=c.canvas.width,h=c.canvas.height,portrait=h>w
  c.save();c.resetTransform()
  c.strokeStyle='#ffcf78';c.lineWidth=Math.max(2,w/550);c.setLineDash([12,8])
  c.strokeRect(w*.05,h*(portrait ? .06 : .05),w*(portrait ? .79 : .90),h*(portrait ? .77 : .90))
  c.restore()
 }
 if(shot&&plan.draft)state.textContent=plan.draftLabel+' · '+shot.label
}
function draft(c,plan,pcm,ctx){
 const slider=$('cScrub'),play=$('cPlay')
 $('cTransport').hidden=c.canvas.hidden=false
 slider.max=plan.duration;slider.value=0
 guides.hidden=!plan.manual
 $('cGuide').onchange=()=>paint()
 state.textContent=tr('Preview','Förhandsvisning')+' · '+plan.duration.toFixed(2)+' s'+(pcm?'':tr(' · No audio',' · Utan ljud'))+plan.captionInfo
 plan.draftLabel=state.textContent
 let pos=0,base=0,frame=0,source=null,buffer=null,fail
 if(pcm){buffer=ctx.createBuffer(1,pcm.length,48000);buffer.copyToChannel(pcm,0)}
 const clock=()=>ctx?ctx.currentTime:performance.now()/1000
 function paint(){
  try{renderTime(c,plan,pos,!!pcm)}catch(e){pause();play.onclick=slider.oninput=$('cGuide').onchange=null;guides.hidden=true;draftEnd=null;fail(e);return}
  slider.value=pos
  $('cTime').textContent=pos.toFixed(1)+' / '+plan.duration.toFixed(1)+' s'
 }
 function pause(){
  cancelAnimationFrame(frame);frame=0
  if(source){source.stop();source.disconnect();source=null}
  play.textContent=tr('Play','Spela')
 }
 function advance(){
  pos=clamp(clock()-base,0,plan.duration);paint()
  if(!draftEnd)return
  if(pos>=plan.duration)pause()
  else frame=requestAnimationFrame(advance)
 }
 function start(){
  if(pos>=plan.duration)pos=0
  if(buffer){
   ctx.resume();source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);source.start(0,pos)
  }
  play.textContent=tr('Pause','Pausa');base=clock()-pos;advance()
 }
 play.onclick=()=>frame?pause():start()
 slider.oninput=()=>{pause();pos=+slider.value;paint()}
 return new Promise((resolve,reject)=>{
  fail=reject
  draftEnd=()=>{pause();play.onclick=slider.oninput=$('cGuide').onchange=null;guides.hidden=true;draftEnd=null;resolve()}
  pause();paint()
 })
}
async function createMovie(isDraft,reportCuts=null,quotes=[],subtitles=$('cSubs').checked,reviewed=null,evidence=false,voice=null){
 if(encoding||mapTask)return
 halt();audio.pause();stopFlight()
 const savedZoom=zoom
 const prevStyle=cv.style.cssText,prevPan=[panX,panY],oldW=cv.clientWidth,oldH=cv.clientHeight
 const restore=tick,list=reportCuts||edits(),plan=planClips(list),{duration}=plan
 plan.camera=reportCuts?null:clipCameraSession(list);plan.draft=isDraft
 plan.voice=voice;plan.quotes=quotes;plan.cues=[];plan.captionInfo=''
 if(subtitles)plan.spans=[]
 const tall=$('cFormat').value==='tall',size=Number($('cSize').value),fps=parseInt($('cFPS').value)
 const {width,height,bitrate:base}=clipSpec(size,fps,tall,$('cQuality').value)
 plan.manual=!reportCuts
 plan.inset=plan.manual&&tall&&$('cStyle').value==='show'&&$('cInset').checked
 const target=plan.manual?+$('cBudget').value:0
 const {bitrate}=clipBudget(base,duration,target)
 plan.show=!evidence&&$('cStyle').value==='show'
 plan.title=$('cTitle').value.trim().replace(/[\u202a-\u202e\u2066-\u2069]/g,'')
 clipAbort=new AbortController();encoding=true;aborted=false;preview.hidden=saveClip.hidden=$('cDraft').hidden=$('cTransport').hidden=true
 progress.hidden=false;progress.value=0;state.textContent=tr('Preparing audio…','Förbereder ljud…')
 $('cStop').textContent=tr('Cancel','Avbryt');dialog.showModal()
 let enc,ctx
 try{
 if(isDraft&&(voice||mode.value!=='off'&&!mode.hidden)){ctx=new AudioContext();await ctx.resume()}
 if(plan.camera)await plan.camera.prepare()
 checkClip()
 let pcm=await mixClip(plan)
 checkClip()
 if(subtitles){
  if(!plan.spans.length)throw Error(tr('Enable the selected voice and include its audio in the clip, or turn subtitles off.','Slå på vald röst och välj ett klipp med spelarens ljud, eller stäng av undertexter.'))
  const {cues,omitted}=cueSubtitles(reviewed??speechUI.rowsFor(selected),plan.spans)
  if(!cues.length)throw Error(tr('No complete subtitle lines in this audio. Extend the clip, transcribe a shorter selection or disable subtitles.','Inga hela undertextrader i ljudet. Förläng klippet, transkribera ett kortare urval eller stäng av undertexter.'))
  if(voice&&cues.length!==reviewed.length)throw Error(tr('Some quotes lack matching audio. Try fewer incidents.','Några citat saknar motsvarande ljud. Prova färre incidenter.'))
  plan.cues=cues;plan.captionInfo=' · '+cues.length+(cues.length===1?tr(' subtitle',' undertextrad'):tr(' subtitles',' undertextrader'))+(omitted?' · '+omitted+tr(' cut lines skipped',' avklippta rader hoppades över'):'')
 }
 const surface=isDraft?$('cDraft'):document.createElement('canvas')
 surface.width=width;surface.height=height
 const c=surface.getContext('2d',{alpha:false})
 // Reframe the replay itself for vertical video instead of cropping a wide frame.
 if(plan.show){
  cv.style.setProperty('box-sizing','content-box','important')
  cv.style.setProperty('width',(tall?540:960)+'px','important')
  cv.style.setProperty('height',(tall?960:540)+'px','important')
  panX*=cv.clientWidth/oldW;panY*=cv.clientHeight/oldH
 }else if(tall){
  const edge=Math.min(720,Math.max(500,oldH))
  cv.style.setProperty('width',edge+'px','important')
  cv.style.setProperty('height',edge+'px','important')
  panX*=cv.clientWidth/oldW;panY*=cv.clientHeight/oldH
 }
 clipDensity=Math.max(1,Math.min(3,width/cv.clientWidth,height/cv.clientHeight))
 layout();fit(cv)
 if(isDraft){
  progress.hidden=true;$('cStop').textContent=tr('Close','Stäng')
  await draft(c,plan,pcm,ctx);aborted=true;return
 }
 const cfg={codec:size===1080||fps===60?'avc1.42002a':'avc1.42001f',width,height,framerate:fps,bitrate,latencyMode:'realtime',avc:{format:'avc'}}
 if(!window.VideoEncoder||!(await VideoEncoder.isConfigSupported(cfg)).supported)throw Error(tr('Format unavailable. Try 720p at 30 FPS in Chrome or Edge.','Formatet saknas. Prova 720p med 30 FPS i Chrome eller Edge.'))
 if(pcm&&!window.AudioEncoder)throw Error(tr('No audio encoder. Try Chrome or Edge.','Ljudkodare saknas. Prova Chrome eller Edge.'))
 const sound=await encodeSound(pcm);pcm=null
 checkClip()
 const video=Object.assign(clipTrack(cfg.codec),{width,height,fps})
 enc=new VideoEncoder(video.callbacks);enc.configure(cfg)
 const started=performance.now(),frames=Math.ceil(duration*fps-1e-7)
 for(let i=0;i<frames;i++){
  checkClip()
  if(video.error)throw video.error
  renderTime(c,plan,i/fps,!!sound)
  const frame=new VideoFrame(surface,{timestamp:Math.round(i*1e6/fps)})
  enc.encode(frame,{keyFrame:i%(fps*2)===0});frame.close()
  if(i%10===0||enc.encodeQueueSize>5){
   progress.value=100*i/frames;state.textContent=tr('Rendering','Renderar')+' · '+Math.floor(progress.value)+'%'
   if(i>=fps)state.textContent+=' · ≈ '+Math.ceil((performance.now()-started)/1000*(frames-i)/i)+tr(' s left',' s kvar')
   while(enc.encodeQueueSize>5&&!aborted&&!video.error)await new Promise(resolve=>{
    // Fall back to the timer for older encoders or an interrupted queue.
    const done=()=>{clearTimeout(timer);enc.removeEventListener('dequeue',done);resolve()}
    const timer=setTimeout(done,20);enc.addEventListener('dequeue',done)
   })
   if(i%10===0)await yieldClip()
   checkClip()
  }
 }
 await enc.flush();checkClip();if(video.error)throw video.error
 if(video.samples.length!==frames)throw Error(tr('Dropped frames. Try a shorter clip.','Bildrutor saknas. Prova ett kortare klipp.'))
 const movie=cueMovie(video,sound)
 clipURL=URL.createObjectURL(movie)
 preview.src=saveClip.href=clipURL;preview.hidden=saveClip.hidden=false
 saveClip.download='DemoCue-'+mapName(data).replace(/[^a-z0-9_-]/gi,'_')+'-'+Math.floor(list[0][0])+'-'+width+'x'+height+'-'+fps+'.mp4'
 state.textContent=tr('Ready','Klart')+' · '+duration.toFixed(2)+' s · '+(sound?sound.codec==='opus'?'Opus':'AAC':tr('No audio in this selection','Inget ljud i urvalet'))
 state.textContent+=plan.captionInfo+' · '+width+'×'+height+' · '+fps+' FPS · '+(movie.size/1e6).toFixed(2)+' MB'
 if(target&&movie.size>target*1e6)state.textContent+=tr(' · Above target. Try a shorter clip.',' · Över målet. Prova ett kortare klipp.')
 if(plan.cues.length&&sound){
  srtSave.href=URL.createObjectURL(new Blob([cueSrt(plan.cues)],{type:'application/x-subrip;charset=utf-8'}))
  srtSave.download=saveClip.download.replace(/\.mp4$/,'.srt');srtSave.hidden=false
 }
 return {parts:plan.parts,duration,hasAudio:!!sound}
 }catch(e){state.textContent=e.message}
 finally{
 if(enc&&enc.state!=='closed')enc.close()
 if(ctx)ctx.close()
 fixedMap=null;clipDensity=0;cv.style.cssText=prevStyle;[panX,panY]=prevPan;zoom=savedZoom;plan.camera?.restore();tick=restore;layout();fit(cv)
 clipAbort=null;encoding=false;progress.hidden=true;$('cStop').textContent=tr('Close','Stäng');goTo(restore)
 if(aborted)stopClip()
 }
}
$('cMake').onclick=()=>createMovie(false)
$('cPreview').onclick=()=>createMovie(true)
