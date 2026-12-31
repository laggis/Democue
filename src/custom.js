// Device settings are saved separately from per-player levels and replay controls.
const localOptions=window.deviceOptions
const stdKeys={play:'Space',back:'ArrowLeft',forward:'ArrowRight',voice:'KeyV',event:'KeyN',start:'KeyI',end:'KeyO',full:'KeyF'}
const keyLabels={play:tr('Play / pause','Spela / pausa'),back:tr('Back 5 seconds','Bakåt 5 sekunder'),forward:tr('Forward 5 seconds','Framåt 5 sekunder'),voice:tr('Next voice','Nästa röst'),event:tr('Next event','Nästa händelse'),start:tr('Set clip start','Sätt klippstart'),end:tr('Set clip end','Sätt klippslut'),full:tr('Fullscreen','Helskärm')}
const visibleNames={speech:tr('Voice transcript','Röstutskrift'),highlights:tr('Highlights','Höjdpunkter'),analytics:tr('Analytics','Matchanalys'),three:'3D Replay',native:'CS2 Replay',clip:'Clip Creator',chat:tr('Match chat','Matchchatt'),report:tr('Player report','Spelarrapport')}
const configDialog=el('dialog','')
configDialog.id='configDialog'
configDialog.setAttribute('aria-labelledby','configHeading')
document.body.append(configDialog)
const tabs=[tr('General','Allmänt'),tr('Demo Library','Demobibliotek'),tr('Voice & AI','Röst och AI'),tr('Replay & Clips','Replay och klipp'),tr('Privacy','Integritet'),tr('Advanced','Avancerat')]
configDialog.innerHTML=`<div class=cfgTop><h2 id=configHeading>${tr('Settings','Inställningar')}</h2><button id=cfgClose aria-label="${tr('Close','Stäng')}">×</button></div>
<div id=cfgTabs></div><div class=cfgContent>
<section><h3>${tr('Demo folders','Demomappar')}</h3>
<p>${tr('Add local folders to scan. Subfolders are skipped. Removing a folder keeps your files and imported matches.','Lägg till lokala mappar att söka i. Undermappar hoppas över. Filer och importerade matcher finns kvar om du tar bort en mapp.')}</p>
<div class=folderActions><button id=addDir>+ ${tr('Add folder','Lägg till mapp')}</button><button id=cfgDefault>${tr('Use Downloads','Använd Hämtade filer')}</button></div>
<div id=folderList></div>
<hr><h3>${tr('My profile','Min profil')}</h3>
<p>${tr('Your SteamID64 for local statistics. Leave blank to disable.','Ditt SteamID64 för lokal statistik. Lämna tomt för att stänga av.')}</p>
<input id=cfgMyID autocomplete=off aria-label="SteamID64" inputmode=numeric maxlength=17 placeholder="SteamID64">
</section>
<section hidden><h3>${tr('Keyboard shortcuts','Kortkommandon')}</h3><p>${tr('Click a key, then press a letter, digit, arrow or Space. Delete clears it. Playback keys control replay when expanded and voice audio otherwise.','Klicka på en tangent och tryck en bokstav, siffra, pil eller mellanslag. Delete rensar valet. Uppspelningsknapparna styr öppen replay, annars röstspåret.')}</p>
<div id=cfgKeys></div><button id=cfgResetKeys>${tr('Restore shortcuts','Återställ kortkommandon')}</button></section>
<section hidden><h3>Clip Creator</h3><p>${tr('Defaults for each match. You can still change them before export.','Standardval för varje match. Du kan ändra dem före export.')}</p>
<div id=cfgVideo></div><div id=cfgExample><div><b id=cfgPixels></b><small id=cfgRate></small></div></div></section>
<section hidden><h3>${tr('Visible features','Synliga funktioner')}</h3><p>${tr('Hiding a feature keeps your data and settings.','Dina data och inställningar finns kvar när du döljer en funktion.')}</p><div id=cfgFeatures></div></section>
<section id=privPanel hidden>
<h3>${tr('Local storage','Lokal lagring')}</h3>
<p>${tr('Analysis runs on this computer. No telemetry or automatic uploads. Opening a matchroom takes you to FACEIT in your browser.','Analysen körs på datorn. Ingen telemetri eller automatisk uppladdning. När du öppnar ett matchrum går webbläsaren till FACEIT.')}</p>
<div id=privUsage aria-live=polite></div>
<p id=packCount></p>
<div class=localLine><button disabled id=packOlder>${tr('Compress older analyses','Komprimera äldre analyser')}</button><button hidden id=stopPacking>${tr('Stop after this match','Stoppa efter denna match')}</button></div>
<p id=packStatus role=status></p>
<p>${tr('Analyses include player names, Steam IDs, chat, replay positions, camera views, tags, collections, notes and bookmarks. Saved reports stay separate when you remove a demo. Settings include your optional SteamID64 and folder path.','Analyser inkluderar spelarnamn, Steam-ID:n, chatt, uppspelningspositioner, kameravyer, taggar, samlingar, anteckningar och bokmärken. Sparade rapporter finns kvar när du tar bort en demo. Inställningar omfattar ditt valfria SteamID64 och mappsökvägen.')}</p>
<code>%LOCALAPPDATA%&#92;PenguinDemoStudio</code>
<hr><h3>${tr('Automatic cleanup' ,'Automatisk rensning')}</h3>
<p>${tr('At startup, remove saved analyses and audio older than the selected import age. Favorites, matches with saved cameras, notes, bookmarks, tags or collections and original demos are kept.','Vid programstart raderas analyser och ljud som importerats för mer än valt antal dagar sedan. Favoriter, matcher med sparade kameravyer, anteckningar, bokmärken, taggar eller samlingar och originaldemon sparas.')}</p>
<div class=cfgLine><select id=cfgDays aria-label="${tr('Retention','Lagringstid')}"><option value=0>${tr('Off','Avstängd')}</option>${[7,14,30,60,90,180,365].map(d=>'<option value='+d+'>'+d+tr(' days',' dagar')+'</option>').join('')}<option value=custom>${tr('Custom days','Eget antal dagar')}</option></select><input id=cfgExact type=number min=1 max=3650 step=1 hidden placeholder="1–3650" aria-label="${tr('Days','Dagar')}"><small id=cfgEstimate aria-live=polite></small></div>
<hr>
<h3>${tr('Remove local data','Radera lokala data')}</h3>
<p>${tr('Clear your profile ID to turn off personal stats. Imported matches keep their player data.','Ta bort ditt profil-ID för att stänga av personlig statistik. Importerade matcher behåller sina spelaruppgifter.')}</p>
<div class=localLine><button id=privForget>${tr('Clear profile ID','Ta bort profil-ID')}</button><button id=privStart class=danger>${tr('Erase all app data…','Radera alla appdata…')}</button></div>
<div id=privConfirm hidden>
<p>${tr('This permanently deletes all saved analyses, including review reminders, saved reports, favorites, audio, notes, bookmarks and settings. Original demos and exported files stay in place. Close other tabs. Type DELETE to reset DemoCue.','Alla sparade rapporter och analyser inklusive favoriter, ljud, anteckningar, bokmärken och inställningar raderas permanent. Originaldemos och exporterade filer finns kvar. Stäng andra flikar. Skriv DELETE för att nollställa DemoCue.')}</p>
<div class=localLine><input id=privWord autocomplete=off placeholder="DELETE" aria-label="DELETE"><button id=privErase class=danger disabled>${tr('Erase permanently','Radera permanent')}</button><button id=privBack>${tr('Cancel','Avbryt')}</button></div></div>
<p id=privResult role=status></p>
</section>
<section hidden>
<h3>${tr('Community feedback','Feedback från användare')}</h3>
<p>${tr('Describe a bug or suggest a feature. Leave out names, private links and match data. Copy the text to share it yourself. Nothing is sent.','Beskriv ett fel eller föreslå en funktion. Utelämna namn, privata länkar och matchdata. Kopiera texten och dela den själv. Inget skickas.')}</p>
<select id=fbKind aria-label="Feedback"><option>Bug</option><option>${tr('Feature request','Funktionsförslag')}</option></select>
<textarea id=fbText rows=5 maxlength=1600 aria-label="Feedback" placeholder="${tr('What happened? What did you expect?','Vad hände? Vad förväntade du dig?')}"></textarea>
<div class=localLine><button id=fbCopy>${tr('Copy feedback','Kopiera feedback')}</button><button id=fbClear>${tr('Clear','Rensa')}</button><small id=fbStatus role=status></small></div></section>
</div><div id=cfgFooter><small role=status id=cfgError></small><button id=cfgCancel>${tr('Cancel','Avbryt')}</button><button class=primary id=cfgSave>${tr('Save settings','Spara inställningar')}</button></div>`
$('fbCopy').onclick=()=>{
 const body=$('fbText').value.trim()
 if(!body){$('fbStatus').textContent=tr('Write a message first.','Skriv ett meddelande först.');return}
 copy('DemoCue 1.0.0 · '+$('fbKind').value+'\n'+body,'fbStatus')
}
$('fbClear').onclick=()=>{$('fbText').value=$('fbStatus').textContent=''}
configDialog.addEventListener('close',()=>$('fbClear').click())
let customSettings=localOptions.Custom,editKeys={},listening=null
const content35=configDialog.querySelector('.cfgContent'),general35=el('section',''),look35=el('section',''),lib35=content35.firstElementChild
content35.prepend(general35);lib35.after(look35)
const palette35={turquoise:['#65d7df',tr('Turquoise','Turkos')],blue:['#83baff',tr('Blue','Blå')],purple:['#c3a0ff',tr('Purple','Lila')],green:['#74dfa2',tr('Green','Grön')],orange:['#ffaf70',tr('Orange','Orange')]}
function option35(parent,id,title,hint,options){
 const l=el('label',''),span=el('span',''),input=el(options?'select':'input','')
 span.append(el('b',title),el('small',hint));input.id=id;l.className='cfgRow'
 if(options)for(const [v,t] of options)input.add(new Option(t,v))
 else{input.type='checkbox';input.setAttribute('role','switch')}
 l.append(span,input);parent.append(l)
}
general35.append(el('h3',tabs[0]))
option35(general35,'cfgPage',tr('Default match page','Startsida för matcher'),tr('Used when opening a demo from the library.','Används när du öppnar en demo i biblioteket.'),[['overview',tr('Overview','Översikt')],['resume',tr('Resume last page','Återgå till senaste vy')],['review',tr('Voice & chat','Röster och chatt')],['analytics',tr('Analytics','Matchanalys')],['replay','Replay']])
option35(general35,'cfgLanguage',tr('Language','Språk'),tr('Changing the language reloads DemoCue.','Språkbyte laddar om DemoCue.'),[['en','English'],['sv','Svenska']])
option35(general35,'cfgPlayer',tr('Remember selected player','Kom ihåg vald spelare'),tr('Restore the player and comparison choices for each match.','Återställ spelarval och jämförelser per match.'))
option35(general35,'cfgFilters',tr('Remember match filters','Kom ihåg matchfilter'),tr('Restore the analytics tab, side and filters.','Återställ analysflik, sida och filter.'))
option35(general35,'cfgRecent',tr('Show recent matches','Visa senaste matcher'),tr('Show the last three matches you opened.','Visa de tre senast öppnade matcherna.'))
const libTop=el('div','')
lib35.prepend(libTop);libTop.append(el('h3',tabs[1]))
option35(libTop,'cfgPageSize',tr('Matches per page','Matcher per sida'),tr('Search always includes the full library.','Sökning omfattar alltid hela biblioteket.'),[12,24,48,96].map(n=>[n,n]))
option35(libTop,'cfgAuto',tr('Scan for demos automatically','Sök automatiskt efter demos'),tr('When off, use Scan for demos or Refresh.','Använd Sök efter demos eller Uppdatera när detta är avstängt.'))
option35(libTop,'cfgInterval',tr('Scan interval','Sökintervall'),tr('While the library is visible.','När biblioteket är synligt.'),[15,30,60].map(n=>[n,n+' s']))
libTop.append(el('hr',''))
$('cfgAuto').onchange=()=>{$('cfgInterval').disabled=!$('cfgAuto').checked}
const paletteBox=el('fieldset','');paletteBox.id='cfgPalette';paletteBox.append(el('legend',tr('Accent color','Accentfärg')))
for(const [v,[color,label]] of Object.entries(palette35)){
 const l=el('label',''),b=el('input','');b.type='radio';b.name='accent';b.value=v
 l.style.setProperty('--swatch',color);l.append(b,el('span',label));paletteBox.append(l)
}
look35.append(el('h3',tr('Appearance','Utseende')),el('p',tr('Preview changes now. Cancel restores your saved appearance.','Ändringar förhandsvisas direkt. Avbryt återställer ditt sparade utseende.')),paletteBox)
option35(look35,'cfgLarge',tr('Larger text','Större text'),tr('Enlarge menus, reading text and controls.','Förstora menyer, lästext och reglage.'))
option35(look35,'cfgContrast',tr('Higher contrast','Högre kontrast'),tr('Brighten secondary text and make borders clearer.','Gör hjälptext ljusare och kanter tydligare.'))
option35(look35,'cfgGrid',tr('Background grid','Rutnät i bakgrunden'),tr('Show subtle lines behind the panels.','Visa diskreta linjer bakom panelerna.'))
option35(look35,'cfgCompact',tr('Compact mode','Kompakt läge'),tr('Use tighter spacing in the library and match views.','Mindre mellanrum i biblioteket och matchvyerna.'))
option35(look35,'cfgMotion',tr('Reduce animations','Minska animeringar'),tr('Minimize interface movement. Replay speed stays the same.','Minska rörelser i gränssnittet. Reprishastigheten ändras inte.'))
const resetLook=el('button',tr('Restore appearance defaults','Återställ utseende'));resetLook.id='cfgLookReset';look35.append(resetLook)
function appearance(p){
 const html=document.documentElement
 html.style.setProperty('--accent',palette35[p.Accent]?.[0]||palette35.turquoise[0])
 html.classList.toggle('largeText',!!p.LargeText)
 html.classList.toggle('highContrast',!!p.HighContrast)
 html.classList.toggle('noGrid',!!p.NoGrid)
 html.classList.toggle('compactUI',!!p.Compact)
 html.classList.toggle('lowMotion',!!p.ReduceMotion)
}
function readLook(){
 return {LargeText:$('cfgLarge').checked,HighContrast:$('cfgContrast').checked,Accent:paletteBox.querySelector(':checked')?.value||'turquoise',NoGrid:!$('cfgGrid').checked,Compact:$('cfgCompact').checked,ReduceMotion:$('cfgMotion').checked}
}
function setLook(p){
 for(const input of paletteBox.querySelectorAll('input'))input.checked=input.value===(p.Accent||'turquoise')
 $('cfgLarge').checked=!!p.LargeText;$('cfgContrast').checked=!!p.HighContrast
 $('cfgGrid').checked=!p.NoGrid;$('cfgCompact').checked=!!p.Compact;$('cfgMotion').checked=!!p.ReduceMotion
}
look35.onchange=()=>appearance(readLook())
resetLook.onclick=()=>{setLook({});appearance(readLook())}
configDialog.addEventListener('close',()=>appearance(customSettings))
const [,, ,keys71,video71,features71,privacy71,feedback71]=content35.children
const voice71=el('section',''),advanced71=el('section','')
function group71(parent,node,id){
 const group=el('details',''),title=node.querySelector('h3')
 group.className='cfgGroup';group.id=id
 group.append(el('summary',title.textContent),node);title.remove();node.hidden=false;parent.append(group)
}
group71(general35,look35,'cfgAppearance')
group71(video71,keys71,'cfgShortcuts')
group71(advanced71,features71,'cfgVisibility')
group71(advanced71,feedback71,'cfgFeedback')
// Only the local server contacts the fixed public release endpoint.
const updateUI=(()=>{
 const group=el('details',''),body=el('section',''),summary=el('summary',tr('Updates','Uppdateringar'))
 group.className='cfgGroup';group.id='cfgUpdates';group.append(summary,body);general35.append(group)
 body.append(el('b','DemoCue 1.0.0 · GitHub / laggis/Democue'))
 option35(body,'cfgCheckAuto',tr('Check at startup','Kontrollera vid start'),tr('Off by default. Checks published releases when you open DemoCue.','Av som standard. Söker efter publicerade versioner när du öppnar DemoCue.'))
 body.append(el('p',tr('GitHub sees your IP address. No demo, player or device data is included. Downloads and installation are manual.','GitHub ser din IP-adress. Inga demo-, spelar- eller enhetsuppgifter skickas med. Du laddar ner och installerar själv.')))
 const check=el('button',tr('Check now','Kontrollera nu')),status=el('p',''),results=el('div',''),skipped=el('div','')
 check.id='checkRelease';status.id='releaseStatus';status.setAttribute('role','status')
 results.id='releaseResult';skipped.id='releaseSkip'
 body.append(check,status,results,skipped)
 const banner=el('div',''),notice=el('button',''),close=el('button','×')
 banner.id='updateNotice';banner.hidden=true
 close.ariaLabel=tr('Dismiss for now','Stäng för tillfället');close.onclick=()=>{banner.hidden=true}
 banner.append(notice,close);$('gallery').before(banner)
 notice.onclick=()=>{
  $('settingsButton').click()
  if(configDialog.open){group.open=true;group.scrollIntoView({block:'nearest'});summary.focus({preventScroll:true})}
 }
 let last=null,skip='',pendingCheck=false
 const link=(url,label)=>{
  const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer'
  return a
 }
 function paint(){
  results.replaceChildren();skipped.replaceChildren()
  if(skip){
   const undo=el('button',tr('Undo skip','Ångra överhoppning'))
   undo.onclick=()=>{skip='';paint()}
   skipped.append(el('small',tr('Skipped version','Överhoppad version')+' · '+skip),undo)
  }
  if(skip!==(customSettings.SkippedRelease||''))skipped.append(el('small',tr('Save to apply.','Spara för att bekräfta.')))
  if(pendingCheck){status.textContent=tr('Checking GitHub…','Kontrollerar GitHub…');return}
  if(!last){status.textContent='';return}
  const text={
   new:tr('Update available','Ny version tillgänglig')+' · '+last.Version,
   current:tr('No newer stable release.','Ingen nyare stabil version.'),
   missing:tr('No public release found.','Hittade ingen offentlig version.'),
   invalid:tr('Unrecognized release. Check GitHub manually.','Okänt versionsformat. Kontrollera GitHub manuellt.'),
   limited:tr('GitHub declined the request. Try later.','GitHub nekade förfrågan. Försök senare.'),
   offline:tr('Could not reach GitHub. Try again later.','Kunde inte nå GitHub. Försök igen senare.')
  }
  status.textContent=text[last.Status]||text.offline
  if(last.Status==='new'){
   if(last.Full)results.append(link(last.Full,tr('Full Update · reuse speech folder','Full Update · behåll mappen speech')))
   if(last.Standalone)results.append(link(last.Standalone,tr('Download Full · includes Whisper','Ladda ner Full · Whisper ingår')))
   if(last.Core)results.append(link(last.Core,tr('Download Core','Ladda ner Core')))
   if(!last.Full&&!last.Standalone&&!last.Core)results.append(el('small',tr('No matching Windows ZIP. See the release page.','Inget matchande Windows-paket. Se versionssidan.')))
   if(skip!==last.Version){
    const b=el('button',tr('Skip this version','Hoppa över versionen'));b.id='skipRelease'
    b.onclick=()=>{skip=last.Version;paint()};results.append(b)
   }
  }
  if(last.Release)results.append(link(last.Release,tr('View on GitHub ↗','Visa på GitHub ↗')))
  if(last.Notes){
   const notes=el('pre',last.Notes)
   results.append(el('b',tr('Release notes','Ändringslogg')+' · '+last.Version),notes)
  }
 }
 function notify(){
  banner.hidden=!(last?.Status==='new'&&last.Version!==customSettings.SkippedRelease)
  if(!banner.hidden)notice.textContent=tr('DemoCue update available','Ny version av DemoCue')+' · '+last.Version+' ›'
 }
 async function run(manual){
  if(pendingCheck)return
  pendingCheck=check.disabled=true;paint()
  try{last=await api('check-release'+(manual?'?manual=1':''))}
  catch{last={Status:'offline'}}
  finally{pendingCheck=check.disabled=false;paint();if(manual||customSettings.AutoUpdates)notify()}
 }
 function fill(){
  $('cfgCheckAuto').checked=!!customSettings.AutoUpdates;skip=customSettings.SkippedRelease||'';paint()
 }
 check.onclick=()=>run(true)
 fill()
 if(customSettings.AutoUpdates)queueMicrotask(()=>run(false))
 return {fill,save(p){p.AutoUpdates=$('cfgCheckAuto').checked;p.SkippedRelease=skip},notify}
})()
const pages71=[general35,lib35,voice71,video71,privacy71,advanced71]
content35.replaceChildren(...pages71)
const next71=tr('Applies when you next open a match.','Gäller nästa gång du öppnar en match.')
voice71.append(el('h3',tr('Voice analysis','Röstanalys')),el('p',next71+' '+tr('You can change the mode before each scan.','Du kan byta läge inför varje analys.')))
option35(voice71,'cfgVoice',tr('Analysis mode','Analysläge'),tr('Choose how much time to spend checking speech.','Välj hur mycket tid analysen får ta.'),[['fast',tr('Fast','Snabb')],['recommended',tr('Recommended','Rekommenderad')],['thorough',tr('Thorough','Grundlig')]])
const hint71=el('div','')
hint71.id='cfgModeHint';hint71.setAttribute('role','status')
voice71.append(hint71)
option35(voice71,'cfgContext',tr('AI context · voice & chat','AI-kontext · röst och chatt'),tr('Scores chat messages and voice matches locally. Download the matching text model below, then save. Original flags stay visible.','Analyserar chatt och röstträffar lokalt. Hämta vald textmodell nedan och spara. Alla ursprungliga träffar finns kvar.'),[['standard','Standard'],['balanced','AI Balanced · Small'],['advanced','AI Advanced · Base']])
const models95=(()=>{
 const box=el('section',''),head=el('div',''),storage=el('span',''),notice=el('div',''),progress=el('progress',''),list=el('div',''),cancel=el('button',tr('Cancel','Avbryt'))
 box.id='models95'
 head.append(el('h3',tr('AI model manager','AI-modeller')),storage)
 box.append(head,el('p',tr('Downloads from Hugging Face are saved in speech and checked with SHA-256. Audio and chat stay on this device.','Modeller hämtas från Hugging Face, sparas i speech och kontrolleras med SHA-256. Ljud och chatt stannar på datorn.')))
 if(!localOptions.SpeechWorker)box.append(el('p',tr('Voice analysis also needs the Whisper program from the Full package.','Röstanalys kräver även Whisper-programmet från Full-paketet.')))
 const bar=el('div','')
 bar.append(progress,cancel)
 progress.setAttribute('aria-label',tr('Progress','Förlopp'))
 bar.hidden=true
 notice.setAttribute('role','status')
 box.append(notice,bar,list)
 voice71.append(box)
 const hints={base:tr('Fast · light CPU load','Snabb · låg CPU-belastning'),small:tr('Recommended · CPU or Vulkan','Rekommenderad · CPU eller Vulkan'),medium:tr('Extra verification · GPU recommended','Extra kontroll · GPU rekommenderas'),'large-v3':tr('Manual selection · highest memory use','Manuellt val · störst minnesbehov')}
 const messages={
 disk:tr('Cannot check the speech drive.','Kan inte kontrollera disken för speech.'),
 write:tr('Check disk space and write permissions.','Kontrollera diskutrymme och skrivbehörighet.'),
 space:tr('More space needed, including a 64 MiB reserve.','Mer utrymme behövs, inklusive 64 MiB marginal.'),
 mismatch:tr('SHA-256 mismatch. Existing files kept.','Fel SHA-256. Befintliga filer finns kvar.'),
 exists:tr('File already exists.','Filen finns redan.'),
 cancelled:tr('Cancelled.','Avbruten.'),
 busy:tr('Model in use. Stop voice processing or restart DemoCue.','Modellen används. Avsluta röstanalysen eller starta om DemoCue.'),
 blocked:tr('Check the files in speech manually.','Kontrollera filerna i speech manuellt.'),
 network:tr('Download failed. Check your connection and try again.','Hämtningen misslyckades. Kontrollera anslutningen och försök igen.'),
 read:tr('Cannot read model.','Kan inte läsa modellen.')}
 const verbs={download:tr('Downloading','Hämtar'),verify:tr('Verifying','Kontrollerar'),remove:tr('Checking before removal','Kontrollerar före borttagning')}
 const size=n=>n>=1e9?(n/1e9).toFixed(2)+' GB':(n/1e6).toFixed(n<1e7?2:0)+' MB'
 let timer,sequence=0,signature=''
 function render({Items,Free,Job:j}){
  const current=Items.find(a=>a.ID===j.ID)
  storage.textContent=Free<0?messages.disk:size(Free)+tr(' free',' ledigt')
  bar.hidden=!j.Running
  if(j.Running){
   progress.max=j.Total
   progress.value=j.Done
   notice.textContent=verbs[j.Op]+' · '+current.Name+' · '+size(j.Done)+' / ~'+size(j.Total)+' · '+size(j.Speed)+'/s'
   cancel.onclick=()=>refresh('cancel',j.ID)
  }else notice.textContent=current?current.Name+' · '+(messages[j.Error]||(j.Op==='remove'?tr('Removed','Borttagen'):tr('SHA-256 verified','SHA-256 verifierad'))):''
  const key=JSON.stringify([Items,j.Running,Free<0,Items.map(a=>Free<a.Bytes+67108864)])
  if(signature===key)return
  signature=key
  list.replaceChildren()
  let text=false
  for(const a of Items){
   if(a.Text&&!text){
    list.append(el('h4',tr('Optional text models','Valfria textmodeller')),el('p',tr('Balanced uses Small. Advanced uses Base and needs more RAM. Both run on the CPU.','Balanced använder Small. Advanced använder Base och kräver mer RAM. Båda körs på processorn.')))
    text=true
   }
   const row=el('div',''),title=el('div',''),actions=el('div',''),found=a.State==='found',missing=a.State==='missing',low=Free<a.Bytes+67108864
   const prop={base:'SpeechModel',small:'SpeechSmall',medium:'SpeechMedium'}[a.ID]
   if(prop)localOptions[prop]=found
   row.className='model95'
   title.append(el('b',a.Name),el('small','~'+size(a.Bytes)+(hints[a.ID]?' · '+hints[a.ID]:'')))
   row.append(title,el('span',found?tr('Found','Hittad'):!missing?messages.blocked:low&&Free>=0?messages.space:tr('Missing','Saknas')),actions)
   function action(op,label){
    const btn=el('button',label)
    btn.type='button'
    btn.dataset.op=op
    btn.setAttribute('aria-label',label+' '+a.Name)
    btn.disabled=j.Running||Free<0||(missing&&low)
    btn.onclick=()=>{
     if(op==='remove'&&!confirm(tr('Delete this model from speech? ','Ta bort modellen från speech? ')+a.Name))return
     refresh(op,a.ID)
    }
    actions.append(btn)
   }
   if(found){action('verify',tr('Verify','Kontrollera'));action('remove',tr('Remove','Ta bort'))}
   if(missing)action('download',tr('Download','Hämta'))
   list.append(row)
  }
  describe71()
  voiceModels962.inventory(Items)
 }
 async function refresh(op='',id=''){
  clearTimeout(timer)
  const n=++sequence
  try{
   const data=await api('models'+(op?'?op='+op+'&id='+encodeURIComponent(id)+(op==='remove'?'&confirm=yes':''):''))
   if(n!==sequence)return
   render(data)
   if(data.Job.Running)timer=setTimeout(()=>refresh(),450)
  }catch{
   if(n!==sequence)return
   notice.textContent=tr('Could not update model status. Reopen this tab to retry.','Kunde inte uppdatera modellstatus. Öppna fliken igen för att försöka på nytt.')
   if(op)timer=setTimeout(()=>refresh(),1200)
  }
 }
 return {refresh}
})()
function describe71(){
 const mode=$('cfgVoice').value,small=mode!=='fast'&&localOptions.SpeechSmall
 const both=mode==='thorough'&&small&&localOptions.SpeechMedium
 const model=both?'Small + Medium':small?'Small':'Base'
 hint71.replaceChildren(el('b','Whisper '+model),el('div',!small&&!localOptions.SpeechModel?tr('Base is missing. Install it before scanning.','Base saknas. Installera modellen före analys.'):mode==='fast'?tr('One pass per segment. Best for a quick first look.','Ett försök per segment för en snabb genomgång.'):both?tr('Medium checks matches found by Small. Allow extra time.','Medium granskar träffar från Small. Det tar längre tid.'):mode==='thorough'?tr('Extra audio processing helps with unclear clips. Two-model verification requires Small and Medium.','Extra ljudbearbetning för otydliga klipp. Dubbelkontroll kräver Small och Medium.'):tr('Uses Small if available, otherwise Base. Uncertain speech is checked again.','Använder Small om den finns, annars Base. Osäkert tal kontrolleras igen.')))
}
$('cfgVoice').onchange=describe71
advanced71.prepend(el('h3',tr('Voice processing','Röstbearbetning')),el('p',next71+' '+tr('Auto is recommended for both options.','Auto rekommenderas för båda valen.')))
option35(advanced71,'cfgEngine',tr('Processor','Processor'),tr('Auto tries Vulkan when available. Choose CPU if the graphics driver causes problems.','Auto provar Vulkan om det finns. Välj CPU om grafikdrivrutinen orsakar problem.'),[['auto','Auto · Vulkan / CPU'],['cpu','CPU']])
const cores71=localOptions.CPUCount||1
option35(advanced71,'cfgThreads',tr('CPU threads','CPU-trådar'),tr('More threads can leave less CPU time for other apps.','Fler trådar kan ge mindre processortid åt andra program.'),[[0,'Auto · '+Math.min(4,cores71)],...Array.from({length:cores71},(_,i)=>[i+1,i+1])])
const auto71=el('button',tr('Use automatic processing','Använd automatisk bearbetning'))
auto71.onclick=()=>{$('cfgEngine').value='auto';$('cfgThreads').value='0'}
advanced71.append(auto71,$('cfgVisibility'),$('cfgFeedback'))
function tabConfig(i){
 endCapture()
 pages71.forEach((section,k)=>section.hidden=i!==k)
 content35.scrollTop=0
 if(i===4)showPrivacy()
 if(i===2)models95.refresh()
 Array.from($('cfgTabs').children).forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)))
}
const icons71=['M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-7 0v6','M3 5h7l2 3h9v12H3z','M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4','M3 5h18v14H3z M10 9l5 3-5 3z','M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M9 11l2 2 4-4','M4 4h16v16H4z M8 9l3 3-3 3m5 0h3']
tabs.forEach((s,i)=>{
 const b=el('button','')
 b.innerHTML='<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons71[i]+'"/></svg>'
 b.append(el('span',s));pages71[i].id||='settingsPage'+i
 b.setAttribute('aria-controls',pages71[i].id)
 b.onclick=()=>tabConfig(i);$('cfgTabs').append(b)
})
const keyText=s=>!s?'—':s==='Space'?tr('Space','Mellanslag'):({ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓'}[s]||s.replace(/^(Key|Digit)/,''))
function endCapture(){
 if(!listening)return
 const b=$('key_'+listening);b.textContent=keyText(editKeys[listening]);b.classList.remove('listening');listening=null
}
function showKeys(){
 endCapture();$('cfgKeys').replaceChildren()
 for(const [k,name] of Object.entries(keyLabels)){
  const row=el('div',''),b=el('button',keyText(editKeys[k]))
  b.id='key_'+k;b.setAttribute('aria-label',name)
  b.onclick=()=>{endCapture();listening=k;b.textContent='…';b.classList.add('listening');$('cfgError').textContent=''}
  b.onblur=endCapture;row.append(el('span',name),b);$('cfgKeys').append(row)
 }
}
$('cfgResetKeys').onclick=()=>{editKeys={...stdKeys};showKeys();$('cfgError').textContent=''}
function exportExample(){
 const w=$('cfgSize').value==='1080'?1920:1280,h=+$('cfgSize').value,portrait=$('cfgFormat').value==='tall'
 $('cfgExample').classList.toggle('portrait',portrait)
 $('cfgPixels').textContent=portrait?h+' × '+w:w+' × '+h
 $('cfgRate').textContent=$('cfgFPS').value+' FPS'
}
for(const [id,title,opts] of [
 ['cfgSize',tr('Resolution','Upplösning'),[['720','720p'],['1080','1080p']]],
 ['cfgFPS',tr('Frame rate','Bildfrekvens'),[['30','30 FPS'],['60','60 FPS']]],
 ['cfgFormat',tr('Orientation','Orientering'),[['wide','16:9 · '+tr('Landscape','Liggande')],['tall','9:16 · '+tr('Portrait','Stående')]]]
]){
 const label=el('label',title),s=el('select','');s.id=id
 for(const [v,t] of opts)s.add(new Option(t,v))
 s.onchange=exportExample;label.append(s);$('cfgVideo').append(label)
}
for(const [k,v] of Object.entries(visibleNames)){
 const l=el('label',v),c=el('input','');c.type='checkbox';c.id='cfg_'+k;l.append(c);$('cfgFeatures').append(l)
}
const folderInputs=()=>Array.from($('folderList').querySelectorAll('input'))
function folderActions(){
 const fields=folderInputs()
 fields.forEach((f,i)=>{
  f.setAttribute('aria-label',tr('Folder path ','Sökväg ')+(i+1))
  f.parentElement.lastElementChild.hidden=fields.length===1
 })
 $('cfgDefault').hidden=fields.some(f=>f.value.trim()===localOptions.DefaultFolder)
}
function addFolder(path=''){
 const row=el('div',''),field=document.createElement('input')
 row.className='cfgLine'
 field.type='text';field.spellcheck=false;field.value=path;field.placeholder=tr('Enter a local path','Ange lokal sökväg')
 field.oninput=folderActions
 const pick=el('button',tr('Browse…','Bläddra…'))
 pick.hidden=!localOptions.Picker
 pick.onclick=async()=>{
  pick.disabled=true
  try{const dir=await api('pick-folder');if(dir&&configDialog.open&&row.isConnected){field.value=dir;folderActions()}}
  catch{$('cfgError').textContent=tr('Enter a folder path manually.','Skriv in sökvägen manuellt.')}
  finally{pick.disabled=false}
 }
 const remove=el('button','×')
 remove.title=tr('Remove folder','Ta bort mapp');remove.setAttribute('aria-label',remove.title)
 remove.onclick=()=>{row.remove();folderActions()}
 row.append(field,pick,remove);$('folderList').append(row);folderActions()
 return field
}
$('addDir').onclick=()=>{
 const field=folderInputs().find(f=>!f.value.trim())||addFolder()
 field.focus()
 if(localOptions.Picker)field.nextElementSibling.click()
}
$('cfgDefault').onclick=()=>{
 const field=folderInputs().find(f=>!f.value.trim())||addFolder()
 field.value=localOptions.DefaultFolder;folderActions();field.focus()
}
const retention=()=>$('cfgDays').value==='custom'?$('cfgExact').value:$('cfgDays').value
async function estimate(){
 $('cfgExact').hidden=$('cfgDays').value!=='custom'
 const d=retention(),box=$('cfgEstimate')
 box.textContent=''
 if(!d||d==='0'||!$('cfgExact').hidden&&!$('cfgExact').checkValidity())return
 try{
  const c=await api('cleanup-preview?days='+d)
  if(d===retention())box.textContent=tr('Eligible now','Kan rensas nu')+' · '+c.Count+tr(' matches',' matcher')+' · '+mb(c.Bytes)
 }catch{box.textContent=tr('Estimate unavailable','Kunde inte beräkna storleken')}
}
$('cfgExact').onchange=$('cfgDays').onchange=estimate
$('settingsButton').onclick=()=>{
 if(busy||encoding)return
 halt();audio.pause();stopFlight()
 const p=customSettings
 $('cfgPage').value=p.StartPage||'overview';$('cfgLanguage').value=sv?'sv':'en'
 $('cfgPlayer').checked=!p.ForgetPlayer;$('cfgFilters').checked=!p.ForgetFilters;$('cfgRecent').checked=!p.HideRecent
 $('cfgPageSize').value=p.PageSize||24;$('cfgInterval').value=p.ScanSeconds||15;$('cfgAuto').checked=!p.ManualScan;$('cfgAuto').onchange()
 setLook(p)
 editKeys={...stdKeys,...p.Keys};showKeys()
 $('cfgMyID').value=p.MyID||''; $('cfgError').textContent='';$('folderList').replaceChildren();addFolder(p.Folder||localOptions.DefaultFolder);(p.ExtraFolders||[]).forEach(addFolder);$('cfgDays').value=p.Days||0
 $('cfgExact').value='';if(!$('cfgDays').value){$('cfgDays').value='custom';$('cfgExact').value=p.Days}
 $('cfgSize').value=p.Resolution||'720';$('cfgFPS').value=p.FPS||'30';$('cfgFormat').value=p.Format||'wide'
 for(const k of Object.keys(visibleNames))$('cfg_'+k).checked=!p.Hidden?.[k]
 $('cfgContext').value=p.ContextMode||'standard'
 $('cfgVoice').value=p.VoicePreset||'recommended';describe71()
 $('cfgEngine').value=p.VoiceEngine||'auto';$('cfgThreads').value=String(p.VoiceThreads<=cores71?p.VoiceThreads||0:0)
 for(const group of configDialog.querySelectorAll('.cfgGroup'))group.open=false
 updateUI.fill();tabConfig(0);configDialog.showModal();exportExample();estimate()
}
$('cfgCancel').onclick=$('cfgClose').onclick=()=>configDialog.close()
configDialog.onclose=endCapture
function exportDefaults(){
 $('cSize').value=customSettings.Resolution||'720'
 $('cFormat').value=customSettings.Format||'wide'
 $('cFPS').value=(customSettings.FPS||'30')+' FPS'
 resetProfile()
}
function applyCustom(){
 appearance(customSettings)
 localOptions.Custom=customSettings
 speechUI.scanSettings();finder.sync()
 const h=customSettings.Hidden||{}
 for(const b of $('chat').querySelectorAll('button'))b.hidden=!!h.report
 if(h.native&&nativeActive)leaveNative()
 if(h.three&&(view3||loading3)){exit3(false);layout()}
 $('rpNative').hidden=!!h.native;$('rp3').hidden=!!h.three
 analysisBox.hidden=!!h.analytics||!rec?.Frames?.length
 if(h.analytics)anPanel.open=false
 bar.hidden=!!h.clip
 reelUI.settings(h)
 matchViews.sync();matchTools.update()
 if(selected&&drafts[selected.ID]?.rows)speechUI.refresh()
 if(selected&&drafts[selected.ID]?.rows)reportUI.render()
 if(anPanel.open)showAnalytics()
 $('chat').closest('article').hidden=!!h.chat
 $('draft').closest('article').hidden=$('cite').hidden=$('rpReport').hidden=!!h.report
 for(const b of $('templates').children)b.disabled=!!h.report
 $('info').textContent=tr('Small triangles mark round changes. Long pauses are removed in the voice track and WAV clips.','Små trianglar visar rundbyten. Talspåret och WAV-klipp saknar längre pauser.')+' '+tr('Shortcuts are available in Settings.','Kortkommandon finns i Inställningar.')
 $('scan').textContent=(customSettings.ExtraFolders?.length?(1+customSettings.ExtraFolders.length)+tr(' folders · ',' mappar · '):customSettings.Folder?customSettings.Folder+' · ':'')+(customSettings.ManualScan?tr('Manual scan','Manuell sökning'):tr('Auto-detect every ','Sökintervall ')+(customSettings.ScanSeconds||15)+' s')
}
$('cfgSave').onclick=async()=>{
 endCapture()
 const MyID=$('cfgMyID').value.trim()
 if(MyID&&!/^[0-9]{17}$/.test(MyID)){tabConfig(1);$('cfgMyID').focus();$('cfgError').textContent=tr('Enter a 17-digit SteamID64.','Ange ett SteamID64 med 17 siffror.');return}
 if($('cfgDays').value==='custom'&&(!retention()||!$('cfgExact').checkValidity())){
  tabConfig(4);$('cfgExact').focus();$('cfgError').textContent=tr('Enter 1–3650 whole days.','Ange 1–3650 hela dagar.');return
 }
 const lang=$('cfgLanguage').value,changeLanguage=lang!==document.documentElement.lang
 if(changeLanguage&&!discard())return
 const paths=folderInputs().map(f=>f.value.trim()).filter(Boolean)
 if(!paths.length){tabConfig(1);folderInputs()[0].focus();$('cfgError').textContent=tr('Choose at least one folder.','Välj minst en mapp.');return}
 const p={...readLook(),ContextMode:$('cfgContext').value,VoicePreset:$('cfgVoice').value,VoiceEngine:$('cfgEngine').value,VoiceThreads:+$('cfgThreads').value,StartPage:$('cfgPage').value,ForgetPlayer:!$('cfgPlayer').checked,ForgetFilters:!$('cfgFilters').checked,HideRecent:!$('cfgRecent').checked,PageSize:+$('cfgPageSize').value,ManualScan:!$('cfgAuto').checked,ScanSeconds:+$('cfgInterval').value,MyID,Folder:paths[0],ExtraFolders:paths.slice(1),Days:+retention(),Keys:editKeys,Hidden:{},Resolution:$('cfgSize').value,FPS:$('cfgFPS').value,Format:$('cfgFormat').value}
 for(const k of Object.keys(visibleNames))p.Hidden[k]=!$('cfg_'+k).checked
 updateUI.save(p)
 const reset=['Resolution','FPS','Format'].some(k=>p[k]!==customSettings[k])
 $('cfgSave').disabled=true
 try{
  customSettings=await api('custom',JSON.stringify(p))
  localOptions.Custom=customSettings
  context96.reset()
  voiceModels962.sync()
  updateUI.notify()
  if(reset)exportDefaults()
  libPage=0;scheduleScan();applyCustom();matchViews.remember()
  if(changeLanguage){
   await pending
   await api('settings',JSON.stringify({...prefs,Lang:lang}));prefs.Lang=lang
   location.search='?lang='+lang+(selected?'&key='+data.Key+'&id='+selected.ID:'')
   return
  }
  configDialog.close();refresh().catch(problem)
 }catch(e){
  if(e.message.trim()==='duplicate-folder'){tabConfig(1);$('cfgError').textContent=tr('This folder is already listed.','Mappen finns redan i listan.')}
  else if(e.message.trim()==='folder'){tabConfig(1);$('cfgError').textContent=tr('Enter an existing local folder.','Ange en befintlig lokal mapp.')}
  else $('cfgError').textContent=tr('Could not save settings.','Kunde inte spara inställningarna.')
 }finally{$('cfgSave').disabled=false}
}
document.addEventListener('keydown',e=>{
 if(configDialog.open){
  e.stopImmediatePropagation()
  if(!listening)return
  if(e.code==='Tab'){endCapture();return}
  e.preventDefault()
  if(e.code==='Escape'){endCapture();return}
  const code=['Delete','Backspace'].includes(e.code)?'':e.code
  if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||code&&!/^(Key[A-Z]|Digit[0-9]|Space|Arrow(Left|Right|Up|Down))$/.test(code)){
   $('cfgError').textContent=tr('Choose a single supported key.','Välj en tangent som stöds.');return
  }
  if(code&&Object.keys(editKeys).some(k=>k!==listening&&editKeys[k]===code)){
   $('cfgError').textContent=tr('That key is already assigned.','Tangenten används redan.');return
  }
  editKeys[listening]=code;endCapture();$('cfgError').textContent='';return
 }
 if(document.querySelector('dialog[open]')||busy||nativeActive||!selected||$('work').hidden||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.target.matches('input,textarea,select,a,[contenteditable]')||(e.code==='Space'&&e.target.closest('button,summary,[role=button]')))return
 if(free.checked&&view3&&panel.open&&/^Key[WASDQE]$/.test(e.code))return
 const keys={...stdKeys,...customSettings.Keys},k=Object.keys(keys).find(k=>keys[k]===e.code)
 if(!k)return
 if(panel.open&&rec){
  const b=$({play:'rpPlay',back:'rpBack',forward:'rpForward',voice:'rpVoice',event:'rpNextEvent',start:'cIn',end:'cOut',full:'rpFull'}[k])
  if(!b||b.disabled||!b.getClientRects().length)return
  e.preventDefault();e.stopImmediatePropagation()
  if(!e.repeat||k==='back'||k==='forward')b.click()
 }else if($('work').dataset.view==='review'&&selected.Seconds&&['play','back','forward'].includes(k)){
  e.preventDefault()
  if(k==='play'){if(!e.repeat)$('play').click()}else seek(audio.currentTime+(k==='forward'?5:-5))
 }
},true)
applyCustom();exportDefaults()

let packing=false,stopPacking=false
$('stopPacking').onclick=()=>{stopPacking=true}
$('packOlder').onclick=async()=>{
 if(packing||!confirm(tr('Compress older analyses? Earlier DemoCue versions cannot read compressed matches. Original demos and voice files stay unchanged.','Komprimera äldre analyser? Tidigare DemoCue-versioner kan inte läsa komprimerade matcher. Originaldemon och röstfiler förblir oförändrade.')))return
 packing=true;stopPacking=false
 $('packOlder').disabled=true;$('stopPacking').hidden=false
 let saved=0,done=0,failed=0
 const status=$('packStatus')
 try{
  const items=(await api('index')).Items||[]
  for(const item of items){
   if(stopPacking)break
   status.textContent=tr('Checking matches','Kontrollerar matcher')+' · '+(++done)+' / '+items.length
   try{saved+=await api('compact?verify=1&key='+item.Key)}catch{failed++}
  }
  status.textContent=(stopPacking?tr('Stopped','Stoppad'):tr('Finished','Klar'))+' · '+tr('Space saved','Sparat utrymme')+' '+mb(saved)+(failed?' · '+tr('Failed','Misslyckades')+' '+failed:'')
 }catch{status.textContent=tr('Could not read the library.','Kunde inte läsa biblioteket.')}
 finally{
  packing=false;$('stopPacking').hidden=true
  await showPrivacy();refresh().catch(problem)
 }
}
async function showPrivacy(){
 $('packOlder').disabled=true
 $('privConfirm').hidden=true
 $('privResult').textContent=''
 $('privForget').disabled=!customSettings.MyID
 const usage=$('privUsage')
 usage.textContent=tr('Measuring storage…','Beräknar lagring…')
 try{
  const u=await api('privacy')
  $('packCount').textContent=tr('Compressed','Komprimerade')+' · '+u.Packed+' / '+u.Count+'   ·   '+tr('Eligible for compression','Kan komprimeras')+' · '+u.Eligible
  $('packOlder').disabled=packing||!u.Eligible
  usage.replaceChildren()
  for(const [label,size] of [[tr('Analyses','Analyser')+' ('+u.Count+')',u.Analyses],[tr('Voice','Röster'),u.Voices],[tr('Settings','Inställningar'),u.Config],[tr('Reports','Rapporter'),u.Reports]]){
   const b=el('div','');b.append(el('small',label),el('b',mb(size)));usage.append(b)
  }
  if(u.Failed||u.Skipped)$('privResult').textContent=tr('Unreadable or unknown entries excluded · ','Oläsbara eller okända poster undantagna · ')+(u.Failed+u.Skipped)
 }catch{usage.textContent=tr('Storage unavailable','Lagring kunde inte läsas')}
}
$('privForget').onclick=async()=>{
 if(!confirm(tr('Remove your saved profile ID now?','Ta bort ditt sparade profil-ID nu?')))return
 try{
  customSettings=await api('forget-id')
  $('cfgMyID').value='';applyCustom();await showPrivacy()
  $('privResult').textContent=tr('Profile ID cleared.','Profil-ID borttaget.')
 }catch{$('privResult').textContent=tr('Unable to clear ID.','Kunde inte radera ID.')}
}
$('privBack').onclick=()=>$('privConfirm').hidden=true
$('privStart').onclick=()=>{
 $('privConfirm').hidden=false;$('privWord').value='';$('privErase').disabled=true;$('privWord').focus()
}
$('privWord').oninput=()=>$('privErase').disabled=$('privWord').value!=='DELETE'
$('privErase').onclick=async()=>{
 if($('privWord').value!=='DELETE')return
 $('privErase').disabled=true
 try{
  const u=await api('erase-data','DELETE')
  if(u.Failed||u.Skipped)alert(tr('Some files remain. Unknown files were kept. Check the storage folder.','Vissa filer finns kvar. Okända filer lämnades orörda. Kontrollera lagringsmappen.')+' '+(u.Failed+u.Skipped))
  location.replace('/')
 }catch{$('privResult').textContent=tr('Reset failed. Reload and verify saved data.','Rensningen misslyckades. Ladda om och kontrollera sparade data.')}
}

function gameCue96(text){
 const t=text.toLowerCase().replace(/[^\p{L}\d']+/gu,' ').trim()
 if(/\b(?:kill him|kill them|shoot him|shoot them|döda honom|döda dem|skjut honom|skjut dem)\b/.test(t)&&/\b(?:short|long|banana|mid|ramp|site|stairs|connector|jungle|palace|window|tunnel|tunnels|ct|spawn|kort|lång|mitten|trappan)\b/.test(t))return 'callout'
 if(/\b(?:fuck|shit|damn|fan|helvete)\b/.test(t)&&/\b(?:i missed|i whiffed|my bad|my fault|jag missade|mitt fel)\b/.test(t))return 'self'
 return ''
}
// One local worker per active match. Keep model outputs separate from evidence.
const context96=(()=>{
 const fields=new WeakMap(),cache=new Map()
 const names=[tr('Toxicity','Toxicitet'),tr('Severe toxicity','Grov toxicitet'),tr('Obscenity','Grovt språk'),tr('Threat','Hot'),tr('Insult','Förolämpning'),tr('Identity attack','Identitetsangrepp'),tr('Sexual language','Sexuellt språk')]
 let mode=customSettings.ContextMode||'standard',match,worker,busy,timer,failed='',queued=false,total=0,count=0,load=0
 const stats=el('small','')
 stats.id='contextStats'
 $('cfgContext').parentElement.after(stats)
 function summary(){
  document.dispatchEvent(new Event('context-progress'))
  stats.textContent=mode==='standard'?'':(mode==='advanced'?'Base':'Small')+' · '+count+tr(' texts',' texter')+' · '+tr('Load ','Laddning ')+load+' ms · '+tr('Analysis ','Analys ')+total+' ms'+(worker?tr(' · Unloads after 2 min idle',' · Frigörs efter 2 min inaktivitet'):count?tr(' · Model unloaded',' · Modell frigjord'):'')
 }
 let idle,epoch=0,reused=false,lastProgress=0
 const waiting=new Map(),chatTexts=new Set()
 let jobs=[],cursor=0
 function release(){
  clearTimeout(timer);clearTimeout(idle)
  worker?.terminate();worker=null;busy=null
 }
 function stop(force=false){
  if(force||busy)release()
  epoch++;queued=false;match=null;waiting.clear();chatTexts.clear();jobs=[];cursor=0
  cache.clear();failed='';total=count=load=0;reused=false;summary()
 }
 window.addEventListener('pagehide',()=>{release()})
 window.addEventListener('pageshow',e=>{if(e.persisted)update()})
 function paint(node,result){
  node.hidden=mode==='standard'
  if(node.hidden)return
  node.replaceChildren()
  if(!result||result.error){
   node.textContent=!result?tr('AI · Checking…','AI · Kontrollerar…'):result.error==='missing'?tr('AI · Download the selected model in Voice & AI.','AI · Hämta vald modell under Röst och AI.'):result.error==='checksum'?tr('AI · Model checksum failed.','AI · Fel kontrollsumma för modellen.'):tr('AI unavailable · Standard results kept','AI otillgänglig · Standardresultat kvar')
   return
  }
  const {scores,ms,cut}=result
  const best=scores.indexOf(Math.max(...scores))
  const cue=gameCue96(fields.get(node).text)
  const label=cue==='callout'?tr('Possible callout','Möjligt taktiskt anrop'):cue==='self'?tr('Possible frustration','Möjlig frustration'):scores[best]<.25?tr('Low signal','Svag signal'):scores[best]<.5?tr('Uncertain','Osäkert'):tr('Possible ','Möjligt utslag · ')+names[best].toLowerCase()
  const details=el('details','')
  details.append(el('summary','AI · '+label+(cue?tr(' · check context',' · granska sammanhanget'):' · '+Math.round(scores[best]*100)+'%')+(cut?tr(' · shortened',' · förkortad'):'')))
  if(cue)details.append(el('small',tr('Game phrase clue only. Model scores below are unchanged.','Ledtråd från speluttryck. Modellpoängen nedan är oförändrade.')))
  details.append(el('small',(mode==='advanced'?'Base':'Small')+' · '+ms+' ms · '+tr('Text only. Scores cannot determine intent.','Endast text. Poängen avgör inte avsikt.')))
  details.append(el('small',names.map((n,i)=>n+' '+Math.round(scores[i]*100)+'%').join(' · ')))
  node.append(details)
 }
 function display(node,result){
  const field=fields.get(node)
  if(field.result===result&&field.mode===mode)return
  paint(node,result);field.result=result;field.mode=mode
 }
 // Rebuild the index only on input or view changes. Completions use direct row references.
 function update(){
  if(queued)return
  queued=true
  const token=epoch
  queueMicrotask(()=>{
   if(token!==epoch)return
   queued=false
   if(match!==data){stop();match=data}
   waiting.clear();chatTexts.clear();jobs=[];cursor=0
   const enabled=data&&mode!=='standard'&&!failed
   const unique=new Set()
   function enqueue(t){
    if(t&&t!==busy&&!cache.has(t)&&!unique.has(t)){unique.add(t);jobs.push(t)}
   }
   for(const node of document.querySelectorAll('.context96')){
    const field=fields.get(node)
    if(!field)continue
    const t=field.text,result=cache.get(t)||failed||undefined
    display(node,result)
    if(!enabled||result)continue
    if(!waiting.has(t))waiting.set(t,[])
    waiting.get(t).push(node);enqueue(t)
   }
   if(enabled){
    const hidden=localOptions.Custom.Hidden||{}
    if(!hidden.chat)for(const x of data.Chat||[]){
     const t=x.Text.trim();chatTexts.add(t);enqueue(t)
    }
    if(!hidden.speech)for(const h of speechUI.matchSummary().hits)enqueue(h.aiText.trim())
    pump()
   }
   summary()
  })
 }
 function pump(){
  if(busy||cursor>=jobs.length||!data||match!==data||failed)return
  clearTimeout(idle)
  try{
   if(!count)reused=!!worker
   if(!worker){
    const w=worker=new Worker(new URL('ai96/worker.mjs',document.baseURI),{type:'module'})
    w.onerror=()=>{if(w===worker)fail('runtime')}
    w.onmessage=({data:r})=>{
     if(w!==worker||!busy||match!==data)return
     if(r.error){fail(r.error);return}
     clearTimeout(timer)
     const t=busy
     busy=null;cache.set(t,r);total+=r.ms;load+=r.load;count++
     for(const node of waiting.get(t)||[])if(node.isConnected)display(node,r)
     waiting.delete(t)
     review97.schedule(chatTexts.has(t)&&onlyAI97(t,r))
     if(cursor<jobs.length)pump()
     else{
      jobs=[];cursor=0
      idle=setTimeout(()=>{
       if(worker!==w||busy)return
       release();summary();if(match)review97.schedule()
      },120000)
     }
     const now=performance.now()
     if(!busy||now-lastProgress>=200){lastProgress=now;summary()}
    }
   }
   busy=jobs[cursor++]
   timer=setTimeout(()=>fail('timeout'),120000)
   worker.postMessage({mode,text:busy})
  }catch{fail('runtime')}
 }
 function fail(error){
  release();failed={error};review97.schedule();update()
 }
 summary()
 return {stop,
  add(parent,value){
   const text=value.trim()
   if(!text)return
   const node=el('div','')
   node.className='context96';node.hidden=true
   fields.set(node,{text});parent.append(node)
   if(mode!=='standard')update()
  },
  request(){if(mode!=='standard')update()},
  result(text){return mode!=='standard'&&data===match?cache.get(text.trim()):null},
  status(){return {error:failed?.error,busy:!!busy,count,total,load,mode,reused,resident:!!worker}},
  reset(force=false){
   if(!force&&!failed&&mode===(customSettings.ContextMode||'standard'))return
   mode=customSettings.ContextMode||'standard'
   stop(true);review97.schedule(true);update()
  }
 }
})()


// Both views use the same persistent text mode. Speech presets stay independent.
const voiceModels962=(()=>{
 const choose=$('vsContext'),whisper=$('vsModel'),config=$('cfgContext'),status=$('vsAIState'),manage=$('vsManageModels')
 const ids={balanced:'toxicity-small',advanced:'toxicity-base'}
 const names={balanced:'Toxicity Small',advanced:'Toxicity Base'}
 let files={},warning='',saving=false
 const active=()=>customSettings.ContextMode||'standard'
 function badge(state){
  return !state?'':state==='found'?tr('Found','Hittad'):state==='missing'?tr('Missing','Saknas'):tr('Check files','Kontrollera filer')
 }
 function draw(){
  const mode=active(),id=ids[mode],state=files[id],name=names[mode]
  const speech=whisper.selectedOptions[0]
  const base=speech.dataset.name||speech.text
  const info=context96.status()
  const describe=(title,file)=>title+(file&&file!=='found'?' ('+badge(file)+')':'')
  const pieces=[describe(base,files[whisper.value])+(name?' + '+describe(name,state):'')]
  if(!id)pieces.push(tr('AI context off','AI-kontext av'))
  else if(state&&state!=='found')pieces.push(tr('Standard results kept','Standardresultat kvar'))
  else if(info.error)pieces.push(info.error==='checksum'?tr('AI off · SHA-256 mismatch','AI av · fel SHA-256'):tr('AI unavailable · Standard results kept','AI otillgänglig · Standardresultat kvar'))
  else if(info.busy)pieces.push(tr('Checking text locally…','Analyserar text lokalt…'))
  else if(info.count)pieces.push(info.count+tr(' texts checked',' texter analyserade'))
  else pieces.push(tr('AI enabled for voice matches and chat','AI på för röstträffar och chatt'))
  if(warning)pieces.push(warning)
  const text=pieces.join(' · ')
  if(status.textContent!==text)status.textContent=text
  const missing=files[whisper.value]&&files[whisper.value]!=='found'
  $('vsSmall').hidden=!missing
  if(missing)$('vsSmall').textContent=tr('Manage models to check ','Hantera modeller för att kontrollera ')+'speech/ggml-'+whisper.value+'.bin'
 }
 function sync(){
  if(!saving)choose.value=active()
  draw()
 }
 function inventory(items){
  const before=files[ids[active()]]
  files=Object.fromEntries(items.map(a=>[a.ID,a.State]))
  for(const select of [whisper,choose,config]){
   for(const option of select.options){
    const value=option.value,id=select===whisper?value:ids[value]
    if(!id){option.text=tr('Standard · Off','Standard · Av');continue}
    const label=option.dataset.name||=(select===whisper?option.text:(value==='advanced'?'AI Advanced':'AI Balanced')+' · '+names[value])
    option.dataset.state=files[id]||''
    option.text=label+' · '+badge(files[id])
   }
  }
  if(before&&before!==files[ids[active()]])context96.reset(true)
  sync()
 }
 choose.onchange=async()=>{
  const value=choose.value
  saving=choose.disabled=manage.disabled=true
  warning=''
  try{
   const saved=await api('context-mode?mode='+encodeURIComponent(value))
   localOptions.Custom.ContextMode=customSettings.ContextMode=saved
   config.value=saved
   context96.reset()
  }catch{warning=tr('Could not save AI mode. Previous mode kept.','Kunde inte spara AI-läget. Föregående val finns kvar.')}
  finally{saving=choose.disabled=manage.disabled=false;sync()}
 }
 manage.onclick=()=>{
  $('settingsButton').click()
  if(configDialog.open){tabConfig(2);$('cfgContext').focus()}
 }
 for(const id of ['vsPreset','vsModel','vsSettings'])$(id).addEventListener('change',draw)
 $('vsDetails').addEventListener('toggle',()=>{if($('vsDetails').open)models95.refresh()})
 document.addEventListener('context-progress',draw)
 sync()
 models95.refresh()
 return {sync,inventory,draw}
})()
