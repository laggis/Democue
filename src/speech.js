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
function speechWindow(p,row,hz,context,pad=5){
 const list=p.Marks,i=row.mark,m=list[i]
 const end=k=>list[k+1]?.Offset??p.Seconds
 let lo=Math.max(m.Offset,row.offset-(context?pad:.25)),hi=Math.min(end(i),row.finish+(context?pad:.3))
 if(context){
  const t=m.Tick/hz+row.offset-m.Offset
  const left=t-pad,right=t+row.finish-row.offset+pad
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
function quickContext(rows,row,hz,pad){
 // Bound both the match timeline and original recording order across resets.
 const nearby=[row],i=rows.indexOf(row)
 if(i<0)return nearby
 for(const step of [-1,1]){
  let prev=row
  for(let n=i+step;n>=0&&n<rows.length;n+=step){
   const r=rows[n]
   if(r.round!==row.round||(r.tick-prev.tick)*step<0||r.multiple)break
   const gap=step<0?(row.tick-r.tick)/hz-(r.finish-r.offset):(r.tick-row.tick)/hz-(row.finish-row.offset)
   if(gap>=pad)break
   if(!r.dismissed)nearby.push(r)
   prev=r
  }
 }
 return nearby.sort((a,b)=>a.offset-b.offset)
}
function speechSamples(raw,start,size){
 const out=new Int16Array(Math.max(17600,size))
 let audible=false
 for(let j=0;j<size;j++){
  out[j]=Math.round(Math.max(-1,Math.min(1,raw[start+j]))*32767)
  if(out[j])audible=true
 }
 return audible?out:null
}
function voiceWords(s){
 return s.normalize('NFKC').toLowerCase().replace(/['’]/gu,'').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()
}
function voiceRules(extra,wide=false){
 const groups={
  threat:'kill yourself|go kill yourself|kys|i will kill you in real life|i will find where you live|i will rape you|ta livet av dig|gå och dö|jag ska våldta dig|jag ska döda dig på riktigt',
  slur:'nigger|nigga|faggot|retard|retarded|neger|jävla bög|jävla invandrare|go back to your country|åk tillbaka till ditt land',
  sexual:'suck my dick|suck my cock|sug min kuk|sug kuk|suga min kuk|sug av mig',
  insult:'fuck you|fuck off|shut the fuck up|fucking idiot|piece of shit|motherfucker|you are trash|you suck|youre trash|you are useless|youre useless|stupid bitch|håll käften|håll din käft|jävla idiot|dra åt helvete|jävla hora|din hora|du suger|du är värdelös',
  custom:extra.split(',').join('|')
 }
 if(wide){
  const terms=['fuck u','fuck ya','fuk you','fck you','fk you','f you','f k you','fuckyou','fuck your self','go fuck yourself','din jävla idiot','knulla din syster','knulla din mamma']
  groups.sexual+='|suck my dik|suck my d'
  groups.insult+='|'+terms.join('|')
 }
 const rules=Object.entries(groups).map(([k,v])=>[k,v.split('|').map(voiceWords).filter(Boolean)])
 rules.wide=wide
 return rules
}
function voiceHits(text,rules){
 const line=' '+voiceWords(text)+' '
 const family=rules.wide&&/ (?:fuck|fuk|fck|fack|fucking|fucked|fk|f|f k) (?:you|your|ur|yo|ya|u) (?:sisters?|mother|mom|mum|brother|father|dad|family) /.test(line)
 return rules.filter(([key,terms])=>(family&&key==='insult')||terms.some(t=>line.includes(' '+t+' '))).map(([k])=>k)
}
// Use a single roster across side switches. Never mix starting and final sides.
function voiceTeams(match){
 const rec=match.Replay,players=Object.values(match.Players),sides=new Map()
 const first=rec?.Rounds?.findLast(r=>r.Num===1&&r.Live>0&&r.End>r.Live)
 if(first)for(const f of rec.Frames||[]){
  if(f[0]<first.Start)continue
  if(f[0]>first.End)break
  for(let i=1;i+6<f.length;i+=7){
   const id=rec.IDs?.[f[i]],side=f[i+4]
   if(id&&(side===2||side===3)&&!sides.has(id))sides.set(id,side)
  }
 }
 const starting=[...sides.values()].includes(2)&&[...sides.values()].includes(3)
 if(!starting)return {starting:false,sides:new Map(players.map(p=>[p.ID,p.Side]))}
 // Infer later arrivals only when all known players agree on the mapping.
 const orientation=new Set(players.filter(p=>sides.has(p.ID)&&[2,3].includes(p.Side)).map(p=>p.Side===sides.get(p.ID)))
 if(orientation.size===1)for(const p of players){
  if(!sides.has(p.ID)&&[2,3].includes(p.Side))sides.set(p.ID,orientation.has(true)?p.Side:5-p.Side)
 }
 return {starting,sides}
}
function voiceScope(list,key,sides,me,selectedIDs,exclude){
 return list.filter(p=>{
  if(exclude&&me&&p.ID===me)return false
  if(key==='all')return true
  if(key==='custom')return selectedIDs.has(p.ID)
  const side=sides?sides.get(p.ID):p.Side
  if(key==='ct'||key==='t')return side===(key==='ct'?3:2)
  if(key==='mine'||key==='other'){
   const own=sides.get(me)
   return [2,3].includes(own)&&side===(key==='mine'?own:5-own)
  }
  return p.ID===key
 })
}
function voiceMissing(p,item,accept){
 if(item&&!item.covered)return []
 return p.Marks.map((m,i)=>i).filter(i=>accept(p.Marks[i].Round)&&!item?.covered.has(i))
}
// Look across a short line break in a single recording only. The hint is
// independent of captions, bookmarks and the evidence selected for a report.
function voiceCandidates(rows,rules,wide){
 const result=[]
 for(const row of rows){
  const text=row.caption??row.text
  const found=voiceHits(text,rules)
  let continuation=''
  if(wide&&!found.length&&!row.dismissed&&!row.multiple){
   const next=rows[result.length+1]
   if(next&&row.mark!=null&&next.mark===row.mark&&next.round===row.round&&!next.dismissed&&!next.multiple&&
     next.offset>=row.finish-.02&&next.offset-row.finish<=.65){
    const tail=next.caption??next.text
    const own=voiceHits(tail,rules)
    const joined=voiceHits(text+' '+tail,rules).filter(k=>!own.includes(k))
    if(joined.length){found.push(...joined);continuation=tail}
   }
  }
  result.push({row,text,found,continuation})
 }
 return result
}

// Estimate per-process overhead and extra decoding work separately. A short
// voice burst still loads the model and processes one padded Whisper window.
function reviewTiming(requests){
 let remaining=0,work=0,finished=0,skipped=0,cold=true
 const rates=[],activity=[]
 const cost=seconds=>Math.ceil(seconds/30)*.8+seconds*.08
 const plans=requests.map(({p,missing})=>new Map(missing.map(i=>{
  const seconds=Math.max(1.1,(p.Marks[i+1]?.Offset??p.Seconds)-p.Marks[i].Offset)
  const weight=cost(seconds)
  remaining++;work+=weight
  return [i,weight]
 })))
 const total=remaining
 let active=null
 function begin(key,now,plan){
  active={key,now,weight:plan?.get(key)}
 }
 function complete(plan,key,now,audible){
  const weight=plan.get(key)
  if(weight===undefined)return
  activity.push(audible?1:0)
  if(activity.length>40)activity.shift()
  if(audible&&active?.key===key){
   const dt=(now-active.now)/1000
   if(dt>0){
    // Do not extrapolate cold model startup to every item in the queue.
    if(cold)cold=false
    else{
     rates.push(dt/weight)
     if(rates.length>21)rates.shift()
    }
   }
  }
  active=null
  plan.delete(key);finished++;remaining--;work-=weight
 }
 function close(plan){
  active=null
  for(const w of plan.values()){remaining--;work-=w;skipped++}
  plan.clear()
 }
 function estimate(now){
  const running=active?Math.max(0,(now-active.now)/1000):0
  let seconds=null
  if(rates.length>=5&&remaining>0){
   const sorted=[...rates].sort((a,b)=>a-b)
   const trim=Math.floor(sorted.length/5)
   const middle=sorted.slice(trim,-trim)
   const rate=middle.reduce((a,b)=>a+b,0)/middle.length
   // Silent segments bypass Whisper. Smooth the early fraction toward audible.
   const fraction=(activity.reduce((a,b)=>a+b,0)+4)/(activity.length+4)
   const current=active?.weight||0
   const future=Math.max(0,work-current)*fraction*rate
   seconds=future+Math.max(0,current*rate-running)
  }
  return {total,finished,skipped,remaining,seconds:seconds>0?Math.ceil(seconds):null}
 }
 return {plans,begin,complete,close,estimate}
}

function reviewDuration(seconds){
 if(seconds==null)return null
 const step=seconds>=300?30:seconds>=60?10:5
 return Math.max(step,Math.round(seconds/step)*step)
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
 <div class=spBar id=vsLimits>
 <label>${tr('From round','Från runda')} <select id=vsFrom></select></label>
 <label>${tr('To round','Till runda')} <select id=vsTo></select></label>
 <label><input id=vsExclude type=checkbox> ${tr('Exclude myself','Uteslut mig')}</label>
 <label><input id=vsWide type=checkbox checked> ${tr('Broader matching','Bredare sökning')}</label>
 <small>${tr('Includes spelling variants and nearby lines in one recording. May give extra false hits.','Tar med stavningsvarianter och närliggande rader i samma inspelning. Kan ge fler felträffar.')}</small>
 <small id=vsIdentity></small></div>
 <div id=vsChoices hidden></div>
 <small hidden id=vsRoster aria-live=polite style="overflow-wrap:anywhere"></small>
 <div class=spBar>
 <input id=vsWords type=search autocomplete=off maxlength=400 placeholder="${tr('Extra words or phrases, comma separated','Egna ord eller fraser, separera med komma')}">
 <select id=vsFilter aria-label="${tr('Category','Kategori')}"></select></div>
 <progress id=vsProgress hidden></progress><small id=vsStatus role=status></small><small id=vsMissing></small>
 <label id=vaHidden hidden><input type=checkbox id=vaShow> ${tr('Show dismissed','Visa avfärdade')} <small id=vaCount></small></label>
 <div id=vsSummary hidden></div>
 <div id=vsRows></div></div></details>`
 $('vaShow').onchange=()=>{limit=40;drawHits()}
 const cats={all:tr('All matches','Alla träffar'),threat:tr('Threats or self-harm','Hot eller självskada'),slur:tr('Slurs','Skällsord'),sexual:tr('Sexual language','Sexuellt språk'),insult:tr('Insults','Förolämpningar'),custom:tr('My terms','Mina sökord')}
 for(const [k,v] of Object.entries(cats))$('vsFilter').add(new Option(v,k))
 for(const [k,v] of Object.entries(options))$('vsLang').add(new Option(v,k))
 let batch=null,activeMatch=null,limit=40
 const tracks=()=>Object.values(data?.Players||{}).filter(p=>p.Seconds>0&&p.Marks?.length)
 const picker=$('vsPlayer')
 let teams,me='',manual=new Set()
 const exclude=$('vsExclude'),from=$('vsFrom'),to=$('vsTo')
 const accepts=r=>(!from.value||r>=+from.value)&&(!to.value||r<=+to.value)
 const members=key=>voiceScope(tracks(),key,teams?.sides,me,manual,exclude.checked)
 const scope=()=>members(picker.value).filter(p=>p.Marks.some(m=>accepts(m.Round)))
 const playerLabel=p=>p.Name+(tracks().some(v=>v!==p&&v.Name===p.Name)?' · '+p.ID:'')
 function setBounds(changed){
  if(+from.value>+to.value&&to.value){
   if(changed===from)to.value=from.value
   else from.value=to.value
  }
  chooseScope()
 }
 from.onchange=()=>setBounds(from)
 to.onchange=()=>setBounds(to)
 exclude.onchange=chooseScope
 choose.onclick=()=>{
  if(scan.hidden)return
  matchViews.open('review',false)
  $('vsDetails').open=true
  scan.scrollIntoView({block:'nearest'})
  if(batch)$('vsStop').focus({preventScroll:true})
  else picker.focus({preventScroll:true})
 }
 function chooseScope(){
  const group=['ct','t','mine','other','custom','all'].includes(picker.value)
  const roster=$('vsRoster'),subset=scope()
  $('vsChoices').hidden=picker.value!=='custom'
  for(const input of $('vsChoices').querySelectorAll('input')){
   input.disabled=exclude.checked&&input.value===me
   input.checked=!input.disabled&&manual.has(input.value)
  }
  roster.hidden=!group
  roster.textContent=group&&subset.length?subset.length+(subset.length===1?tr(' voice',' röst'):tr(' voices',' röster'))+' · '+subset.map(playerLabel).join(', '):''
  limit=40;$('vsProgress').hidden=true;$('vsMissing').textContent=''
  $('vsStatus').textContent=!tracks().length?tr('No recorded voices.','Inga inspelade röster.'):
   picker.value&&!subset.length?tr('No voices selected with audio in this range.','Inga valda röster med ljud i intervallet.'):
   !picker.value?tr('Choose a player, a team or all voices. Nothing starts until you press Start review.','Välj en spelare, ett lag eller alla röster. Inget startar förrän du trycker på Starta granskning.'):''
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
  if(selected&&!scan.hidden&&(!picker.value||scope().includes(selected))){
   const rules=voiceRules($('vsWords').value,$('vsWide').checked),kind=$('vsFilter').value
   for(const {row,found} of voiceCandidates(cache.get(selected)?.rows||[],rules,$('vsWide').checked)){
    if(row.dismissed||!accepts(row.round))continue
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
  const rules=voiceRules($('vsWords').value,$('vsWide').checked),kind=$('vsFilter').value,hits=[]
  const subset=scope(),ready=subset.filter(p=>cache.has(p))
  let hidden=0
  for(const p of ready)for(const {row,text,found,continuation} of voiceCandidates(cache.get(p).rows,rules,$('vsWide').checked)){
   if(!accepts(row.round))continue
   if(row.dismissed){hidden++;if(!$('vaShow').checked)continue}
   if(found.length&&(kind==='all'||found.includes(kind)))hits.push({p,row,text,found,continuation})
  }
  $('vaHidden').hidden=!hidden;$('vaCount').textContent='('+hidden+')'
  hits.sort((a,b)=>a.row.tick-b.row.tick)
  function summary(){
   const panel=$('vsSummary')
   panel.replaceChildren();panel.hidden=!ready.length
   if(panel.hidden)return
   const head=el('div','')
   for(const name of [tr('Player','Spelare'),tr('Possible matches','Möjliga träffar'),tr('Reviewed','Granskade')])head.append(el('small',name))
   panel.append(head)
   for(const p of subset){
    const lines=hits.filter(h=>h.p===p),item=cache.get(p)
    const complete=item&&!item.partial&&!voiceMissing(p,item,accepts).length
    const row=el('div','')
    row.append(el('span',playerLabel(p)),el('b',(!item?'—':lines.length+(complete?'':tr(' · Partial',' · Delvis')))),el('span',item?lines.filter(h=>h.row.reviewed).length+' / '+lines.length:'—'))
    panel.append(row)
   }
  }
  summary()
  const list=$('vsRows');list.replaceChildren()
  const target=picker.value==='custom'?tr('Selected players','Valda spelare')+' ('+subset.length+')':picker.value?picker.selectedOptions[0].text.replace(/\(\d+\)$/, '('+subset.length+')'):tracks().length+tr(' voice tracks',' röstspår')
  $('vsTotal').textContent=target+(ready.length?' · '+hits.length+tr(' possible matches',' möjliga träffar'):'')
  if(ready.length&&!hits.length)list.append(el('small',tr('No matches in the available transcripts for this filter.','Inga träffar i tillgängliga utskrifter med det här filtret.')))
  for(const {p,row,text,found,continuation} of hits.slice(0,limit)){
   const line=el('div',''),desc=el('div',''),listen=el('button',tr('▶ Listen','▶ Lyssna')),open=el('button',tr('Review','Granska'))
   line.className='spRow'
   desc.append(el('b',p.Name+' · R'+row.round+' · Tick ≈ '+row.tick),el('span',text),el('small',found.map(k=>cats[k]).join(' · ')))
   if(continuation)desc.append(el('small',tr('Next line · ','Nästa rad · ')+continuation))
   listen.onclick=()=>{select(p);play(row,!!continuation)}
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
   const label=el('label',''),seen=document.createElement('input')
   seen.type='checkbox';seen.checked=!!row.reviewed
   seen.onchange=()=>{row.reviewed=seen.checked;summary()}
   label.append(seen,tr(' Reviewed',' Granskad'))
   line.append(listen,desc,accuracy(p,row,desc),open,label)
   if(!continuation&&!row.dismissed&&!row.multiple&&!window.deviceOptions.Custom.Hidden?.report){
    const btn=el('button',tr('Quick report','Snabbrapport'))
    btn.className='qrOpen';btn.onclick=()=>quickOpen(p,row);line.append(btn)
   }
   line.append(dismiss,csButtons(row.tick));list.append(line)
  }
  if(hits.length>limit){const more=el('button',tr('Show more','Visa fler'));more.onclick=()=>{limit+=40;drawHits()};list.append(more)}
 }
 function locks(){
  for(const b of document.querySelectorAll('.vaCheck'))b.disabled=!!batch||!!task||!!checking&&b.textContent!==tr('Cancel check','Avbryt kontroll')
  $('vsGo').disabled=!!checking||!!task||!scope().length
  for(const input of [from,to,...$('vsChoices').querySelectorAll('input')])input.disabled=!!batch||(input.type==='checkbox'&&exclude.checked&&input.value===me)
  exclude.disabled=!!batch||!me
  picker.disabled=!!batch||!tracks().length
  $('vsGo').textContent=picker.value==='all'?tr('Scan all voices','Granska alla röster'):tr('Start review','Starta granskning')
  $('vsGo').hidden=$('vsLang').disabled=!!batch;$('spRun').disabled=!!batch||!!checking
  $('vsStop').hidden=!batch;$('spClear').disabled=!!batch||!!checking
 }
 function stopScan(){
  batch?.abort();batch=null;$('vsProgress').hidden=true;locks();if(qr)$('qrCheck').disabled=!!checking
 }
 function scanSettings(){
  const hide=!!window.deviceOptions.Custom.Hidden?.speech
  choose.hidden=scan.hidden=hide
  if(hide||window.deviceOptions.Custom.Hidden?.report)endQuick()
  if(hide){stopCheck();stopScan();$('vsDetails').open=false}
  if(data&&activeMatch===data&&me!==profileID()){stopScan();activeMatch=null;initScan()}
 }
 function profileID(){
  const id=window.deviceOptions.Custom.MyID
  return id&&data?.Players?.[id]?id:''
 }
 function initScan(){
  scanSettings()
  if(data&&activeMatch!==data){
   activeMatch=data;teams=voiceTeams(data);me=profileID();manual=new Set()
   exclude.checked=false
   $('vsIdentity').textContent=me?data.Players[me].Name:tr('My team and exclusion need a matching SteamID64 in Settings.','Mitt lag och uteslutning kräver ett matchande SteamID64 i Inställningar.')
   const max=Math.max(1,...(data.Replay?.Rounds||[]).map(r=>r.Num),...tracks().flatMap(p=>p.Marks.map(m=>m.Round)))
   for(const box of [from,to]){
    box.replaceChildren(new Option(tr('Any','Alla'),''))
    for(let i=1;i<=Math.min(max,500);i++)box.add(new Option('R'+i,i))
   }
   $('vsChoices').replaceChildren()
   const list=tracks().sort((a,b)=>a.Slot-b.Slot)
   picker.replaceChildren(new Option(tr('Choose voice…','Välj röst…'),''))
   picker.options[0].disabled=true
   if(list.length)picker.add(new Option(tr('All voices','Alla röster')+' ('+list.length+')','all'))
   if(list.length)picker.add(new Option(tr('Select several players…','Välj flera spelare…'),'custom'))
   for(const key of ['mine','other','ct','t']){
    const count=members(key).length
    if(!count)continue
    const label=key==='mine'?tr('My team','Mitt lag'):key==='other'?tr('Enemy team','Motståndarlaget'):
     (teams.starting?tr('Started as ','Började som '):tr('Match stats · ','Matchstatistik · '))+key.toUpperCase()
    picker.add(new Option(label+' ('+count+')',key))
   }
   for(const p of list){
    const label=el('label',''),input=document.createElement('input')
    input.type='checkbox';input.value=p.ID
    input.onchange=()=>{if(input.checked)manual.add(p.ID);else manual.delete(p.ID);chooseScope()}
    label.append(input,playerLabel(p));$('vsChoices').append(label)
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
  const requests=queue.map(p=>{
   const old=cache.get(p)
   const retry=old&&!old.partial&&!old.rows.length&&old.lang!==lang
   return {p,retry,missing:voiceMissing(p,retry?null:old,accepts)}
  })
  const clock=reviewTiming(requests),started=performance.now()
  let message=''
  function refreshEstimate(){
   if(batch!==job)return
   const {finished,total,remaining,seconds,skipped}=clock.estimate(performance.now())
   bar.max=total||1;bar.value=finished+skipped
   const rounded=reviewDuration(seconds)
   const eta=rounded==null?tr('Estimating…','Beräknar…'):tr('About ','Cirka ')+time(rounded)+tr(' left',' kvar')
   const scopeLabel=queue.length>1?tr('Entire queue','Hela kön'):tr('Selected voice','Vald röst')
   $('vsStatus').textContent=message+(remaining?' · '+scopeLabel+' · '+(finished+skipped)+' / '+total+tr(' segments · ',' segment · ')+eta:'')
  }
  const ticker=setInterval(refreshEstimate,1000)
  job.signal.addEventListener('abort',()=>clearInterval(ticker),{once:true})
  $('vsDetails').open=true;locks();bar.hidden=!clock.estimate(0).total;$('vsMissing').textContent=''
  for(const [index,{p,missing,retry}] of requests.entries()){
   const plan=clock.plans[index]
   const status=msg=>{message=(queue.length>1?(done+1)+' / '+queue.length+' · ':'')+msg;refreshEstimate()}
   status(p.Name)
   try{
    let item=retry?null:cache.get(p)
    if(item?.partial)partial++
    else{
     if(missing.length){
      const ids=new Set(missing)
      const fresh=await recognize(p,0,p.Seconds,lang,job.signal,status,false,ids,{begin:i=>clock.begin(i,performance.now(),plan),end:(i,audible)=>clock.complete(plan,i,performance.now(),audible)})
      if(batch!==job)return
      const covered=new Set([...(item?.covered||[]),...missing])
      const rows=[...(item?.rows||[]),...fresh.rows].sort((a,b)=>a.offset-b.offset)
      const label=tr('Scanned segments','Granskade segment')+' · '+covered.size+' / '+p.Marks.length
      item={rows,covered,label,lang}
      cache.set(p,item)
      if(owner===p){say(label);render()}
      drawHits()
     }
     if(!item.rows.some(r=>accepts(r.round)))empty++
    }
   }catch(e){
    if(batch!==job)return
    failed.push(p.Name+' ('+e.message.slice(0,60)+')')
    $('vsMissing').textContent=tr('Failed · ','Misslyckades · ')+failed.join(', ')
   }
   if(batch!==job)return
   clock.close(plan);done++
  }
  clearInterval(ticker)
  bar.value=bar.max
  bar.hidden=!!failed.length||!clock.estimate(0).total
  batch=null;locks();if(qr)$('qrCheck').disabled=!!checking
  $('vsStatus').textContent=tr('Finished · ','Klart · ')+(done-failed.length-partial)+' / '+queue.length+tr(' voices in range · No speech detected: ',' röster i intervallet · Utan upptäckt tal: ')+empty+
   (partial?tr(' · Partial clips skipped: ',' · Delklipp hoppades över: ')+partial:'')+
   tr(' · Elapsed ',' · Tidsåtgång ')+time(Math.floor((performance.now()-started)/1000))+
   tr(' · Existing transcripts reused. Clear a transcript to retry or change language.',' · Befintliga utskrifter återanvänds. Rensa en utskrift för att försöka igen eller byta språk.')
 }
 $('vsGo').onclick=scanAll
 $('vsStop').onclick=()=>{stopScan();$('vsStatus').textContent=tr('Cancelled. Completed transcripts kept.','Avbruten. Färdiga utskrifter finns kvar.')}
 let filterDelay
 $('vsWords').oninput=()=>{clearTimeout(filterDelay);filterDelay=setTimeout(()=>{limit=40;drawHits()},150)}
 $('vsWide').onchange=$('vsFilter').onchange=()=>{limit=40;drawHits()}

 let lastDecode=null
 async function recognize(who,a,b,lang,signal,notify,verify=false,ids=null,progress=null){
   let raw=lastDecode?.who===who?lastDecode.ref.deref():null
   if(!raw){
    const res=await fetch('voice/'+who.ID+'?key='+data.Key,{signal})
    if(!res.ok)throw Error('audio')
    const decoded=await new OfflineAudioContext(1,1,16000).decodeAudioData(await res.arrayBuffer())
    signal.throwIfAborted()
    raw=decoded.getChannelData(0)
    if(typeof WeakRef==='function')lastDecode={who,ref:new WeakRef(raw)}
   }
   const parts=speechLayout(who.Marks,a,Math.min(b,raw.length/16000)).filter(part=>!ids||ids.has(part.i))
   const length=parts.reduce((n,p)=>n+p.size,0)
   if(length>1800*16000||!length)throw Error('length')
   const rows=[]
   for(const [i,part] of parts.entries()){
    signal.throwIfAborted()
    notify(progress?who.Name:who.Name+' · '+tr('Segment ','Segment ')+(i+1)+' / '+parts.length)
    // Only trailing silence is padded. Never use words from an adjacent mark.
    const samples=speechSamples(raw,part.src,part.size)
    if(!samples){progress?.end(part.i,false);continue}
    progress?.begin(part.i)
    const response=await fetch('transcribe?lang='+lang+(verify?'&verify=1':''),{method:'POST',headers:{'X-DemoCue':'1'},body:samples,signal})
    if(!response.ok)throw Error((await response.text()).trim())
    const lines=await response.json()
    signal.throwIfAborted()
    rows.push(...speechMap(lines,part,data.Replay?.Rate||64));progress?.end(part.i,true)
   }
   const label=rows.length?options[lang]+' · '+stamp(a)+' – '+stamp(b)+' · '+tr('Voice track time · approximate ticks','Tid i röstspåret · ungefärliga ticks'):tr('No speech detected. Try a specific language or longer selection.','Inget tal hittades. Prova att välja språk eller ett längre intervall.')
   return {rows,label,lang}
 }
 function stopPlay(){
  if(timer!==null){clearInterval(timer);timer=null;audio.pause()}
 }
 function play(row,context=false,pad=5){
  const [lo,hi]=speechWindow(selected,row,data.Replay?.Rate||64,context,pad)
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
 // Keep proposed edits separate from the transcript until the user applies them.
 const quick=el('dialog','')
 quick.id='quickReview';quick.setAttribute('aria-labelledby','qrTitle')
 quick.innerHTML=`
 <div class="spBar"><strong id=qrTitle>${tr('Quick report','Snabbrapport')}</strong><button id=qrClose>${tr('Close','Stäng')}</button></div>
 <div id=qrWho></div>
 <div class=spBar><button id=qrPlay class=primary>${tr('▶ Listen with context','▶ Lyssna med sammanhang')}</button>
 <button id=qrPause>${tr('Stop','Stoppa')}</button>
 <label>${tr('Context','Tidsmarginal')} <select id=qrPad></select></label></div>
 <p>${tr('Nearby speech from this player in the same round. Pauses are shortened. Choose which lines to quote.','Närliggande tal från spelaren i samma runda. Pauser är förkortade. Välj vilka repliker du vill citera.')}</p>
 <div id=qrLines></div>
 <div class=spBar><button id=qrCheck>${tr('Recheck main line','Kontrollera huvudrepliken')}</button><small id=qrResult role=status></small></div>
 <div class=spBar><select id=qrReason aria-label="${tr('Reason','Anledning')}"></select>
 <label><input id=qrSubs type=checkbox> ${tr('Reviewed subtitles','Granskade undertexter')}</label></div>
 <small id=qrStats role=status></small>
 <label class=qrConfirm><input type=checkbox id=qrOK> ${tr('I listened and checked the selected wording.','Jag har lyssnat och kontrollerat de valda citaten.')}</label>
 <div class=spBar><button id=qrDismiss>${tr('Dismiss match','Avfärda träff')}</button>
 <button id=qrDraft>${tr('Add to draft','Lägg i utkast')}</button>
 <button class=primary id=qrPreview>${tr('Add & preview','Lägg till och förhandsvisa')}</button></div>
 <small>${tr('Changes stay local. Preview includes earlier draft markers and applies this margin to all clips.','Ändringarna stannar lokalt. Förhandsvisningen inkluderar tidigare markeringar och använder denna marginal för alla klipp.')}</small>`
 document.body.append(quick)
 let qr=null
 function endQuick(){
  if(!qr)return
  stopPlay();audio.pause()
  if(checking?.row===qr.row){stopCheck();updateCheck()}
  qr=null;quick.close();$('qrLines').replaceChildren();$('qrWho').textContent=$('qrResult').textContent=$('qrStats').textContent=''
 }
 quick.oncancel=e=>{e.preventDefault();endQuick()}
 quick.onkeydown=e=>e.stopPropagation()
 $('qrClose').onclick=endQuick
 $('qrPause').onclick=()=>{stopPlay();audio.pause()}
 $('qrPlay').onclick=()=>{if(qr)play(qr.row,true,+$('qrPad').value)}
 $('qrDismiss').onclick=()=>{qr.row.dismissed=true;endQuick();drawHits()}
 function qrOptions(){
  return {pad:+$('qrPad').value,reason:$('qrReason').value,subs:$('qrSubs').checked,compact:!!drafts[selected.ID].compact}
 }
 function qrPicked(){
  return qr.visible.filter(r=>qr.chosen.has(r)).map(r=>({...r,review:qr.edits.get(r)}))
 }
 function qrEstimate(){
  if(!qr)return
  const lines=qrPicked(),o=qrOptions(),b=reportUI.planBatch(lines,o.pad,o.reason,o.compact)
  const video=b?.video&&b.cuts
  let info=''
  if(!lines.length)info=tr('Select a line.','Välj en replik.')
  else if(!b)info=tr('Use 1–120 characters per quote.','Ange 1–120 tecken per citat.')
  else if(!b.added.length)info=tr('Already in this draft.','Finns redan i utkastet.')
  else if(b.rows.length>30||b.chars>1000)info=tr('Draft limit exceeded. Shorten your selection.','Utkastet är för långt. Korta urvalet.')
  const locked=!!info||!!checking||!$('qrOK').checked
  $('qrDraft').disabled=locked
  $('qrPreview').disabled=locked||!video
  $('qrSubs').disabled=!video
  $('qrStats').textContent=info||[b.added.length+tr(b.added.length===1?' new line':' new lines',b.added.length===1?' ny rad':' nya rader'),b.chars+' / 1 000',video?b.cuts.length+tr(b.cuts.length===1?' clip · ':' clips · ',' klipp · ')+b.duration.toFixed(1)+' s':tr('Draft only • check voice volume and replay limits','Bara utkast • kontrollera volym och replaygränser'),b.duplicates?tr('Existing times skipped','Befintliga tider hoppas över'):''].filter(Boolean).join('   ·   ')
 }
 function qrReset(){$('qrOK').checked=false;qrEstimate()}
 function qrRender(){
  const {p,row,edits,chosen}=qr
  qr.visible=quickContext(cache.get(p).rows,row,data.Replay?.Rate||64,+$('qrPad').value)
  $('qrLines').replaceChildren()
  for(const r of qr.visible){
   if(!edits.has(r))edits.set(r,r.caption??r.text)
   const wrap=el('div',''),check=el('input',''),btn=el('button','▶ '+stamp(r.offset)),field=el('input','')
   wrap.className=r===row?'qrMain':''
   check.type='checkbox';check.checked=chosen.has(r)
   check.ariaLabel=tr('Quote','Citera')+' '+stamp(r.offset)
   check.onchange=()=>{if(check.checked)chosen.add(r);else chosen.delete(r);qrReset()}
   btn.onclick=()=>play(r)
   field.type='text';field.maxLength=120;field.value=edits.get(r);field.autocomplete='off'
   field.ariaLabel=tr('Edit quote','Ändra citat')+' '+stamp(r.offset)
   const original=el('small',tr('Original transcript • ','Ursprunglig utskrift • ')+r.text)
   original.className='qrOriginal';original.hidden=field.value===r.text
   field.oninput=()=>{edits.set(r,field.value);original.hidden=field.value===r.text;qrReset()}
   wrap.append(check,btn,field,original);$('qrLines').append(wrap)
  }
  qrReset()
  const main=$('qrLines').querySelector('.qrMain')
  if(main)$('qrLines').scrollTop=main.offsetTop-$('qrLines').offsetTop-60
 }
 $('qrPad').onchange=()=>{stopPlay();qrRender()}
 $('qrOK').onchange=$('qrReason').onchange=qrEstimate
 function qrWarning(){
  if(!qr)return
  const r=qr.row
  $('qrResult').textContent=r.checkError?tr('Recheck failed','Kontrollen misslyckades'):r.second===undefined?(r.short?tr('Very short line. Verify by ear.','Kort replik. Kontrollera ljudet.'):''):!r.second?tr('No speech on second pass','Inget tal vid andra försöket'):voiceWords(r.second)===voiceWords(r.text)?tr('Same wording. Check the audio.','Samma ord. Kontrollera ljudet.'):tr('Different wording • ','Annan lydelse • ')+r.second
 }
 $('qrCheck').onclick=async()=>{
  const state=qr
  $('qrCheck').disabled=true
  $('qrResult').textContent=tr('Checking…','Kontrollerar…')
  const work=recheck(state.p,state.row);qrReset();await work
  if(qr===state){$('qrCheck').disabled=false;qrWarning();qrReset()}
 }
 function quickOpen(p,row){
  if(task||checking){$('vsStatus').textContent=tr('Finish or cancel the current check first.','Avsluta eller avbryt pågående kontroll först.');return}
  if(row.dismissed||!cache.get(p)?.rows.includes(row))return
  stopPlay();halt();audio.pause();select(p)
  qr={p,row,edits:new Map(),chosen:new Set([row])}
  const d=drafts[p.ID]
  $('qrWho').textContent=p.Name+' · R'+row.round+' · Tick ≈ '+row.tick
  for(const [to,from] of [['qrReason','evCategory'],['qrPad','evPad']])$(to).replaceChildren(...Array.from($(from).options,o=>new Option(o.text,o.value)))
  $('qrPad').value=d.pad||5;$('qrReason').value=d.reason||'';$('qrSubs').checked=!!d.reviewSubs
  $('qrCheck').disabled=!!batch
  quick.showModal();qrRender();qrWarning()
 }
 function qrApply(preview){
  if(!qr||selected!==qr.p||!$('qrOK').checked||checking)return
  const lines=qrPicked(),o=qrOptions()
  if(!lines.length)return
  stopPlay();audio.pause()
  if(reportUI.applyBatch(lines,{...o,preview:false,textOnly:!preview})){
   endQuick()
   if(preview)$('evPreview').click()
  }
 }
 $('qrDraft').onclick=()=>qrApply(false)
 $('qrPreview').onclick=()=>qrApply(true)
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
  endQuick();clearTimeout(filterDelay)
  teams=null;me='';manual.clear();$('vsChoices').replaceChildren();$('vsSummary').replaceChildren();$('vsRoster').textContent='';lastDecode=null;flagPlayer=null;ranges=[];flags.hidden=true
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
