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
