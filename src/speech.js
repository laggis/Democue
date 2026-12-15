// Map only the selected player's actual mixed samples to presentation time.
// Reject partial utterances and joins across unrelated clips or speech segments.
function cueSubtitles(lines,spans){
 const cues=[]
 let omitted=0
 for(const row of lines){
  const text=(row.caption??row.text).replace(/[\s\u202a-\u202e\u2066-\u2069]+/g,' ').trim()
  if(!text||row.exclude||row.multiple)continue
  let active=null
  for(const s of spans){
   const a=Math.max(s.lo,row.offset),b=Math.min(s.hi,row.finish)
   if(b<=a)continue
   const start=s.at+(a-s.lo)/s.speed,stop=s.at+(b-s.lo)/s.speed
   if(!active||active.index!==s.index||active.mark!==s.mark||Math.abs(active.hi-a)>.001||Math.abs(active.stop-start)>.001){
    if(active)omitted++
    active={index:s.index,mark:s.mark,lo:a,start}
   }
   active.hi=b;active.stop=stop
   if(b>=row.finish-.001){
    if(active.lo<=row.offset+.001)cues.push({start:active.start,stop,text})
    else omitted++
    active=null
   }
  }
  if(active)omitted++
 }
 cues.sort((a,b)=>a.start-b.start)
 return {cues,omitted}
}
function cueSrt(cues){
 function stamp(s){
  const ms=Math.round(s*1000),two=n=>String(n).padStart(2,'0')
  return two(Math.floor(ms/3600000))+':'+two(Math.floor(ms/60000)%60)+':'+two(Math.floor(ms/1000)%60)+','+String(ms%1000).padStart(3,'0')
 }
 return cues.map((c,i)=>(i+1)+'\r\n'+stamp(c.start)+' --> '+stamp(c.stop)+'\r\n'+c.text.replaceAll('<','‹').replaceAll('>','›')+'\r\n').join('\r\n')
}
// The voice player removes long pauses. Insert short separators for recognition
// and keep a reversible mapping to the original compact audio offsets.
// Each marker starts an independent recording. Never join these for recognition.
function speechLayout(marks,start,finish){
 const parts=[]
 for(const [i,m] of marks.entries()){
  const lo=Math.max(m.Offset,start),hi=Math.min(marks[i+1]?.Offset??finish,finish)
  const src=Math.round(lo*16000),size=Math.round(hi*16000)-src
  if(size>0)parts.push({src,size,m,i})
 }
 return parts
}
function speechMap(lines,part,rate){
 const result=[],base=part.src/16000,end=(part.src+part.size)/16000
 for(const line of lines){
  const offset=base+Math.max(0,line.Start),finish=Math.min(end,base+line.End)
  if(!(finish>offset)||!line.Text.trim())continue
  const tick=part.m.Tick+Math.max(0,Math.round((offset-part.m.Offset)*rate))
  result.push({offset,finish,tick,round:part.m.Round,mark:part.i,text:line.Text,short:finish-offset<.7})
 }
 return result
}
// Voice-track gaps are compressed. Include nearby recordings only inside the
// requested demo-time window, without jumping into a distant conversation.
function speechWindow(p,row,hz,context){
 const list=p.Marks,i=row.mark,m=list[i]
 const end=k=>list[k+1]?.Offset??p.Seconds
 let lo=Math.max(m.Offset,row.offset-(context?5:.25)),hi=Math.min(end(i),row.finish+(context?5:.3))
 if(context){
  const t=m.Tick/hz+row.offset-m.Offset
  const left=t-5,right=t+row.finish-row.offset+5
  for(let k=i-1;k>=0;k--){
   const prev=list[k],start=prev.Tick/hz
   if(prev.Round!==m.Round||prev.Tick>list[k+1].Tick||start+end(k)-prev.Offset<=left)break
   lo=Math.max(prev.Offset,prev.Offset+left-start)
  }
  for(let k=i+1;k<list.length;k++){
   const next=list[k],start=next.Tick/hz
   if(next.Round!==m.Round||next.Tick<list[k-1].Tick||start>=right)break
   hi=Math.min(end(k),next.Offset+right-start)
  }
 }
 return [lo,hi]
}
function voiceWords(s){
 return s.normalize('NFKC').toLowerCase().replace(/['’]/gu,'').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()
}
function voiceRules(extra){
 const groups={
  threat:'kill yourself|go kill yourself|kys|i will kill you in real life|i will find where you live|i will rape you|ta livet av dig|gå och dö|jag ska våldta dig|jag ska döda dig på riktigt',
  slur:'nigger|nigga|faggot|retard|retarded|neger|jävla bög|jävla invandrare|go back to your country|åk tillbaka till ditt land',
  sexual:'suck my dick|suck my cock|sug min kuk|sug kuk|suga min kuk|sug av mig',
  insult:'fuck you|fuck off|shut the fuck up|fucking idiot|piece of shit|motherfucker|you are trash|you suck|youre trash|you are useless|youre useless|stupid bitch|håll käften|håll din käft|jävla idiot|dra åt helvete|jävla hora|din hora|du suger|du är värdelös',
  custom:extra.split(',').join('|')
 }
 return Object.entries(groups).map(([k,v])=>[k,v.split('|').map(voiceWords).filter(Boolean)])
}
function voiceHits(text,rules){
 const line=' '+voiceWords(text)+' '
 return rules.filter(([,terms])=>terms.some(t=>line.includes(' '+t+' '))).map(([k])=>k)
}
const speechUI=(()=>{
 const box=el('details','')
 box.id='speechPanel'
 box.innerHTML=`<summary>${tr('Voice transcript','Röstutskrift')} <small>Whisper Base · ${tr('Local CPU','Lokal CPU')}</small></summary>
 <div class=spBody>
 <small>${tr('This button processes the selected voice. Speech recognition can mishear or invent words. Listen before using a line in a report.','Knappen här bearbetar vald röst. Taligenkänning kan höra fel eller hitta på ord. Lyssna innan du använder en rad i en rapport.')}</small>
 <div class=spBar><select id=spLang aria-label="${tr('Speech language','Talat språk')}"></select>
 <select id=spScope aria-label="${tr('Audio range','Ljudintervall')}"><option value=all>${tr('Full voice track','Hela röstspåret')}</option><option value=clip>${tr('Waveform selection','Markerat ljud')}</option></select>
 <button class=primary id=spRun>${tr('Transcribe voice','Transkribera röst')}</button>
 <button id=spStop hidden>${tr('Cancel','Avbryt')}</button>
 <button id=spClear hidden>${tr('Clear transcript','Rensa utskrift')}</button></div>
 <small id=spStatus role=status></small>
 <div id=spSearch hidden><input type=search autocomplete=off spellcheck=false id=spQuery placeholder="${tr('Search this transcript','Sök i utskriften')}"><small id=spCount></small></div>
 <small id=spCaptionHelp hidden>${tr('Check and edit subtitle lines below. Enable subtitles separately in the export view. Verify transcript makes a second attempt, not a confirmation.','Granska och redigera undertexterna nedan. Slå på undertexter i exportvyn. Kontrollen ger en andra tolkning. Lyssna alltid själv.')}</small>
 <div id=spResults></div>
 <small>${tr('Temporary in this tab. Changing player stops single-track transcription only. Closing the match clears transcripts. Text added to a draft stays there until removed.','Tillfälligt i fliken. Spelarbyte avbryter endast transkribering av ett enskilt spår. Utskrifter rensas när matchen stängs. Text som lagts i ett utkast ligger kvar tills den tas bort.')}</small>
 </div>`
 $('marks').after(box)
 const options={auto:tr('Auto-detect language','Identifiera språk'),en:'English',sv:'Svenska',fi:'Suomi',no:'Norsk',da:'Dansk',de:'Deutsch',fr:'Français',es:'Español',pl:'Polski',ru:'Русский',uk:'Українська',tr:'Türkçe',pt:'Português'}
 for(const [k,v] of Object.entries(options))$('spLang').add(new Option(v,k))
 const results=$('spResults'),query=$('spQuery'),cache=new Map()
 const say=s=>$('spStatus').textContent=s
 let task=null,owner=null,timer=null
 const choose=el('button',tr('Review voices','Granska röster'))
 choose.id='vsOpen';choose.setAttribute('aria-controls','vsDetails');$('home').before(choose)
 const scan=el('article','');scan.id='vsPanel';$('match').after(scan)
 scan.innerHTML=`<details id=vsDetails><summary>${tr('Voice review','Röstgranskning')} <small id=vsTotal></small></summary>
 <div class=spBody><small>${tr('Local CPU · Each segment is processed separately. ±5 s plays nearby speech in the same round with gaps shortened. English and Swedish phrases plus your own terms. Matches can be wrong or miss abuse. Listen and check context before reporting.','Lokal CPU · Varje segment granskas separat. ±5 s spelar närliggande tal i samma runda med förkortade pauser. Svenska och engelska fraser samt egna sökord. Träffar kan vara fel och kränkningar kan missas. Lyssna och kontrollera sammanhanget före rapportering.')}</small>
 <div class="spBar vsChoice">
 <label>${tr('Whose voice?','Vems röst?')} <select id=vsPlayer></select></label>
 <label>${tr('Speech language','Talat språk')} <select id=vsLang></select></label>
 <button id=vsGo class=primary>${tr('Start review','Starta granskning')}</button>
 <button id=vsStop hidden>${tr('Cancel','Avbryt')}</button></div>
 <div class=spBar>
 <input id=vsWords type=search autocomplete=off maxlength=400 placeholder="${tr('Extra words or phrases, comma separated','Egna ord eller fraser, separera med komma')}">
 <select id=vsFilter aria-label="${tr('Category','Kategori')}"></select></div>
 <progress id=vsProgress hidden></progress><small id=vsStatus role=status></small><small id=vsMissing></small>
 <label id=vaHidden hidden><input type=checkbox id=vaShow> ${tr('Show dismissed','Visa avfärdade')} <small id=vaCount></small></label>
 <div id=vsRows></div></div></details>`
 $('vaShow').onchange=()=>{limit=40;drawHits()}
 const cats={all:tr('All matches','Alla träffar'),threat:tr('Threats or self-harm','Hot eller självskada'),slur:tr('Slurs','Skällsord'),sexual:tr('Sexual language','Sexuellt språk'),insult:tr('Insults','Förolämpningar'),custom:tr('My terms','Mina sökord')}
 for(const [k,v] of Object.entries(cats))$('vsFilter').add(new Option(v,k))
 for(const [k,v] of Object.entries(options))$('vsLang').add(new Option(v,k))
 let batch=null,activeMatch=null,limit=40
 const tracks=()=>Object.values(data?.Players||{}).filter(p=>p.Seconds>0&&p.Marks?.length)
 const picker=$('vsPlayer')
 const scope=()=>tracks().filter(p=>picker.value==='all'||p.ID===picker.value)
 choose.onclick=()=>{
  if(scan.hidden)return
  matchViews.open('review',false)
  $('vsDetails').open=true
  scan.scrollIntoView({block:'nearest'})
  if(batch)$('vsStop').focus({preventScroll:true})
  else picker.focus({preventScroll:true})
 }
 function chooseScope(){
  limit=40;$('vsProgress').hidden=true;$('vsMissing').textContent=''
  $('vsStatus').textContent=!tracks().length?tr('No recorded voices.','Inga inspelade röster.'):
   !picker.value?tr('Choose one player or all voices. Nothing starts until you press Start review.','Välj en spelare eller alla röster. Inget startar förrän du trycker på Starta granskning.'):''
  locks();drawHits()
 }
 picker.onchange=chooseScope
 // Keep hit intervals in compact track time, independent of demo ticks.
 const flags=el('div',''),legend=el('span',''),jumpHit=el('button',tr('Next match','Nästa träff'))
 flags.id='voiceFlags';flags.hidden=true;flags.append(legend,jumpHit);$('overview').after(flags)
 let ranges=[],flagPlayer=null
 function updateFlags(){
  flagPlayer=selected
  ranges=[]
  if(selected&&!scan.hidden&&(!picker.value||picker.value==='all'||picker.value===String(selected.ID))){
   const rules=voiceRules($('vsWords').value),kind=$('vsFilter').value
   for(const row of cache.get(selected)?.rows||[]){
    if(row.dismissed)continue
    const found=voiceHits(row.caption??row.text,rules)
    if(found.length&&(kind==='all'||found.includes(kind)))ranges.push(row)
   }
   ranges.sort((a,b)=>a.offset-b.offset)
  }
  flags.hidden=!ranges.length
  legend.textContent='● '+ranges.length+(ranges.length===1?tr(' possible match',' möjlig träff'):tr(' possible matches',' möjliga träffar'))+tr(' · Listen to verify',' · Lyssna för att kontrollera')
  if(selected)paint()
 }
 jumpHit.onclick=()=>{
  if(selected!==flagPlayer||!ranges.length)return
  const t=audio.currentTime
  const row=ranges.find(r=>t===0||r.offset>t+.26)||ranges[0]
  play(row)
 }
 function paintFlags(c,x,w,h){
  if(selected!==flagPlayer||!ranges.length||scan.hidden)return
  c.save()
  for(const row of ranges){
   const a=Math.max(0,x(row.offset)),b=Math.min(w,x(row.finish))
   if(b<=a)continue
   const size=Math.max(2,b-a)
   c.fillStyle='#ff944633';c.fillRect(a,19,size,h-28)
   c.fillStyle='#ffa969';c.fillRect(a,19,size,3)
  }
  c.restore()
 }
 function drawHits(){
  updateFlags()
  const rules=voiceRules($('vsWords').value),kind=$('vsFilter').value,hits=[]
  const subset=scope(),ready=subset.filter(p=>cache.has(p))
  let hidden=0
  for(const p of ready)for(const row of cache.get(p).rows){
   if(row.dismissed){hidden++;if(!$('vaShow').checked)continue}
   const text=row.caption??row.text,found=voiceHits(text,rules)
   if(found.length&&(kind==='all'||found.includes(kind)))hits.push({p,row,text,found})
  }
  $('vaHidden').hidden=!hidden;$('vaCount').textContent='('+hidden+')'
  hits.sort((a,b)=>a.row.tick-b.row.tick)
  const list=$('vsRows');list.replaceChildren()
  const target=picker.value?picker.selectedOptions[0].text:tracks().length+tr(' voice tracks',' röstspår')
  $('vsTotal').textContent=target+(ready.length?' · '+hits.length+tr(' possible matches',' möjliga träffar'):'')
  if(ready.length&&!hits.length)list.append(el('small',tr('No matches in the available transcripts for this filter.','Inga träffar i tillgängliga utskrifter med det här filtret.')))
  for(const {p,row,text,found} of hits.slice(0,limit)){
   const line=el('div',''),desc=el('div',''),listen=el('button',tr('▶ Listen','▶ Lyssna')),open=el('button',tr('Review','Granska'))
   line.className='spRow'
   desc.append(el('b',p.Name+' · R'+row.round+' · Tick ≈ '+row.tick),el('span',text),el('small',found.map(k=>cats[k]).join(' · ')))
   listen.onclick=()=>{select(p);play(row)}
   open.onclick=()=>{
    stopPlay();select(p);query.value='';box.open=true;render()
    const target=results.children[cache.get(p).rows.indexOf(row)]
    target?.scrollIntoView({block:'center'});target?.firstChild.focus({preventScroll:true})
   }
   const dismiss=el('button',row.dismissed?tr('Restore','Återställ'):tr('Dismiss','Avfärda'))
   dismiss.className='vaDismiss'
   dismiss.title=tr('Hide this match in Voice review only. Existing drafts and transcript stay unchanged.','Dölj bara i Röstgranskning. Utkast och utskrift ändras inte.')
   dismiss.onclick=()=>{row.dismissed=!row.dismissed;drawHits()}
   if(row.dismissed)desc.append(el('small',tr('Dismissed','Avfärdad')))
   line.append(listen,desc,accuracy(p,row,desc),open,dismiss,csButtons(row.tick));list.append(line)
  }
  if(hits.length>limit){const more=el('button',tr('Show more','Visa fler'));more.onclick=()=>{limit+=40;drawHits()};list.append(more)}
 }
 function locks(){
  for(const b of document.querySelectorAll('.vaCheck'))b.disabled=!!batch||!!task||!!checking&&b.textContent!==tr('Cancel check','Avbryt kontroll')
  $('vsGo').disabled=!!checking||!!task||!scope().length
  picker.disabled=!!batch||!tracks().length
  $('vsGo').textContent=picker.value==='all'?tr('Scan all voices','Granska alla röster'):tr('Start review','Starta granskning')
  $('vsGo').hidden=$('vsLang').disabled=!!batch;$('spRun').disabled=!!batch||!!checking
  $('vsStop').hidden=!batch;$('spClear').disabled=!!batch||!!checking
 }
 function stopScan(){
  batch?.abort();batch=null;locks()
 }
 function scanSettings(){
  const hide=!!window.deviceOptions.Custom.Hidden?.speech
  choose.hidden=scan.hidden=hide
  if(hide){stopCheck();stopScan();$('vsDetails').open=false}
 }
 function initScan(){
  scanSettings()
  if(data&&activeMatch!==data){
   activeMatch=data
   const list=tracks().sort((a,b)=>a.Slot-b.Slot)
   picker.replaceChildren(new Option(tr('Choose voice…','Välj röst…'),''))
   picker.options[0].disabled=true
   if(list.length)picker.add(new Option(tr('All voices','Alla röster')+' ('+list.length+')','all'))
   for(const p of list){
    const same=list.some(v=>v!==p&&v.Name===p.Name)
    picker.add(new Option(p.Name+(same?' · '+p.ID:'')+' · '+stamp(p.Seconds),p.ID))
   }
   picker.value='';choose.disabled=!list.length;chooseScope()
  }
 }
 async function scanAll(){
  if(checking||batch||task||scan.hidden)return
  const queue=scope()
  if(!queue.length)return
  const lang=$('vsLang').value,job=batch=new AbortController(),bar=$('vsProgress'),failed=[]
  let done=0,partial=0,empty=0
  $('vsDetails').open=true;locks();bar.hidden=false;bar.max=queue.length;bar.value=0;$('vsMissing').textContent=''
  for(const p of queue){
   $('vsStatus').textContent=(done+1)+' / '+queue.length+' · '+p.Name
   try{
    const old=cache.get(p)
    if(old?.partial)partial++
    else if(!old||(!old.rows.length&&old.lang!==lang)){
     const item=await recognize(p,0,p.Seconds,lang,job.signal,msg=>{$('vsStatus').textContent=(done+1)+' / '+queue.length+' · '+msg})
     if(batch!==job)return
     if(!item.rows.length)empty++
     cache.set(p,item)
     if(owner===p){say(item.label);render()}
     drawHits()
    }else if(!old.rows.length)empty++
   }catch(e){
    if(batch!==job)return
    failed.push(p.Name+' ('+e.message.slice(0,60)+')')
    $('vsMissing').textContent=tr('Failed · ','Misslyckades · ')+failed.join(', ')
   }
   if(batch!==job)return
   bar.value=++done
  }
  batch=null;locks()
  $('vsStatus').textContent=tr('Finished · ','Klart · ')+(done-failed.length-partial)+' / '+queue.length+tr(' full tracks · No speech detected: ',' hela spår · Utan upptäckt tal: ')+empty+
   (partial?tr(' · Partial transcripts kept: ',' · Delutskrifter behållna: ')+partial:'')+
   tr(' · Existing transcripts reused. Clear a player’s transcript to retry.',' · Befintliga utskrifter återanvänds. Rensa spelarens utskrift för att försöka igen.')
 }
 $('vsGo').onclick=scanAll
 $('vsStop').onclick=()=>{stopScan();$('vsStatus').textContent=tr('Cancelled. Completed transcripts kept.','Avbruten. Färdiga utskrifter finns kvar.')}
 $('vsWords').oninput=$('vsFilter').onchange=()=>{limit=40;drawHits()}

 let lastDecode=null
 async function recognize(who,a,b,lang,signal,notify,verify=false){
   let raw=lastDecode?.who===who?lastDecode.ref.deref():null
   if(!raw){
    const res=await fetch('voice/'+who.ID+'?key='+data.Key,{signal})
    if(!res.ok)throw Error('audio')
    const decoded=await new OfflineAudioContext(1,1,16000).decodeAudioData(await res.arrayBuffer())
    signal.throwIfAborted()
    raw=decoded.getChannelData(0)
    if(typeof WeakRef==='function')lastDecode={who,ref:new WeakRef(raw)}
   }
   const parts=speechLayout(who.Marks,a,Math.min(b,raw.length/16000))
   const length=parts.reduce((n,p)=>n+p.size,0)
   if(length>1800*16000||!length)throw Error('length')
   const rows=[]
   for(const [i,part] of parts.entries()){
    signal.throwIfAborted()
    notify(who.Name+' · '+tr('Segment ','Segment ')+(i+1)+' / '+parts.length)
    // Only trailing silence is padded. Never use words from an adjacent mark.
    const samples=new Int16Array(Math.max(17600,part.size))
    for(let j=0;j<part.size;j++)samples[j]=Math.round(Math.max(-1,Math.min(1,raw[part.src+j]))*32767)
    const response=await fetch('transcribe?lang='+lang+(verify?'&verify=1':''),{method:'POST',headers:{'X-DemoCue':'1'},body:samples,signal})
    if(!response.ok)throw Error((await response.text()).trim())
    const lines=await response.json()
    signal.throwIfAborted()
    rows.push(...speechMap(lines,part,data.Replay?.Rate||64))
   }
   const label=rows.length?options[lang]+' · '+stamp(a)+' – '+stamp(b)+' · '+tr('Voice track time · approximate ticks','Tid i röstspåret · ungefärliga ticks'):tr('No speech detected. Try a specific language or longer selection.','Inget tal hittades. Prova att välja språk eller ett längre intervall.')
   return {rows,label,lang}
 }
 function stopPlay(){
  if(timer!==null){clearInterval(timer);timer=null;audio.pause()}
 }
 function play(row,context=false){
  const [lo,hi]=speechWindow(selected,row,data.Replay?.Rate||64,context)
  stopPlay();halt();looping=false;controls();seek(lo,true)
  timer=setInterval(()=>{if(audio.ended||audio.paused||audio.currentTime>=hi)stopPlay()},20)
 }
 let checking=null
 function stopCheck(){
  if(!checking)return
  checking.job.abort();checking=null;locks()
 }
 async function recheck(p,row){
  if(checking||batch||task)return
  const job=new AbortController(),item=cache.get(p)
  if(!item)return
  checking={job,row};locks();updateCheck()
  try{
   const [lo,hi]=speechWindow(p,row,data.Replay?.Rate||64,false)
   const result=await recognize(p,lo,hi,item.lang,job.signal,()=>{},true)
   if(checking?.job!==job||cache.get(p)!==item)return
   row.second=result.rows.map(x=>x.text).join(' ')
   row.checkError=false
  }catch(e){if(!job.signal.aborted)row.checkError=true}
  finally{if(checking?.job===job){checking=null;locks();updateCheck()}}
 }
 function updateCheck(){
  drawHits();render()
 }
 function accuracy(p,row,desc){
  const controls=el('span','');controls.className='vaTools'
  const context=el('button','▶ ±5 s'),verify=el('button',tr('Verify transcript','Kontrollera text'))
  context.title=tr('Nearby voice in this round, up to 5 s either side. Gaps are compressed.','Närliggande tal i rundan, upp till 5 s före och efter. Pauser är förkortade.')
  context.onclick=()=>{select(p);play(row,true)}
  verify.className='vaCheck'
  verify.disabled=!!batch||!!task||!!checking&&checking.row!==row
  if(checking?.row===row){
   verify.textContent=tr('Cancel check','Avbryt kontroll')
   verify.onclick=()=>{stopCheck();updateCheck()}
  }else verify.onclick=()=>recheck(p,row)
  controls.append(context,verify)
  const warning=el('small','');warning.className='vaWarn'
  if(row.checkError)warning.textContent=tr('Check failed. Try again.','Kontrollen misslyckades. Försök igen.')
  else if(row.second!==undefined){
   const same=row.second&&voiceWords(row.second)===voiceWords(row.caption??row.text)
   warning.textContent=(!row.second?tr('No speech on second pass.','Inget tal vid andra försöket.'):same?tr('Same wording on second pass.','Samma ord vid andra försöket.'):tr('Different wording: ','Annan lydelse: ')+row.second)+' '+tr('Check the audio.','Lyssna på ljudet.')
  }else if(row.short)warning.textContent=tr('Short line · wording uncertain','Kort rad · osäker lydelse')
  if(warning.textContent)desc.append(warning)
  return controls
 }
 function rowsFor(p){
  return !box.hidden&&p===owner?cache.get(p)?.rows||[]:[]
 }
 function syncCaptions(reset=false){
  const ready=rowsFor(selected).some(r=>!r.exclude&&!r.multiple&&(r.caption??r.text).trim())
  for(const id of ['cSubs','evSubs','hlSubs']){
   const b=$(id)
   b.parentElement.hidden=!ready||(id==='evSubs'&&!!drafts[selected?.ID]?.rows?.some(r=>r.reviewed))
   if(reset||!ready)b.checked=false
  }
  $('spCaptionHelp').hidden=!cache.get(owner)?.rows.length
 }
 const builder=el('div','')
 builder.id='smartBuilder';builder.hidden=true
 builder.innerHTML=`
 <div class=spBar><strong>Smart Evidence Builder</strong><small id=sbWho></small><button id=sbClear>${tr('Clear picks','Rensa urval')}</button></div>
 <small>${tr('Listen and correct each selected line. Existing incidents stay in the report. Times here refer to the voice track.','Lyssna och rätta de valda raderna. Tidigare händelser finns kvar i rapporten. Tiderna här gäller röstspåret.')}</small>
 <div id=sbRows></div>
 <div class=spBar><select id=sbReason aria-label="${tr('Reason','Anledning')}"></select><select id=sbMargin aria-label="${tr('Time margin','Tidsmarginal')}"></select></div>
 <div class=spBar><label><input id=sbCompact type=checkbox checked>${tr('Compact report','Kort rapport')}</label>
 <label><input id=sbText type=checkbox>${tr('Draft only','Bara utkast')}</label>
 <label><input id=sbCaptions type=checkbox>${tr('Subtitle reviewed lines only','Texta enbart granskade repliker')}</label></div>
 <div id=sbStats></div><small id=sbWarn role=status></small>
 <div class=spBar><button id=sbApply>${tr('Prepare report','Förbered rapport')}</button><button class=primary id=sbPreview>${tr('Prepare & preview','Förbered och förhandsvisa')}</button></div>`
 results.after(builder)
 for(const [to,from] of [['sbReason','evCategory'],['sbMargin','evPad']])for(const opt of $(from).options)$(to).add(new Option(opt.text,opt.value))
 const picks=()=>rowsFor(owner).filter(r=>r.picked)
 const settings=()=>({pad:+$('sbMargin').value,reason:$('sbReason').value,subs:$('sbCaptions').checked,compact:$('sbCompact').checked,textOnly:$('sbText').checked})
 function estimate(){
  const lines=picks(),opts=settings(),b=reportUI.planBatch(lines,opts.pad,opts.reason,opts.compact)
  $('sbPreview').hidden=opts.textOnly
  $('sbCaptions').disabled=opts.textOnly;$('sbMargin').disabled=opts.textOnly
  const warn=[],stats=$('sbStats')
  stats.replaceChildren()
  function metric(label,value){const cell=el('div','');cell.append(el('small',label),el('b',value));stats.append(cell)}
  if(!b)warn.push(tr('Enter 1–120 characters per line.','Ange 1–120 tecken per rad.'))
  else{
   metric(tr('New lines','Nya rader'),b.added.length)
   metric(tr('Draft estimate','Beräknade tecken'),b.chars+' / 1 000')
   if(!opts.textOnly){
    metric(tr('Clips','Klipp'),b.cuts?b.cuts.length+' / 6':'—')
    metric(tr('Video length','Videolängd'),b.cuts?b.duration.toFixed(1)+' / 180 s':'—')
    if(!b.video)warn.push(tr('Enable the voice and replay or choose draft only.','Aktivera rösten och replay eller välj bara utkast.'))
    else if(!b.cuts)warn.push(tr('Reduce the selection or time margin. Check replay coverage.','Minska urvalet eller tidsmarginalen. Kontrollera replayens tidsintervall.'))
   }
   if(!b.added.length)warn.push(tr('All selected times are already in the draft.','Alla valda tider finns redan i utkastet.'))
   if(b.rows.length>30)warn.push(tr('Maximum 30 incidents.','Högst 30 händelser.'))
   if(b.chars>1000)warn.push(tr('Shorten the text or remove lines.','Korta texten eller ta bort rader.'))
  }
  $('sbApply').disabled=$('sbPreview').disabled=!!warn.length||!!task
  if(b?.duplicates)warn.push(tr('Existing times skipped · ','Befintliga tider hoppas över · ')+b.duplicates)
  if(drafts[owner.ID]?.text!==drafts[owner.ID]?.generated)warn.push(tr('Manual draft kept. Generate again to update it.','Egen text behålls. Skapa om utkastet för att uppdatera det.'))
  if(!opts.textOnly)warn.push(tr('Includes selected voice. Verify audio and names before sharing.','Vald röst ingår. Kontrollera ljud och namn innan du delar.'))
  $('sbWarn').textContent=warn.join(' ')
 }
 function review(){
  const lines=picks(),empty=!lines.length||!!window.deviceOptions.Custom.Hidden?.report
  const first=builder.hidden
  builder.hidden=empty;$('sbRows').replaceChildren()
  if(empty)return
  if(first){
   const d=drafts[owner.ID]||{pad:5,reason:''}
   $('sbMargin').value=d.pad;$('sbReason').value=d.reason;$('sbCompact').checked=true
   $('sbText').checked=!rec||!owner.vol||!people.includes(owner)||!!window.deviceOptions.Custom.Hidden?.clip
   $('sbCaptions').checked=false
  }
  $('sbWho').textContent=owner.Name+' · '+lines.length+tr(' selected',' markerade')
  for(const row of lines){
   const line=el('div',''),listen=el('button','▶ R'+row.round+' · '+stamp(row.offset)),field=el('input',''),remove=el('button','×')
   listen.onclick=()=>play(row)
   field.type='text';field.autocomplete='off';field.spellcheck=false;field.maxLength=120;field.value=row.review??row.caption??row.text
   field.ariaLabel=tr('Checked text','Granskad text')+' '+stamp(row.offset)
   field.oninput=()=>{row.review=field.value;estimate()}
   remove.ariaLabel=tr('Remove line','Ta bort rad');remove.onclick=()=>{row.picked=false;delete row.review;render()}
   line.className='spBar';line.append(listen,field,remove);$('sbRows').append(line)
  }
  estimate()
 }
 function clearPicks(){
  for(const r of picks()){r.picked=false;delete r.review}
  render()
 }
 function apply(preview){
  stopPlay()
  if(reportUI.applyBatch(picks(),{...settings(),preview}))clearPicks()
 }
 for(const id of ['sbReason','sbMargin','sbCompact','sbText','sbCaptions'])$(id).onchange=estimate
 $('sbApply').onclick=()=>apply(false);$('sbPreview').onclick=()=>apply(true);$('sbClear').onclick=clearPicks
 function render(){
  locks()
  syncCaptions()
  const item=cache.get(owner),rows=item?.rows||[]
  const needle=query.value.trim().toLowerCase()
  $('spClear').hidden=!item||!!task;$('spClear').disabled=!!batch||!!checking;$('spSearch').hidden=!rows.length
  $('spRun').hidden=!!task;$('spStop').hidden=!task
  $('spScope').disabled=$('spLang').disabled=!!task
  results.replaceChildren()
  const matches=rows.filter(r=>(r.caption??r.text).toLowerCase().includes(needle))
  $('spCount').textContent=matches.length+' / '+rows.length
  const showReport=!window.deviceOptions.Custom.Hidden?.report
  for(const row of matches){
   const line=el('div',''),listen=el('button','▶ '+stamp(row.offset)),text=el('span',row.text)
   listen.onclick=()=>play(row)
   const edit=el('button',tr('Edit','Redigera')),keep=el('input','')
   keep.type='checkbox';keep.checked=!row.exclude&&!row.multiple;keep.disabled=row.multiple
   keep.ariaLabel=tr('Include subtitle','Ta med undertext')
   keep.onchange=()=>{row.exclude=!keep.checked;syncCaptions()}
   edit.disabled=row.multiple
   edit.onclick=()=>{
    stopPlay()
    const corrected=prompt(tr('Subtitle text (up to 120 characters)','Undertext (högst 120 tecken)'),row.caption??row.text)
    if(corrected==null)return
    if(!corrected.trim()||corrected.trim().length>120){say(tr('Use 1–120 characters.','Använd 1–120 tecken.'));return}
    row.caption=corrected.trim();text.textContent=row.caption;drawHits();syncCaptions();review()
   }
   text.textContent=row.caption??row.text
   const marker=el('small',(row.round?'R'+row.round+' · ':'')+'Tick ≈ '+row.tick+(row.multiple?tr(' · Multiple segments',' · Flera segment'):''))
   const words=el('div','');words.append(marker,text)
   const add=el('button',tr('+ Report','+ Rapport'));add.hidden=!showReport
   add.onclick=()=>{
    stopPlay()
    const checked=prompt(tr('Check the audio and correct the text. Add this as an unverified transcript to the draft?','Kontrollera ljudet och rätta texten. Lägg till som preliminär utskrift i utkastet?'),row.caption??row.text)
    if(!checked?.trim()||selected!==owner)return
    if(checked.trim().length>260){say(tr('Shorten the text to 260 characters.','Korta texten till 260 tecken.'));return}
    const added=reportUI.record({type:'voice',offset:row.offset,tick:row.tick,round:row.round,voiceEnd:row.multiple?null:row.tick+Math.ceil((row.finish-row.offset)*(data.Replay?.Rate||64)),note:'Transcript (approx.): “'+checked.trim()+'”'})
    if(added&&!row.multiple&&checked.trim().length<=120){row.caption=checked.trim();text.textContent=row.caption;drawHits();syncCaptions()}

   }
   const pick=el('label',tr('Subtitle','Undertext'));pick.className='spPick';pick.prepend(keep)
   const mark=el('label',tr('Evidence','Bevis')),flag=el('input','')
   mark.className='spPick';flag.type='checkbox';flag.className='sbSelect';flag.checked=!!row.picked;flag.disabled=!!row.multiple||!!task;mark.hidden=!showReport;mark.prepend(flag)
   flag.onchange=()=>{row.picked=flag.checked;if(!row.picked)delete row.review;review()}
   line.className='spRow';line.append(listen,words,add,pick,edit,mark,accuracy(owner,row,words),csButtons(row.tick));results.append(line)
  }
  review()
 }
 function cancel(){
  task?.abort();task=null;stopPlay()
 }
 function refresh(){
  initScan();updateFlags()
  if(owner!==selected){
   cancel();builder.hidden=true;owner=selected;syncCaptions(true);query.value='';$('spScope').value='all'
  }
  box.hidden=!owner?.Marks?.length||!!window.deviceOptions.Custom.Hidden?.speech
  if(box.hidden){cancel();box.open=false}
  render()
  if(!task)say(cache.get(owner)?.label||'')
 }
 function reset(){
  lastDecode=null;flagPlayer=null;ranges=[];flags.hidden=true
  stopCheck();$('vaShow').checked=false;stopScan();activeMatch=null;limit=40;picker.replaceChildren()
  $('vsWords').value='';$('vsFilter').value='all';$('vsRows').replaceChildren()
  $('vsTotal').textContent=$('vsMissing').textContent=$('vsStatus').textContent=''
  $('vsDetails').open=false;$('vsProgress').hidden=true
  cancel();builder.hidden=true;$('sbRows').replaceChildren();$('sbWho').textContent='';cache.clear();owner=null;syncCaptions(true);query.value='';box.open=false;results.replaceChildren();say('')
 }
 async function runSpeech(){
  if(!owner||task||batch||checking)return
  const who=owner,lang=$('spLang').value,clip=$('spScope').value==='clip'
  if(clip&&!who.clip){say(tr('Drag on the waveform to select speech first.','Dra på vågformen för att markera tal först.'));return}
  const [a,b]=clip?who.clip.slice():[0,who.Seconds]
  if(b-a<.25){say(tr('Select at least 0.25 seconds.','Markera minst 0,25 sekunder.'));return}
  if(cache.has(who)&&!confirm(tr('Replace this transcript if recognition succeeds?','Ersätt utskriften om taligenkänningen lyckas?')))return
  const job=task=new AbortController(),signal=job.signal
  stopPlay();halt();audio.pause();render();say(tr('Preparing local audio…','Förbereder lokalt ljud…'))
  try{
   const item=await recognize(who,a,b,lang,signal,say)
   if(signal.aborted||task!==job||owner!==who)return
   const {rows,label}=item
   if(rows.length)cache.set(who,{...item,partial:clip})
   else cache.delete(who)
   drawHits();syncCaptions(true);query.value='';say(label)
  }catch(e){
   if(signal.aborted)return
   const errors={package:tr('Speech package missing or changed. Extract the entire ZIP including the speech folder.','Talpaketet saknas eller har ändrats. Packa upp hela ZIP-filen inklusive mappen speech.'),length:tr('Choose 0.25 seconds to 30 minutes of audio.','Välj 0,25 sekunder till 30 minuter ljud.'),busy:tr('Another transcription is running. Please retry.','En transkribering pågår redan. Försök igen.'),engine:tr('Could not run Whisper. Check the x64 Visual C++ runtime and speech folder.','Kunde inte köra Whisper. Kontrollera Visual C++ för x64 och mappen speech.')}
   say(errors[e.message]||tr('Unable to transcribe. Check playback and retry.','Kunde inte transkribera. Kontrollera uppspelningen och försök igen.'))
  }finally{if(task===job){task=null;render()}}
 }
 $('spRun').onclick=runSpeech
 $('spStop').onclick=()=>{cancel();render();say(tr('Cancelled.','Avbruten.'))}
 $('spClear').onclick=()=>{stopPlay();cache.delete(owner);drawHits();query.value='';say('');render()}
 query.oninput=render
 window.addEventListener('pagehide',reset)
 scanSettings()
 return {refresh,reset,rowsFor,scanSettings,paintFlags}
})()
