// Interpret links locally. Do not fetch a page, load a player or retain URL parameters.
function evidenceID(raw){
 const s=raw.trim()
 if(!s||/[\s\\]/.test(s))return ''
 try{
  const u=new URL(/^https?:\/\//i.test(s)?s:'https://'+s)
  if(u.username||u.password||u.port)return ''
  const host=u.hostname.replace(/^www\./,'')
  const path=u.pathname.replace(/\/$/,'')
  let id=''
  if(host==='youtu.be')id=path.slice(1)
  else if(['youtube.com','m.youtube.com'].includes(host)){
   if(path==='/watch'&&u.searchParams.getAll('v').length===1)id=u.searchParams.get('v')
   else id=path.match(/^\/(?:shorts|embed|live)\/([^/]+)$/)?.[1]||''
  }
  return /^[\w-]{11}$/.test(id)?id:''
 }catch{return ''}
}
function evidenceTime(s){
 const m=s.trim().match(/^(?:(\d{1,3}):)?(\d{1,3})[:.]([0-5]\d)$/)
 if(!m||(m[1]!=null&&(+m[2]>59||m[2].length!==2||s.includes('.'))))return null
 return Number(m[1]||0)*3600+Number(m[2])*60+Number(m[3])
}
function evidenceStamp(seconds){
 const t=Math.floor(seconds),two=n=>String(n).padStart(2,'0')
 return (t>=3600?two(Math.floor(t/3600))+':':'')+two(Math.floor(t/60)%60)+':'+two(t%60)
}
function evidenceOffset(parts,tick,rate){
 const p=parts.find(s=>s.a<=tick&&tick<s.b)
 if(!p)return null
 return Math.floor(p.at+(tick-p.a)/(rate*p.speed)+1e-8)
}
function evidenceLink(id,sec,lead){
 return 'https://youtu.be/'+id+'?t='+Math.max(0,sec-lead)
}
function evidenceLine(r){
 const clean=x=>String(x).replace(/[\r\n\u202a-\u202e\u2066-\u2069]/g,' ').trim()
 const source=({voice:'Voice (approx.)',chat:'Chat',replay:'Replay',external:'Video'})[r.type]
 const note=clean(r.note||'')
 return (r.sec!=null?evidenceStamp(r.sec)+' · ':'')+source+(r.round>0?' · round '+r.round:'')+(r.tick!=null?(r.round>0?', tick ':' · tick ')+r.tick:'')+(r.type==='chat'?' · '+clean(r.name)+': “'+clean(r.text)+'”':'')+(note?' — '+note:'')
}
// Report state lives only in the open match tab. All time ranges use demo ticks.
function reportRanges(rows,rate,origin,end,pad){
 const ranges=[]
 for(const item of rows.slice().sort((a,b)=>a.tick-b.tick)){
  if(item.tick<origin||item.tick>=end)return null
  const a=Math.max(origin,item.tick-pad*rate),b=Math.min(end,Math.max(item.tick,item.voiceEnd||0)+(pad+(item.type==='chat'?4:0))*rate)
  const last=ranges.at(-1)
  if(last&&a<=last[1])last[1]=Math.max(last[1],b)
  else ranges.push([a,b])
 }
 if(!ranges.length||ranges.length>6||ranges.reduce((a,[x,y])=>a+y-x,0)>180*rate)return null
 return ranges
}
function reportText(name,map,category,context,rows){
 const line=x=>String(x).replace(/[\r\n\u202a-\u202e\u2066-\u2069]/g,' ').trim()
 const parts=['Please review '+line(name)+' on '+line(map)+(category?' for possible '+category:'')+'.']
 if(context.trim())parts.push(context.trim())
 for(const r of rows)parts.push(evidenceLine(r))
 return parts.join('\n')
}
// Plan a batch without mutating drafts. One voice incident per tick.
function evidenceBatch(existing,lines,hz){
 const ticks=new Set(existing.filter(r=>r.type==='voice').map(r=>r.tick))
 const added=[]
 for(const row of lines){
  if(ticks.has(row.tick))continue
  const text=(row.review??row.caption??row.text).trim()
  if(!text||text.length>120||row.multiple)return null
  ticks.add(row.tick)
  added.push({type:'voice',offset:row.offset,tick:row.tick,round:row.round,
   voiceEnd:row.tick+Math.ceil((row.finish-row.offset)*hz),
   note:'Transcript (approx.): “'+text+'”',
   reviewed:{offset:row.offset,finish:row.finish,text}})
 }
 return {added,rows:[...existing,...added].sort((a,b)=>a.tick-b.tick),duplicates:lines.length-added.length}
}
function evidenceDraft(name,map,d,rows){
 const id=d.withLinks&&evidenceID(d.video)
 const header=reportText(name,map,d.reason,d.context,[])
 return [header,...rows.map(r=>{
  let text=evidenceLine(r)
  if(d.compact){
   const parts=[r.sec==null?'':evidenceStamp(r.sec),r.round?'R'+r.round:'',r.tick!=null?'T'+r.tick:'',r.type==='voice'?'Voice ≈':r.type==='chat'?'Chat':r.type==='external'?'Video':'Replay']
   text=parts.filter(Boolean).join(' ')
   if(r.type==='chat')text+=' “'+String(r.text).replace(/[\r\n\u202a-\u202e\u2066-\u2069]/g,' ')+'”'
   if(r.note?.trim())text+=' '+r.note.trim().replace(/^Transcript \(approx\.\): /,'')
  }
  if(id&&r.sec!=null)text+=' '+evidenceLink(id,r.sec,d.lead)
  return text
 })].join('\n')
}
function exportTiming(rows,parts,hz){
 const times=rows.map(r=>evidenceOffset(parts,r.tick,hz))
 return times.some(t=>t==null)?null:{key:JSON.stringify(rows),times,url:''}
}
function smartReport(name,map,groups,template,timing){
 const id=evidenceID(timing?.url||'')
 const rows=groups.flat().map(({row,quote},i)=>({
  type:'voice',round:row.round,tick:row.tick,note:'“'+quote+'”',sec:timing?.times[i]
 }))
 const rounds=[...new Set(rows.map(r=>r.round).filter(n=>n>0))]
 const summary=groups.length+(groups.length===1?' incident':' incidents')+' · '+rows.length+(rows.length===1?' quote':' quotes')+(rounds.length?(rounds.length===1?' · Round ':' · Rounds ')+rounds.join(', '):'')
 const faceit=template==='faceit'
 const header=reportText(name,map,faceit?'verbal abuse':'',summary,[])
 const links=[]
 const lines=rows.map(row=>{
  const line=evidenceLine(row)
  if(!id||row.sec==null)return line
  const href=evidenceLink(id,row.sec,0)
  links.push({href,label:evidenceStamp(row.sec)+' · R'+row.round})
  return line+' '+href
 })
 return {text:[(faceit?'FACEIT | CS2 voice report\n':'')+header,...lines].join('\n'),links}
}
const reportUI=(()=>{
 const wrap=el('div','')
 wrap.id='reportUI'
 $('templates').before(wrap)
 wrap.innerHTML=`
 <div class="evLine"><strong id=evName></strong><a hidden id=evRoom rel="noopener noreferrer" target=_blank>${tr('Matchroom ↗','Matchrum ↗')}</a></div>
 <label>${tr('Reason for review','Vad ska granskas?')}<select id=evCategory></select></label>
 <textarea rows=2 maxlength=600 id=evContext autocomplete=off spellcheck=false aria-label="${tr('Context','Sammanhang')}" placeholder="${tr('What happened? Optional, in English.','Vad hände? Valfritt, på engelska.')}"></textarea>
 <div class="evLine"><b id=evCount></b><button id=evNow>${tr('+ Replay tick','+ Replaytick')}</button><button id=evVoice>${tr('+ Voice time','+ Rösttid')}</button></div>
 <div id=evList></div>
 <small id=evHelp></small>
 <div id=evTools>
 <div class="evLine"><select id=evPad aria-label="${tr('Context before and after','Tid före och efter')}"><option value=3>± 3 s</option><option value=5 selected>± 5 s</option><option value=10>± 10 s</option><option value=15>± 15 s</option></select>
 <button id=evPreview>${tr('Preview','Förhandsvisa')}</button><button id=evMake>${tr('Export MP4','Exportera MP4')}</button></div>
 <div class=evChoices>
 <label id=evSoundLabel><input type=checkbox id=evSound>${tr('Selected voice','Vald röst')}</label>
 <label hidden><input type=checkbox id=evSubs>${tr('Subtitles','Undertexter')}</label>
 <label hidden><input type=checkbox id=evReviewed>${tr('Reviewed subtitles only','Enbart granskade undertexter')}</label>
 <label id=evChatLabel><input type=checkbox id=evChat>${tr('Show quoted chat in video','Visa chattcitat i videon')}</label></div>
 <small id=evDuration></small></div>
 <div id=ytTools>
 <div class=evLine><b>${tr('Video evidence','Videobevis')}</b><button id=ytAdd>${tr('+ Manual time','+ Manuell tid')}</button></div>
 <div id=ytSource></div>
 <small id=ytHint></small>
 <div class=evLine><label>${tr('Start links early','Starta länkar tidigare')}<select id=ytLead><option value=0>0 s</option><option value=3>3 s</option><option value=5>5 s</option><option value=10>10 s</option></select></label>
 <button id=ytAll>${tr('Copy all evidence','Kopiera alla bevis')}</button></div>
 <div id=ytRows></div>
 <small id=ytMsg role=status></small>
 </div>
 <div class="evLine"><b>${tr('English draft','Engelskt utkast')}</b><button id=evBuild>${tr('Generate draft','Skapa utkast')}</button></div>
 <div class=evChoices>
 <label><input id=evCompact type=checkbox>${tr('Compact report','Kort rapport')}</label>
 <label><input id=evLinks type=checkbox>${tr('Include YouTube time links in draft','Ta med YouTube-tidslänkar i utkastet')}</label>
 </div><small id=evProgress></small>
 <small id=evState role=status></small>`
 const categories=[['','General review','Allmän granskning'],['abusive language','Abusive language','Kränkande språk'],['sexual harassment','Sexual harassment','Sexuella trakasserier'],['racist language','Racist language','Rasistiskt språk'],['harassment','Harassment','Trakasserier'],['promotion of cheats','Promotion of cheats','Marknadsföring av fusk'],['disruptive play','Disruptive play','Störande spel']]
 for(const [key,en,se] of categories)$('evCategory').add(new Option(tr(en,se),key))
 const current=()=>drafts[selected.ID]
 const message=s=>$('evState').textContent=s
 const jumpToReport=()=>{matchViews.open('review',false);wrap.scrollIntoView({block:'center'})}
 $('ytSource').append($('video'),$('link'))
 $('video').placeholder=tr('Paste YouTube link after uploading','Klistra in YouTube-länk efter uppladdning')
 $('video').maxLength=2048
 const allRows=d=>[...d.rows,...d.extra]
 function timed(d){
  return allRows(d).map(r=>({...r,sec:r.manual?evidenceTime(r.manual):r.auto??null})).sort((a,b)=>(a.sec??Infinity)-(b.sec??Infinity))
 }
 function invalidate(d){
  if(!d.exported)return
  if(d.video.trim()&&evidenceID(d.video))d.previousID=evidenceID(d.video)
  for(const r of d.rows)delete r.auto
  d.exported=null;d.invalidated=true
 }
 function stampUI(){
  const d=current()
  $('ytRows').replaceChildren()
  $('ytLead').value=d.lead
  for(const [i,r] of allRows(d).entries()){
   const row=el('div',''),field=el('input',''),note=el('input',''),jump=el('a',''),copyBtn=el('button',tr('Copy link','Kopiera länk'))
   row.className='ytRow'
   const name=el('small',r.type==='external'?tr('Manual','Manuell'):(r.round?'R'+r.round+' · ':'')+'Tick '+r.tick)
   field.type='text';field.autocomplete='off';field.maxLength=10;field.className='ytTime'
   field.placeholder=r.auto==null?'mm:ss':evidenceStamp(r.auto)
   field.value=r.manual||'';field.ariaLabel=tr('Video time ','Videotid ')+(i+1)
   field.title=tr('mm:ss or hh:mm:ss. Clear to use export time.','mm:ss eller hh:mm:ss. Töm för att använda exporttiden.')
   note.className='ytNote';note.value=r.note||'';note.maxLength=300;note.autocomplete='off';note.spellcheck=false
   note.placeholder=tr('What happened? In English','Vad hände? På engelska');note.ariaLabel=note.placeholder+' '+(i+1)
   jump.target='_blank';jump.rel='noopener noreferrer';jump.referrerPolicy='no-referrer'
   field.oninput=()=>{r.manual=field.value.trim();links();changed()}
   note.oninput=()=>{r.note=note.value;links();changed()}
   row.append(name,field,note,jump,copyBtn)
   if(r.type==='external'){
    const del=el('button','×');del.ariaLabel=tr('Remove manual time','Ta bort manuell tid')
    del.onclick=()=>{d.extra.splice(d.extra.indexOf(r),1);stampUI();changed()};row.append(del)
   }
   $('ytRows').append(row)
  }
  links()
 }
 function links(){
  const d=current(),id=evidenceID(d.video),rows=allRows(d),lead=d.lead
  $('ytAdd').disabled=d.extra.length>=30
  const hint=d.invalidated?tr('Markers or export settings changed. Export again for automatic times.','Markeringar eller exportval ändrades. Exportera igen för automatiska tider.'):d.exported?
   tr('Last report MP4','Senaste rapport-MP4')+' · '+d.exported.duration.toFixed(1)+' s. '+tr('Use the unedited upload. Typed times override automatic times.','Använd den oredigerade uppladdningen. Inskrivna tider ersätter automatiska tider.')+
   (d.rows.some(r=>r.type==='voice')&&!d.exported.hasAudio?tr(' No audio in this video.',' Videon saknar ljud.'):'')+
   (d.rows.some(r=>r.type==='chat')&&!d.exported.quotes?tr(' Chat overlay was off.',' Chattvisningen var avstängd.'):'')
   :tr('Export a report MP4 for automatic times or enter mm:ss for other videos.','Exportera en rapport-MP4 för automatiska tider eller ange mm:ss för andra videor.')
  $('ytHint').textContent=hint
  $('ytMsg').textContent=''
  let bad=false,count=0
  for(const [i,row] of Array.from($('ytRows').children).entries()){
   const r=rows[i],sec=r.manual?evidenceTime(r.manual):r.auto??null
   const field=row.querySelector('.ytTime'),jump=row.querySelector('a'),btn=row.querySelector('button')
   const invalid=!!r.manual&&sec==null
   field.setAttribute('aria-invalid',String(invalid))
   if(invalid)bad=true
   if(sec!=null)count++
   btn.disabled=jump.hidden=!id||sec==null
   jump.removeAttribute('href')
   if(!btn.disabled){
    const href=evidenceLink(id,sec,lead)
    jump.href=href;jump.textContent='▶ '+evidenceStamp(Math.max(0,sec-lead))+' ↗'
    btn.onclick=()=>copy(href,'ytMsg')
   }else btn.onclick=null
  }
  if(bad)$('ytMsg').textContent=tr('Enter mm:ss or hh:mm:ss. Seconds must be 00–59.','Ange mm:ss eller hh:mm:ss. Sekunder måste vara 00–59.')
  else if(d.video.trim()&&!id)$('ytMsg').textContent=tr('Use a YouTube video link for timestamp links.','Använd en YouTube-videolänk för tidslänkar.')
  $('ytAll').disabled=bad||!count||count!==rows.length||!id
  $('evProgress').textContent=rows.length?[rows.length+tr(' incidents',' händelser'),count+'/'+rows.length+tr(' timed',' tidsatta'),id?tr('YouTube link entered','YouTube-länk angiven'):tr('No YouTube link','Ingen YouTube-länk')].join(' · '):''
 }
 $('ytAll').onclick=()=>{
  const d=current(),id=evidenceID(d.video)
  const lines=timed(d).map(r=>evidenceLine(r)+'\n'+evidenceLink(id,r.sec,d.lead))
  copy(lines.join('\n\n'),'ytMsg')
 }
 $('ytAdd').onclick=()=>{
  const d=current()
  if(d.extra.length>=30)return
  d.extra.push({type:'external'});stampUI();$('ytRows').lastChild.querySelector('input').focus()
 }
 $('ytLead').onchange=()=>{current().lead=+$('ytLead').value;links();if(current().withLinks)changed()}
 $('video').oninput=()=>{update();links();if(current().withLinks)changed()}
 $('link').onclick=()=>{
  const v=current().video.trim(),id=evidenceID(v)
  copy(id?'https://youtu.be/'+id:v,'ytMsg')
 }
 function build(){
  const d=current()
  const marked=timed(d)
  if(marked.some(r=>r.sec==null&&(r.type==='external'||r.manual))){
   d.stale=true;message(tr('Complete or remove invalid times before generating the draft.','Fyll i eller ta bort ogiltiga tider innan du skapar utkastet.'));return
  }
  const text=evidenceDraft(selected.Name,mapName(data),d,marked)
  if(text.length>1000){d.stale=true;message(tr('Draft too long. Remove ','Utkastet är för långt. Ta bort ')+(text.length-1000)+tr(' characters. Current text kept.',' tecken. Nuvarande text är kvar.'));return}
  if(d.text&&d.text!==d.generated&&d.text!==text&&!confirm(tr('Replace your edited draft?','Ersätta ditt redigerade utkast?')))return
  d.stale=false;$('draft').value=d.generated=text;update()
  message(tr('Check the player, wording and times before copying.','Kontrollera spelaren, texten och tiderna innan du kopierar.'))
 }
 function changed(){
  const d=current()
  if(d.text===d.generated||(!d.text&&!d.generated)){
   if(!d.rows.length&&!d.extra.length&&!d.context.trim()&&!d.reason){d.stale=false;d.generated=$('draft').value='';update();message('')}
   else build()
  }else {d.stale=true;message(tr('Manual draft kept. Generate again to include changes.','Egen text sparad i fliken. Skapa om utkastet för att få med ändringar.'))}
 }
 function render(){
  const d=current(),rows=d.rows
  $('evCompact').checked=!!d.compact;$('evLinks').checked=!!d.withLinks
  const reviewed=rows.some(r=>r.reviewed)
  $('evReviewed').parentElement.hidden=!reviewed
  $('evReviewed').checked=reviewed&&!!d.reviewSubs
  if(reviewed){$('evSubs').parentElement.hidden=true;$('evSubs').checked=false}
  else $('evSubs').parentElement.hidden=!speechUI.rowsFor(selected).some(r=>!r.exclude&&!r.multiple)
  stampUI()
  $('evName').textContent=selected.Name
  $('evCategory').value=d.reason;$('evContext').value=d.context;$('evPad').value=d.pad
  $('evVoice').hidden=!selected.Marks?.length;$('evNow').hidden=!rec
  setDemoRoomLink($('evRoom'),data.File)
  $('evCount').textContent=tr('Incidents','Händelser')+' · '+rows.length
  const list=$('evList');list.replaceChildren()
  for(const [i,r] of rows.entries()){
   const row=el('div',''),name=r.type==='voice'?tr('Voice','Röst'):r.type==='chat'?tr('Chat','Chatt'):'Replay'
   const seekBtn=el('button',name+' · '+(r.round>0?'R'+r.round+' · ':'')+'Tick '+r.tick)
   seekBtn.disabled=r.type!=='voice'&&(!rec||r.tick<origin||r.tick>end)
   seekBtn.onclick=()=>{
    halt();audio.pause()
    if(r.type==='voice'){seek(r.offset,true);$('listen').scrollIntoView({block:'center'});return}
    leaveNative();matchViews.open('replay');layout();goTo(r.tick);panel.scrollIntoView({block:'start'})
   }
   const remove=el('button','×');remove.ariaLabel=tr('Remove incident ','Ta bort händelse ')+(i+1)
   remove.onclick=()=>{invalidate(d);rows.splice(i,1);if(!rows.some(x=>x.type==='chat'))d.showChat=false
    if(!rows.length)d.sound=null
    render();changed()}
   row.className='evLine';row.append(seekBtn,csButtons(r.tick,r.type==='chat'),remove);list.append(row)
   if(r.afk)list.append(el('small',r.note))
   if(r.reviewed)list.append(el('small',tr('Reviewed subtitle · ','Granskad undertext · ')+r.reviewed.text))
   if(r.type==='chat'){
    const channel=r.channel??data.Chat?.find(x=>x.Tick===r.tick&&x.Name===r.name&&x.Text===r.text)?.Channel
    list.append(el('small',chatChannelLabel(channel)+' · '+r.name+' · '+r.text))
    const note=el('small',chatPlaybackHint(channel))
    note.className='evChatPlayback';list.append(note)
   }
  }
  $('evHelp').textContent=rows.length?tr('Select a time to review it. Voice timing is approximate.','Välj en tid för att granska den. Rösttider är ungefärliga.'):tr('Add a voice time, replay tick or quote from match chat.','Lägg till en rösttid, replaytick eller ett citat från matchchatten.')
  $('evTools').hidden=!rows.length||!rec||!!window.deviceOptions.Custom.Hidden?.clip
  const canHear=!!selected.Marks?.length&&people.includes(selected)&&!!selected.vol
  const quotes=rows.some(r=>r.type==='chat')
  $('evSoundLabel').hidden=!canHear;$('evChatLabel').hidden=!quotes
  $('evSound').checked=canHear&&(d.sound??rows.some(r=>r.type==='voice'))
  $('evChat').checked=quotes&&!!d.showChat
  const cuts=rec&&reportRanges(rows,rate,origin,end,d.pad)
  $('evPreview').disabled=$('evMake').disabled=!cuts
  $('evDuration').textContent=cuts?cuts.length+tr(' clips · ',' klipp · ')+(cuts.reduce((n,[a,b])=>n+b-a,0)/rate).toFixed(1)+' s · '+($('evSound').checked?tr('Selected voice only','Endast vald röst'):tr('Silent','Utan ljud'))+tr('. Check the preview before sharing.','. Kontrollera förhandsvisningen innan du delar.'):tr('Select up to 6 ranges within the replay, 180 s total.','Välj högst 6 intervall inom replayen, totalt 180 s.')
 }
 function restore(){
  const d=current()
  if(!d.rows)Object.assign(d,{rows:[],extra:[],lead:0,reason:'',context:'',pad:5,generated:''})
  render();message(d.stale?tr('Draft may omit changes. Check before copying.','Ändringar kan saknas. Kontrollera innan du kopierar.'):d.text&&d.text!==d.generated?tr('Manually edited','Manuellt redigerat'):'')
 }
 function planBatch(lines,pad,reason,compact){
  const d=current(),batch=evidenceBatch(d.rows,lines,data.Replay?.Rate||64)
  if(!batch)return null
  const cuts=rec&&reportRanges(batch.rows,rate,origin,end,pad)
  const video=!!rec&&people.includes(selected)&&!!selected.vol&&!window.deviceOptions.Custom.Hidden?.clip
  const proposed={...d,reason,compact}
  const finalRows=[...batch.rows,...d.extra].map(r=>({...r,sec:r.manual?evidenceTime(r.manual):cuts&&r.tick!=null?Math.floor(cuts.reduce((n,[a,b])=>n+Math.max(0,Math.min(b,r.tick)-a),0)/rate):null}))
  return {...batch,video,cuts,chars:evidenceDraft(selected.Name,mapName(data),proposed,finalRows).length,
   duration:cuts?cuts.reduce((n,[a,b])=>n+(b-a)/rate,0):0}
 }
 function applyBatch(lines,options){
  const d=current(),b=planBatch(lines,options.pad,options.reason,options.compact)
  if(!b||!b.added.length||b.rows.length>30||b.chars>1000||(!options.textOnly&&(!b.video||!b.cuts)))return false
  if(d.exported&&!confirm(tr('Changing this report clears the previous export times. Continue?','Den här ändringen rensar tiderna från föregående export. Fortsätt?')))return false
  invalidate(d)
  d.rows=b.rows;d.reason=options.reason;d.pad=options.pad;d.compact=options.compact
  d.sound=!options.textOnly;d.reviewSubs=!options.textOnly&&options.subs
  halt();audio.pause();render();changed();jumpToReport()
  if(options.preview&&!options.textOnly)movie(true)
  return true
 }
 function playerBatch(player,events){
  if(player!==selected||!events.length||window.deviceOptions.Custom.Hidden?.report)return false
  const d=current(),rows=d.rows.slice()
  for(const e of events){
   if(e.p!==player||!e.done||e.source.tick!=null&&e.tick!==e.source.tick)return false
   const x=e.source
   let row
   if(e.kind==='voice'){
    if(!e.eligible||!x.reviewed||x.dismissed)return false
    const b=evidenceBatch(rows,[x],data.Replay?.Rate||64)
    if(!b)return false
    row=b.added[0]
   }else if(e.kind==='chat'){
    if(!reviewedChat.has(x)||x.Name!==player.Name||Object.values(data.Players).filter(p=>p.Name===x.Name).length!==1)return false
    row={type:'chat',tick:x.Tick,round:x.Round,name:x.Name,text:x.Text,channel:x.Channel}
   }else if(e.kind==='afk'&&x.id===player.ID)row=afkEvidence(x)
   else return false
   if(row&&!rows.some(r=>r.type===row.type&&r.tick===row.tick&&r.text===row.text&&!!r.afk===!!row.afk))rows.push(row)
  }
  if(rows.length===d.rows.length){jumpToReport();message(tr('Already added.','Redan tillagda.'));return true}
  rows.sort((a,b)=>a.tick-b.tick)
  if(rows.length>30||evidenceDraft(player.Name,mapName(data),d,[...rows,...d.extra]).length>1000){
   alert(tr('Choose fewer events. Draft limit is 30 markers and 1,000 characters.','Välj färre händelser. Utkastet rymmer 30 markeringar och 1 000 tecken.'));return false
  }
  if(d.exported&&!confirm(tr('Adding events resets export times. Continue?','Nya händelser återställer exporttiderna. Fortsätta?')))return false
  invalidate(d);d.rows=rows
  halt();audio.pause();render();changed();jumpToReport()
  return true
 }
 function afkBatch(entries){
  const d=current()
  const fresh=entries.filter(r=>!d.rows.some(x=>x.type==='replay'&&x.tick===r.tick&&x.afk))
  if(!fresh.length){jumpToReport();message(tr('Already added.','Redan tillagda.'));return}
  if(d.rows.length+fresh.length>30){alert(tr('Select fewer periods. Maximum 30 markers per draft.','Välj färre perioder. Högst 30 markeringar per utkast.'));return}
  if(d.exported&&!confirm(tr('Adding periods will reset exported clip times. Continue?','Nya perioder återställer exporterade klipptider. Fortsätta?')))return
  invalidate(d)
  d.rows.push(...fresh);d.rows.sort((a,b)=>a.tick-b.tick)
  halt();audio.pause();render();changed();jumpToReport()
 }
 function record(r){
  const d=current()
  halt();audio.pause();jumpToReport()
  const previous=d.rows.find(x=>x.type===r.type&&x.tick===r.tick&&x.text===r.text)
  if(previous&&r.note){
   if(previous.note&&previous.note!==r.note&&!confirm(tr('Replace this incident’s description with the checked text?','Ersätt beskrivningen av händelsen med den granskade texten?')))return
   if(r.voiceEnd&&previous.voiceEnd!==r.voiceEnd){invalidate(d);previous.voiceEnd=r.voiceEnd}
   previous.note=r.note;render();changed();return true
  }
  if(d.rows.length>=30){message(tr('Maximum 30 markers per draft.','Högst 30 markeringar per utkast.'));return}
  if(previous){message(tr('Already added.','Redan tillagd.'));return}
  invalidate(d);d.rows.push(r);d.rows.sort((a,b)=>a.tick-b.tick)
  render();changed();return true
 }
 function voice(){
  if(!selected.Marks?.length)return
  const offset=audio.currentTime,m=at(offset)
  record({type:'voice',offset,tick:m.Tick+Math.max(0,Math.round((offset-m.Offset)*(data.Replay?.Rate||64))),round:m.Round})
 }
 function quote(x){
  const matches=Object.values(data.Players).filter(p=>p.Name===x.Name)
  if(matches.length!==1){alert(tr('Cannot verify a unique player from this chat name. Check the original chat.','Namnet i chatten kan inte kopplas till en unik spelare. Kontrollera originalchatten.'));return}
  if(matches[0]!==selected){
   if(!confirm(tr('Switch to the message author and add the quote to their draft?','Byt till avsändaren och lägg till citatet i den spelarens utkast?')+'\n'+x.Name))return
   select(matches[0])
  }
  record({type:'chat',tick:x.Tick,round:x.Round,name:x.Name,text:x.Text,channel:x.Channel})
 }
 async function replayTime(){
  if(!rec)return
  halt();const r={type:'replay',tick:Math.floor(tick),round:rounds[Math.max(0,upper(rounds,s=>s.Start,tick))]?.Num}
  await leaveFull();record(r)
 }
 async function movie(previewOnly){
  if(encoding||!rec)return
  if(mapTask){message(tr('Wait for the map to load.','Vänta tills kartan har laddats.'));return}
  const d=current(),cuts=reportRanges(d.rows,rate,origin,end,d.pad)
  if(!cuts)return
  const oldMode=mode.value,slow=$('cSlow').checked,opened=panel.open
  const vol=gains.get(selected.ID),who=selected.ID
  halt();audio.pause();leaveNative();panel.open=true
  try{
   mode.value=$('evSound').checked?'solo':'off'
   gains.set(who,selected.vol??1);$('cSlow').checked=false;layout()
   const reviewed=d.rows.filter(r=>r.reviewed).map(r=>r.reviewed)
   const result=await createMovie(previewOnly,cuts,$('evChat').checked?d.rows.filter(r=>r.type==='chat'):[],reviewed.length?$('evReviewed').checked:$('evSubs').checked,reviewed.length?reviewed:null,true)
   if(!previewOnly&&result&&current()===d){
    if(d.previousID&&d.previousID===evidenceID(d.video)){
     d.video=$('video').value='';update()
    }
    d.previousID=''
    for(const r of d.rows)r.auto=evidenceOffset(result.parts,r.tick,rate)
    d.exported={duration:result.duration,hasAudio:result.hasAudio,quotes:$('evChat').checked};d.invalidated=false
    stampUI();changed()
   }
  }finally{
   mode.value=oldMode;$('cSlow').checked=slow
   if(vol==null)gains.delete(who);else gains.set(who,vol)
   panel.open=opened;voiceControls();clipLabels()
  }
 }
 $('copy').onclick=()=>{
  if(current().stale&&!confirm(tr('Some changes may be missing. Copy the visible text anyway?','Vissa ändringar kan saknas. Kopiera den synliga texten ändå?')))return
  copy($('draft').value,'feedback')
 }
 $('evReviewed').onchange=()=>{current().reviewSubs=$('evReviewed').checked}
 $('evCompact').onchange=()=>{current().compact=$('evCompact').checked;changed()}
 $('evLinks').onchange=()=>{current().withLinks=$('evLinks').checked;changed()}
 $('evBuild').onclick=build
 $('evVoice').onclick=$('cite').onclick=voice
 $('evNow').onclick=$('rpReport').onclick=replayTime
 $('evCategory').onchange=()=>{current().reason=$('evCategory').value;changed()}
 $('evContext').oninput=()=>{current().context=$('evContext').value;changed()}
 $('evChat').onchange=()=>{current().showChat=$('evChat').checked;if(current().exported){invalidate(current());changed()}render()}
 $('evSound').onchange=()=>{current().sound=$('evSound').checked;if(current().exported){invalidate(current());changed()}render()}
 $('evPad').onchange=()=>{current().pad=+$('evPad').value;if(current().exported){invalidate(current());changed()}render()}
 $('evPreview').onclick=()=>movie(true);$('evMake').onclick=()=>movie(false)
 const saveLocal=el('button',tr('Save report','Spara rapport'))
 saveLocal.id='saveReport';$('copy').after(saveLocal)
 function snapshot(d){
  return JSON.stringify([d.text,d.reason,d.context,d.video,d.lead,timed(d).map(r=>[r.sec,evidenceLine(r),r.manual])])
 }
 const saved=d=>!!d.savedSnapshot&&d.savedSnapshot===snapshot(d)
 const saveMessage=s=>{message(s);$('feedback').textContent=s}
 $('draft').addEventListener('input',()=>{if(current().savedSnapshot)message('')})
 saveLocal.onclick=async()=>{
  const d=current(),marks=timed(d),id=evidenceID(d.video)
  if(!d.text.trim()){saveMessage(tr('Write or generate a report first.','Skriv eller skapa en rapport först.'));$('draft').focus();return}
  if(d.video.trim()&&!id){saveMessage(tr('Correct or clear the YouTube link before saving.','Rätta eller ta bort YouTube-länken innan du sparar.'));$('video').focus();return}
  if(marks.some(r=>r.sec==null&&(r.type==='external'||r.manual))){saveMessage(tr('Check the video times before saving.','Kontrollera videotiderna innan du sparar.'));return}
  const signature=snapshot(d)
  const payload={Key:data.Key,Player:String(selected.ID),Reason:d.reason,Context:d.context,Text:d.text,Video:id,Lead:Number(d.lead),Marks:marks.map(r=>({Sec:r.sec,Label:evidenceLine(r)}))}
  saveLocal.disabled=true
  try{
   const result=await api('report-save',JSON.stringify(payload))
   d.savedSnapshot=signature
   if(selected&&current()===d)saveMessage(result.Name+(saved(d)?tr(' · Saved locally in Reports. Nothing was sent.',' · Sparad lokalt i Rapporter. Inget skickades.'):tr(' · Previous version saved. New edits are unsaved.',' · Förra versionen sparad. Nya ändringar är osparade.')))
  }catch{if(selected&&current()===d)saveMessage(tr('Could not save this report. Your draft is still here.','Kunde inte spara rapporten. Utkastet finns kvar.'))}
  finally{saveLocal.disabled=false}
 }
 return {playerBatch,afkBatch,saved,stamp:evidenceStamp,restore,quote,render,record,planBatch,applyBatch}
})()
