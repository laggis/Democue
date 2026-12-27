// Device settings are saved separately from per-player levels and replay controls.
const localOptions=window.deviceOptions
const stdKeys={play:'Space',back:'ArrowLeft',forward:'ArrowRight',voice:'KeyV',event:'KeyN',start:'KeyI',end:'KeyO',full:'KeyF'}
const keyLabels={play:tr('Play / pause','Spela / pausa'),back:tr('Back 5 seconds','Bakåt 5 sekunder'),forward:tr('Forward 5 seconds','Framåt 5 sekunder'),voice:tr('Next voice','Nästa röst'),event:tr('Next event','Nästa händelse'),start:tr('Set clip start','Sätt klippstart'),end:tr('Set clip end','Sätt klippslut'),full:tr('Fullscreen','Helskärm')}
const visibleNames={speech:tr('Voice transcript','Röstutskrift'),highlights:tr('Highlights','Höjdpunkter'),analytics:tr('Match Analytics','Matchanalys'),three:'3D Replay',native:'CS2 Replay',clip:'Clip Creator',chat:tr('Match chat','Matchchatt'),report:tr('Player report','Spelarrapport')}
const configDialog=el('dialog','')
configDialog.id='configDialog'
configDialog.setAttribute('aria-labelledby','configHeading')
document.body.append(configDialog)
const tabs=[tr('General','Allmänt'),tr('Library','Bibliotek'),tr('Appearance','Utseende'),tr('Shortcuts','Kortkommandon'),tr('Video export','Videoexport'),tr('Features','Funktioner'),tr('Privacy Center','Integritet'),tr('Feedback','Feedback')]
configDialog.innerHTML=`<div class=cfgTop><h2 id=configHeading>${tr('Settings','Inställningar')}</h2><button id=cfgClose aria-label="${tr('Close','Stäng')}">×</button></div>
<div id=cfgTabs></div><div class=cfgContent>
<section><h3>${tr('Demo folders','Demomappar')}</h3>
<p>${tr('Add local folders to scan. Subfolders are skipped. Removing a folder keeps your files and imported matches.','Lägg till lokala mappar att söka i. Undermappar hoppas över. Filer och importerade matcher finns kvar om du tar bort en mapp.')}</p>
<div class=folderActions><button id=addDir>+ ${tr('Add folder','Lägg till mapp')}</button><button id=cfgDefault>${tr('Use Downloads','Använd Hämtade filer')}</button></div>
<div id=folderList></div>
<hr><h3>${tr('My profile','Min profil')}</h3>
<p>${tr('Your SteamID64 for local statistics. Leave blank to disable.','Ditt SteamID64 för lokal statistik. Lämna tomt för att stänga av.')}</p>
<input id=cfgMyID autocomplete=off aria-label="SteamID64" inputmode=numeric maxlength=17 placeholder="SteamID64">
<hr><h3>${tr('Automatic cleanup' ,'Automatisk rensning')}</h3>
<p>${tr('At startup, remove saved analyses and audio older than the selected import age. Favorites, matches with saved cameras, notes, bookmarks, tags or collections and original demos are kept.','Vid programstart raderas analyser och ljud som importerats för mer än valt antal dagar sedan. Favoriter, matcher med sparade kameravyer, anteckningar, bokmärken, taggar eller samlingar och originaldemon sparas.')}</p>
<div class=cfgLine><select id=cfgDays aria-label="${tr('Retention','Lagringstid')}"><option value=0>${tr('Off','Avstängd')}</option>${[7,14,30,60,90,180,365].map(d=>'<option value='+d+'>'+d+tr(' days',' dagar')+'</option>').join('')}<option value=custom>${tr('Custom days','Eget antal dagar')}</option></select><input id=cfgExact type=number min=1 max=3650 step=1 hidden placeholder="1–3650" aria-label="${tr('Days','Dagar')}"><small id=cfgEstimate aria-live=polite></small></div></section>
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
<hr>
<h3>${tr('Remove local data','Radera lokala data')}</h3>
<p>${tr('Clear your profile ID to turn off personal stats. Imported matches keep their player data.','Ta bort ditt profil-ID för att stänga av personlig statistik. Importerade matcher behåller sina spelaruppgifter.')}</p>
<div class=localLine><button id=privForget>${tr('Clear profile ID','Ta bort profil-ID')}</button><button id=privStart class=danger>${tr('Erase all app data…','Radera alla appdata…')}</button></div>
<div id=privConfirm hidden>
<p>${tr('This permanently deletes all saved analyses, including saved reports, favorites, audio, notes, bookmarks and settings. Original demos and exported files stay in place. Close other tabs. Type DELETE to reset DemoCue.','Alla sparade rapporter och analyser inklusive favoriter, ljud, anteckningar, bokmärken och inställningar raderas permanent. Originaldemos och exporterade filer finns kvar. Stäng andra flikar. Skriv DELETE för att nollställa DemoCue.')}</p>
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
 copy('DemoCue 0.51.4 · '+$('fbKind').value+'\n'+body,'fbStatus')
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
option35(general35,'cfgPage',tr('Default match page','Startsida för matcher'),tr('Used when opening a demo from the library.','Används när du öppnar en demo i biblioteket.'),[['overview',tr('Overview','Översikt')],['resume',tr('Resume last page','Återgå till senaste vy')],['review',tr('Review & Report','Granska & rapportera')],['analytics',tr('Match Analytics','Matchanalys')],['replay','Replay']])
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
look35.append(el('h3',tabs[2]),el('p',tr('Preview changes now. Cancel restores your saved appearance.','Ändringar förhandsvisas direkt. Avbryt återställer ditt sparade utseende.')),paletteBox)
option35(look35,'cfgGrid',tr('Background grid','Rutnät i bakgrunden'),tr('Show subtle lines behind the panels.','Visa diskreta linjer bakom panelerna.'))
option35(look35,'cfgCompact',tr('Compact mode','Kompakt läge'),tr('Use tighter spacing in the library and match views.','Mindre mellanrum i biblioteket och matchvyerna.'))
option35(look35,'cfgMotion',tr('Reduce animations','Minska animeringar'),tr('Minimize interface movement. Replay speed stays the same.','Minska rörelser i gränssnittet. Reprishastigheten ändras inte.'))
const resetLook=el('button',tr('Restore appearance defaults','Återställ utseende'));resetLook.id='cfgLookReset';look35.append(resetLook)
function appearance(p){
 const html=document.documentElement
 html.style.setProperty('--accent',palette35[p.Accent]?.[0]||palette35.turquoise[0])
 html.classList.toggle('noGrid',!!p.NoGrid)
 html.classList.toggle('compactUI',!!p.Compact)
 html.classList.toggle('lowMotion',!!p.ReduceMotion)
}
function readLook(){
 return {Accent:paletteBox.querySelector(':checked')?.value||'turquoise',NoGrid:!$('cfgGrid').checked,Compact:$('cfgCompact').checked,ReduceMotion:$('cfgMotion').checked}
}
function setLook(p){
 for(const input of paletteBox.querySelectorAll('input'))input.checked=input.value===(p.Accent||'turquoise')
 $('cfgGrid').checked=!p.NoGrid;$('cfgCompact').checked=!!p.Compact;$('cfgMotion').checked=!!p.ReduceMotion
}
look35.onchange=()=>appearance(readLook())
resetLook.onclick=()=>{setLook({});appearance(readLook())}
configDialog.addEventListener('close',()=>appearance(customSettings))
function tabConfig(i){
 content35.scrollTop=0
 if(i===6)showPrivacy()
 endCapture()
 configDialog.querySelectorAll('section').forEach((section,k)=>section.hidden=i!==k)
 Array.from($('cfgTabs').children).forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)))
}
tabs.forEach((s,i)=>{const b=el('button',s);b.onclick=()=>tabConfig(i);$('cfgTabs').append(b)})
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
 tabConfig(0);configDialog.showModal();exportExample();estimate()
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
  tabConfig(1);$('cfgExact').focus();$('cfgError').textContent=tr('Enter 1–3650 whole days.','Ange 1–3650 hela dagar.');return
 }
 const lang=$('cfgLanguage').value,changeLanguage=lang!==document.documentElement.lang
 if(changeLanguage&&!discard())return
 const paths=folderInputs().map(f=>f.value.trim()).filter(Boolean)
 if(!paths.length){tabConfig(1);folderInputs()[0].focus();$('cfgError').textContent=tr('Choose at least one folder.','Välj minst en mapp.');return}
 const p={...readLook(),StartPage:$('cfgPage').value,ForgetPlayer:!$('cfgPlayer').checked,ForgetFilters:!$('cfgFilters').checked,HideRecent:!$('cfgRecent').checked,PageSize:+$('cfgPageSize').value,ManualScan:!$('cfgAuto').checked,ScanSeconds:+$('cfgInterval').value,MyID,Folder:paths[0],ExtraFolders:paths.slice(1),Days:+retention(),Keys:editKeys,Hidden:{},Resolution:$('cfgSize').value,FPS:$('cfgFPS').value,Format:$('cfgFormat').value}
 for(const k of Object.keys(visibleNames))p.Hidden[k]=!$('cfg_'+k).checked
 const reset=['Resolution','FPS','Format'].some(k=>p[k]!==customSettings[k])
 $('cfgSave').disabled=true
 try{
  customSettings=await api('custom',JSON.stringify(p))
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
 if(dialog.open||busy||nativeActive||!selected||$('work').hidden||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.target.matches('input,textarea,select,a,[contenteditable]')||(e.code==='Space'&&e.target.matches('button')))return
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
