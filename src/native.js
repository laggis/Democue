// Display capture stays in this page. No stream is sent to the local API.
let nativeActive=false,nativeEpoch=0,nativeStream=null,nativeTimer=0
const nativeBox=$('nativeView')
nativeBox.innerHTML=`<div id=nativeTop><div class=nativeLabel><i></i><strong id=nativeState role=status></strong><small id=nativeDims></small></div>
<div class=tools><button id=nativeFull>${tr('Fullscreen','Helskärm')}</button><button class=primary id=nativeShare>${tr('Choose CS2 window','Välj CS2-fönster')}</button><button id=nativeEnd hidden>${tr('Stop sharing','Sluta dela')}</button></div></div>
<div id=nativeScreen><div id=nativeIntro>
<svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="7" width="40" height="29" rx="4"/><path d="M16 42h16m-8-6v6M20 15l11 6-11 7z"/></svg>
<h2>${tr('Watch your CS2 window here','Visa ditt CS2-fönster här')}</h2>
<p>${tr('Start the demo in Counter-Strike 2. Choose Window in the sharing dialog, select Counter-Strike 2 and confirm.','Starta demot i Counter-Strike 2. Välj Fönster i delningsrutan, markera Counter-Strike 2 och bekräfta.')}</p>
<small>${tr('Black screen? Try borderless windowed mode and keep CS2 visible.','Svart bild? Prova kantlöst fönsterläge och håll CS2 synligt.')}</small></div>
<video id=nativeFeed muted playsinline disablepictureinpicture disableremoteplayback hidden></video></div>
<div id=nativeFoot><small>${tr('Local video only. Use CS2 for playback and sound. No automatic sync or MP4 recording in this view.','Endast lokal bild. Styr uppspelning och ljud i CS2. Ingen automatisk synkning eller MP4-inspelning i denna vy.')}</small>
<div class=tools><small id=nativeTick></small><button id=nativeCopy>${tr('Copy tick command','Kopiera tickkommando')}</button><small id=nativeCopied role=status></small></div></div>`
const feedVideo=$('nativeFeed'),shareButton=$('nativeShare'),endButton=$('nativeEnd')
function nativeStatus(msg,stage='idle'){
 nativeBox.dataset.state=stage
 $('nativeState').textContent=msg
 shareButton.hidden=stage==='live'||stage==='pending'
 endButton.hidden=stage!=='live'&&stage!=='pending'
 endButton.textContent=stage==='pending'?tr('Cancel','Avbryt'):tr('Stop sharing','Sluta dela')
}
const readyNative=()=>tr('Ready to connect','Redo att ansluta')
function releaseNative(message=readyNative()){
 nativeEpoch++
 clearInterval(nativeTimer)
 if(nativeStream)for(const track of nativeStream.getTracks())track.stop()
 nativeStream=null
 feedVideo.pause();feedVideo.srcObject=null;feedVideo.hidden=true
 $('nativeIntro').hidden=false;$('nativeDims').textContent=''
 nativeStatus(message)
}
function leaveNative(){
 if(!nativeActive)return
 releaseNative();nativeActive=false;nativeBox.hidden=true;$('rpStandard').hidden=false
 $('rpNative').setAttribute('aria-pressed','false')
 modeButtons()
}
$('rpNative').onclick=()=>{
 if(nativeActive||encoding||!rec)return
 halt();audio.pause();exit3(false)
 nativeActive=true;nativeBox.hidden=false;$('rpStandard').hidden=true
 $('rpNative').setAttribute('aria-pressed','true');$('rp2').setAttribute('aria-pressed','false')
 $('nativeCopied').textContent=''
 $('nativeTick').textContent=tr('DemoCue tick ','Tick i DemoCue ')+Math.floor(tick)
 nativeStatus(readyNative());fullText()
 if(!navigator.mediaDevices?.getDisplayMedia){
  nativeStatus(tr('Window capture unavailable. Open localhost in Chrome or Edge.','Fönsterdelning saknas. Öppna localhost i Chrome eller Edge.'))
  shareButton.disabled=true
 }
}
$('nativeCopy').onclick=()=>copy('demo_gototick '+Math.floor(tick),'nativeCopied')
$('nativeFull').onclick=()=>full.click()
endButton.onclick=()=>releaseNative(tr('Sharing stopped','Delningen har avslutats'))
shareButton.onclick=async()=>{
 if(!nativeActive||nativeStream||nativeBox.dataset.state==='pending')return
 const id=++nativeEpoch
 nativeStatus(tr('Choose the CS2 window…','Välj CS2-fönstret…'),'pending')
 try{
  const stream=await navigator.mediaDevices.getDisplayMedia({
   video:{displaySurface:'window',frameRate:{ideal:60,max:60}},audio:false,
   selfBrowserSurface:'exclude',monitorTypeSurfaces:'exclude',surfaceSwitching:'exclude'
  })
  if(id!==nativeEpoch||!nativeActive||!panel.open){stream.getTracks().forEach(t=>t.stop());return}
  nativeStream=stream
  const track=stream.getVideoTracks()[0]
  if(!track||track.getSettings().displaySurface!=='window'){
   releaseNative(tr('Select an application window in Chrome or Edge. Screens and tabs are declined.','Välj ett programfönster i Chrome eller Edge. Skärmar och flikar godtas inte.'));return
  }
  const ended=()=>{if(id===nativeEpoch)releaseNative(tr('Window sharing ended','Fönsterdelningen avslutades'))}
  track.onended=ended;stream.oninactive=ended
  if(track.readyState!=='live'){ended();return}
  feedVideo.muted=true;feedVideo.srcObject=stream
  const update=()=>{
   if(id!==nativeEpoch)return
   if(track.readyState!=='live'){ended();return}
   const info=track.getSettings()
   $('nativeDims').textContent=feedVideo.videoWidth?feedVideo.videoWidth+' × '+feedVideo.videoHeight+(info.frameRate?' · '+Math.round(info.frameRate)+' fps':''):''
   nativeStatus(track.muted?tr('Waiting for window · restore CS2','Väntar på fönstret · återställ CS2'):tr('Live · local window','Live · lokalt fönster'),'live')
  }
  track.onmute=track.onunmute=update
  nativeTimer=setInterval(update,1000)
  await feedVideo.play()
  if(id!==nativeEpoch)return
  $('nativeIntro').hidden=true;feedVideo.hidden=false;update()
 }catch(err){
  if(id!==nativeEpoch)return
  const cancelled=['NotAllowedError','AbortError'].includes(err.name)
  releaseNative(cancelled?tr('No window shared. Try again when ready.','Inget fönster delades. Försök igen när du vill.'):tr('Could not show the window. Try borderless mode and share again.','Kunde inte visa fönstret. Prova kantlöst läge och dela igen.'))
 }
}
window.addEventListener('pagehide',leaveNative)

