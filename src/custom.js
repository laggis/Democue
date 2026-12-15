// Device settings are saved separately from per-player levels and replay controls.
const localOptions=window.deviceOptions
const stdKeys={play:'Space',back:'ArrowLeft',forward:'ArrowRight',voice:'KeyV',event:'KeyN',start:'KeyI',end:'KeyO',full:'KeyF'}
const keyLabels={play:tr('Play / pause','Spela / pausa'),back:tr('Back 5 seconds','Bakåt 5 sekunder'),forward:tr('Forward 5 seconds','Framåt 5 sekunder'),voice:tr('Next voice','Nästa röst'),event:tr('Next event','Nästa händelse'),start:tr('Set clip start','Sätt klippstart'),end:tr('Set clip end','Sätt klippslut'),full:tr('Fullscreen','Helskärm')}
const visibleNames={speech:tr('Voice transcript','Röstutskrift'),highlights:tr('Highlights','Höjdpunkter'),analytics:tr('Match Analytics','Matchanalys'),three:'3D Replay',native:'CS2 Replay',clip:'Clip Creator',chat:tr('Match chat','Matchchatt'),report:tr('Player report','Spelarrapport')}
const configDialog=el('dialog','')
configDialog.id='configDialog'
configDialog.setAttribute('aria-labelledby','configHeading')
document.body.append(configDialog)
const tabs=[tr('Library','Bibliotek'),tr('Shortcuts','Kortkommandon'),tr('Video export','Videoexport'),tr('Features','Funktioner'),tr('Privacy Center','Integritet')]
configDialog.innerHTML=`<div class=cfgTop><h2 id=configHeading>${tr('Settings','Inställningar')}</h2><button id=cfgClose aria-label="${tr('Close','Stäng')}">×</button></div>
<div id=cfgTabs></div><div class=cfgContent>
<section><h3>${tr('Demo folder','Demomapp')}</h3>
<p>${tr('Scan this folder every 15 seconds. Only demos you select are imported.','Sök i den här mappen var 15:e sekund. Bara demos du väljer importeras.')}</p>
<div class=cfgLine><input id=cfgPath type=text spellcheck=false aria-label="${tr('Folder path','Sökväg')}"><button id=cfgPick>${tr('Browse…','Bläddra…')}</button></div>
<button id=cfgDefault>${tr('Use Downloads','Använd Hämtade filer')}</button>
<hr><h3>${tr('My profile','Min profil')}</h3>
<p>${tr('Your SteamID64 for local statistics. Leave blank to disable.','Ditt SteamID64 för lokal statistik. Lämna tomt för att stänga av.')}</p>
<input id=cfgMyID autocomplete=off aria-label="SteamID64" inputmode=numeric maxlength=17 placeholder="SteamID64">
<hr><h3>${tr('Automatic cleanup' ,'Automatisk rensning')}</h3>
<p>${tr('At startup, remove saved analyses and audio older than the selected import age. Favorites, matches with notes or bookmarks and original demos are kept.','Vid programstart raderas analyser och ljud som importerats för mer än valt antal dagar sedan. Favoriter, matcher med anteckningar eller bokmärken och originaldemon sparas.')}</p>
<div class=cfgLine><select id=cfgDays aria-label="${tr('Retention','Lagringstid')}"><option value=0>${tr('Off','Avstängd')}</option>${[7,14,30,60,90,180,365].map(d=>'<option value='+d+'>'+d+tr(' days',' dagar')+'</option>').join('')}</select><small id=cfgEstimate aria-live=polite></small></div></section>
<section hidden><h3>${tr('Keyboard shortcuts','Kortkommandon')}</h3><p>${tr('Click a key, then press a letter, digit, arrow or Space. Delete clears it. Playback keys control replay when expanded and voice audio otherwise.','Klicka på en tangent och tryck en bokstav, siffra, pil eller mellanslag. Delete rensar valet. Uppspelningsknapparna styr öppen replay, annars röstspåret.')}</p>
<div id=cfgKeys></div><button id=cfgResetKeys>${tr('Restore shortcuts','Återställ kortkommandon')}</button></section>
<section hidden><h3>Clip Creator</h3><p>${tr('Defaults for each match. You can still change them before export.','Standardval för varje match. Du kan ändra dem före export.')}</p>
<div id=cfgVideo></div><div id=cfgExample><div><b id=cfgPixels></b><small id=cfgRate></small></div></div></section>
<section hidden><h3>${tr('Visible features','Synliga funktioner')}</h3><p>${tr('Hiding a feature keeps your data and settings.','Dina data och inställningar finns kvar när du döljer en funktion.')}</p><div id=cfgFeatures></div></section>
<section id=privPanel hidden>
<h3>${tr('Local storage','Lokal lagring')}</h3>
<p>${tr('Analysis runs on this computer. No telemetry or automatic uploads. Opening a matchroom takes you to FACEIT in your browser.','Analysen körs på datorn. Ingen telemetri eller automatisk uppladdning. När du öppnar ett matchrum går webbläsaren till FACEIT.')}</p>
<div id=privUsage aria-live=polite></div>
<p>${tr('Analyses include player names, Steam IDs, chat, replay data, notes and bookmarks. Saved reports stay separate when you remove a demo. Settings include your optional SteamID64 and folder path.','Analyser inkluderar spelarnamn, Steam-ID:n, chatt, repriser, anteckningar och bokmärken. Sparade rapporter finns kvar när du tar bort en demo. Inställningar omfattar ditt valfria SteamID64 och mappsökvägen.')}</p>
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
</div><div id=cfgFooter><small role=status id=cfgError></small><button id=cfgCancel>${tr('Cancel','Avbryt')}</button><button class=primary id=cfgSave>${tr('Save settings','Spara inställningar')}</button></div>`
let customSettings=localOptions.Custom,editKeys={},listening=null
function tabConfig(i){
 if(i===4)showPrivacy()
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
$('cfgPath').placeholder=localOptions.DefaultFolder
$('cfgPick').hidden=!localOptions.Picker
$('cfgPick').onclick=async()=>{
 $('cfgPick').disabled=true
 try{const dir=await api('pick-folder');if(dir&&configDialog.open)$('cfgPath').value=dir}
 catch{$('cfgError').textContent=tr('Enter a folder path manually.','Skriv in sökvägen manuellt.')}
 finally{$('cfgPick').disabled=false}
}
$('cfgDefault').onclick=()=>{$('cfgPath').value=''}
async function estimate(){
 const d=$('cfgDays').value,box=$('cfgEstimate')
 box.textContent=''
 if(d==='0')return
 try{
  const c=await api('cleanup-preview?days='+d)
  if(d===$('cfgDays').value)box.textContent=tr('Eligible now','Kan rensas nu')+' · '+c.Count+tr(' matches',' matcher')+' · '+mb(c.Bytes)
 }catch{box.textContent=tr('Estimate unavailable','Kunde inte beräkna storleken')}
}
$('cfgDays').onchange=estimate
$('settingsButton').onclick=()=>{
 if(busy||encoding)return
 halt();audio.pause();stopFlight()
 const p=customSettings
 editKeys={...stdKeys,...p.Keys};showKeys()
 $('cfgMyID').value=p.MyID||''; $('cfgError').textContent='';$('cfgPath').value=p.Folder||'';$('cfgDays').value=p.Days||0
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
 speechUI.scanSettings()
 localOptions.Custom=customSettings;finder.sync()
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
 $('info').textContent=tr('Long pauses are removed in the voice track and WAV clips.','Talspåret och WAV-klipp saknar längre pauser.')+' '+tr('Shortcuts are available in Settings.','Kortkommandon finns i Inställningar.')
 $('scan').textContent=(customSettings.Folder?customSettings.Folder+' · ':'')+tr('Auto-detect every 15 s','Automatisk sökning var 15:e sekund')
}
$('cfgSave').onclick=async()=>{
 endCapture()
 const MyID=$('cfgMyID').value.trim()
 if(MyID&&!/^[0-9]{17}$/.test(MyID)){tabConfig(0);$('cfgMyID').focus();$('cfgError').textContent=tr('Enter a 17-digit SteamID64.','Ange ett SteamID64 med 17 siffror.');return}
 const p={MyID,Folder:$('cfgPath').value.trim(),Days:+$('cfgDays').value,Keys:editKeys,Hidden:{},Resolution:$('cfgSize').value,FPS:$('cfgFPS').value,Format:$('cfgFormat').value}
 for(const k of Object.keys(visibleNames))p.Hidden[k]=!$('cfg_'+k).checked
 const reset=['Resolution','FPS','Format'].some(k=>p[k]!==customSettings[k])
 $('cfgSave').disabled=true
 try{
  customSettings=await api('custom',JSON.stringify(p))
  if(reset)exportDefaults()
  applyCustom();configDialog.close();refresh().catch(problem)
 }catch(e){
  if(e.message.trim()==='folder'){tabConfig(0);$('cfgPath').focus();$('cfgError').textContent=tr('Enter an existing local folder.','Ange en befintlig lokal mapp.')}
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

async function showPrivacy(){
 $('privConfirm').hidden=true
 $('privResult').textContent=''
 $('privForget').disabled=!customSettings.MyID
 const usage=$('privUsage')
 usage.textContent=tr('Measuring storage…','Beräknar lagring…')
 try{
  const u=await api('privacy')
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
