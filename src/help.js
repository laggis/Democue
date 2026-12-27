// Fixed fields only. Never serialize application state, URLs, logs or feedback.
function diagnosticSummary(env,options){
 return JSON.stringify({
  version:'0.51.4',channel:'public-beta',
  speechWorkerPresent:options.SpeechWorker===true,
  speechModelPresent:options.SpeechModel===true,
  secureContext:env.isSecureContext===true,
  audioDecoder:typeof env.OfflineAudioContext==='function',
  videoEncoder:typeof env.VideoEncoder==='function',
  audioEncoder:typeof env.AudioEncoder==='function',
  mediaRecorder:typeof env.MediaRecorder==='function',
  webgl2Interface:typeof env.WebGL2RenderingContext==='function',
  screenCapture:typeof env.navigator?.mediaDevices?.getDisplayMedia==='function'
 },null,2)
}

;(()=>{
 const title=tr('Help','Hjälp'),open=el('button',title),dlg=el('dialog','')
 open.id='helpOpen';open.setAttribute('aria-haspopup','dialog')
 $('quickOpen').before(open)
 dlg.id='helpDialog';dlg.ariaLabel=title
 const head=el('div',''),close=el('button','×'),menu=el('div',''),body=el('div','')
 head.className='helpHead';menu.className='helpNav';body.className='helpPage'
 body.tabIndex=0
 close.id='helpClose';close.ariaLabel=tr('Close','Stäng');close.onclick=()=>dlg.close()
 head.append(el('b','DemoCue'),el('small','0.51.4 · Public Beta'),close)
 dlg.append(head,menu,body);document.body.append(dlg)
 const names=[tr('Get started','Kom igång'),tr('Release history','Versionshistorik'),tr('Privacy','Integritet'),tr('Diagnostics','Felsökning')]
 const heading=s=>body.append(el('h2',s))
 function line(label,description){
  const row=el('div','')
  row.append(el('b',label),el('p',description));body.append(row)
 }
 function action(label,fn){
  const b=el('button',label)
  b.onclick=fn;body.append(b);return b
 }
 function settings(i){
  dlg.close();$('settingsButton').click()
  if(configDialog.open)tabConfig(i)
 }
 function show(i){
  Array.from(menu.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
  body.replaceChildren();body.scrollTop=0
  if(i===0){
   heading(tr('Review your first match','Granska din första match'))
   line(tr('1   Choose a demo','1   Välj en demo'),tr('Drop a .dem, .dem.zst, .dem.bz2 or .dem.gz file into the library. You can also import a listed download. Only selected matches are imported.','Dra en .dem-, .dem.zst-, .dem.bz2- eller .dem.gz-fil till biblioteket. Du kan också importera en hämtad fil. Bara valda matcher importeras.'))
   line(tr('2   Find the moment','2   Hitta rätt ögonblick'),tr('Open Replay to study a round or Review & report to listen to a player. Some recordings lack voice tracks. Full adds local Whisper transcription. Check the original audio before quoting anyone.','Öppna Replay för att studera en runda eller Granska & rapportera för att lyssna på en spelare. Vissa inspelningar saknar röster. Full har lokal transkribering med Whisper. Kontrollera originalljudet innan du citerar någon.'))
   line(tr('3   Save your work','3   Spara det viktiga'),tr('Bookmark a moment or export a clip. Review names and audio before sharing. Submit reports yourself. Press Ctrl+K to switch views.','Bokmärk ett ögonblick eller exportera ett klipp. Kontrollera namn och ljud innan du delar. Du skickar själv in rapporter. Byt vy med Ctrl+K.'))
   if($('open').getClientRects().length&&!$('open').disabled)
    action(tr('Add demo','Lägg till demo'),()=>{dlg.close();$('open').click()}).className='primary'
   else action(tr('Back to DemoCue','Tillbaka till DemoCue'),()=>dlg.close())
  }else if(i===1){
   heading(tr('Recent releases','Senaste versionerna'))
   for(const [v,en,se] of [
    ['0.51.4','Voice review estimates time for the entire queue after a warm-up.','Röstgranskningen uppskattar tiden för hela kön efter uppstarten.'],
    ['0.51.3','Round numbers and small pointers replace the yellow lines in voice tracks.','Rundnummer och små pilar ersätter de gula linjerna i röstspåret.'],
    ['0.51.2','See round changes and jump between voice segments by tick.','Se rundbyten och hoppa mellan röstsegment med exakta startticks.'],
    ['0.51.1','Fixed missing voice waveforms after a partial update.','Åtgärdade tomma vågformer efter en ofullständig uppdatering.'],
    ['0.51.0','Open in CS2 launches a verified demo via Steam on Windows.','Öppna i CS2 startar en kontrollerad demo via Steam på Windows.'],
    ['0.50.3','CS2 copies the displayed segment start by default. Choose Playhead or Selection start for a more specific jump.','CS2 kopierar den visade segmentstarten som standard. Välj Spelposition eller Markeringens start för ett mer specifikt hopp.'],
    ['0.50.2','Players are grouped by team in Review & report. Your team appears first when identified.','Spelarlistan i Granska & rapportera är uppdelad efter lag. Ditt lag visas först när det kan identifieras.'],
    ['0.50.1','Broader voice matching and remaining time based on measured segment processing.','Bredare röstsökning och återstående tid baserad på uppmätt bearbetning av segment.'],
    ['0.50.0 · Public Beta','Getting started, privacy guide and local diagnostics preview.','Kom igång, integritetsguide och förhandsvisning av felsökningsfil.'],
    ['0.49.0','Faster searches and waveform drawing. Improved manual folder scans.','Snabbare sökning och ritning av vågformer. Förbättrad manuell mappsökning.'],
    ['0.48.0','Quick actions with Ctrl+K and a separate row for player tools.','Snabbval med Ctrl+K och en egen rad för spelarverktyg.'],
    ['0.47.0','Clip Creator 3.0 with camera cuts and vertical video.','Clip Creator 3.0 med kamerabyten och stående video.'],
    ['0.46.0','Temporary camera views and replay loops.','Tillfälliga kameravyer och upprepning av valda intervall.'],
    ['0.45.0','Study opening positions by map and side.','Studera startpositioner per karta och sida.'],
    ['0.44.0','Player performance trends across matches.','Följ spelarens utveckling över flera matcher.'],
    ['0.43.0','Review selected voices and rounds.','Granska valda röster och rundor.']
   ])line(v,tr(en,se))
  }else if(i===2){
   heading(tr('Your data on this PC','Dina data på den här datorn'))
   line(tr('Local storage','Lokal lagring'),tr('DemoCue stores analysis, voice recordings, names, Steam IDs, chat and settings in the folder below. Anyone with access to it can read the files. Keep the local server private.','DemoCue sparar analys, röstinspelningar, namn, Steam-ID:n, chatt och inställningar i mappen nedan. Alla med åtkomst till mappen kan läsa filerna. Håll den lokala servern privat.'))
   body.append(el('code','%LOCALAPPDATA%\\PenguinDemoStudio'))
   line(tr('What leaves this PC?','Vad lämnar datorn?'),tr('Analysis and Whisper run locally. No telemetry or automatic reports. External links contact other sites. Files, clips and reports you share can contain personal details.','Analys och Whisper körs lokalt. Ingen telemetri eller automatisk rapportering. Externa länkar kontaktar andra webbplatser. Filer, klipp och rapporter du delar kan innehålla personuppgifter.'))
   line(tr('Removing data','Rensa data'),tr('Removing a match keeps saved reports. Delete them under Reports. Original demos and exported files remain even after an app reset.','Sparade rapporter finns kvar när du tar bort en match. Ta bort dem under Rapporter. Originaldemon och exporterade filer finns kvar även efter en återställning.'))
   action(tr('Open Privacy Center','Öppna integritetscentret'),()=>settings(6))
  }else{
   heading(tr('Preview diagnostic file','Förhandsgranska felsökningsfil'))
   body.append(el('p',tr('Only the values below are saved. They show which interfaces and speech files were detected at startup. This does not test hardware or codecs. Nothing is sent.','Bara värdena nedan sparas. De visar vilka gränssnitt och talfiler som hittades vid starten. Det här testar varken hårdvara eller kodekar. Inget skickas.')))
   const text=diagnosticSummary(window,localOptions)
   body.append(el('pre',text))
   action(tr('Save JSON','Spara JSON'),()=>{
    const a=el('a',''),url=URL.createObjectURL(new Blob([text],{type:'application/json'}))
    a.download='DemoCue-diagnostics.json';a.href=url;a.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
   }).className='primary'
   action(tr('Write feedback','Skriv feedback'),()=>settings(7))
  }
 }
 names.forEach((s,i)=>{const b=el('button',s);b.onclick=()=>show(i);menu.append(b)})
 open.onclick=()=>{
  if(encoding||busy||document.querySelector('dialog[open]'))return
  halt();audio.pause();stopFlight();show(0);dlg.showModal()
 }
 dlg.onkeydown=e=>e.stopPropagation()
})()