// Launch only the selected library entry. The browser never supplies a command or path.
;(()=>{
 const title=tr('Open in CS2','Öppna i CS2')
 const open=el('button','▶ '+title),dlg=el('dialog',''),head=el('div','')
 open.id='openCS2';open.className='primary';open.setAttribute('aria-haspopup','dialog')
 const room=el('a',tr('FACEIT Matchroom ↗','FACEIT-matchrum ↗'))
 room.id='matchRoomLink';room.hidden=true;room.target='_blank'
 room.rel='noopener noreferrer';room.referrerPolicy='no-referrer'
 $('home').before(open,room)
 dlg.id='csLaunch';dlg.ariaLabel=title
 const close=el('button','×'),name=el('b',''),status=el('p',''),footer=el('div','')
 const input=el('input',''),choose=el('button',tr('Locate demo…','Leta upp demo…'))
 const cmd=el('code',''),copyBtn=el('button',tr('Copy playdemo','Kopiera playdemo')),copied=el('small','')
 const retry=el('button',tr('Retry','Försök igen'))
 input.type='file';input.accept='.dem,.zst,.gz,.bz2';input.hidden=true
 head.className='between';footer.className='tools'
 close.ariaLabel=tr('Close','Stäng');status.setAttribute('role','status');copied.setAttribute('role','status')
 head.append(el('h2',title),close);footer.append(input,choose,retry,copyBtn,copied)
 dlg.append(head,name,status,cmd,footer);document.body.append(dlg)
 let task=null,entry=null
 dlg.onkeydown=e=>e.stopPropagation()
 close.onclick=()=>dlg.close()
 dlg.onclose=()=>{task?.abort();task=entry=null;cmd.textContent='';input.value=''}
 choose.onclick=()=>input.click()
 retry.onclick=()=>run()
 input.onchange=()=>{const f=input.files[0];input.value='';if(f)run(f)}
 copyBtn.onclick=()=>copy(cmd.textContent,'csLaunchCopied')
 copied.id='csLaunchCopied'
 async function run(file){
  if(task||!entry||entry!==data||!dlg.open)return
  const job=task=new AbortController()
  choose.hidden=retry.hidden=copyBtn.hidden=cmd.hidden=true
  copied.textContent=cmd.textContent=''
  status.textContent=tr('Checking the original and preparing the demo…','Kontrollerar originalfilen och förbereder demot…')
  try{
   const res=await fetch('play-local?key='+encodeURIComponent(entry.Key)+'&start=1'+(file?'&pick=1':''),{method:'POST',headers:{'X-DemoCue':'1'},body:file||null,signal:job.signal})
   if(!res.ok)throw Error((await res.text()).trim())
   const result=await res.json()
   if(task!==job)return
   const messages={
    running:tr('CS2 is already running. Paste this command in the CS2 console.','CS2 körs redan. Klistra in kommandot i CS2-konsolen.'),
    sent:tr('Launch request sent to Steam. If the demo does not start, paste this command in the CS2 console.','Startbegäran skickad till Steam. Om demot inte startar, klistra in kommandot i CS2-konsolen.'),
    missing:tr('Steam was not found. Open CS2 and paste this command in the console.','Steam hittades inte. Öppna CS2 och klistra in kommandot i konsolen.'),
    unsupported:tr('Automatic launch requires Windows. Paste this command in the CS2 console.','Automatisk start kräver Windows. Klistra in kommandot i CS2-konsolen.')
   }
   status.textContent=(messages[result.Status]||tr('Could not launch Steam. Use the CS2 console.','Kunde inte starta Steam. Använd CS2-konsolen.'))+(result.Prepared?tr(' A local playback copy was created.',' En lokal uppspelningskopia skapades.'):'')
   cmd.textContent=result.Command;cmd.hidden=copyBtn.hidden=false
  }catch(e){
   if(task!==job||job.signal.aborted)return
   const missing=['locate-demo','different-demo'].includes(e.message)
   status.textContent=missing?(e.message==='different-demo'?tr('This file does not match. ','Filen matchar inte. '):'')+tr('Choose the original file you imported. DemoCue will verify it and try to open it in CS2.','Välj originalfilen du importerade. DemoCue kontrollerar den och försöker öppna den i CS2.'):tr('Unable to prepare demo. Check disk space and close any previous playback.','Kunde inte förbereda demot. Kontrollera ledigt diskutrymme och avsluta eventuell tidigare uppspelning.')
   choose.hidden=false;retry.hidden=false
  }finally{if(task===job)task=null}
 }
 open.onclick=()=>{
  if(!data?.Key||busy||encoding||dlg.open)return
  halt();audio.pause();stopFlight();entry=data;name.textContent=data.File
  dlg.showModal();run()
 }
})()
