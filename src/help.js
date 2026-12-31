// Fixed fields only. Never serialize application state, URLs, logs or feedback.
function diagnosticSummary(env,options){
 return JSON.stringify({
  version:'1.0.0',channel:'stable',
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

async function checkFormats99(env){
 async function supports(encoder,config){
  if(typeof encoder?.isConfigSupported!=='function')return false
  try{return (await encoder.isConfigSupported(config)).supported===true}catch{return null}
 }
 const audio={sampleRate:48000,numberOfChannels:1,bitrate:96000}
 const [video,aac,opus]=await Promise.all([
  supports(env.VideoEncoder,{codec:'avc1.42001f',width:1280,height:720,framerate:30,bitrate:4000000,latencyMode:'realtime',avc:{format:'avc'}}),
  supports(env.AudioEncoder,{...audio,codec:'mp4a.40.2'}),
  supports(env.AudioEncoder,{...audio,codec:'opus'})
 ])
 return {video,aac,opus}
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
 head.append(el('b','DemoCue'),el('small','1.0.0 · Official Release'),close)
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
   action(tr('Open setup guide','Öppna startguiden'),()=>{dlg.close();startGuide()}).id='guideOpen'
   line(tr('1   Choose a demo','1   Välj en demo'),tr('Drop a .dem, .dem.zst, .dem.bz2 or .dem.gz file into the library. You can also import a listed download. Only selected matches are imported.','Dra en .dem-, .dem.zst-, .dem.bz2- eller .dem.gz-fil till biblioteket. Du kan också importera en hämtad fil. Bara valda matcher importeras.'))
   line(tr('2   Find the moment','2   Hitta rätt ögonblick'),tr('Open Replay to study a round or Voice & chat to listen to a player. Some recordings lack voice tracks. Full adds local Whisper transcription. Check the original audio before quoting anyone.','Öppna Replay för att studera en runda eller Röster och chatt för att lyssna på en spelare. Vissa inspelningar saknar röster. Full har lokal transkribering med Whisper. Kontrollera originalljudet innan du citerar någon.'))
   line(tr('3   Save your work','3   Spara det viktiga'),tr('Bookmark a moment or export a clip. Review names and audio before sharing. Submit reports yourself. Press Ctrl+K to switch views.','Bokmärk ett ögonblick eller exportera ett klipp. Kontrollera namn och ljud innan du delar. Du skickar själv in rapporter. Byt vy med Ctrl+K.'))
   if($('open').getClientRects().length&&!$('open').disabled)
    action(tr('Add demo','Lägg till demo'),()=>{dlg.close();$('open').click()}).className='primary'
   else action(tr('Back to DemoCue','Tillbaka till DemoCue'),()=>dlg.close())
  }else if(i===1){
   heading(tr('Recent releases','Senaste versionerna'))
   for(const [v,en,se] of [
    ['1.0.0 · Official Release','Review voice, chat and possible AFK events together. Keep your speech folder when upgrading. License files are in Licenses.','Granska röster, chatt och möjliga AFK-händelser tillsammans. Behåll mappen speech vid uppdatering. Licensfilerna finns i Licenses.'],
    ['0.99.0 · Release Candidate','Check local models and clip formats under Help → Diagnostics. Update links distinguish Full and Full Update.','Kontrollera lokala modeller och klippformat under Hjälp → Felsökning. Uppdateringslänkar skiljer på Full och Full Update.'],
    ['0.98.0','Reuse the idle text model for two minutes. Overview shows separate timings for voice and text.','Textmodellen kan återanvändas i två minuter efter analys. Översikt visar separata tider för röst och text.'],
    ['0.97.0','Overview ranks items for review and saves reviewed marks locally. Optional AI finds additional chat messages.','Översikt prioriterar händelser och sparar granskningar lokalt. Valfri AI hittar fler chattmeddelanden.'],
    ['0.96.3','Chat jumps start five seconds early. Reimport older demos to identify chat channels.','Chatthopp startar fem sekunder tidigare. Importera äldre demor igen för att se chattkanal.'],
    ['0.96.2','Select AI context directly in Voice review. Your choice also applies to chat.','Välj AI-kontext direkt i Röstgranskning. Valet gäller även chatten.'],
    ['0.96.1','Open the FACEIT matchroom beside Open in CS2 for demos with their original FACEIT filename.','Öppna FACEIT-matchrummet bredvid Öppna i CS2 för demor med ursprungligt FACEIT-filnamn.'],
    ['0.96.0','Optional local AI scores for chat and voice matches. Enable in Voice & AI.','Valfria lokala AI-poäng för chatt och röstträffar under Röst och AI.'],
    ['0.95.0','Manage optional model downloads in Settings > Voice & AI.','Hantera valfria modellfiler under Inställningar > Röst och AI.'],
    ['0.94.1','New favorites move to the top of the library.','Nya favoriter hamnar överst i biblioteket.'],
    ['0.94.0','Optional GitHub release checks in Settings > General > Updates.','Valfri versionskontroll mot GitHub i Inställningar > Allmänt > Uppdateringar.'],
    ['0.93.0','Open Player behaviour in Overview. Review original events and select evidence for one player at a time.','Öppna Spelarbeteende i Översikt. Granska originalen och välj underlag för en spelare i taget.'],
    ['0.92.0','Overview groups voice, chat and AFK flags. Pick a category and open an event. Review progress lasts while the match is open.','Översikt samlar röster, chatt och AFK. Välj en kategori och öppna en händelse. Granskningsstatus gäller medan matchen är öppen.'],
    ['0.91.1','Use the clock in the library to review a match later.','Klicka på klockan i biblioteket för att granska en match senare.'],
    ['0.91.0','Review later keeps local demo references, FACEIT match IDs and notes in the library. Keep the original file.','Granska senare sparar demoreferenser, FACEIT-match-ID och anteckningar lokalt i biblioteket. Behåll originalfilen.'],
    ['0.90.0','Filter chat by sender and see local dictionary meanings for selected phrases.','Filtrera chatten per avsändare och se lokala ordförklaringar för utvalda fraser.'],
    ['0.89.0','Match chat highlights possible insults and profanity. Filter flagged messages and check context before quoting.','Matchchatten markerar möjliga förolämpningar och svordomar. Filtrera flaggade meddelanden och kontrollera sammanhanget innan du citerar.'],
    ['0.88.0','New Russian and Ukrainian phrases. Check Unclear phrase for possible mixed-language taunts.','Nya ryska och ukrainska fraser. Se Osäker fras för möjliga hån på blandade språk.'],
    ['0.87.0','AFK Review highlights delayed round starts. Check the replay before including a period in a draft.','AFK-granskning visar sena rundstarter. Kontrollera reprisen innan du tar med en period i ett utkast.'],
    ['0.86.0','Performance compares CPU and Vulkan on one clip. Use Low memory to skip preloading and limit the cache.','Prestanda jämför CPU och Vulkan på samma klipp. Välj Låg minnesanvändning för att hoppa över förladdning och begränsa cachen.'],
    ['0.85.0','Scan summary compares audio duration and elapsed time. Open GPU monitor during scanning to include card samples.','Skanningsöversikten jämför ljudtid med förfluten tid. Öppna GPU-monitorn under skanning för att ta med mätvärden.'],
    ['0.84.0','Open GPU monitor during a scan for card load, VRAM and audio speed. Timing is estimated per phase.','Öppna GPU-monitorn under skanning för belastning, grafikminne och ljudhastighet. Tiden uppskattas per fas.'],
    ['0.83.0','Filter possible quotes, repeated phrases and model disagreements without rescanning. Expand Why flagged for details.','Filtrera möjliga citat, upprepningar och olika modelltolkningar utan ny skanning. Öppna Varför markerades detta? för detaljer.'],
    ['0.82.0','Balanced recognizes more phrase variants. Check nearby speech and possible quotes. Medium checks uncertain hits first.','Balanserad känner igen fler frasvarianter. Kontrollera närliggande tal och möjliga citat. Medium kontrollerar osäkra träffar först.'],
    ['0.81.0','Your first scan compares local processing speeds. Reset or rerun under Performance.','Första sökningen jämför lokal prestanda. Återställ eller kör om under Prestanda.'],
    ['0.80.0','Fewer allocations during import and verification. Cancelled reviews retain completed transcripts.','Mindre minnesbehov vid import och kontroll. Färdiga utskrifter finns kvar när granskningen avbryts.'],
    ['0.79.0','Export MP4 in Build report, then add a YouTube link and choose a report template.','Exportera MP4 i Skapa rapport, lägg till en YouTube-länk och välj rapportmall.'],
    ['0.78.0','In Build report, select reviewed incidents and preview or export a single replay MP4 with voice and subtitles.','Välj granskade incidenter i Skapa rapport för att förhandsvisa eller exportera en MP4 med repris, röst och undertexter.'],
    ['0.77.0','Choose Build report after reviewing voice incidents. Select a player, check the quotes, edit and copy.','Välj Skapa rapport efter granskning. Välj spelare, kontrollera citaten, redigera och kopiera.'],
    ['0.76.0','Open Review queue after a voice scan. Filter by player and round before starting.','Öppna Granskningskö efter en röstanalys. Filtrera på spelare och runda innan du börjar.'],
    ['0.75.0','Play an incident from the timeline. Filter by player or round without repeating the scan.','Spela upp en incident från tidslinjen. Filtrera på spelare eller runda utan en ny analys.'],
    ['0.74.0','Voice review groups nearby matches by player and round. Turn off Group incidents to see the timeline.','Röstgranskning grupperar närliggande träffar per spelare och runda. Stäng av Gruppera incidenter för att se tidsordningen.'],
    ['0.73.0','Find larger text and higher contrast in General → Appearance. Press Tab at the top to skip navigation.','Välj större text och högre kontrast under Allmänt → Utseende. Tryck på Tab överst för att hoppa över menyn.'],
    ['0.72.0','Open the first-time guide from Help to check demo folders and local voice files.','Öppna startguiden via Hjälp för att se demomappar och lokala röstfiler.'],
    ['0.71.0','Settings now has six categories. Choose voice defaults for new matches in Voice & AI and Advanced.','Inställningarna har sex kategorier. Välj standardläge för nya matcher under Röst och AI och processor under Avancerat.'],
    ['0.70.0','Match navigation groups review, results and playback. Jump to Clips or Create report, or press Ctrl K to search.','Matchmenyn samlar granskning, resultat och uppspelning. Gå till Klipp eller Skapa rapport, eller sök med Ctrl K.'],
    ['0.69.0','Choose voices and a preset, then start analysis. Open More for translation, verification and other tools.','Välj röster och läge, starta sedan analysen. Öppna Mer för översättning, kontroll och fler verktyg.'],
    ['0.68.0','Enable Smart Voice Verification with Small to compare matches with Medium. Listen before reporting.','Välj Smart Voice Verification med Small för att jämföra träffar med Medium. Lyssna före rapportering.'],
    ['0.67.1','Recovered matches show the first language estimate and retry language. Expand Initial transcription to compare.','Omkontroller visar första språkgissningen och valt språk. Öppna Första utskriften för att jämföra.'],
    ['0.67.0','Voice review ranks players by visible matches. Expand language profiles for retry details.','Röstgranskning sorterar spelare efter synliga träffar. Öppna språkprofiler för detaljer om omkontroller.'],
    ['0.66.0','Longer speech and same-round phrases guide retries. Choose a retry language per player in Fast auto mode.','Längre klipp och fraser i samma runda styr omkontroller. Välj språk per spelare i snabbt autoläge.'],
    ['0.65.0','Fast auto-detection can retry uncertain speech per player. Compare extra matches with the original.','Snabb språkidentifiering kan kontrollera osäkert tal per spelare. Jämför extra träffar med originalet.'],
    ['0.64.0','Review interrupted phrases across up to three lines. Unclear phrases need a listen.','Granska avbrutna fraser över upp till tre rader. Lyssna på osäkra fraser.'],
    ['0.63.0','More regional phrases, mixed-language hints and callout checks across eight languages.','Fler regionala fraser, stöd för språkbyten och bättre filtrering av positionsangivelser på åtta språk.'],
    ['0.62.0','Balanced recognizes more Albanian phrase variants. Check alternate readings by ear.','Balanserad känner igen fler albanska frasvarianter. Lyssna för att kontrollera alternativa tolkningar.'],
    ['0.61.0','Keep Whisper loaded during review and compare first and warm passes.','Behåll Whisper laddad under granskningen och jämför första och varma körningar.'],
    ['0.60.0','Compare CPU and Vulkan in Voice review. Medium and Large v3 are optional.','Jämför CPU och Vulkan i röstgranskningen. Medium och Large v3 är valfria.'],
    ['0.59.1','Translation keeps the sidebar in place. Repeated results are withheld.','Sidomenyn ligger kvar vid översättning. Upprepade resultat visas inte.'],
    ['0.59.0','Translate individual voice segments into English locally. Listen to the recording before reporting.','Översätt enskilda röstsegment till engelska lokalt. Lyssna på inspelningen före rapportering.'],
    ['0.58.0','Maximum Accuracy compares original and filtered speech. Review different readings separately.','Högsta precision jämför ursprungligt och filtrerat tal. Granska olika tolkningar separat.'],
    ['0.57.0','See highlighted matches and flag false positives. Aggressive can show possible callouts.','Se markerade ord och ange felträffar. Aggressiv kan visa möjliga positionsangivelser.'],
    ['0.56.0','Match sensitivity filters loaded transcripts. Choose Aggressive for general profanity.','Sökkänslighet filtrerar inläst text. Välj Aggressiv för allmänna svordomar.'],
    ['0.55.0','Broader matching checks split words and spelling variants. Match strength applies to text only.','Bredare sökning tar med delade ord och stavfel. Styrkan gäller enbart textmatchningen.'],
    ['0.54.0','Compare alternate readings in Voice transcript. Repeated speech can trigger a shorter retry.','Jämför andra tolkningar i Röstutskrift. Upprepningar kan ge ett kortare omförsök.'],
    ['0.53.0','Compare voice languages with Balanced or Deep Scan. Whisper Small is optional.','Jämför språk med Balanserad eller Djupgranskning. Whisper Small är valfri.'],
    ['0.52.1','Check Whisper files before reviewing voices.','Kontrollera Whisper-filer före röstgranskning.'],
    ['0.52.0','Voice review checks phrases in eight languages. Choose Albanian or Romanian for missed speech.','Röstgranskningen söker fraser på åtta språk. Välj albanska eller rumänska vid behov.'],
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
   line(tr('What leaves this PC?','Vad lämnar datorn?'),tr('Analysis and Whisper run locally. No telemetry or automatic reports. Optional update checks contact GitHub. Model downloads contact Hugging Face. External links contact other sites. Files, clips and reports you share can contain personal details.','Analys och Whisper körs lokalt. Ingen telemetri eller automatisk rapportering. Valfri versionskontroll kontaktar GitHub. Modellhämtningar kontaktar Hugging Face. Externa länkar kontaktar andra webbplatser. Filer, klipp och rapporter du delar kan innehålla personuppgifter.'))
   line(tr('Removing data','Rensa data'),tr('Removing a match keeps saved reports. Delete them under Reports. Original demos and exported files remain even after an app reset.','Sparade rapporter finns kvar när du tar bort en match. Ta bort dem under Rapporter. Originaldemon och exporterade filer finns kvar även efter en återställning.'))
   action(tr('Open Privacy Center','Öppna integritetscentret'),()=>settings(4))
  }else{
   heading(tr('Local checks','Lokala kontroller'))
   const report=el('div','')
   report.id='localChecks';report.setAttribute('role','status')
   const run=action(tr('Run local checks','Kör lokala kontroller'),async()=>{
    run.disabled=true
    report.textContent=tr('Checking…','Kontrollerar…')
    try{
     const [formats,items]=await Promise.all([checkFormats99(window),api('models').then(x=>x.Items).catch(()=>null)])
     if(!report.isConnected)return
     report.replaceChildren()
     const row=(name,value)=>report.append(el('div',name+' · '+value))
     const unknown=tr('Could not check','Kunde inte kontrolleras')
     const support=v=>v===null?unknown:v?tr('Supported','Stöds'):tr('Unavailable','Saknas')
     row('H.264 · 720p / 30 fps',support(formats.video))
     row(tr('Clip audio','Klippljud'),formats.aac?'AAC':formats.opus?'Opus':support(formats.aac===null||formats.opus===null?null:false))
     if(!formats.video||!(formats.aac||formats.opus))row('MP4',tr('Try Chrome or Edge and check again.','Prova Chrome eller Edge och kontrollera igen.'))
     row(tr('Whisper engine at startup','Whisper-motor vid start'),localOptions.SpeechWorker?tr('Found','Hittad'):tr('Requires Full','Kräver Full'))
     for(const [name,isText] of [['Whisper',false],['Toxicity',true]]){
      const models=items?.filter(x=>x.Text===isText)
      const found=models?.filter(x=>x.State==='found').map(x=>x.Name.replace(/^Whisper |^Multilingual Toxicity /,''))
      row(name,!models?.length?unknown:found.join(', ')||tr('No models found','Inga modeller hittades'))
      if(models?.some(x=>!['missing','found'].includes(x.State)))row(name,tr('Check files in Voice & AI','Kontrollera filer i Röst och AI'))
     }
    }catch{report.textContent=tr('Could not check. Try again.','Kontrollen misslyckades. Försök igen.')}
    finally{run.disabled=false}
   })
   run.id='runChecks'
   action(tr('Voice & AI','Röst och AI'),()=>settings(2))
   body.append(report,el('p',tr('Checks file presence and browser support only. No download or export starts. Results stay here.','Kontrollerar om filer finns och vilka format webbläsaren stöder. Ingen hämtning eller export startar. Resultaten visas bara här.')))
   heading(tr('Preview diagnostic file','Förhandsgranska felsökningsfil'))
   body.append(el('p',tr('Only the values below are saved. They show which interfaces and speech files were detected at startup. This does not test hardware or codecs. Nothing is sent.','Bara värdena nedan sparas. De visar vilka gränssnitt och talfiler som hittades vid starten. Det här testar varken hårdvara eller kodekar. Inget skickas.')))
   const text=diagnosticSummary(window,localOptions)
   body.append(el('pre',text))
   action(tr('Save JSON','Spara JSON'),()=>{
    const a=el('a',''),url=URL.createObjectURL(new Blob([text],{type:'application/json'}))
    a.download='DemoCue-diagnostics.json';a.href=url;a.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
   }).className='primary'
   action(tr('Write feedback','Skriv feedback'),()=>{settings(5);$('cfgFeedback').open=true;$('fbText').focus()})
  }
 }
 names.forEach((s,i)=>{const b=el('button',s);b.onclick=()=>show(i);menu.append(b)})
 open.onclick=()=>{
  if(encoding||busy||document.querySelector('dialog[open]'))return
  halt();audio.pause();stopFlight();show(0);dlg.showModal()
 }
 dlg.onkeydown=e=>e.stopPropagation()
 const guide=el('dialog','')
 guide.id='guide';guide.setAttribute('aria-labelledby','guideTitle')
 guide.innerHTML='<div class="guideTop"><b>Demo<span>Cue</span></b><small id="guideStep"></small><button id="guideSkip"></button></div><div id="guideTrack" aria-hidden="true"></div><div id="guidePage"></div><div class="guideActions"><button id="guideBack"></button><button id="guideNext" class="primary"></button></div>'
 document.body.append(guide)
 let step=0,swedish=sv
 const g=(en,se)=>swedish?se:en
 function startGuide(){
  step=0;swedish=sv
  guide.showModal();paintGuide()
 }
 function paintGuide(){
  const page=$('guidePage'),track=$('guideTrack')
  guide.lang=swedish?'sv':'en'
  page.replaceChildren();track.replaceChildren()
  for(let n=0;n<4;n++)track.append(el('i',''))
  Array.from(track.children).forEach((part,i)=>part.classList.toggle('filled',i<=step))
  $('guideStep').textContent=g('Step ','Steg ')+(step+1)+g(' of 4',' av 4')
  $('guideSkip').textContent=g('Skip guide','Hoppa över')
  $('guideSkip').hidden=step===3
  $('guideBack').hidden=!step
  $('guideBack').textContent=g('← Back','← Tillbaka')
  $('guideNext').textContent=step===3?g('Finish','Klar'):g('Next →','Nästa →')
  const title=el('h2',[g('Welcome to DemoCue 1.0','Välkommen till DemoCue 1.0'),g('Find your demos','Hitta dina demos'),g('Check voice analysis','Kontrollera röstanalysen'),g('Review your first match','Granska din första match')][step])
  title.id='guideTitle';title.tabIndex=-1;page.append(title)
  const para=t=>page.append(el('p',t))
  function row(name,info){
   const line=el('div','')
   line.className='guideRow';line.append(el('b',name),el('span',info));page.append(line)
  }
  if(step===0){
   para(g('Review CS2 demos, listen to players and save clips on this computer. No account is needed.','Granska CS2-demos, lyssna på spelare och spara klipp på datorn. Du behöver inget konto.'))
   const languages=el('div','')
   languages.id='guideLanguages'
   languages.setAttribute('role','group')
   languages.ariaLabel=g('Language','Språk')
   for(const [lang,label] of [['en','English'],['sv','Svenska']]){
    const b=el('button',label)
    b.lang=lang;b.setAttribute('aria-pressed',String((lang==='sv')===swedish))
    b.onclick=async()=>{
     if((lang==='sv')===swedish)return
     if(selected){swedish=lang==='sv';paintGuide();return}
     for(const btn of guide.querySelectorAll('button'))btn.disabled=true
     try{
      await pending
      await api('settings',JSON.stringify({...prefs,Lang:lang}))
      location.search='?lang='+lang+'&guide=1'
     }catch{
      for(const btn of guide.querySelectorAll('button'))btn.disabled=false
      para(g('Could not save your language. Try again in Settings.','Kunde inte spara språket. Försök igen under Inställningar.'))
     }
    }
    languages.append(b)
   }
   page.append(languages)
   if(selected)para(g('This changes the guide only while a match is open. Change the app language in Settings.','Med en öppen match byter du bara språk i guiden. Ändra appens språk under Inställningar.'))
   para(g('You can reopen this guide from Help at any time.','Du kan alltid öppna startguiden igen via Hjälp.'))
  }else if(step===1){
   para(g('Drop a .dem or .dem.zst file into the library, or import a demo from a folder below. Only the selected files are imported.','Dra en .dem- eller .dem.zst-fil till biblioteket eller importera en demo från en mapp nedan. Bara valda filer importeras.'))
   const c=localOptions.Custom
   const paths=el('div','');paths.className='guidePaths'
   for(const path of [c.Folder||localOptions.DefaultFolder,...(c.ExtraFolders||[])])paths.append(el('code',path))
   page.append(paths)
   const edit=el('button',g('Manage demo folders','Hantera demomappar'))
   edit.id='guideFolders'
   edit.onclick=()=>{
    $('settingsButton').click()
    if(!configDialog.open)return
    tabConfig(1);$('addDir').focus()
    configDialog.addEventListener('close',()=>{if(guide.open){paintGuide();$('guideFolders').focus()}},{once:true})
   }
   page.append(edit)
   para(g('Choose the folder that contains the files. Subfolders are skipped.','Välj mappen där filerna ligger. Undermappar hoppas över.'))
  }else if(step===2){
   const opts=localOptions
   para(g('Whisper transcribes speech locally. You can listen to recorded voices without it.','Whisper gör om tal till text lokalt. Du kan lyssna på inspelade röster utan Whisper.'))
   for(const [name,found] of [['Whisper',opts.SpeechWorker],['Base',opts.SpeechModel],['Small',opts.SpeechSmall],['Medium',opts.SpeechMedium]]){
    row(name,found?g('Found','Hittad'):name==='Small'||name==='Medium'?g('Optional · missing','Valfri · saknas'):g('Missing','Saknas'))
    if(found)page.lastChild.classList.add('present')
   }
   para(!opts.SpeechWorker||!opts.SpeechModel?g('Use the Full package for Whisper and Base. You can continue without them.','Full-paketet innehåller Whisper och Base. Du kan gå vidare utan dem.'):g('Recommended uses Small when available, otherwise Base. Medium can double-check matches from Small.','Rekommenderad använder Small om den finns, annars Base. Medium kan dubbelkolla träffar från Small.'))
   page.append(el('small',g('File presence at startup only. Restart after adding models to speech.','Visar vilka filer som fanns vid start. Starta om när du lagt modeller i speech.')))
  }else{
   row(g('Voice & chat','Röster och chatt'),g('Choose a player or all voices. Start analysis, then listen to each possible match.','Välj en spelare eller alla röster. Starta analysen och lyssna på varje möjlig träff.'))
   row('Replay',g('Select a round and a player. Open Clips to export a moment.','Välj runda och spelare. Öppna Klipp för att exportera en sekvens.'))
   row(g('Create report','Skapa rapport'),g('Check the original audio and context before adding a quote. You submit the report yourself.','Kontrollera originalljudet och sammanhanget innan du lägger till ett citat. Du skickar själv in rapporten.'))
   para(g('Press Ctrl + K to find a view or action.','Tryck på Ctrl + K för att hitta en vy eller åtgärd.'))
   if($('open').getClientRects().length&&!$('open').disabled&&!selected){
    const add=el('button',g('Add demo…','Lägg till demo…'))
    add.id='guideAdd';add.onclick=()=>{guide.close();$('open').click()};page.append(add)
   }
  }
  page.scrollTop=0;title.focus({preventScroll:true})
 }
 $('guideSkip').onclick=()=>guide.close()
 $('guideBack').onclick=()=>{if(step>0){step--;paintGuide()}}
 $('guideNext').onclick=()=>{if(step===3)guide.close();else{step++;paintGuide()}}
 guide.onkeydown=e=>e.stopPropagation()
 const request=new URLSearchParams(location.search)
 if(!request.has('key')){
  const guideRequested=localOptions.ShowGuide||request.get('guide')==='1'
  if(guideRequested)startGuide()
  // Keep the existing setup guide for new users. Returning users get a non-modal notice.
  try{
   const key='democue.welcome.1'
   if(!guideRequested&&!localStorage.getItem(key)){
    const card=el('section',''),copy=el('div','')
    card.id='welcome100'
    const title=el('b',tr('Welcome to DemoCue 1.0','Välkommen till DemoCue 1.0'))
    title.id='welcome100Title'
    card.setAttribute('aria-labelledby',title.id)
    copy.append(title,el('div',tr('Open a demo to review voice, chat and possible AFK events in one place.','Öppna en demo för att granska röster, chatt och möjliga AFK-händelser på samma ställe.')))
    const more=el('button',tr('What’s new','Nyheter')),close=el('button','×')
    close.ariaLabel=tr('Dismiss','Stäng')
    more.onclick=()=>{open.click();if(dlg.open){show(1);card.remove()}}
    close.onclick=()=>{card.remove();$('open').focus()}
    card.append(copy,more,close)
    $('libraryView').prepend(card)
   }
   localStorage.setItem(key,'1')
  }catch{}
 }
})()
