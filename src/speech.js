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
function speechLayout(marks,start,finish,ids=null){
 const parts=[]
 // Sparse verification requests must still use the original next mark.
 const sparse=ids&&ids.size*4<marks.length
 const sequence=sparse?[...ids].sort((a,b)=>a-b):marks.keys()
 for(const i of sequence){
  if(ids&&!sparse&&!ids.has(i))continue
  const m=marks[i]
  if(!m)continue
  const lo=Math.max(m.Offset,start),hi=Math.min(marks[i+1]?.Offset??finish,finish)
  const src=Math.round(lo*16000),size=Math.round(hi*16000)-src
  if(size>0)parts.push({src,size,m,i})
 }
 return parts
}
// Suppress standalone decoder annotations only. Preserve words around real speech.
function speechAnnotation(text){
 return /^\[[MS]\]$/iu.test(text.trim())||/^(?:\[|\()(?:blank[ _]audio|no[ _]speech|silence|inaudible|(?:upbeat |background )?music|applause|laughter)(?:\]|\))[.!]?$/iu.test(text.trim())
}
function speechMap(lines,part,rate){
 const result=[],base=part.src/16000,end=(part.src+part.size)/16000
 for(const line of lines){
  const pad=(part.pad||0)/16000
  const offset=base+Math.max(0,line.Start-pad),finish=Math.min(end,base+line.End-pad)
  if(!(finish>offset)||!line.Text.trim()||speechAnnotation(line.Text))continue
  const tick=part.m.Tick+Math.max(0,Math.round((offset-part.m.Offset)*rate))
  result.push({offset,finish,tick,round:part.m.Round,mark:part.i,text:line.Text,short:finish-offset<.7})
 }
 return result
}
// Voice-track gaps are compressed. Include nearby recordings only inside the
// requested demo-time window, without jumping into a distant conversation.
// A repetition warning is a listening cue, not a probability.
function translationRepeats(text){
 const words=voiceWords(text).split(' ')
 if(scanRepetition([{text}]))return true
 const seen=new Set()
 for(let i=0;i+4<=words.length;i++){
  const phrase=words.slice(i,i+4).join(' ')
  if(seen.has(phrase))return true
  seen.add(phrase)
 }
 return false
}
// Translation always uses the unmodified recording, never captions or
// alternative Whisper text. Clamp clipped transcripts to the loaded clip.
function translationRange(player,row,item){
 const mark=player.Marks[row.mark]
 if(!mark||row.multiple)return null
 let lo=mark.Offset,hi=player.Marks[row.mark+1]?.Offset??player.Seconds
 if(item.partial){
  const lines=item.rows.filter(x=>x.mark===row.mark)
  if(!lines.length)return null
  lo=Math.max(lo,Math.min(...lines.map(x=>x.offset)))
  hi=Math.min(hi,Math.max(...lines.map(x=>x.finish)))
 }
 return hi>lo?[lo,hi]:null
}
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
// Input follows match tick order. Audio offsets alone omit pauses between marks.
function voiceIncidents(hits,hz,enabled=true){
 const groups=[],last=new Map()
 for(const hit of hits){
  const {p,row:r}=hit,m=p.Marks?.[r.mark]
  const usable=enabled&&!r.dismissed&&!r.multiple&&r.round>0&&m?.Round===r.round&&
   Number.isInteger(r.mark)&&Number.isFinite(r.tick)&&Number.isFinite(r.offset)&&r.finish>r.offset
  const group=last.get(p),prev=group?.at(-1).row
  let join=usable&&prev&&prev.round===r.round&&r.tick>=prev.tick&&r.tick-group[0].row.tick<=10*hz&&
   r.mark>=prev.mark&&r.offset>=prev.offset
  if(join)for(let i=prev.mark+1;i<=r.mark;i++){
   const a=p.Marks[i-1],b=p.Marks[i]
   if(b?.Round!==r.round||!(b.Tick>=a.Tick&&b.Offset>=a.Offset)){join=false;break}
  }
  if(join)group.push(hit)
  else{
   const next=[hit]
   groups.push(next)
   if(usable)last.set(p,next)
   else if(!r.dismissed)last.delete(p)
  }
 }
 return groups
}
function incidentWindow(group,hz,pad=0){
 const {p,row}=group[0]
 const lo=speechWindow(p,row,hz,pad>0,pad)[0]
 let hi=lo
 for(const h of group){
  const last=h.endRow||h.row
  hi=Math.max(hi,speechWindow(p,last,hz,pad>0,pad)[1])
 }
 return [lo,hi]
}
function reportableHit({row,found,continuation,alternate}){
 return !row.recovery&&!found.includes('unclear')&&!alternate&&!row.enhanced&&!row.tailCheck&&!continuation&&!row.dismissed&&!row.multiple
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
// Alternate input only. Reject DC and low rumble, then slowly change gain
// (at most +12 dB). Silence padding is removed again by speechMap.
function speechEnhanced(raw,section){
 const n=section.size,pad=2560
 const pcm=new Int16Array(Math.max(17600,n+2*pad))
 let prev=0,high=0,env=0,gain=1,peak=0
 for(let i=0;i<n;i++){
  const x=raw[section.src+i]
  high=.974*(high+x-prev);prev=x
  env=Math.max(Math.abs(high),env*.9996)
  peak=Math.max(peak,env)
  const target=Math.min(4,.78/Math.max(.001,env))
  gain+=(target-gain)*(target<gain?.15:.0005)
  pcm[i+pad]=Math.round(32767*Math.max(-1,Math.min(1,high*gain)))
 }
 return peak>.0001?pcm:null
}
// Split once at the quietest sustained pause. Both pieces retain the
// original mark and all samples. Never join separate CS2 voice packets.
function speechSections(raw,part){
 if(part.size<32000)return [part]
 const step=320,levels=[]
 let peak=0
 for(let i=0;i+step<=part.size;i+=step){
  let sum=0
  for(let j=0;j<step;j++)sum+=raw[part.src+i+j]**2
  levels.push(sum/step);peak=Math.max(peak,sum/step)
 }
 let best=0,cut=0,run=0
 const threshold=Math.min(.0004,peak*.003)
 for(let i=0;i<levels.length;i++){
  if(levels[i]<threshold){run++;continue}
  const mid=(i-Math.ceil(run/2))*step
  if(run>=8&&run>best&&mid>=12800&&part.size-mid>=12800&&levels.slice(0,i-run).some(v=>v>=threshold)){
   best=run;cut=mid
  }
  run=0
 }
 return cut?[{...part,size:cut},{...part,src:part.src+cut,size:part.size-cut}]:[part]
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
// Match complete phrases in the transcript, independently of Whisper's language.
// Explanations are review hints only and never replace the recorded words.
// Each row contains exact phrases, broader regional/ASR variants, then
// standalone expletives and uncertain forms for Aggressive filtering only.
const voicePacks=[
 ['English','you stupid cunt|you fucking idiot|you dumb fuck|you fucking loser|you are a piece of shit|you stupid prick',
 'you bloody wanker|you dumbass|you absolute muppet|you useless twat|you stupid wanker|you fucking clown|you fooking idiot|you fukin idiot|piss off mate',
 'fuck|fucking|shit|bullshit|damn|bitch|asshole|arsehole|wanker|bollocks|cunt|twat|fucker|dickhead|bastard|fuk|fck|fokin|fook|fukin'],
 ['Svenska','ditt jävla svin|din jävla fitta|din jävla tönt|din jävla nolla|du är helt dum i huvudet',
 'din jävla pajas|din jävla mupp|din jävla clown|din jävla idiotjävel|din jävla tomte|du är en sopa|du e en idiot|håll käft din idiot|din jäla idiot|dra åt helvette',
 'fan|fyfan|jävlar|jävla|jäklar|helvete|skit|satan|kuk|fitta|hora|rövhål|piss|jävel|helvette|jäla|förfan'],
 ['Shqip','ta qifsha familjen|ti je idiot|o bir kurve|ta qifsha robt',
 'ta qifsha familjen tane|ti je budall|o kar komplet|ta qifsha ropt|t qifsha ropt|ti je një idiot|o bir i kurvës|ta qifsha motren tende|ta qivsha ropt|ta qivsha nanen',
 'qifsha|qivsha|qivxha|qifsa|shkërdhefsha|kurvë|kurva|pidh|pidhi|kar|qif|qiv|shkardhefsha'],
 ['Русский','ты идиот|ты мудак|ты тупая сука|пошёл на хуй|заткнись дебил|ты кусок дерьма|ты кусок мусора|ты тупой бот|ты бесполезный|ты просто дно|ты тупой дебил|ты ничтожество|ты мусор',
 'ты полный идиот|ты тупица|пошёл ты нахуй|иди ты нахуй|ты ебаный дебил|ty debil|ty idiot|idi na hui|idi na huy|poshol nahuy|ty tupoy bot|ty musor|ты конченый|ты ебаный бот|ты кусок говна|ты тупой баран|ты бездарь',
 'блять|блядь|сука|хуй|нахуй|пиздец|дерьмо|ебать|мудак|бля|пизда|blyat|bljat|suka|cyka|pizdec|pizdets|nahuy|nahui|ебаный|ёбаный|говно|пиздюк|блин|хер'],
 ['Polski','ty idioto jebany|ty głupi chuju|ty kurwo|ty pajacu|ty głupi debilu',
 'ty frajerze|ty pieprzony debilu|ty głupku|jesteś kretynem|spierdalaj stąd|ty jebana kurwo|zamknij ryj|ty chuj u|ty debil u',
 'kurwa|kurwo|kurde|chuj|chuja|jebany|pierdole|pierdolę|gówno|kurewstwo|kurva|kórwa|spierdalaj'],
 ['Türkçe','sen bir salaksın|sen gerizekalısın|sen bir gerizekalısın|seni aptal|seni salak',
 'sen mal mısın|sen geri zekalısın|sen beyinsizsin|seni gerizekalı|sen bir malsın|orospu evladı|siktir ol git|sen aptal sın|sen salak sın',
 'siktir|amk|orospu|piç|bok|sikeyim|sikim|sikerim|yarrak|sıçayım|siktirgit'],
 ['Deutsch','du idiot|du dummkopf|du bist ein arschloch|du stück scheiße|du blödes arschloch|du verdammter bastard',
 'du spast|du depp|du bist so dumm|du scheißkerl|du wixer|du wichser|du huren sohn|du trottel|du voll depp|du blöder sack',
 'scheiße|scheisse|scheiß|scheiss|verdammt|arschloch|wichser|hurensohn|fick|kacke|drecksau'],
 ['Română','ești un cretin|ești o tâmpită|ești un tâmpit|du-te naibii|ești un nenorocit|ești un prost idiot',
 'bă prostule|bă idiotule|ești idiot|du-te în pula mea|du-te dracu mă|ești un bou|ești o javră|mă prostule|bă cretinule|ești un dobitoc',
 'pula|pulă|pizdă|pizda|căcat|dracu|dracului|futuți|futu|rahat|muie|fut|cacat'],
 ['Українська','ти ідіот|ти дебіл|ти тупий бот|ти шматок лайна|ти нікчема|ти довбойоб|ти тупа сука|ти придурок|пішов ти нахуй',
 'ти повний ідіот|ти просто дно|ти сміття|ти тупий дебіл|ти бездарність|ти ідіотка|ty tupyi bot|ty nikchema|pishov ty nakhui',
 'лайно|довбойоб|йобаний|бляха|курва|пиздець|хуйня|дідько']
]
// Keep original spellings and pack identities. The decoder language is
// a hint only. Exact words in other languages still work in mixed speech.
const voiceExpletives=new Map()
for(const [i,[lang,,,terms]] of voicePacks.entries()){
 for(const raw of terms.split('|')){
  const key=voiceFold(raw),entries=voiceExpletives.get(key)||[]
  entries.push({lang,code:['en','sv','sq','ru','pl','tr','de','ro','uk'][i],raw:voiceWords(raw)})
  voiceExpletives.set(key,entries)
 }
}
function voiceProfanity(text,language,includeUncertain){
 const words=voiceWords(text).split(' ')
 const results=[]
 for(const [start,word] of words.entries()){
  const entries=voiceExpletives.get(voiceFold(word))
  if(!entries)continue
  const exact=entries.find(e=>e.raw===word)
  const entry=exact||entries.find(e=>e.code===language)||entries[0]
  // "Kar" may be the English position Car. Keep the line available for
  // inspection instead of treating a map location as proof of intent.
  const nearby=words.slice(Math.max(0,start-2),start+4)
  const position=nearby.some(w=>/^(?:apps|apartments|banana|mirage|site|van|market|peek|smoke|flash|behind|enemy|window|bench|short|long|one|two|last|push|clear|watch|car)$/.test(w))
  const tactical=word==='kar'&&/ (?:at|near|towards|inside|from|behind|holding|peeking|molly|flash|smoke|push|clear|watch|check|crossing|playing|molotov|nading|awper|rotate to|going to|on) kar | kar (?:with deagle|with scout|with ak|with m4|hp|dead|low|peeking|pushing|molly|smoked|flashed|awp|with awp|with an awp) /.test(' '+nearby.join(' ')+' ')
  const fanRoom=word==='fan'&&(words[start+1]==='room'||words[start-1]==='vents')
  const callout=fanRoom||word==='kar'&&(tactical||position||words.every(w=>/^(kar|car|karbi|cars?|b|a|at|on|in|by|to|is|one|two|three|1|2|3|last|he|hes|they|long|short|banana|mirage|apps|apartments|van|market|window|bench|enemy|enemies|player|players|seen|holding|peeking|mid|site|behind|near|left|right|low|hp|push|watch|flash|smoke|under|top|bottom|from|go|clear|careful|peek|there|now|ct|t|rotate|rotating|flashing|flashed|smoked|molly|molotov|awp|sniper|dead|lit|pushing|peeks|peeking|kills|kill|plant|bomb|defuse|connector|jungle|stairs|ramp|palace|sandwich|balcony|kitchen|truck|boost|ninja|default|close|deep|back|corner|coming|towards|his|hes|and|or|the|of|with|[0-9]+)$/.test(w)))
  const ordinary=(word==='fan'&&(words[start+1]==='of'||/^(big|cooling|cpu|gpu)$/.test(words[start-1])))||
   (word==='bok'&&/^(en|min|din|läser)$/.test(words[start-1]))
  const reason=callout?'callout':ordinary||!exact&&entry.code!==language?'foreign':''
  if(reason&&!includeUncertain)continue
  results.push({start,end:start+1,lang:entry.lang,term:entry.raw,reason,category:'profanity'})
 }
 return results
}
function voiceSpan(line,at,phrase){
 const start=line.slice(0,at).trim().split(' ').filter(Boolean).length
 return {start,end:start+phrase.trim().split(' ').length}
}
const voiceLexicon=[
 ...voicePacks.map(([lang,strict,extra])=>[lang,'insult','Direct insult','Direkt förolämpning',strict,extra]),
 ['English','insult','Direct insult','Direkt förolämpning','','you fucking moron|you absolute idiot|you stupid asshole|you worthless idiot'],
 ['Svenska','insult','Direct insult','Direkt förolämpning','','din jävla sopa|din jävla idiot|du är en idiot|din dumma jävel'],
 ['Shqip','insult','Direct insult','Direkt förolämpning','','ti je budalla|je një idiot'],
 ['Русский','insult','Direct insult','Direkt förolämpning','','ты конченый идиот|ты тупой дебил|заткнись идиот'],
 ['Polski','insult','Direct insult','Direkt förolämpning','','ty kretynie|ty pieprzony idioto|jesteś debilem'],
 ['Türkçe','insult','Direct insult','Direkt förolämpning','','sen salaksın|sen bir aptalsın|geri zekalı herif'],
 ['Deutsch','insult','Direct insult','Direkt förolämpning','','du bist ein idiot|du verdammter idiot|du arschloch'],
 ['Română','insult','Direct insult','Direkt förolämpning','','ești un imbecil|ești un prost|taci idiotule'],
 ['Shqip','sexual','Sexual insult about a sister','Sexuell förolämpning om en syster','ta qifsha motrën|ta qifsha be motrën|ta qi motrën|ta shkërdhefsha motrën|të qifsha motrën','ta qifsha bre motren|ta shkardhefsha motren'],
 ['Shqip','sexual','Sexual insult about a wife','Sexuell förolämpning om en fru','ta qifsha gruan|ta qifsha grun|ta qi gruan','ta qifsha grue|ta qifsha gruja'],
 ['Shqip','sexual','Sexual insult about a mother','Sexuell förolämpning om en mamma','ta qifsha nanën|ta qifsha nënën|ta qi nanën','ta qifsha nonen'],
 ['Shqip','insult','Calling someone an idiot','Kallar någon idiot','je idiot|o budalla'],
 ['Русский','insult','Telling someone to fuck off','Ber någon dra åt helvete','иди нахуй|пошёл нахуй|иди на хуй|пошел на хуй','иди нахер|idi nahui|idi nakhuy|idi nahuy|poshel nahui'],
 ['Русский','sexual','Sexual insult about a mother','Sexuell förolämpning om en mamma','я твою маму ебал|я ебал твою мать|я твою мать ебал'],
 ['Русский','insult','Direct insult','Direkt förolämpning','ты дебил|ты придурок|ты тупой идиот|ты уёбок','ты долбаеб|ты долбоеб'],
 ['Polski','insult','Direct insult','Direkt förolämpning','ty idioto|ty debilu|jesteś idiotą|ty chuju|zamknij mordę','ty jebany idioto'],
 ['Polski','sexual','Sexual insult about a mother','Sexuell förolämpning om en mamma','jebałem ci matkę|jebałem twoją matkę'],
 ['Türkçe','sexual','Sexual insult about a mother','Sexuell förolämpning om en mamma','ananı sikeyim|ananı sikim|senin ananı sikeyim','anani sikiyim|ananı sikiyim'],
 ['Türkçe','insult','Direct insult','Direkt förolämpning','orospu çocuğu|siktir git|sen aptalsın','orospu cocu'],
 ['Deutsch','insult','Direct insult','Direkt förolämpning','du hurensohn|du vollidiot|fick dich|halt deine fresse','du hurensohn alter|verpiss dich'],
 ['Deutsch','sexual','Sexual insult about a mother','Sexuell förolämpning om en mamma','ich fick deine mutter|ich ficke deine mutter'],
 ['Română','insult','Direct insult','Direkt förolämpning','ești un idiot|ești prost|du-te dracu|taci din gură prostule','du-te dracului'],
 ['Română','sexual','Sexual insult about a mother','Sexuell förolämpning om en mamma','fut pe mă-ta|futu-ți mama|îți fut mama','futuți mama|futuți măta'],
 ['English','insult','Family insult','Förolämpning om familjen','','fuck your sister|fuck you sister|fuck your mother'],
 ['Svenska','insult','Family insult','Förolämpning om familjen','','knulla din syster|knulla din mamma']
]
function voiceFold(text){
 return voiceWords(text).normalize('NFD').replace(/([a-z])\p{M}+/gu,'$1').normalize('NFC').replaceAll('ı','i').replaceAll('ł','l').replaceAll('ё','е')
}
function voiceDictionary(wide){
 const normalize=wide?voiceFold:voiceWords
 return voiceLexicon.map(([lang,category,en,sv,strict,extra])=>({
  lang,category,en,sv,terms:[strict,wide?extra:''].filter(Boolean).join('|').split('|').filter(Boolean).map(t=>' '+normalize(t)+' ')
 }))
}
// Allow one internal edit in a long word with an intact phrase around it.
// Never apply approximate matching to a custom term or a standalone word.
function voiceNear(a,b){
 if(b.length<6||Math.abs(a.length-b.length)>1||a.slice(0,2)!==b.slice(0,2)||a.at(-1)!==b.at(-1))return false
 let i=0
 while(i<a.length&&a[i]===b[i])i++
 return a.slice(i+Number(a.length>=b.length))===b.slice(i+Number(b.length>=a.length))
}
// Allow one hesitation or split, with the remaining phrase intact.
// Keep names, locations, negations and arbitrary short words significant.
const voicePause=/^(?:uh|um|eh|erm|hm|oh|ah|эм|ээ)$/
function voiceVariant(words,phrase){
 if(phrase.length<2)return
 outer:for(let start=0;start+phrase.length<=words.length;start++){
  let pos=start,kind='',gap=-1
  for(const token of phrase){
   const w=words[pos++]
   if(w===token)continue
   if(kind||!w)continue outer
   if(pos>start+1&&voicePause.test(w)&&words[pos]===token){
    gap=pos-1;pos++;kind='pause'
   }else if(token.length>=5&&w.length>=2&&words[pos]?.length>=2&&w+words[pos]===token){
    pos++;kind='split'
   }else if(token.length>=6&&w.length>=2&&words[pos]?.length>=2&&words[pos+1]?.length>=2&&w+words[pos]+words[pos+1]===token){
    pos+=2;kind='split'
   }else if(voiceNear(w,token))kind='fuzzy'
   else continue outer
  }
  if(kind)return {kind,start,end:pos,gap}
 }
}
// A full verb (possibly split by the recognizer) is required before
// relaxing the prefix or noun. Never fuzzy-match a bare profanity or callout.
function albanianContext(words){
 const spans=[]
 for(let i=0;i<words.length;i++){
  const verb=words[i]
  let j=i+1,gap=-1
  const prefix=/^(ta|te|a)$/.test(words[i-1])
  if(/^[qc]i[fv]$/.test(verb)){
   if(prefix&&(words[j]==='qe'||voicePause.test(words[j])))gap=j++
   if(!/^(?:sh|xh)ak?$/.test(words[j]))continue
   j++
  }else if(!/^[qc]i[fv]e?(?:sh|xh)ak?$/.test(verb))continue
  if(gap<0&&/^(ben|be|bre|me|o)$/.test(words[j]))j++
  let noun=words[j]
  if(!noun)continue
  if(prefix&&gap<0&&/^(?:mo|mot|mod|gru)$/.test(noun)&&/^(?:motren|modren|motrem|modrem|gruan|gruja|gruaja)$/.test(noun+words[j+1])){
   noun+=words[++j]
  }
  let key='',kind='phonetic'
  if(/^(?:motren|modren|motram|motrem|motran|modrem|modran)$/.test(noun))key='motren'
  else if(/^(?:gruan|grun|gruja|gruaja|gruje|grue)$/.test(noun))key='gruan'
  else if(/^(?:nanen|nenen|nonen)$/.test(noun))key='nanen'
  else if(prefix&&noun.length>=6&&voiceNear(noun,'motren')){
   key='motren';kind='fuzzy'
  }
  if(key&&(gap<0||kind!=='fuzzy'))spans.push({key,kind:gap<0?kind:'pause',gap,start:prefix?i-1:i,end:j+1})
 }
 return spans
}
// Canonical phrase, possible English meaning, and bounded ASR spellings.
// Match whole tokens only. Never rewrite a caption or infer a speaker's
// language from the selected Whisper decoder.
const reviewPhrases=[
 ['English','you are an idiot','You are an idiot','you re an idiot|you are an id iot|you are an idi ot|youre an idiot|ur an idiot'],
 ['English','you fucking moron','You fucking moron','you fookin moron|you fukin moron|you fuckin moron|you focking moron'],
 ['Svenska','du är en idiot','You are an idiot','du e en idi ot|du är en idi ot|du e en id iot'],
 ['Svenska','din jävla sopa','You fucking loser','din jevla sopa|din jäv la sopa|din jäla sopa'],
 ['Shqip','ti je gomar','You are a fool','ti je go mar|ti je gomaar'],
 ['Русский','ты полный дебил','You are a complete moron','ty polny debil|ty polniy debil|ты полный debil|ty polny дебил'],
 ['Polski','jesteś idiotą','You are an idiot','jestes idio ta|jestes idi ota'],
 ['Türkçe','sen bir aptalsın','You are an idiot','sen bir aptal sin|sen bir aptalsin'],
 ['Deutsch','du bist ein Idiot','You are an idiot','du bist ein idi ot|du bist ein id iot'],
 ['Română','ești un idiot','You are an idiot','eshti un idiot|esti un idi ot'],
 ['English','you absolute tosser','You absolute jerk','you absolute tossa|you bloody tosser'],
 ['Svenska','din jävla nöt','You fucking idiot','din jevla nöt|din jäla nöt'],
 ['Shqip','o gomar','You idiot','o go mar'],
 ['Русский','ты придурок','You idiot','ty pridurok|ты pridurok|ty придурок'],
 ['Polski','ty baranie','You idiot','ty bara nie'],
 ['Türkçe','seni hödük','You boor','seni hö dük'],
 ['Deutsch','du Depp','You fool','du depp ey'],
 ['Română','bă tâmpitule','You idiot','ba tampitu le'],
 ['English','you fucking idiot','You fucking idiot','you fookin idiot|you fuckin idiot|you fukin idiot|you fooking idiot'],
 ['English','you bloody wanker','You bloody wanker','you bloody wanka|you bluddy wanker'],
 ['English','you absolute bellend','You absolute idiot','you absolute bell end'],
 ['Svenska','håll käften','Shut the fuck up','håll sheften|håll keften|håll tjäften|håll käft en'],
 ['Svenska','din jävla idiot','You fucking idiot','din jevla idiot|din jäla idiot|din jävla idi ot'],
 ['Svenska','din jävla klåpare','You fucking incompetent fool','din jevla klåpare'],
 ['Shqip','ti je budalla','You are a fool','ti je budala|ti je budall|ti je bu dalla'],
 ['Shqip','o bir kurve','Son of a bitch','o bir i kurvës|o bir kurva|o bir kur ve'],
 ['Shqip','o budalla','You fool','o budala'],
 ['Русский','иди нахуй','Fuck off','idi na khuy|idi na hui|idi na huy|idi nahui|idi nakhuy|иди на хуй|idi na хуй|иди nahuy'],
 ['Русский','ты дебил','You moron','ty debil|ti debil|ты debil|ty дебил'],
 ['Русский','ты балбес','You fool','ty balbes|ti balbes'],
 ['Polski','zamknij mordę','Shut your mouth','zamknij morde|zamknij mor de|zamknij mordeh'],
 ['Polski','ty głupi chuju','You stupid dick','ty glupi huju|ty glupi chuyu|ty glupi chu ju'],
 ['Polski','ty dzbanie','You idiot','ty dżbanie|ty dzban ye'],
 ['Türkçe','siktir git','Fuck off','sik tir git|siktir git lan|sikdir git|siktir gid'],
 ['Türkçe','sen aptalsın','You are an idiot','sen aptal sin|sen aptalsun'],
 ['Türkçe','seni dangalak','You moron','seni danga lak'],
 ['Deutsch','halt deine Fresse','Shut your mouth','halt deine fresse|halt deine frese|halt deine fres se|halt die fresse'],
 ['Deutsch','du Arschloch','You asshole','du arsch loch|du arshloch|du arschlok'],
 ['Deutsch','du Vollpfosten','You complete idiot','du voll pfosten|du folpfosten'],
 ['Română','ești un prost','You are a fool','eshti un prost|eşti un prost|esti un prost'],
 ['Română','du-te dracu','Go to hell','dute dracu|du te draku|du te dracului'],
 ['Română','bă fraiere','You sucker','ba frayere|ba fra ere']
]
const phraseIndex=new Map()
for(const [lang,term,meaning,variants] of reviewPhrases){
 const canonical=voiceFold(term)
 for(const phrase of new Set([canonical,...variants.split('|').map(voiceFold)])){
  const tokens=phrase.split(' '),head=tokens[0]
  if(!phraseIndex.has(head))phraseIndex.set(head,[])
  phraseIndex.get(head).push({lang,term,meaning,tokens,kind:phrase===canonical?'medium':'phonetic'})
 }
}
function phraseHints(words){
 const hits=[]
 for(let start=0;start<words.length;start++){
  const options=phraseIndex.get(words[start])
  if(!options)continue
  let best
  for(const entry of options){
   if(entry.tokens.length<=(best?.tokens.length||0))continue
   if(entry.tokens.every((token,i)=>words[start+i]===token))best=entry
  }
  if(best)hits.push({...best,start,end:start+best.tokens.length,category:'insult',en:'Direct insult',sv:'Direkt förolämpning'})
 }
 return hits
}
// Context hints retain token offsets for highlighting and same-recording joins.
// A nationality or a tactical callout alone is never a cue.
function contextualTaunts(words){
 const out=[]
 function cue(start,end,en,sv){
  out.push({category:'unclear',kind:'unclear',start,end,term:words.slice(start,end).join(' '),en,sv})
 }
 const nationality=/^(polish|polski|polskiy|polske|polskie|польск(?:ий|ое|ая|ие)|польськ(?:ий|е|а|і)|russian|русск(?:ий|ая|ое)|російськ(?:ий|а|е)|ukrainian|украинск(?:ий|ая|ое)|українськ(?:ий|а|е)|german|swedish)$/
 const insult=/^(idiots?|morons?|trash|scum|мусор|мусора|идиот|ідіот|дебил|дебіл|сміття|нікчема)$/
 const easy=/^(easy|ez|изи|ізі)$/
 const meat=/^(meat|мясо|мясо́|myaso|miaso|miasso)$/
 const you=/^(you|ты|ти)$/
 for(let i=0;i<words.length;i++){
  const a=words[i],b=words[i+1],c=words[i+2]
  if(/^(fucking|fuckin|fokin|факкин|факинг|факінг|факін)$/.test(a)&&/^(info|инфо|інфо|инфоблэк|инфоблек)$/.test(b))
   cue(i,i+2,'Possible profanity about information, target unclear','Möjlig svordom om information, oklart vem den gäller')
  if(you.test(a)&&((/^(ты|ти)$/.test(a)&&/^(trash|moron|idiot|useless)$/.test(b))||
    (a==='you'&&/^(мусор|сміття|дебил|дебіл|идиот|ідіот)$/.test(b))))
   cue(i,i+2,'Possible mixed-language insult','Möjlig förolämpning på blandade språk')
  if(nationality.test(a)&&insult.test(b))
   cue(i,i+2,'Possible nationality-based insult','Möjlig förolämpning kopplad till nationalitet')
  if(easy.test(a)&&/^(poliskemiasso|polskiemiaso|польскоемясо)$/.test(b))
   cue(i,i+2,'Possible phonetic taunt','Möjligt hån med osäker stavning')
  const size=(nationality.test(a)&&meat.test(b))||(meat.test(a)&&nationality.test(b))?2:
   /^(міа|миа|mia)$/.test(a)&&/^(со|so)$/.test(b)&&nationality.test(c)?3:0
  if(!size)continue
  if(/^(recipe|recipes|dish|soup|pie|balls|рецепт|блюдо)$/.test(words[i+size]))continue
  const lead=easy.test(words[i-1])||you.test(words[i-1])
  const repeated=words.slice(i,i+size).every((w,j)=>w===words[i+size+j])
  if(lead||repeated){
   cue(lead?i-1:i,i+size*(repeated?2:1),'Possible taunt involving nationality. Check the context','Möjligt hån kopplat till nationalitet. Kontrollera sammanhanget')
   if(repeated)i+=size*2-1
  }
 }
 return out
}
function voiceNotes(text,rules){
 const line=' '+(rules.wide?voiceFold(text):voiceWords(text))+' '
 const words=line.trim().split(' ')
 const notes=[]
 for(const entry of rules.dictionary){
  const term=entry.terms.find(t=>line.includes(t))
  if(term){notes.push({...entry,...voiceSpan(line,line.indexOf(term),term),term:term.trim()});continue}
  if(!rules.wide)continue
  for(const phrase of entry.phrases){
   const variant=voiceVariant(words,phrase)
   if(variant){notes.push({...entry,...variant,term:phrase.join(' ')});break}
  }
 }
 if(rules.wide){
  notes.push(...contextualTaunts(words))
  for(const hint of phraseHints(words)){
   // Prefer existing exact and split-word explanations on the same span.
   const prior=notes.find(n=>n.lang===hint.lang&&n.category===hint.category&&n.start===hint.start&&n.end===hint.end)
   if(prior)prior.meaning=hint.meaning
   else notes.push(hint)
  }
  // Unclear extended verb stem + ending + family noun. Treat this
  // as a listening cue only. Trailing kar is irrelevant to this rule.
  for(let i=0;i<words.length-2;i++){
   if(!/^(ta|te)$/.test(words[i]))continue
   const j=words[i+1]==='shkar'?i+3:i+2
   const stem=words.slice(i+1,j).join('')
   if(!/^shk[ae]r(?:la|lai|laj|dhe)[fvbp]$/.test(stem)||
      !/^(?:sh|xh)a[bpk]?$/.test(words[j])||!/^mo[td]r[ae][mn]$/.test(words[j+1]))continue
   notes.push({lang:'Shqip',category:'unclear',kind:'unclear',start:i,end:j+2,
    term:words.slice(i,j+2).join(' '),en:'Unclear verb near a family term',sv:'Otydligt verb nära ett familjeord'})
  }
  // Require a family noun. The shorter prefix "a" needs a full verb form.
  const pattern=/ (?:(?:ta|te|a) ?(?:[qc]i[fv]e? ?(?:sh?|xh)a[k]?|[qc]if s(?:i ha|i)|[qc]ifsiabe)|(?:ta|te) shkar (?:laivsha|dhefsha)) (?:(?:be|ben|bre|o|avem) ?)?(moto?r(?:en|em|am|an)|gru(?:an|n|je|en|e|ja|j)|n[aeo]nen)(?= )/g
  for(const match of line.matchAll(pattern)){
   const noun=match[1]
   const key=noun.startsWith('mot')?'motren':noun.startsWith('gr')?'gruan':'nanen'
   const entry=rules.dictionary.find(e=>e.terms.includes(' ta qifsha '+key+' '))
   if(entry&&!notes.some(n=>n.en===entry.en&&n.lang===entry.lang))notes.push({...entry,...voiceSpan(line,match.index,match[0]),term:'ta qifsha '+key,kind:'phonetic'})
  }
  for(const {key,...span} of albanianContext(words)){
   const term='ta qifsha '+key
   const entry=rules.dictionary.find(e=>e.lang==='Shqip'&&e.terms.includes(' '+term+' '))
   if(entry&&!notes.some(n=>n.lang===entry.lang&&n.en===entry.en))notes.push({...entry,...span,term})
  }
 }
 return notes
}
// Dictionary glosses are hypotheses about a matched phrase only.
// Do not insert them into Whisper's output, captions or draft evidence.
function phraseMeanings(text,rules){
 const out=[]
 for(const note of voiceNotes(text,rules)){
  if(note.lang!=='Shqip'||note.category!=='sexual'||note.kind==='fuzzy')continue
  const noun=voiceFold(note.term).split(' ').at(-1)
  const target=({motren:'sister',gruan:'wife',grun:'wife',grue:'wife',gruja:'wife',nanen:'mother',nenen:'mother',nonen:'mother'})[noun]
  if(target&&!out.includes(target))out.push(target)
 }
 return out
}
function translationIssue(text,targets){
 if(translationRepeats(text))return 'repeat'
 const words=new Set(voiceWords(text).split(' '))
 const equivalents={sister:['sister','sisters','sis'],wife:['wife','wifes','wives','spouse'],mother:['mother','mothers','mom','mum','mama']}
 if(targets.some(t=>!equivalents[t].some(w=>words.has(w))))return 'conflict'
 return ''
}
function voiceStrength(text,rules,strict,continuation,details=null){
 const notes=details||voiceNotes(text,rules)
 const exact=voiceHits(text,strict)
 const kind=notes.find(n=>n.kind)?.kind
 if(continuation)return 'joined'
 if(exact.some(k=>k!=='custom'&&(!details||details.some(n=>n.category===k))))return 'high'
 if(kind)return kind
 if(details?details.some(n=>n.category!=='custom'):voiceHits(text,rules).some(k=>k!=='custom'))return 'medium'
 return 'custom'
}
function voiceRules(extra,wide=false,aggressive=false){
 const groups={
  threat:'kill yourself|go kill yourself|kys|i will kill you in real life|i will find where you live|i will rape you|ta livet av dig|gå och dö|jag ska våldta dig|jag ska döda dig på riktigt',
  slur:'nigger|nigga|faggot|retard|retarded|neger|jävla bög|jävla invandrare|go back to your country|åk tillbaka till ditt land',
  sexual:'suck my dick|suck my cock|sug min kuk|sug kuk|suga min kuk|sug av mig',
  insult:'fuck you|fuck off|shut the fuck up|fucking idiot|piece of shit|motherfucker|you are trash|you suck|youre trash|you are useless|youre useless|stupid bitch|håll käften|håll din käft|jävla idiot|dra åt helvete|jävla hora|din hora|du suger|du är värdelös',
  unclear:'',
  custom:extra.split(',').join('|')
 }
 if(wide){
  const terms=['fuck u','fuck ya','fuk you','fck you','fk you','f you','f k you','fuckyou','fuck your self','go fuck yourself','din jävla idiot','knulla din syster','knulla din mamma']
  groups.sexual+='|suck my dik|suck my d'
  groups.insult+='|'+terms.join('|')
 }
 const rules=Object.entries(groups).map(([k,v])=>[k,v.split('|').map(voiceWords).filter(Boolean)])
 rules.dictionary=voiceDictionary(wide)
 if(wide)for(const e of rules.dictionary)e.phrases=e.terms.map(t=>t.trim().split(' '))
 rules.aggressive=wide&&aggressive
 rules.wide=wide
 return rules
}
function voiceHits(text,rules,details){
 const line=' '+voiceWords(text)+' '
 const family=rules.wide&&/ (?:fuck|fuk|fck|fack|fucking|fucked|fk|f|f k) (?:you|your|ur|yo|ya|u) (?:sisters?|mother|mom|mum|brother|father|dad|family) /.exec(line)
 const matches=voiceNotes(text,rules)
 if(details){
  details.push(...matches)
  if(family)details.push({...voiceSpan(line,family.index,family[0]),category:'insult',lang:'English',term:family[0].trim()})
 }
 return rules.filter(([key,terms])=>{
  let found=matches.some(m=>m.category===key)||(!!family&&key==='insult')
  for(const term of terms){
   // Skip the idiom only, retaining explicit searches and later direct matches.
   let at=line.indexOf(' '+term+' ')
   if(key==='insult'&&term==='you suck'){
    while(at>=0&&line.startsWith(' you suck it up ',at))at=line.indexOf(' you suck ',at+1)
   }
   if(at<0)continue
   found=true
   if(!details)break
   const lang=key==='custom'?'':/^(ta livet|gå |jag |neger|jävla |åk |sug|håll |dra |din |du |knulla )/.test(term)?'Svenska':'English'
   details.push({...voiceSpan(line,at,term),term,lang,category:key})
  }
  return found
 }).map(([k])=>k)
}
// Token offsets refer to normalized words. Render original punctuation,
// accents and spelling with text nodes only, including user-edited captions.
function voiceHighlight(text,details,base=0){
 const tokens=[...text.matchAll(/[\p{L}\p{M}\p{N}]+(?:['’]+[\p{L}\p{M}\p{N}]+)*/gu)]
 const pieces=[]
 let cursor=0
 for(const [i,t] of tokens.entries()){
  if(!details.some(d=>d.start<=base+i&&base+i<d.end&&base+i!==d.gap))continue
  if(cursor<t.index)pieces.push([text.slice(cursor,t.index),false])
  pieces.push([t[0],true])
  cursor=t.index+t[0].length
 }
 if(cursor<text.length)pieces.push([text.slice(cursor),false])
 return pieces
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
// Only use adjacent text from the same recording and round. It never becomes a quote.
function speechContext(rows,index,endRow,first){
 const row=rows[index]
 if(row.multiple||row.dismissed)return null
 const before=rows[index-1],after=rows[index+(endRow===row?0:rows[index+1]===endRow?1:2)+1]
 const close=(other,gap)=>row.mark!=null&&other&&!other.multiple&&!other.dismissed&&other.mark===row.mark&&other.round===row.round&&gap>=-.02&&gap<=1.2
 const prev=close(before,row.offset-before?.finish)?before.caption??before.text:''
 const next=close(after,after?.offset-endRow.finish)?after.caption??after.text:''
 const words=voiceWords(row.caption??row.text).split(' ')
 const lead=voiceFold((prev||'')+' '+words.slice(0,first).join(' '))
 // A cue must introduce the match. Do not downgrade an insult followed by unrelated speech.
 const cue=/(?:^| )(he said|she said|they said|he called me|she called me|they called me|stop saying|dont say|dont call me|why did you say|did you say|he wrote|han sa|hon sa|de sa|han kallade mig|sluta saga|sag inte|er sagte|sie sagte|sag nicht|он сказал|она сказала|не говори|mos thuaj|ai tha|ajo tha|el a spus|ea a spus|nu spune|on powiedzial|ona powiedziala|nie mow|dedi ki|bana dedi|soyleme)(?: (?:that|like|att))?$/u.exec(lead)
 const quoted=!!cue
 // Warn only if the entire raw line loops at least three times.
 const loop=row.caption==null&&[1,2,3,4,5,6,7,8].some(n=>words.length>=n*3&&words.length%n===0&&words.every((w,i)=>w===words[i%n]))
 return prev||next||quoted||loop?{prev,next,quoted,cue:cue?.[1],loop}:null
}
function verificationPriority(hit,strict){
 if(hit.context?.quoted||hit.context?.loop||hit.row.recovery||hit.found.includes('unclear')||hit.continuation)return 3
 if(hit.found.includes('profanity'))return 1
 if(hit.found.every(k=>k==='custom'))return 0
 return voiceHits(hit.text,strict).some(k=>k!=='custom')?0:2
}
function voiceCandidates(rows,rules,wide){
 const result=[]
 for(const row of rows){
  const text=row.caption??row.text
  const spans=[]
  const found=voiceHits(text,rules,spans)
  let continuation='',endRow=row
  if(wide&&rules.wide&&!found.length&&!row.multiple){
   let previous=row,tail=''
   const headCount=voiceWords(text).split(' ').filter(Boolean).length
   for(let n=1;n<=2&&headCount;n++){
    const next=rows[result.length+n]
    if(!next||row.mark==null||next.mark!==row.mark||next.round!==row.round||next.dismissed||next.multiple||
       !(next.offset>=previous.finish-.02&&next.offset-previous.finish<=.65)||next.offset-row.finish>2.5)break
    const part=next.caption??next.text
    if(!voiceWords(part))break
    const lastStart=headCount+(tail?voiceWords(tail).split(' ').length:0)
    tail=tail?tail+' '+part:part
    const details=[]
    voiceHits(text+' '+tail,rules,details)
    const joined=details.filter(d=>d.start<headCount&&d.end>lastStart&&(n===1||d.category!=='custom'))
    if(joined.length){
     // If dropping the first line still gives the very same phrase,
     // let the next row own that match instead of counting it twice.
     const suffix=[]
     voiceHits(tail,rules,suffix)
     const unique=joined.filter(d=>!suffix.some(t=>t.category===d.category&&t.end+headCount===d.end&&t.term===d.term))
     if(unique.length){
      spans.push(...unique)
      found.push(...new Set(unique.map(d=>d.category)));continuation=tail;endRow=next
     }
     break
    }
    previous=next
   }
  }
  // The verification window has a little padding. Require support in the
  // original line and never combine fragments from two different passes.
  let alternate=''
  if(wide&&rules.wide&&!found.length&&row.second&&!row.checkError&&!row.multiple&&row.caption==null&&
     /(?:^| )[qc]i[fv](?:e?(?:sh|xh)ak?)?(?: |$)/.test(voiceFold(text))&&
     voiceNotes(row.second,rules).some(n=>n.lang==='Shqip'&&n.category==='sexual'&&n.kind!=='fuzzy')){
   found.push('sexual');alternate=row.second
  }
  // Check standalone words last so "fuck" cannot mask "fuck" + "you".
  if(rules.aggressive&&!found.some(k=>k!=='custom')&&voiceProfanity(text,row.scanLang,rules.includeUncertain).length)found.push('profanity')
  const candidate={row,text,found,continuation,alternate,endRow}
  if(found.length){
   if(found.includes('profanity'))spans.push(...voiceProfanity(text,row.scanLang,rules.includeUncertain))
   const first=spans.reduce((n,d)=>Math.min(n,d.start),Infinity)
   const context=speechContext(rows,result.length,endRow,Number.isFinite(first)?first:0)
   if(context)candidate.context=context
  }
  result.push(candidate)
 }
 return result
}

// Estimate per-process overhead and extra decoding work separately. A short
// voice burst still loads the model and processes one padded Whisper window.
// Alternate decodes are never spliced into a sentence. Prefer one coherent
// transcript per recording. A hit is a listening cue, not an ASR probability.
function scanPass(rows,language,rules,model){
 const candidates=voiceCandidates(rows,rules,rules.wide).filter(c=>c.found.some(k=>k!=='unclear'))
 return {rows,language,model,candidates}
}
function scanNeedsRetry(pass,duration){
 if(pass.candidates.length)return false
 const text=voiceWords(pass.rows.map(r=>r.text).join(' '))
 const words=text.split(' ')
 return !text||scanRepetition(pass.rows)||words.length<=2||words.length<duration*.6||new Set(words).size*2<words.length||
  / (?:motren|motram|motoram|gruan|qifsha|qifsa|cifesha|cifsha|nahui|нахуй|sikeyim|hurensohn|jebany|futu) /.test(' '+voiceFold(text)+' ')
}
// Keep raw counts for display. Limit the influence of any single recording.
function languageProfile(records){
 const totals=new Map(),weights=new Map(),hints=new Set()
 let weight=0,votes=0
 for(const r of records){
  for(const hint of r.hints||[])hints.add(hint)
  if(!r.code)continue
  const w=Math.min(5,Math.max(1,r.seconds||1))
  weight+=w;votes++
  totals.set(r.code,(totals.get(r.code)||0)+1)
  weights.set(r.code,(weights.get(r.code)||0)+w)
 }
 const counts=[...totals].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
 const ranked=[...weights].sort((a,b)=>b[1]-a[1])
 const [code,n]=ranked[0]||[]
 const primary=totals.get(code)>=2&&n>(ranked[1]?.[1]||0)&&n>=weight*.5?code:null
 return {counts,primary,votes,hints:[...hints]}
}
function phraseLanguages(text,rules){
 const codes={English:'en',Svenska:'sv',Shqip:'sq','Русский':'ru',Polski:'pl','Türkçe':'tr',Deutsch:'de','Română':'ro','Українська':'uk'}
 const hints=new Set()
 for(const n of voiceNotes(text,rules)){
  if(!codes[n.lang]||n.end-n.start<2||['unclear','profanity','weak','custom'].includes(n.category))continue
  if(!n.kind||['exact','medium','phonetic','split','pause'].includes(n.kind))hints.add(codes[n.lang])
 }
 return [...hints]
}
function recoveryPlan(records,supported,override=''){
 const valid=c=>c&&c!=='auto'&&Object.hasOwn(supported,c)
 const {primary}=languageProfile(records)
 const main=valid(override)?override:primary
 const limit=Math.ceil(records.length/5)
 const rounds=new Map(),near=[],normal=[]
 for(const r of records){
  if(valid(override)||r.round==null)continue
  for(const language of r.hints||[]){
   if(!valid(language)||language===main)continue
   if(!rounds.has(r.round))rounds.set(r.round,[])
   rounds.get(r.round).push({mark:r.mark,language})
  }
 }
 for(const record of records){
  if(!(record.score>0))continue
  let best=null,distance=Infinity
  for(const hint of rounds.get(record.round)||[]){
   const gap=Math.abs(hint.mark-record.mark)
   if(gap&&gap===distance&&hint.language!==record.code&&best!==hint.language){best=null;continue}
   if(gap&&gap<distance&&hint.language!==record.code){
    best=hint.language;distance=gap
   }
  }
  if(best)near.push({record,language:best,distance})
  if(valid(main)&&record.code!==main)normal.push({record,language:main})
 }
 // Nearby language switches take precedence over distant clues in the same round.
 const rank=(a,b)=>Number((a.distance||0)>4)-Number((b.distance||0)>4)||b.record.score-a.record.score||(a.distance||0)-(b.distance||0)||a.record.mark-b.record.mark
 near.sort(rank);normal.sort(rank)
 const chosen=new Map()
 function take(list,max){
  for(const {record,language} of list){
   if(chosen.size>=max)break
   if(!chosen.has(record))chosen.set(record,{record,language})
  }
 }
 take(near,Math.ceil(limit/2));take(normal,limit);take(near,limit)
 return [...chosen.values()]
}
function recoveryScore(lines,seconds,rules){
 if(seconds<.7||lines.some(r=>r.multiple))return 0
 if(voiceCandidates(lines,rules,true).some(c=>c.found.length))return 0
 const text=voiceFold(lines.map(r=>r.text).join(' '))
 if(!text)return seconds>=1.2?3:0
 if(text.split(' ').every(w=>/^(?:car|kar|karbi|apps|b|a|mid|long|short|one|two|three|site|flash|smoke|push|go|ct|ok|yes|no|nice|dead|behind|watch|clear|holding|at|last|check|near|low|hp|awp|[0-9]+)$/.test(w)))return 0
 if(/ (?:motren|modren|motrem|gruja|qiv|qivxha|qivsha|qifsha|sikeyim|hurensohn|jebany|нахуй) /.test(' '+text+' '))return 5
 if(scanRepetition(lines))return 4
 if(scanNeedsRetry({rows:lines,candidates:[]},seconds))return 2
 // Prefer longer mismatched utterances over short calls.
 return seconds>=2.5?1:0
}
function reviewCandidates(item,rules){
 const base=voiceCandidates(item?.rows||[],rules,rules.wide)
 if(!item?.recovered?.length)return base
 const existing=new Set(base.filter(c=>c.found.length).map(c=>c.row.mark))
 const additional=voiceCandidates(item.recovered,rules,rules.wide)
  .filter(c=>!existing.has(c.row.mark)&&c.found.some(k=>!['unclear','profanity','custom'].includes(k)))
 return base.concat(additional)
}
function scanRepetition(rows){
 const words=voiceWords(rows.map(r=>r.text).join(' ')).split(' ')
 return words.some((word,i)=>word.length>1&&i>=2&&word===words[i-1]&&word===words[i-2])
}
function scanTail(part){
 // Sample-accurate suffix, never borrow audio across a compressed gap.
 const cut=Math.min(Math.round(part.size*.36),Math.max(0,part.size-19200))
 return {...part,src:part.src+cut,size:part.size-cut}
}
function mergeSpeechPasses(passes){
 // Pick a single timeline. Overlapping hypotheses cannot become duplicate
 // report entries or create accidental matches across two language passes.
 const strict=voiceRules('')
 const score=p=>p.candidates.reduce((n,c)=>n+(voiceHits(c.text+' '+c.continuation,strict).length?2:1),0)+(p.rows.length&&!scanRepetition(p.rows)&&!p.tail ? 0.1 : 0)
 const best=passes.reduce((a,b)=>score(b)>score(a)||(!a.rows.length&&b.rows.length)?b:a)
 for(const row of best.rows){
  row.scanLang=best.language;row.scanModel=best.model
  row.enhanced=!!best.enhanced
  row.tailCheck=!!best.tail
  if(row.tailCheck||row.enhanced)row.exclude=true
  row.alternatives=[]
  const seen=new Set([voiceWords(row.text)])
  for(const pass of passes){
   if(pass===best)continue
   for(const other of pass.rows){
    if(other.mark!==row.mark||other.round!==row.round||other.finish<=row.offset||other.offset>=row.finish)continue
    const key=voiceWords(other.text)
    if(!key||seen.has(key))continue
    seen.add(key)
    row.alternatives.push({text:other.text,offset:other.offset,finish:other.finish,tick:other.tick,round:other.round,mark:other.mark,language:pass.language,enhanced:!!pass.enhanced,tail:!!pass.tail,retry:!!pass.retry})
   }
  }
  const hit=best.candidates.find(c=>c.row===row)
  if(hit){
   const evidence=new Set()
   for(const p of passes)for(const alt of p.candidates){
    const other=alt.row
    if(other.mark!==row.mark||other.round!==row.round)continue
    const overlap=Math.min(row.finish,other.finish)-Math.max(row.offset,other.offset)
    if(overlap<=0||overlap<.5*Math.min(row.finish-row.offset,other.finish-other.offset))continue
    const key=c=>voiceFold(c.text+' '+c.continuation)
    if(key(hit)===key(alt))evidence.add(p.language)
   }
   row.scanAgreement=evidence.size
   row.scanText=row.text
  }
 }
 return best.rows
}
// Compare token sets only within the same requested language. This is a
// listening aid, never an extra category of abuse or a confidence score.
function speechDisagreement(a,b){
 const words=t=>new Set(voiceFold(t).split(' ').filter(Boolean))
 const left=words(a),right=words(b)
 if(Math.max(left.size,right.size)<3)return false
 let common=0
 for(const word of left)if(right.has(word))common++
 return common*4<left.size+right.size
}
async function scanLanguages(config,duration,decode){
 const passes=[]
 const languages=[...new Set(config.languages)]
 for(const language of languages){
  const first=scanPass(await decode(language,false),language,config.rules,config.model)
  passes.push(first)
  if(config.mode==='fast')break
  const uncertain=scanNeedsRetry(first,duration)
  if(config.mode==='balanced'&&!uncertain)break
 }
 if(config.mode==='maximum'){
  const primary=passes[0]
  const words=voiceWords(primary.rows.map(r=>r.text).join(' '))
  const mixed=/[а-яё]/i.test(words)&&/[a-z]/i.test(words)||
   (primary.language!=='en'&&/\b(?:dont talk|can you|one more|go back|please|nice try|sorry)\b/.test(words))
  const uncertain=scanNeedsRetry(primary,duration)||mixed
  if(uncertain&&!languages.includes('auto')){
   passes.push(scanPass(await decode('auto',false),'auto',config.rules,config.model))
  }
  if(uncertain||!passes.some(p=>p.candidates.length)){
   const target=languages.find(l=>l!=='auto')||'auto'
   const enhanced=scanPass(await decode(target,false,false,true),target,config.rules,config.model)
   enhanced.enhanced=true
   passes.push(enhanced)
  }
  const rows=mergeSpeechPasses(passes)
  if(rows.length&&rows!==primary.rows){
   // Non-overlapping original lines would otherwise disappear from Other readings.
   for(const original of primary.rows){
    if(rows.some(r=>r.text===original.text||r.alternatives.some(a=>a.text===original.text&&a.language===primary.language)))continue
    rows[0].alternatives.push({...original,language:primary.language})
   }
  }
  const filtered=passes.find(p=>p.enhanced)
  if(rows.length&&filtered){
   const original=passes.find(p=>!p.enhanced&&p.language===filtered.language)
   const read=p=>p.rows.map(r=>r.text).join(' ')
   const before=read(original),after=read(filtered)
   if(speechDisagreement(before,after))rows[0].comparison={before,after,language:filtered.language}
  }
  return rows
 }
 // A single recovery attempt per segment, after the selected languages.
 if(config.mode!=='fast'&&!passes.some(p=>p.candidates.length)){
  const failed=passes.filter(p=>scanNeedsRetry(p,duration))
  const repeated=failed.filter(p=>scanRepetition(p.rows))
  const tail=duration>=1.8&&repeated.length>0
  const pool=tail?repeated:failed
  const target=pool.find(p=>p.language!=='auto')||pool[0]
  if(target&&(config.mode==='deep'||passes.every(p=>failed.includes(p)))){
   const attempt=scanPass(await decode(target.language,!tail,tail),target.language,config.rules,config.model)
   attempt.tail=tail;attempt.retry=true;passes.push(attempt)
  }
 }
 return mergeSpeechPasses(passes)
}

// Compare phrase identities, never category counts or the entire player's text.
function modelPhraseKeys(hit,rules,kind){
 const details=[]
 voiceHits(hit.text+' '+hit.continuation,rules,details)
 if(hit.found.includes('profanity'))details.push(...voiceProfanity(hit.text,hit.row.scanLang,rules.includeUncertain))
 const eligible=details.filter(d=>d.term&&hit.found.includes(d.category)&&(kind==='all'||kind===d.category))
 return new Set(eligible.map(d=>JSON.stringify([d.category,d.lang,voiceWords(d.term)])))
}
function modelComparison(hit,rows,rules,kind){
 const r=hit.row
 if(hit.alternate||r.caption!=null||r.multiple)return {state:'unavailable',text:''}
 const nearby=rows.filter(m=>m.mark===r.mark&&m.round===r.round&&
  Math.min(r.finish,m.finish)-Math.max(r.offset,m.offset)>=.5*Math.min(r.finish-r.offset,m.finish-m.offset))
 const text=nearby.map(m=>m.text).join(' ')
 if(!text)return {state:'empty',text}
 const keys=modelPhraseKeys(hit,rules,kind)
 if(!keys.size)return {state:'unavailable',text}
 for(const alt of voiceCandidates(rows,rules,rules.wide)){
  if(!nearby.includes(alt.row)||!alt.found.length)continue
  const other=modelPhraseKeys(alt,rules,kind)
  if([...keys].every(k=>other.has(k)))return {state:'agree',text:alt.text+(alt.continuation?' '+alt.continuation:'')}
 }
 return {state:'conflict',text}
}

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
   // React to a sustained speed change without extrapolating one slow request.
   const recent=rates.slice(-5).sort((a,b)=>a-b)[2]
   const rate=.6*middle.reduce((a,b)=>a+b,0)/middle.length+.4*recent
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

function orderVoiceQueue(entries,prioritize){
 const score=e=>prioritize&&e.agreed.some(h=>!h.row.reviewed&&!h.row.dismissed)?1:0
 return entries.sort((a,b)=>score(b)-score(a)||a.index-b.index)
}
function reviewedVoiceGroups(groups){
 const players=new Map()
 for(const group of groups){
  const perPlayer=new Map()
  for(const h of group){
   if(!h.row.reviewed||!reportableHit(h))continue
   const quote=(h.row.review??h.row.caption??h.text??'').trim()
   if(!quote)continue
   if(!perPlayer.has(h.p))perPlayer.set(h.p,[])
   perPlayer.get(h.p).push({...h,quote})
  }
  for(const [p,lines] of perPlayer){
   if(!players.has(p))players.set(p,[])
   players.get(p).push(lines)
  }
 }
 return players
}
function reviewedClipRows(groups,hz){
 return groups.flat().map(({row,quote})=>({
  tick:row.tick,voiceEnd:row.tick+Math.ceil((row.finish-row.offset)*hz),
  offset:row.offset,finish:row.finish,text:quote
 }))
}
function voiceTrials(count,manual,gpu){
 const threads=manual?[manual]:[...new Set([Math.min(4,count),count>4?Math.min(8,count):Math.max(1,Math.floor(count/2))])]
 const tests=threads.map(n=>({engine:'cpu',threads:n}))
 if(gpu)tests.push({engine:'auto',threads:threads[0]})
 return tests
}
function optimizerTrials(count,manual,gpu,previous){
 const base={engine:gpu?'auto':'cpu',threads:manual||Math.min(4,count)}
 if(previous&&(gpu||previous.engine==='cpu')&&previous.threads<=count&&(!manual||previous.threads===manual)){
  base.engine=previous.engine;base.threads=previous.threads
 }
 const list=[base,...voiceTrials(count,manual,gpu)]
 if(!manual&&gpu)for(const threads of [2,Math.min(8,count)])if(threads<=count)list.push({engine:'auto',threads})
 if(!manual&&count>8)list.push({engine:'cpu',threads:Math.min(count,12)})
 return list.filter((t,i)=>list.findIndex(x=>x.engine===t.engine&&x.threads===t.threads)===i)
  .sort((a,b)=>Number(a.engine!==base.engine)-Number(b.engine!==base.engine))
}
function optimizerMedian(runs){
 if(runs.length!==3||runs.some(r=>!(r.ms>0&&Number.isFinite(r.ms))||r.text!==runs[0].text))return null
 return {text:runs[0].text,ms:runs.map(r=>r.ms).sort((a,b)=>a-b)[1]}
}
function measuredTrial({engine,threads},runs){
 const mid=optimizerMedian(runs)
 return mid?{engine,threads,...mid}:null
}
function improvesVoice(base,test){
 return !!(base?.text&&test&&base.text===test.text&&test.ms<=base.ms*.95)
}
function lowMemoryMode(mode,ram){
 return mode==='low'||mode==='auto'&&ram>0&&ram<=8192
}
// Keep a single decode ahead of the active voice. A failed speculative read
// is retried normally when its player becomes current.
function voiceLookahead(requests,signal,load,low){
 let pending=null
 const stop=()=>{pending?.controller.abort();pending=null}
 signal.addEventListener('abort',stop,{once:true})
 return {
  start(index){
   if(low||pending||signal.aborted)return
   for(let i=index+1;i<requests.length;i++){
    const {p,missing}=requests[i]
    if(!missing.length)continue
    if(!p.Seconds||p.Seconds>600)return
    const controller=new AbortController()
    pending={i,controller,ready:load(p,controller.signal).catch(()=>null)}
    return
   }
  },
  async take(index){
   if(pending?.i!==index)return null
   const raw=await pending.ready
   pending=null;signal.throwIfAborted()
   return raw
  },
  close(){signal.removeEventListener('abort',stop);stop()}
 }
}
function voiceModelAdvice(model,best,ram,o){
 const ratio=best.ms/(best.seconds*1000)
 const small=o.SpeechSmall&&(!ram||ram>=7600)
 if(!o.SpeechModel&&!o.SpeechSmall)return 'Whisper '+model
 if(!o.SpeechModel&&o.SpeechSmall)return 'Whisper Small'
 if(!small||ratio>0.85)return 'Whisper Base'
 if(model==='base'&&ratio>0.25)return 'Whisper Base'
 return 'Whisper Small'
}
function gpuReading(cards,device){
 if(!Array.isArray(cards)||!device)return null
 const matches=cards.filter(c=>c.Name&&c.Name.toLowerCase()===device.toLowerCase())
 if(matches.length===1)return matches[0]
 return cards.length===1&&cards[0].Name===''?cards[0]:null
}
function monitorSpeed(samples,ms){
 return samples>0&&ms>0?samples/16/ms:null
}
function mediumEstimate(times,remaining){
 // The first pass may load a different model. Use recent warm measurements.
 if(times.length<3||remaining<1)return null
 const warm=times.slice(Math.max(1,times.length-9)).sort((a,b)=>a-b)
 const n=warm.length
 return remaining*(warm[Math.floor((n-1)/2)]+warm[Math.floor(n/2)])/2
}
// Aggregate locally in constant space. Missing readings are not zero load.
function scanAnalyzer(){
 let sum=0,count=0,peak=null,vram=null,memCount=0,audio=0,estimated=false
 const passes={first:0,retry:0,verify:0},ms={first:0,retry:0,verify:0}
 return {
  card(c){
   if(Number.isFinite(c?.Load)&&c.Load>=0&&c.Load<=100){
    sum+=c.Load;count++;peak=Math.max(peak??0,c.Load)
   }
   if(Number.isFinite(c?.Used)&&c.Used>=0){memCount++;vram=Math.max(vram??0,c.Used)}
  },
  prepare(t){audio+=Math.max(0,t)},
  pass(kind,size,worker,elapsed){
   passes[kind]+=size
   const valid=worker!=null&&worker!==''&&Number.isFinite(+worker)&&+worker>=0
   if(!valid)estimated=true
   ms[kind]+=valid?Math.min(+worker,elapsed):elapsed
  },
  result(elapsed){
   const samples=passes.first+passes.retry+passes.verify
   const other=Math.max(0,elapsed-audio-ms.first-ms.retry-ms.verify)
   return {count,memCount,avg:count?sum/count:null,peak,vram,elapsed,estimated,
    times:{audio,...ms,other},samples,first:passes.first,repeated:samples-passes.first,
    speed:monitorSpeed(samples,elapsed),effective:monitorSpeed(passes.first,elapsed)}
  }
 }
}
function scanDuration(ms){
 const tenths=Math.round(ms/100)
 return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10
}
// Chat is already text. Match one message at a time, never names or adjacent
// players. Keep the original line intact for rendering, search and evidence.
const chatRules=voiceRules('',true)
// Curated bilingual glosses for matched text only. Never translate a whole
// message or add the inferred meaning to the original evidence.
const chatGlossary=[
 ['insult','son of a bitch','horunge','сын шлюхи|сукин сын|сын бляди|син повії|сучий син|syn kurwy|hurensohn|orospu çocuğu|orospu cocugu|fiu de curvă|bir kurve|horunge|son of a bitch|son of a b1tch'],
 ['insult','idiot','idiot','идиот|ідіот|дебил|дебіл|дурак|дурень|idiota|idioto|idiot|aptal|budalla|imbecil|vollidiot'],
 ['insult','you are trash','du är skräp','ты мусор|ти сміття|you are trash|youre trash|du är skräp|jesteś śmieciem|du bist müll'],
 ['insult','shut the fuck up','håll käften','stfu|shut the fuck up|заткнись|закрий пельку|zamknij mordę|halt die fresse|håll käften|kapa çeneni|mbylle gojën|taci dracului'],
 ['insult','fuck you','dra åt helvete','fuck you|fuck u|fck u|fk u|иди нахуй|иди на хуй|іди нахуй|spierdalaj|dra åt helvete|fick dich|siktir git|du te dracu'],
 ['threat','kill yourself','ta livet av dig','kys|kill yourself|убей себя|убий себе|zabij się|bring dich um|ta livet av dig'],
 ['profanity','what the fuck','vad fan','wtf'],
 ['profanity','for fuck’s sake','för helvete','ffs'],
 ['profanity','shit','skit','shit|sh1t|scheiße|scheisse|gówno|лайно|дерьмо|skit|rahat'],
 ['profanity','fuck','fan','fuck|fck|fuk|fuq|бля|блять|блядь|kurwa']
].flatMap(([category,en,sv,variants])=>variants.split('|').map(v=>({category,en,sv,parts:v.split(' ')})))
function chatPhraseMatches(text,spans){
 const tokens=[...text.matchAll(/[\p{L}\p{M}\p{N}]+(?:['’]+[\p{L}\p{M}\p{N}]+)*/gu)]
 const words=tokens.map(t=>voiceWords(t[0]))
 // Only join explicitly masked forms. Require complete words so fragments
 // of player names and common map positions do not become hits.
 const masks=[
  [/^f(?:u|\*{1,2})c?k$/,'fuck'],[/^sh[1i*]t$/,'shit'],[/^b[1i*]tch$/,'bitch'],
  [/^a[s$*]{2}h[o0*]le$/,'asshole'],[/^stfu$/,'stfu'],[/^kys$/,'kys'],
  [/^idi[o0*]t$/,'idiot'],[/^су[к*]а$/,'сука'],[/^бл[я*]ть$/,'блять']
 ]
 const normalized=[]
 for(let i=0;i<tokens.length;i++){
  const start=i
  let word=words[i]
  for(let j=Math.min(tokens.length-1,i+7);j>=i;j--){
   const raw=text.slice(tokens[i].index,tokens[j].index+tokens[j][0].length)
   if(j===i&&!/[01]/.test(raw))continue
   const compact=raw.toLowerCase().replace(/[._\-\u200b]/g,'')
   const rule=masks.find(([pattern])=>pattern.test(compact))
   if(!rule)continue
   word=rule[1];i=j
   spans.push({start,end:j+1,category:word==='kys'?'threat':['idiot','asshole','stfu'].includes(word)?'insult':'profanity'})
   break
  }
  normalized.push({word,start,end:i+1})
 }
 const meanings=new Map()
 for(let i=0;i<normalized.length;i++){
  for(const g of chatGlossary){
   if(g.parts[0]!==normalized[i].word||!g.parts.every((w,j)=>normalized[i+j]?.word===w))continue
   const start=normalized[i].start,end=normalized[i+g.parts.length-1].end
   spans.push({start,end,category:g.category})
   const original=text.slice(tokens[start].index,tokens[end-1].index+tokens[end-1][0].length)
   if(!meanings.has(g.en))meanings.set(g.en,{original,en:g.en,sv:g.sv})
   i+=g.parts.length-1
   break
  }
 }
 return [...meanings.values()]
}
function inspectChat(text){
 const spans=[]
 voiceHits(text,chatRules,spans)
 spans.push(...voiceProfanity(text,'auto',false))
 const words=voiceWords(text).split(' ')
 for(let i=0;i<words.length;i++){
  const w=words[i]
  if(/^(idiot|moron|dumbass|asshat|assh[o0]le|ret4rd(?:ed)?|clownjävel|idiotjävel|idiotfan|дебил|ідіот|идиот|долбоеб|долбоёб)$/.test(w))
   spans.push({start:i,end:i+1,category:/^ret4rd/.test(w)?'slur':'insult'})
  if(/^(f+u+c+k+(?:ing)?|fcking|fuq|sh1t|b1tch|stfu|wtf|ffs)$/.test(w))
   spans.push({start:i,end:i+1,category:'profanity'})
  if(w==='f'&&words.slice(i,i+4).join(' ')==='f u c k')
   spans.push({start:i,end:i+4,category:'profanity'})
 }
 const meanings=chatPhraseMatches(text,spans)
 const categories=[...new Set(spans.map(d=>d.category))]
 return {categories,meanings,pieces:voiceHighlight(text,spans)}
}
let chatMatch,chatResults
const reviewedChat=new WeakSet(),chatTargets=new WeakMap()
function chatFinding97(x){
 const r=(chatMatch===data&&chatResults?.get(x))||inspectChat(x.Text)
 const only=!r.categories.length&&onlyAI97(x.Text,context96.result(x.Text))
 return {...r,only,flag:!!r.categories.length||only}
}
function chatFlags(){
 return (data.Chat||[]).filter(x=>chatFinding97(x).flag)
}
function jumpChat(x){
 if(chatMatch!==data||!$('chatTools'))renderMatchChat(data)
 if(chatTargets.get(x)?.isConnected)return chatTargets.get(x)
 $('search').value='';$('chatSender').value='';$('chatOnly').checked=false
 renderMatchChat(data)
 return chatTargets.get(x)
}
function renderMatchChat(match,refresh97=false){
 const box=$('chat'),search=$('search')
 if(!$('chatTools')){
  const tools=el('div',''),count=el('strong',''),label=el('label',''),only=el('input','')
  tools.id='chatTools';count.id='chatCount';count.setAttribute('role','status')
  only.type='checkbox';only.id='chatOnly';only.onchange=chat
  label.append(only,document.createTextNode(tr('Flagged only','Endast flaggade')))
  const sender=el('select','')
  sender.id='chatSender';sender.onchange=chat
  sender.setAttribute('aria-label',tr('Sender and flagged messages in match','Avsändare och flaggade meddelanden i matchen'))
  sender.title=tr('Full match. Identical display names are grouped.','Hela matchen. Identiska visningsnamn grupperas.')
  tools.append(count,label,sender,el('small',tr('Check context before quoting.','Kontrollera sammanhanget före citat.')))
  search.after(tools)
 }
 const only=$('chatOnly'),sender=$('chatSender')
 if(chatMatch!==match||refresh97){
  const keep=chatMatch===match,chosen=keep?sender.value:'',flaggedOnly=keep&&only.checked
  chatMatch=match;chatResults=new WeakMap();only.checked=false
  const byName=new Map()
  for(const [index,x] of (match.Chat||[]).entries()){
   if(review97.bind(x,'c',[index,x.Tick,x.Name,x.Text]))reviewedChat.add(x)
   const result=inspectChat(x.Text)
   chatResults.set(x,result)
   byName.set(x.Name,(byName.get(x.Name)||0)+Number(chatFinding97(x).flag))
  }
  sender.replaceChildren(new Option(tr('All senders','Alla avsändare'),''))
  for(const [name,n] of [...byName].sort((a,b)=>b[1]-a[1])){
   sender.add(new Option((name||tr('Unknown','Okänd'))+' · '+n+tr(' flagged',' flaggade'),'@'+name))
  }
  sender.value=chosen;only.checked=flaggedOnly
  sender.hidden=!byName.size
 }
 const labels={threat:tr('Threat or self-harm','Hot eller självskada'),slur:tr('Slur','Skällsord'),sexual:tr('Sexual language','Sexuellt språk'),insult:tr('Insult','Förolämpning'),profanity:tr('Profanity','Svordom'),unclear:tr('Unclear phrase','Osäker fras')}
 const query=search.value.trim().toLowerCase(),frag=document.createDocumentFragment()
 let total=0,flagged=0
 for(const x of match.Chat||[]){
  if(sender.value&&sender.value!=='@'+x.Name)continue
  if(!(x.Name+' '+x.Text).toLowerCase().includes(query))continue
  total++
  if(!chatResults.has(x))chatResults.set(x,inspectChat(x.Text))
  const {categories,pieces,meanings,only:aiOnly,flag}=chatFinding97(x)
  if(flag)flagged++
  else if(only.checked)continue
  const row=el('div',''),b=el('button',tr('+ Quote','+ Citat')),body=el('bdi','')
  b.onclick=()=>window.replay.report.quote(x)
  b.hidden=!!window.deviceOptions.Custom.Hidden?.report
  if(flag){
   row.className='chatFlag'
   chatTargets.set(x,row)
   const check=el('input',''),label=el('label','')
   check.type='checkbox';check.checked=reviewedChat.has(x)
   check.onchange=()=>{if(check.checked)reviewedChat.add(x);else reviewedChat.delete(x);review97.save([x],check.checked)}
   label.className='msCheck';label.append(check,tr('Reviewed','Granskad'))
   row.append(label)
   row.append(el('small',aiOnly?tr('AI only · Check context','Endast AI · Kontrollera sammanhanget'):tr('Flagged','Flaggat')+' · '+categories.map(k=>labels[k]).join(' · ')))
  }
  for(const [part,hit] of pieces)body.append(hit?el('mark',part):document.createTextNode(part))
  const channel=el('small',chatChannelLabel(x.Channel))
  channel.title=chatPlaybackHint(x.Channel)
  row.append(b,el('b','R'+x.Round+' · '+x.Name+'  '),body,channel)
  context96.add(row,x.Text)
  const glosses=meanings.filter(m=>voiceWords(m.original)!==voiceWords(tr(m.en,m.sv)))
  if(glosses.length){
   const note=el('small',tr('Possible meaning · ','Möjlig betydelse · '))
   note.className='chatMeaning'
   for(const [i,m] of glosses.entries()){
    if(i)note.append(' · ')
    note.append(el('bdi',m.original),' ≈ ',el('bdi',tr(m.en,m.sv)))
   }
   row.append(note)
  }
  frag.append(row)
 }
 $('chatCount').textContent=flagged+' / '+total+tr(' flagged',' flaggade')
 $('chatTools').hidden=!match.Chat?.length
 box.replaceChildren(frag)
 if(!box.childElementCount)box.textContent=!match.Chat?.length?tr('No chat messages found.','Inga chattmeddelanden hittades.'):only.checked?tr('No flagged messages.','Inga flaggade meddelanden.'):tr('No matches found.','Inga träffar.')
}
const speechUI=(()=>{
 const box=el('details','')
 box.id='speechPanel'
 box.innerHTML=`<summary>${tr('Voice transcript','Röstutskrift')} <small>Whisper · ${tr('Local processing','Lokal bearbetning')}</small></summary>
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
 const options={auto:tr('Auto-detect language','Identifiera språk'),en:'English',sv:'Svenska',fi:'Suomi',no:'Norsk',da:'Dansk',de:'Deutsch',fr:'Français',es:'Español',pl:'Polski',ru:'Русский',uk:'Українська',tr:'Türkçe',pt:'Português',sq:tr('Albanian · Shqip','Albanska · Shqip'),ro:tr('Romanian · Română','Rumänska · Română')}
 for(const [k,v] of Object.entries(options))$('spLang').add(new Option(v,k))
 const results=$('spResults'),query=$('spQuery'),cache=new Map()
 const say=s=>$('spStatus').textContent=s
 let task=null,owner=null,timer=null
 const choose=el('button',tr('Review voices','Granska röster'))
 choose.id='vsOpen';choose.setAttribute('aria-controls','vsDetails');$('home').before(choose)
 const scan=el('article','');scan.id='vsPanel';$('match').after(scan)
 const translating=el('div',''),translationStatus=el('span',''),stopTranslation=el('button',tr('Cancel translation','Avbryt översättning'))
 translating.id='vsTranslating';translating.hidden=true;translationStatus.setAttribute('role','status')
 translating.append(translationStatus,stopTranslation);scan.before(translating)
 stopTranslation.onclick=()=>{if(checking?.translation){stopCheck();updateCheck()}}
 scan.innerHTML=`<details id=vsDetails><summary>${tr('Voice review','Röstgranskning')} <small id=vsTotal></small></summary>
 <div class=spBody>
 <div class="spBar vsChoice">
 <label>${tr('Whose voice?','Vems röst?')} <select id=vsPlayer></select></label>
 <label>${tr('Analysis mode','Analysläge')}<select id=vsPreset aria-describedby=vsPresetHint>
 <option value=fast>${tr('Fast','Snabb')}</option>
 <option value=recommended selected>${tr('Recommended','Rekommenderad')}</option>
 <option value=thorough>${tr('Thorough','Grundlig')}</option>
 <option value=custom disabled>${tr('Custom','Anpassad')}</option></select></label>
 <label>${tr('AI context · voice & chat','AI-kontext · röst och chatt')}<select id=vsContext aria-describedby=vsAIState>
 <option value=standard>${tr('Standard · Off','Standard · Av')}</option>
 <option value=balanced>AI Balanced · Toxicity Small</option>
 <option value=advanced>AI Advanced · Toxicity Base</option></select></label>
 <button id=vsGo class=primary>${tr('Start analysis','Starta analys')}</button>
 <button id=vsStop hidden>${tr('Cancel','Avbryt')}</button></div>
 <div class=vsModelInfo><div><strong id=vsAIState role=status></strong><small id=vsPresetHint></small></div>
 <button type=button id=vsManageModels>${tr('Manage models','Hantera modeller')}</button></div>
 <div id=vsChoices hidden></div>
 <details id=vsSettings><summary>${tr('Advanced settings','Avancerade inställningar')}<small id=vsSetupNote></small></summary>
 <div class=vsConfig>
 <div class="spBar vsChoice">
 <label>${tr('Mode','Läge')} <select id=vsMode><option value=fast>${tr('Fast','Snabb')}</option><option value=balanced>${tr('Balanced','Balanserad')}</option><option value=deep>${tr('Deep Scan','Djupgranskning')}</option><option value=maximum>${tr('Maximum Accuracy','Högsta precision')}</option></select></label>
 <label>${tr('Speech language','Talat språk')} <select id=vsLang></select></label>
 <button id=vsCheck type=button>${tr('Check Whisper','Kontrollera Whisper')}</button></div>
 <div class=spBar id=vsAdvanced>
 <label>${tr('Speech recognition','Taligenkänning')} <select id=vsModel><option value=base>Whisper Base</option><option value=small>Whisper Small</option><option value=medium>Whisper Medium</option><option value=large-v3>Whisper Large v3</option></select></label>
 <small id=vsModeHelp></small></div>
 <small id=vsSmall hidden>${tr('Optional local model. Place ggml-small.bin in the speech folder.','Valfri lokal modell. Lägg ggml-small.bin i mappen speech.')}</small>
 <div id=vsMore hidden><small>${tr('Additional languages','Ytterligare språk')}</small><div class=spBar id=vsExtra></div></div>
 <label id=vsRecoveryBox><span><input type=checkbox id=vsRecovery checked> Smart Language Recovery</span><small>${tr('Retry uncertain speech using longer recordings and phrase clues from the same round. Up to 20%, rounded up.','Kontrollera osäkert tal med hjälp av längre klipp och fraser i samma runda. Högst 20 %, avrundat uppåt.')}</small></label>
 <details id=vsProfiles hidden><summary>${tr('Retry language per player','Språk för omkontroll per spelare')}</summary><small>${tr('Applies to retries on the next scan. The first pass stays automatic. Choices reset when the demo changes.','Gäller omkontroller vid nästa sökning. Första passet är automatiskt. Valen återställs vid demobyte.')}</small><div id=vsOverrides></div></details>
 <label id=vsVerifyBox hidden><input type=checkbox id=vsVerify> Smart Voice Verification
 <small>${tr('Check Small matches with Medium, uncertain phrases first. Requires speech/ggml-medium.bin. Adds scan time.','Kontrollera Small-träffar med Medium, osäkra fraser först. Kräver speech/ggml-medium.bin. Tar extra tid.')}</small></label>
 <details id=vsPerf><summary>${tr('Performance','Prestanda')} <small id=vsLast></small></summary>
 <div class=spBar>
 <label>${tr('Processor','Processor')} <select id=vsEngine><option value=auto>Auto · Vulkan / CPU</option><option value=cpu>CPU</option></select></label>
 <label>${tr('CPU threads','CPU-trådar')} <select id=vsThreads><option value=0>Auto</option></select></label>
 <label>${tr('Memory','Minne')} <select id=vsMemory>
 <option value=auto>Auto</option><option value=standard>Standard</option>
 <option value=low>${tr('Low memory','Låg minnesanvändning')}</option></select></label>
 <button type=button id=vsBench>Benchmark</button>
 <button type=button id=vsResetTune>${tr('Reset optimization','Återställ optimering')}</button>
 <small id=vsHardware></small></div>
 <small id=vsMemoryHint></small>
 <small>${tr('Benchmark compares median times on the same clip (up to 5 s). Switching requires matching text and at least 5% less time in two comparisons. Only settings and timings are saved locally.','Benchmark jämför mediantider på samma klipp (högst 5 s). Byte kräver samma text och minst 5 % kortare tid i två jämförelser. Bara inställningar och tider sparas lokalt.')}</small>
 <p id=vsTuned aria-live=polite></p><div id=vsTiming role=status></div></details>
 <h4>${tr('Rounds and matching','Rundor och sökning')}</h4>
 <div class=spBar id=vsLimits>
 <label>${tr('From round','Från runda')} <select id=vsFrom></select></label>
 <label>${tr('To round','Till runda')} <select id=vsTo></select></label>
 <label><input id=vsExclude type=checkbox> ${tr('Exclude myself','Uteslut mig')}</label>
 <label>${tr('Match sensitivity','Sökkänslighet')} <select id=vsSensitivity aria-describedby=vsSensitivityHelp>
 <option value=strict>${tr('Strict','Strikt')}</option>
 <option value=balanced selected>${tr('Balanced','Balanserad')}</option>
 <option value=aggressive>${tr('Aggressive','Aggressiv')}</option></select></label>
 <label id=vsUncertainBox hidden><input type=checkbox id=vsUncertain> ${tr('Include possible callouts and cross-language variants','Ta med möjliga positionsangivelser och varianter från andra språk')}</label>
 <small id=vsSensitivityHelp></small>
 <small id=vsIdentity></small></div>
 <small hidden id=vsRoster aria-live=polite style="overflow-wrap:anywhere"></small>
 <input id=vsWords aria-label="${tr('Extra words or phrases','Egna ord eller fraser')}" type=search autocomplete=off maxlength=400 placeholder="${tr('Extra words or phrases, comma separated','Egna ord eller fraser, separera med komma')}">
 <small>${tr('Local processing · Each segment is processed separately. ±5 s plays nearby speech in the same round with gaps shortened. Checks phrases in English, Swedish, Albanian, Russian, Polish, Turkish, German and Romanian. For mixed speech, try the missed language manually. Matches can be wrong or miss abuse. Listen and check context before reporting.','Lokal bearbetning · Varje segment granskas separat. ±5 s spelar närliggande tal i samma runda med förkortade pauser. Söker efter fraser på engelska, svenska, albanska, ryska, polska, turkiska, tyska och rumänska. Prova att välja språket manuellt om talaren byter språk. Träffar kan vara fel och kränkningar kan missas. Lyssna och kontrollera sammanhanget före rapportering.')}</small>
 </div></details>
 <small id=vsPackage role=status></small>
 <small id=vsVerifyStatus role=status></small>
 <details id=vsMonitor>
 <summary>${tr('GPU monitor','GPU-monitor')} <small id=vmBrief></small></summary>
 <div class=vmGrid>
 <div><small>${tr('Last engine','Senaste motor')}</small><strong id=vmEngine>—</strong></div>
 <div><small>${tr('GPU load','GPU-belastning')}</small><strong id=vmLoad>—</strong></div>
 <div><small>VRAM</small><strong id=vmMemory>—</strong></div>
 <div><small>${tr('Audio s / s','Ljudsekunder / s')}</small><strong id=vmRate>—</strong></div>
 <div><small>${tr('Time left in phase','Kvar i fasen')}</small><strong id=vmEta>—</strong></div>
 </div>
 <small id=vmNote>${tr('Open during a scan to sample the GPU.','Öppna under skanning för att läsa av grafikkortet.')}</small>
 <small>${tr('GPU and VRAM include other apps. Average speed includes retries, excluding cached audio and padding.','GPU och VRAM inkluderar andra program. Snitthastigheten inkluderar omförsök, utan cacheträffar och utfyllnad.')}</small>
 </details>
 <details id=vsAnalysis hidden>
 <summary>${tr('Scan summary','Skanningsöversikt')} <small id=vaBrief></small></summary>
 <div id=vaStats></div><div id=vaTimes></div><small id=vaScope></small>
 </details>
 <progress id=vsProgress aria-label="${tr('Voice analysis progress','Förlopp för röstanalys')}" hidden></progress><small id=vsStatus role=status></small><small id=vsMissing></small>
 <label id=vsCautionBox hidden><input type=checkbox id=vsCaution> ${tr('Hide uncertain matches','Dölj osäkra träffar')} <small id=vsCautionCount></small> <small>${tr('Possible quotes, repetition or model disagreement','Möjliga citat, upprepningar eller olika modelltolkningar')}</small></label>
 <label id=vaHidden hidden><input type=checkbox id=vaShow> ${tr('Show dismissed','Visa avfärdade')} <small id=vaCount></small></label>
 <details id=vsCompare hidden><summary></summary><div></div></details>
 <div id=vsOverview hidden>
 <button id=rqLaunch hidden></button>
 <button id=ebLaunch hidden></button>
 <label><input type=checkbox id=vsGroup checked aria-describedby=vsGroupHint> ${tr('Group incidents','Gruppera incidenter')}</label>
 <div id=vsMetrics></div><span id=vsElapsed hidden></span>
  <select id=vsFilter aria-label="${tr('Category','Kategori')}"></select>
 </div>
 <small hidden id=vsGroupHint>${tr('Same player and round, within 10 seconds of the first match. Playback includes intervening speech with pauses shortened.','Samma spelare och runda, inom 10 sekunder från första träffen. Uppspelningen tar med tal däremellan och förkortar pauser.')}</small>
 <details id=vsBreakdown hidden><summary id=vsBreakdownTitle></summary> <label><input id=vsMatchesOnly type=checkbox> ${tr('Hide players without matches','Dölj spelare utan träffar')}</label><div id=vsSummary hidden></div></details>
 <details id=vsTimeline hidden open>
 <summary>${tr('Incident timeline','Tidslinje för incidenter')} · <span id=tlCount></span></summary>
 <div class=tlFilters><select id=tlPlayer aria-label="${tr('Filter results by player','Filtrera resultat efter spelare')}"></select>
 <select id=tlRound aria-label="${tr('Filter results by round','Filtrera resultat efter runda')}"></select>
 <button id=tlClear hidden>${tr('Reset timeline filters','Återställ tidslinjefilter')}</button></div>
 <div id=tlStrip></div><div id=tlLegend></div><div id=tlInfo role=status></div>
 </details>
 <div id=vsRows role=region aria-label="${tr('Voice matches','Röstträffar')}"></div></div></details>`
 const foldedIncidents=new WeakSet()
 let playingIncident=null
 $('vsGroup').onchange=()=>{limit=40;drawHits()}
 $('vsCaution').onchange=$('vaShow').onchange=()=>{limit=40;drawHits()}
 const cats={all:tr('All matches','Alla träffar'),threat:tr('Threats or self-harm','Hot eller självskada'),slur:tr('Slurs','Skällsord'),sexual:tr('Sexual language','Sexuellt språk'),insult:tr('Insults','Förolämpningar'),profanity:tr('General profanity','Allmänna svordomar'),unclear:tr('Unclear phrase','Osäker fras'),custom:tr('My terms','Mina sökord')}
 for(const [k,v] of Object.entries(cats))$('vsFilter').add(new Option(v,k))
 for(const [k,v] of Object.entries(options))$('vsLang').add(new Option(v,k))
 let batch=null,activeMatch=null,limit=40
 const extras=[]
 for(const key of ['en','sv','sq','ru','pl','tr','de','ro','uk']){
  const label=el('label',''),input=document.createElement('input')
  input.type='checkbox';input.value=key;extras.push(input)
  label.append(input,options[key]);$('vsExtra').append(label)
 }
 function scanControls(){
  const mode=$('vsMode').value
  $('vsMore').hidden=mode==='fast'
  $('vsRecoveryBox').hidden=mode!=='fast'||$('vsLang').value!=='auto'
  $('vsProfiles').hidden=$('vsRecoveryBox').hidden||!$('vsRecovery').checked
  $('vsVerifyBox').hidden=$('vsModel').value!=='small'
  $('vsVerify').disabled=!!batch
  $('vsRecovery').disabled=!!batch

  for(const input of extras){
   input.disabled=!!batch||input.value===$('vsLang').value
   input.parentElement.hidden=input.value===$('vsLang').value
  }
  $('vsModeHelp').textContent=mode==='fast'?(!$('vsRecoveryBox').hidden&&$('vsRecovery').checked?tr('One pass plus selected retries.','Ett försök samt utvalda omkörningar.'):tr('One pass per segment.','Ett försök per segment.')):mode==='balanced'?
   tr('Tries extra languages on short, sparse or uncertain speech.','Provar fler språk vid kort, glest eller osäkert tal.'):
   mode==='maximum'?tr('Extra languages are optional. Retries uncertain speech with automatic language detection and checks missed phrases with filtered audio and pause detection. Slower. Verify by ear.','Extra språk är valfria. Provar automatisk språkidentifiering vid osäkert tal och söker missade fraser med filtrerat ljud och pausdetektering. Tar längre tid. Kontrollera ljudet.'):
   tr('Checks each selected language. Slower and may flag more false matches.','Kontrollerar alla valda språk. Tar längre tid och kan ge fler felträffar.')
 }
 const sensitivity=$('vsSensitivity')
 function matchRules(){
  const rules=voiceRules($('vsWords').value,sensitivity.value!=='strict',sensitivity.value==='aggressive')
  rules.includeUncertain=$('vsUncertain').checked
  return rules
 }
 function sensitivityHelp(){
  const aggressive=sensitivity.value==='aggressive'
  $('vsUncertainBox').hidden=!aggressive
  const filter=$('vsFilter')
  if(!aggressive&&filter.value==='profanity')filter.value='all'
  filter.querySelector('[value=profanity]').disabled=!aggressive
  $('vsSensitivityHelp').textContent=({
   strict:tr('Exact phrases and custom terms.','Exakta fraser och egna sökord.'),
   balanced:tr('Checks all nine languages, split words and up to three nearby lines in one recording.','Söker på alla nio språk och tar med delade ord och upp till tre närliggande rader i samma inspelning.'),
   aggressive:tr('Also flags general profanity and uncertain spellings. Expect more false matches.','Tar även med allmänna svordomar och osäkra stavningar. Fler felträffar kan förekomma.')
  })[sensitivity.value]+tr(' Changes filter loaded text immediately.',' Ändringar filtrerar inläst text direkt.')
 }
 sensitivityHelp()
 function scanConfig(){
  const mode=$('vsMode').value,model=$('vsModel').value
  const languages=[$('vsLang').value,...extras.filter(i=>mode!=='fast'&&i.checked&&i.value!==$('vsLang').value).map(i=>i.value)]
  // Standalone expletives must not change retries or select a different decode.
  const rules=voiceRules($('vsWords').value,sensitivity.value!=='strict')
  const recovery=mode==='fast'&&languages[0]==='auto'&&$('vsRecovery').checked
  return {mode,model,languages,rules,recovery,key:JSON.stringify([mode,model,recovery,performanceQuery(),languages,mode==='fast'?null:[rules.wide,$('vsWords').value]])}
 }
 $('vsRecovery').onchange=$('vsMode').onchange=$('vsLang').onchange=scanControls
 $('vsModel').onchange=()=>{$('vsPackage').textContent=$('vsVerifyStatus').textContent='';scanControls()}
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
 const overrides=new Map()
 const preset=$('vsPreset')
 function explainPreset(){

  const hint={
   fast:tr('One pass per clip.','Ett försök per klipp.'),
   recommended:tr('Automatically rechecks uncertain speech.','Kontrollerar osäkert tal igen automatiskt.'),
   thorough:$('vsVerify').checked?tr('Rechecks uncertain speech and compares matches with Medium.','Kontrollerar osäkert tal igen och jämför träffar med Medium.'):tr('Checks uncertain speech with extra audio processing. Takes longer.','Bearbetar osäkert tal en extra gång. Tar längre tid.'),
   custom:tr('Using your advanced settings.','Använder dina avancerade inställningar.')
  }
  $('vsPresetHint').textContent=hint[preset.value]+' '+tr('Audio and chat stay on this device.','Ljud och chatt stannar på datorn.')
  document.dispatchEvent(new Event('context-progress'))
  $('vsSetupNote').textContent=[preset.value==='custom'?options[$('vsLang').value]:'',from.value||to.value?'R'+(from.value||1)+'–R'+(to.value||to.options.length-1):'',exclude.checked?tr('Excluding me','Utan mig'):'',$('vsWords').value.trim()?tr('Custom terms','Egna sökord'):''].filter(Boolean).join(' · ')
 }
 function applyPreset(){
  const fast=preset.value==='fast',deep=preset.value==='thorough'
  const small=!!window.deviceOptions.SpeechSmall,verify=deep&&small&&!!window.deviceOptions.SpeechMedium
  $('vsModel').value=fast||!small?'base':'small'
  $('vsLang').value='auto'
  $('vsMode').value=deep&&!verify?'maximum':'fast'
  $('vsRecovery').checked=!fast
  $('vsVerify').checked=verify
  for(const input of extras)input.checked=false
  overrides.clear()
  for(const sel of $('vsOverrides').querySelectorAll('select'))sel.value='auto'
  sensitivity.value='balanced';$('vsUncertain').checked=false
  $('vsVerifyStatus').textContent=$('vsPackage').textContent=''
  sensitivityHelp();scanControls();explainPreset()
 }
 preset.onchange=()=>{applyPreset();drawHits()}
 $('vsSettings').addEventListener('change',e=>{
  if(e.target.closest('#vsAdvanced,#vsExtra,#vsOverrides')||['vsMode','vsLang','vsRecovery','vsVerify','vsSensitivity','vsUncertain'].includes(e.target.id))preset.value='custom'
  explainPreset()
 })
 $('vsWords').addEventListener('input',explainPreset)
 const displayNames=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames([tr('en','sv')],{type:'language',fallback:'none'}):null
 function languageName(code){
  if(Object.hasOwn(options,code))return options[code]
  try{return displayNames?.of(code)||tr('Unknown language','Okänt språk')}catch{return tr('Unknown language','Okänt språk')}
 }
 function retryLanguageName(code){
  if(!code||code==='auto')return tr('Unknown language','Okänt språk')
  try{return displayNames?.of(code)||languageName(code)}catch{return languageName(code)}
 }
 function chooseScope(){
  const group=['ct','t','mine','other','custom','all'].includes(picker.value)
  const roster=$('vsRoster'),subset=scope()
  const box=$('vsOverrides')
  box.replaceChildren()
  for(const p of subset){
   const label=el('label',playerLabel(p)),select=document.createElement('select')
   for(const [code,name] of Object.entries(options))select.add(new Option(code==='auto'?tr('Automatic profile','Automatisk profil'):name,code))
   select.value=overrides.get(p.ID)||'auto'
   select.onchange=()=>{if(select.value==='auto')overrides.delete(p.ID);else overrides.set(p.ID,select.value)}
   label.append(select);box.append(label)
  }
  $('vsChoices').hidden=picker.value!=='custom'
  for(const input of $('vsChoices').querySelectorAll('input')){
   input.disabled=exclude.checked&&input.value===me
   input.checked=!input.disabled&&manual.has(input.value)
  }
  explainPreset()
  roster.hidden=!group
  roster.textContent=group&&subset.length?subset.length+(subset.length===1?tr(' voice',' röst'):tr(' voices',' röster'))+' · '+subset.map(playerLabel).join(', '):''
  limit=40;$('vsProgress').hidden=true;$('vsMissing').textContent=''
  $('vsVerifyStatus').textContent=''
  $('vsElapsed').hidden=true
  $('vsStatus').textContent=!tracks().length?tr('No recorded voices.','Inga inspelade röster.'):
   picker.value&&!subset.length?tr('No voices selected with audio in this range.','Inga valda röster med ljud i intervallet.'):
   !picker.value?tr('Choose a player, a team or all voices. Nothing starts until you press Start analysis.','Välj en spelare, ett lag eller alla röster. Inget startar förrän du trycker på Starta analys.'):''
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
   const rules=matchRules(),kind=$('vsFilter').value
   for(const {row,found} of reviewCandidates(cache.get(selected),rules)){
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
 function showAlternatives(box,row){
  if(row.enhanced)box.append(el('small',tr('Filtered audio · compare with the original recording','Filtrerat ljud · jämför med originalinspelningen')))
  if(row.tailCheck)box.append(el('small',tr('Shortened audio · check the full segment','Förkortat ljud · kontrollera hela segmentet')))
  if(!row.alternatives?.length)return
  const details=el('details','')
  details.className='speechAlternatives'
  details.append(el('summary',tr('Other readings','Andra tolkningar')+' ('+row.alternatives.length+')'))
  details.append(el('small',tr('For comparison only. Listen before editing.','Endast för jämförelse. Lyssna före redigering.')))
  for(const alt of row.alternatives){
   const b=el('button','▶ '+stamp(alt.offset)+' · '+options[alt.language]+(alt.enhanced?tr(' · Filtered',' · Filtrerat'):alt.tail?tr(' · Shortened',' · Förkortat'):alt.retry?tr(' · Retry',' · Nytt försök'):''))
   b.type='button'
   b.onclick=()=>play(alt)
   const part=el('div','')
   part.append(b,el('span',alt.text));details.append(part)
  }
  if(query.value.trim()&&row.alternatives.some(a=>a.text.toLowerCase().includes(query.value.trim().toLowerCase())))details.open=true
  box.append(details)
 }
 function drawComparison(ready,rules){
  const panel=$('vsCompare'),body=panel.lastElementChild
  body.replaceChildren()
  let count=0
  for(const p of ready){
   const rows=cache.get(p).rows
   const candidates=voiceCandidates(rows,rules,rules.wide)
   const excluded=new Set(candidates.filter(c=>c.found.length||c.row.dismissed).map(c=>c.row.mark))
   for(const row of rows){
    if(!row.comparison||excluded.has(row.mark)||!accepts(row.round))continue
    count++
    if(!panel.open)continue
    const comparison=row.comparison
    const item=el('div',''),copy=el('div',''),listen=el('button',tr('▶ Listen','▶ Lyssna'))
    item.className='spRow'
    listen.onclick=()=>{
     select(p)
     const m=p.Marks[row.mark]
     play({...row,offset:m.Offset,finish:p.Marks[row.mark+1]?.Offset??p.Seconds})
    }
    const empty=tr('No text','Ingen text')
    copy.append(el('b',p.Name+' · R'+row.round+' · '+stamp(p.Marks[row.mark].Offset)+' · '+options[comparison.language]),
     el('span',tr('Original · ','Original · ')+(comparison.before||empty)),
     el('span',tr('Filtered · ','Filtrerat · ')+(comparison.after||empty)))
    item.append(listen,copy);body.append(item)
   }
  }
  panel.hidden=!count
  panel.firstElementChild.textContent=tr('Different readings · listen to compare','Olika tolkningar · lyssna och jämför')+' ('+count+')'
 }
 $('vsCompare').ontoggle=()=>{if(!$('vsCompare').hidden)drawHits()}
 const modelChecks=new WeakMap()
 const expandedActions=new WeakSet()
 const expandedProfiles=new Set()
 $('vsVerify').onchange=()=>{$('vsVerifyStatus').textContent='';drawHits()}
 $('vsMatchesOnly').onchange=()=>{$('vsBreakdown').open=true;drawHits()}
 const tl=$('vsTimeline'),tlPlayer=$('tlPlayer'),tlRound=$('tlRound')
 let timelinePlaying=null
 function fillChoices(box,choices,any){
  const value=box.value
  box.replaceChildren(new Option(any,''))
  for(const [id,name] of choices)box.add(new Option(name,id))
  box.value=value
  if(box.selectedIndex<0)box.selectedIndex=0
 }
 function timelineFilters(players){
  const rounds=new Set()
  for(const p of players)for(const m of p.Marks)if(accepts(m.Round))rounds.add(m.Round)
  for(const r of data?.Replay?.Rounds||[])if(accepts(r.Num))rounds.add(r.Num)
  const order=[...rounds].filter(Number.isFinite).sort((a,b)=>a-b)
  fillChoices(tlPlayer,players.map(p=>[p.ID,playerLabel(p)]),tr('All players','Alla spelare'))
  fillChoices(tlRound,order.map(r=>[r,'R'+r]),tr('All rounds','Alla rundor'))
  $('tlClear').hidden=!tlPlayer.value&&!tlRound.value
  return order
 }
 function filterTimeline(){limit=40;drawHits()}
 tlPlayer.onchange=tlRound.onchange=filterTimeline
 $('tlClear').onclick=()=>{tlPlayer.value=tlRound.value='';filterTimeline();tlPlayer.focus()}
 function showTimeline(groups,rounds,hz,kind){
  const strip=$('tlStrip'),legend=$('tlLegend'),info=$('tlInfo')
  const colors={threat:'#ff8d97',slur:'#cfabff',sexual:'#ffae80',insult:'#79dce6',profanity:'#88afff',unclear:'#c4cedb',custom:'#89e1ae'}
  const used=new Set(),cols=new Map(),updates=[]
  strip.replaceChildren();legend.replaceChildren()
  info.textContent=groups.length?tr('Select a marker to listen. Select it again to stop.','Välj en markering för att lyssna. Välj den igen för att stoppa.'):tr('No matches for these filters.','Inga träffar med de här filtren.')
  $('tlCount').textContent=String(groups.length)
  strip.hidden=!groups.length
  function column(round){
   if(!cols.has(round)){
    const col=el('div','')
    col.append(el('small','R'+round));cols.set(round,col);strip.append(col)
   }
   return cols.get(round)
  }
  if(groups.length)for(const round of rounds)if(!tlRound.value||round===+tlRound.value)column(round)
  groups.forEach((group,i)=>{
   const {p,row}=group[0],button=el('button','')
   const keys=[...new Set(group.flatMap(h=>h.found))]
   const key=kind==='all'?keys[0]:kind
   const shades=(kind==='all'?keys:[key]).map(k=>{used.add(k);return colors[k]||colors.unclear})
   if(shades.length>1){
    const stops=shades.map((color,n)=>color+' '+100*n/shades.length+'% '+100*(n+1)/shades.length+'%')
    button.style.setProperty('--pinStrip','linear-gradient(to bottom,'+stops.join(',')+')')
   }
   button.style.setProperty('--pin',colors[key]||colors.unclear)
   button.setAttribute('aria-pressed','false')
   const label=playerLabel(p)+' · R'+row.round+' · Tick ≈ '+row.tick+' · '+keys.map(k=>cats[k]).join(' / ')
   function update(){
    const n=group.filter(h=>h.row.reviewed).length
    button.textContent=(n===group.length?'✓ ':n?'◐ ':'')+(i+1)
    button.dataset.state=n===group.length?'done':n?'partial':'new'
    button.title=button.ariaLabel='#'+(i+1)+' · '+label+' · '+n+'/'+group.length+tr(' reviewed',' granskade')+(row.dismissed?tr(' · Dismissed',' · Avfärdad'):'')
    if(button===timelinePlaying||button===document.activeElement)info.textContent=button.title
   }
   update();updates.push(update)
   button.onfocus=button.onmouseenter=()=>{info.textContent=button.title}
   button.onclick=()=>{
    if(timelinePlaying===button){stopPlay();return}
    const left=strip.scrollLeft,top=strip.scrollTop
    if(i>=limit){
     limit=40*Math.ceil((i+1)/40);drawHits()
     $('tlStrip').scrollLeft=left;$('tlStrip').scrollTop=top
     const replacement=$('tlStrip').querySelector('[data-index="'+i+'"]')
     replacement?.focus({preventScroll:true});replacement?.click();return
    }
    select(p)
    const [lo,hi]=incidentWindow(group,hz)
    playInterval(lo,hi)
    timelinePlaying=button;button.setAttribute('aria-pressed','true')
    info.textContent=button.title
    const list=$('vsRows'),card=$('voiceResult'+i)
    if(card){
     list.scrollTop+=card.getBoundingClientRect().top-list.getBoundingClientRect().top
     card.classList.add('tlPlaying')
    }
   }
   button.dataset.index=i
   column(row.round).append(button)
  })
  for(const k of used){
   const item=el('span',cats[k])
   item.style.setProperty('--pin',colors[k]||colors.unclear);legend.append(item)
  }
  if(groups.length)legend.append(el('small',tr('◐ Partly reviewed   ✓ Reviewed','◐ Delvis granskad   ✓ Granskad')))
  return ()=>updates.forEach(fn=>fn())
 }
 // Keep the filtered group boundaries stable while a decision is being made.
 const reviewDialog=el('dialog','')
 reviewDialog.id='reviewQueue'
 reviewDialog.setAttribute('aria-labelledby','rqTitle')
 reviewDialog.innerHTML=`
 <div class=rqTop><strong id=rqTitle>${tr('Review queue','Granskningskö')}</strong><button id=rqClose>${tr('Close','Stäng')} · Esc</button></div>
 <div class=rqBody>
 <div id=rqProgress role=status></div><progress id=rqMeter aria-labelledby=rqProgress></progress>
 <div class=rqOptions>
 <label><input id=rqAuto type=checkbox checked> ${tr('Autoplay','Spela automatiskt')}</label>
 <label><input id=rqPriority type=checkbox checked> ${tr('Model agreement first','Eniga modeller först')}</label>
 </div>
 <div id=rqCurrent aria-live=polite></div>
 <div id=rqAudio><button id=rqReplay>${tr('Replay','Spela igen')} · R</button><button id=rqStop>${tr('Stop','Stoppa')}</button>
 <button id=rqNext>${tr('Next unreviewed','Nästa ogranskade')} · N</button></div>
 <small>${tr('Listen to the recording. Agreement is about the phrase only. Decisions affect unreviewed matches in this incident.','Lyssna på inspelningen. Modellerna jämför bara frasen. Dina val gäller ogranskade träffar i den här incidenten.')}</small>
 </div>
 <div class=rqBottom><button id=rqUndo>${tr('Undo','Ångra')} · Z</button><button id=rqDismiss>${tr('Dismiss','Avfärda')} · D</button><button id=rqDone class=primary>${tr('Reviewed','Granskad')} · G</button></div>`
 document.body.append(reviewDialog)
 let queueState=null
 const launch=$('rqLaunch')
 function configureQueue(groups,rules,kind,hz){
  const entries=groups.map((group,i)=>({group,index:i+1})).filter(e=>e.group.some(h=>!h.row.dismissed))
  const pending=entries.filter(e=>e.group.some(h=>!h.row.reviewed&&!h.row.dismissed))
  launch.dataset.complete=pending.length?'0':'1'
  launch.hidden=!entries.length
  launch.disabled=!pending.length||!!batch||!!checking||!!task
  launch.textContent=tr('Review queue','Granskningskö')+' · '+(entries.length-pending.length)+' / '+entries.length
  launch.onclick=()=>{
   if(!pending.length||batch||checking||task||reviewDialog.open)return
   for(const e of pending){
    e.agreed=e.group.filter(h=>{
     return !h.caution&&h.compared?.state==='agree'
    })
   }
   queueState={pending,total:entries.length,reviewed:entries.length-pending.length,dismissed:0,history:[],hz}
   $('rqPriority').disabled=!pending.some(e=>e.agreed.length)
   orderQueue()
   stopPlay();halt();audio.pause()
   reviewDialog.showModal();renderQueue()
  }
 }
 function orderQueue(){
  const q=queueState
  if(!q)return
  orderVoiceQueue(q.pending,$('rqPriority').checked)
 }
 function playQueue(){
  const q=queueState,e=q?.pending[0]
  if(!e)return
  select(e.group[0].p)
  playInterval(...incidentWindow(e.group,q.hz))
 }
 function renderQueue(){
  stopPlay()
  const q=queueState,e=q.pending[0],current=$('rqCurrent')
  current.replaceChildren()
  $('rqProgress').textContent=q.reviewed+' / '+q.total+tr(' reviewed',' granskade')+' · '+q.dismissed+tr(' dismissed',' avfärdade')+' · '+q.pending.length+tr(' left',' kvar')
  $('rqMeter').max=q.total;$('rqMeter').value=q.total-q.pending.length
  $('rqUndo').disabled=!q.history.length
  $('rqNext').disabled=q.pending.length<2
  for(const id of ['rqReplay','rqStop','rqDismiss','rqDone'])$(id).disabled=!e
  if(!e){
   current.append(el('strong',tr('Queue complete','Kön är klar')))
   $('rqClose').focus();return
  }
  const {p,row}=e.group[0]
  current.append(el('strong','#'+e.index+' · '+playerLabel(p)+' · R'+row.round+' · Tick ≈ '+row.tick))
  for(const h of e.group){
   const line=el('div',''),copy=el('p',h.text+(h.continuation?' '+h.continuation:''))
   copy.dir='auto'
   const labels=h.found.map(k=>cats[k])
   if(e.agreed.includes(h))labels.push(tr('Small + Medium agree','Small och Medium överens'))
   if(h.row.recovery)labels.push(tr('Language retry','Språkomkontroll'))
   if(h.row.reviewed)labels.push(tr('✓ Reviewed','✓ Granskad'))
   line.append(copy,el('small',labels.join(' · ')));current.append(line)
  }
  current.scrollTop=0
  if(!reviewDialog.contains(document.activeElement)||document.activeElement.disabled)$('rqClose').focus({preventScroll:true})
  if($('rqAuto').checked)playQueue()
 }
 function decideQueue(dismiss){
  const q=queueState,entry=q?.pending.shift()
  if(!entry)return
  const changed=entry.group.filter(h=>!h.row.reviewed&&!h.row.dismissed)
  for(const {row} of changed)if(dismiss)row.dismissed=true;else row.reviewed=true
  if(!dismiss)review97.save(changed.map(h=>h.row),true)
  q.history.push({entry,changed,dismiss})
  if(dismiss)q.dismissed++;else q.reviewed++
  renderQueue()
 }
 $('rqDone').onclick=()=>decideQueue(false)
 $('rqDismiss').onclick=()=>decideQueue(true)
 $('rqNext').onclick=()=>{
  const q=queueState
  if(q?.pending.length>1){q.pending.push(q.pending.shift());renderQueue()}
 }
 $('rqUndo').onclick=()=>{
  const q=queueState,last=q?.history.pop()
  if(!last)return
  for(const {row} of last.changed)if(last.dismiss)row.dismissed=false;else row.reviewed=false
  if(!last.dismiss)review97.save(last.changed.map(h=>h.row),false)
  if(last.dismiss)q.dismissed--;else q.reviewed--
  q.pending.unshift(last.entry);renderQueue()
 }
 $('rqReplay').onclick=playQueue
 $('rqStop').onclick=stopPlay
 $('rqAuto').onchange=()=>{if($('rqAuto').checked)playQueue();else stopPlay()}
 $('rqPriority').onchange=()=>{orderQueue();renderQueue()}
 function exitQueue(){
  stopPlay();queueState=null;reviewDialog.close();drawHits()
  if(!launch.disabled&&!launch.hidden)launch.focus({preventScroll:true})
  else $('vsGroup').focus({preventScroll:true})
 }
 $('rqClose').onclick=exitQueue
 reviewDialog.oncancel=e=>{e.preventDefault();exitQueue()}
 const queueKeys={g:'rqDone',d:'rqDismiss',r:'rqReplay',n:'rqNext',z:'rqUndo'}
 reviewDialog.onkeydown=e=>{
  e.stopPropagation()
  if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.isComposing)return
  const id=queueKeys[e.key.toLowerCase()]
  if(id){e.preventDefault();if(!e.repeat)$(id).click()}
 }
 const eb=el('dialog',''),buildButton=$('ebLaunch')
 eb.id='evidenceBuilder'
 eb.setAttribute('aria-labelledby','ebTitle')
 eb.innerHTML=`
 <div class=rqTop><strong id=ebTitle>${tr('Smart Evidence Builder','Skapa bevisrapport')}</strong><button id=ebClose>${tr('Close','Stäng')}</button></div>
 <div class=rqBody>
 <div id=ebChoose>
 <label for=ebPlayer>${tr('Player','Spelare')}</label> <select id=ebPlayer></select>
 <p id=ebHint></p>
 <div class=rqOptions><label><input id=ebAll type=checkbox>${tr('Select all','Välj alla')}</label><strong id=ebCount aria-live=polite></strong></div>
 <div id=ebList></div>
 <section id=ebClips><strong>Smart Evidence Clips</strong>
 <small id=ebPlan role=status></small>
 <div class=rqOptions><button id=ebWatch>${tr('Preview clips','Förhandsvisa klipp')}</button>
 <button id=ebMovie>${tr('Export MP4','Exportera MP4')}</button></div></section>
 <div id=ebSettings>
 <label for=ebTemplate>${tr('Report template','Rapportmall')}</label>
 <select id=ebTemplate><option value=general>${tr('General','Allmän')}</option><option value=faceit>FACEIT</option></select>
 <label id=ebYTLabel for=ebYT>${tr('YouTube link for this MP4 (optional)','YouTube-länk för denna MP4 (valfritt)')}</label>
 <input id=ebYT type=url autocomplete=off placeholder="https://youtu.be/…" aria-describedby=ebTimeInfo>
 <small id=ebTimeInfo role=status></small></div></div>
 <div id=ebPreview hidden><label for=ebText>${tr('Edit report','Redigera rapport')}</label>
 <textarea id=ebText rows=10 spellcheck=false></textarea>
 <div class=rqOptions><label>${tr('Character limit','Teckengräns')} <input type=number min=1 step=1 id=ebLimit value=1000 placeholder="—"></label><strong id=ebLength role=status></strong></div>
 <div id=ebLinks class=rqOptions></div>
 <small>${tr('Verify names, quotes and approximate ticks against the recording. Copy before closing.','Kontrollera namn, citat och ungefärliga ticks mot inspelningen. Kopiera innan du stänger.')}</small></div>
 </div>
 <div class=rqBottom><span id=ebMsg role=status></span><button id=ebBack hidden>${tr('Back','Tillbaka')}</button><button id=ebGenerate class=primary>${tr('Preview report','Förhandsgranska rapport')}</button><button id=ebCopy class=primary hidden>${tr('Copy report','Kopiera rapport')}</button></div>`
 document.body.append(eb)
 const ebText=$('ebText'),ebAll=$('ebAll'),ebPlayer=$('ebPlayer')
 const videoExports=new Map(),yt=$('ebYT')
 function countReport(){
  const n=Array.from(ebText.value).length,limit=$('ebLimit').valueAsNumber
  const over=limit>0&&n>limit
  $('ebLength').classList.toggle('over',over)
  $('ebLength').textContent=n+(limit>0?' / '+limit:tr(' characters',' tecken'))+(over?' · '+(n-limit)+tr(' over limit',' för många'):'')
  for(const a of $('ebLinks').children)a.hidden=!ebText.value.includes(a.href)
 }
 $('ebLimit').oninput=countReport
 let ebOriginal='',ebCopied=null
 function ebPage(preview){
  $('ebChoose').hidden=$('ebGenerate').hidden=preview
  $('ebPreview').hidden=$('ebCopy').hidden=$('ebBack').hidden=!preview
  $('ebMsg').textContent=''
  if(!preview){ebOriginal=ebText.value='';ebCopied=null}
 }
 function discardEvidence(){
  return ebText.value===ebOriginal||ebText.value===ebCopied||confirm(tr('Discard your uncopied edits?','Kasta ändringar som du inte har kopierat?'))
 }
 $('ebClose').onclick=()=>{if(discardEvidence())eb.close()}
 eb.oncancel=e=>{e.preventDefault();$('ebClose').click()}
 eb.onkeydown=e=>e.stopPropagation()
 $('ebBack').onclick=()=>{if(discardEvidence()){ebPage(false);ebPlayer.focus()}}
 ebText.oninput=()=>{countReport();$('ebCopy').disabled=!ebText.value.trim();$('ebMsg').textContent=''}
 $('ebCopy').onclick=async()=>{
  const text=ebText.value
  if(!text.trim())return
  try{
   await navigator.clipboard.writeText(text)
   if(eb.open&&text===ebText.value){ebCopied=text;$('ebMsg').textContent=tr('Copied','Kopierad')}
  }catch{ebText.select();$('ebMsg').textContent=tr('Press Ctrl+C to copy.','Tryck Ctrl+C för att kopiera.')}
 }
 eb.onclose=()=>{
  yt.value='';yt.oninput=null;$('ebLinks').replaceChildren()
  ebPage(false);$('ebList').replaceChildren();ebPlayer.replaceChildren()
  $('ebWatch').onclick=$('ebMovie').onclick=ebPlayer.onchange=ebAll.onchange=$('ebGenerate').onclick=null
 }
 function configureEvidence(groups){
  const players=reviewedVoiceGroups(groups)
  const total=[...players.values()].reduce((n,list)=>n+list.length,0)
  buildButton.hidden=!!window.deviceOptions.Custom.Hidden?.report
  buildButton.dataset.empty=total?'0':'1'
  buildButton.disabled=!total||!!batch||!!checking||!!task
  buildButton.textContent=tr('Build report','Skapa rapport')+' · '+total
  buildButton.title=tr('Reviewed incidents in the current filters. Uncertain matches require manual review.','Granskade incidenter inom aktuella filter. Osäkra träffar kräver manuell kontroll.')
  buildButton.onclick=()=>{
   if(!total||batch||checking||task)return
   const people=[...players.keys()],selectedGroups=new Set([...players.values()].flat())
   ebPage(false)
   ebPlayer.replaceChildren(...people.map((p,i)=>new Option(playerLabel(p)+' · '+players.get(p).length,i)))
   function display(){
    const p=people[ebPlayer.selectedIndex],list=players.get(p)
    const picked=()=>list.filter(group=>selectedGroups.has(group))
    $('ebHint').textContent=tr('Only reviewed quotes eligible for Quick report within the current filters. Nothing is sent.','Endast granskade citat som kan användas i Snabbrapport inom aktuella filter. Inget skickas.')
    let timing=null
    function update(){
     const count=picked().length
     ebAll.checked=count===list.length;ebAll.indeterminate=count>0&&!ebAll.checked
     $('ebCount').textContent=count+' / '+list.length+tr(' incidents',' incidenter')
     $('ebGenerate').disabled=!count
     const rows=reviewedClipRows(picked(),rate)
     const exported=videoExports.get(p)
     timing=exported?.key===JSON.stringify(rows)?exported:null
     yt.hidden=$('ebYTLabel').hidden=!timing
     yt.value=timing?.url||''
     yt.oninput=()=>{
      if(!timing)return
      timing.url=yt.value.trim()
      const bad=!!timing.url&&!evidenceID(timing.url)
      yt.setAttribute('aria-invalid',String(bad))
      $('ebTimeInfo').textContent=bad?tr('Invalid YouTube link. Correct or clear it.','Ogiltig YouTube-länk. Rätta eller rensa den.'):
       tr('Video times from the last MP4. Use the same unedited upload.','Videotider från senaste MP4-filen. Använd samma oklippta uppladdning.')
      $('ebGenerate').disabled=bad
     }
     if(timing)yt.oninput()
     else $('ebTimeInfo').textContent=tr('Export this selection as MP4 to include video times and YouTube links.','Exportera detta urval som MP4 för att få videotider och YouTube-länkar.')
     const cuts=rec&&reportRanges(rows,rate,origin,end,5)
     $('ebWatch').disabled=$('ebMovie').disabled=!cuts
     $('ebPlan').textContent=!rec?tr('Replay positions unavailable.','Reprispositioner saknas.'):
      !count?tr('Select an incident.','Välj en incident.'):
      !cuts?tr('Select fewer incidents inside the replay. Maximum 6 merged clips and 180 seconds.','Välj färre incidenter inom reprisen. Högst 6 sammanfogade klipp och 180 sekunder.'):
      cuts.length+tr(' clips',' klipp')+' · '+(cuts.reduce((n,[a,b])=>n+b-a,0)/rate).toFixed(1)+' s · ±5 s · '+tr('Only this player’s voice, including surrounding speech. Subtitles use selected quotes.','Bara spelarens röst, inklusive omgivande tal. Valda citat blir undertexter.')
     async function make(previewOnly){
      if(!cuts||encoding)return
      if(mapTask){$('ebPlan').textContent=tr('Wait for the map to load and try again.','Vänta på kartan och försök igen.');return}
      const slow=$('cSlow').checked,opened=panel.open
      stopPlay();halt();audio.pause();leaveNative()
      try{
       panel.open=true;$('cSlow').checked=false;layout()
       const result=await createMovie(previewOnly,cuts,[],true,rows,true,p)
       if(!previewOnly&&result&&eb.open){
        videoExports.set(p,exportTiming(rows,result.parts,rate))
        update()
       }
      }finally{
       $('cSlow').checked=slow;panel.open=opened
      }
     }
     $('ebWatch').onclick=()=>make(true)
     $('ebMovie').onclick=()=>make(false)
    }
    $('ebList').replaceChildren(...list.map(group=>{
     const label=el('label',''),box=el('input',''),body=el('span','')
     box.type='checkbox';box.checked=selectedGroups.has(group)
     box.onchange=()=>{if(box.checked)selectedGroups.add(group);else selectedGroups.delete(group);update()}
     body.append(el('strong',tr('Round ','Runda ')+group[0].row.round))
     for(const h of group){
      const quote=el('bdi',h.quote)
      const line=el('span','Tick ≈ '+h.row.tick+' · ')
      line.append(quote);body.append(line)
     }
     label.append(box,body);return label
    }))
    ebAll.onchange=()=>{for(const g of list)if(ebAll.checked)selectedGroups.add(g);else selectedGroups.delete(g);display()}
    $('ebGenerate').onclick=()=>{
     if(!picked().length)return
     const report=smartReport(playerLabel(p),data.Map,picked(),$('ebTemplate').value,timing)
     ebOriginal=ebText.value=report.text
     $('ebLinks').replaceChildren(...report.links.map(({href,label})=>{
      const a=el('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a
     }))
     countReport()
     ebPage(true);$('ebCopy').disabled=false;ebText.focus();ebText.setSelectionRange(0,0)
    }
    update()
   }
   ebPlayer.onchange=display;display();eb.showModal();ebPlayer.focus()
  }
 }
 let lastWhisper98=null,summaryHits=[],summaryReady=0,summaryPlayers=new Set()
 const voiceTargets=new WeakMap()
 function matchSummary(){
  const total=tracks().length
  return {performance:lastWhisper98,total,players:summaryPlayers,ready:summaryReady,busy:!!batch,hits:summaryHits.filter(h=>!h.row.dismissed)}
 }
 function jumpVoice(h){
  $('vsDetails').open=true
  if(!h)return $('vsDetails').querySelector('summary')
  if(!voiceTargets.get(h.row)?.isConnected){limit=Math.max(limit,h.index+1);drawHits()}
  const line=voiceTargets.get(h.row)
  if(!line?.isConnected)return $('vsDetails').querySelector('summary')
  const details=line.closest('details')
  if(details)details.open=true
  return line
 }
 function drawHits(){
  updateFlags()
  const rules=matchRules(),kind=$('vsFilter').value,hits=[]
  if(timelinePlaying)stopPlay()
  const available=scope(),rounds=timelineFilters(available.filter(p=>cache.has(p)))
  const subset=available.filter(p=>!tlPlayer.value||String(p.ID)===tlPlayer.value),ready=subset.filter(p=>cache.has(p))
  const shown=r=>accepts(r)&&(!tlRound.value||r===+tlRound.value)
  tl.hidden=!available.some(p=>cache.has(p))
  if(ready.some(p=>cache.get(p).rows.some(r=>r.comparison)))drawComparison(ready,rules)
  else{$('vsCompare').hidden=true;$('vsCompare').lastElementChild.replaceChildren()}
  let hidden=0,cautions=0
  for(const p of ready)for(const {row,text,found,continuation,alternate,endRow,context} of reviewCandidates(cache.get(p),rules)){
   if(!shown(row.round))continue
   if(!found.length||(kind!=='all'&&!found.includes(kind)))continue
   if(row.dismissed){hidden++;if(!$('vaShow').checked)continue}
   row.reviewed=review97.bind(row,'v',[p.ID,row.tick,row.round,alternate||text,continuation||''])
   const hit={p,row,text,found,continuation,alternate,endRow,context}
   const check=modelChecks.get(row)
   hit.compared=check&&$('vsVerify').checked&&row.caption==null&&!alternate?(check.error?{state:'error',text:''}:modelComparison(hit,check.rows,rules,kind)):null
   hit.caution=!!(context?.quoted||context?.loop||hit.compared?.state==='conflict')
   if(hit.caution){
    cautions++
    if($('vsCaution').checked)continue
   }
   hits.push(hit)
  }
  $('vsCautionBox').hidden=!cautions&&!$('vsCaution').checked
  $('vsCautionCount').textContent='('+cautions+')'
  $('vaHidden').hidden=!hidden;$('vaCount').textContent='('+hidden+')'
  hits.sort((a,b)=>a.row.tick-b.row.tick)
  const hz=data?.Replay?.Rate||64
  const groups=voiceIncidents(hits,hz,$('vsGroup').checked)
  summaryReady=ready.length;summaryPlayers=new Set(ready)
  summaryHits=groups.flatMap((group,index)=>group.map(h=>({p:h.p,row:h.row,text:h.text,aiText:h.alternate||[h.text,h.continuation].filter(Boolean).join(' '),tags:h.found,caution:h.caution,index,comparison:h.compared?.state,eligible:reportableHit(h)})))
  context96.request()
  if($('msSummary')&&$('work').dataset.view==='overview')queueMicrotask(()=>matchViews.updateSummary())
  const multi=groups.filter(g=>g.length>1).length
  $('vsGroupHint').hidden=!multi
  const byPlayer=new Map(subset.map(p=>[p,[]]))
  for(const h of hits)byPlayer.get(h.p).push(h)
  const ranked=[...subset].sort((a,b)=>byPlayer.get(b).length-byPlayer.get(a).length)
  const records=ready.flatMap(p=>cache.get(p).records||[]).filter(r=>shown(r.round))
  const retries=records.filter(r=>r.retry).length,extraHits=hits.filter(h=>h.row.recovery).length
  const metrics=$('vsMetrics')
  $('vsOverview').hidden=!ready.length
  $('vsBreakdown').hidden=!ready.length
  $('vsBreakdownTitle').textContent=tr('Player results','Spelarresultat')+' · '+ranked.filter(p=>byPlayer.get(p).length).length+' / '+subset.length+tr(' with matches',' med träffar')
  metrics.replaceChildren()
  function metric(label,value){
   const cell=el('span','')
   cell.append(el('strong',String(value)),el('small',label))
   metrics.append(cell)
  }
  metric(tr('Possible matches','Möjliga träffar'),hits.length)
  if(multi)metric(tr('Grouped incidents','Grupperade incidenter'),multi)
  metric(tr('From retries','Från omkontroller'),extraHits)
  metric(tr('Rechecked','Omkontroller'),retries)
  const syncTimeline=showTimeline(groups,rounds,hz,kind)
  function summary(){
   syncTimeline();configureQueue(groups,rules,kind,hz);configureEvidence(groups)
   const panel=$('vsSummary')
   panel.replaceChildren();panel.hidden=!ready.length
   if(panel.hidden)return
   const head=el('div','')
   for(const name of [tr('Player','Spelare'),tr('Matches','Träffar'),tr('Reviewed','Granskade'),tr('Language profile','Språkprofil')])head.append(el('small',name))
   panel.append(head)
   for(const p of ranked){
    const lines=byPlayer.get(p),item=cache.get(p)
    if($('vsMatchesOnly').checked&&!lines.length)continue
    const complete=item&&!item.partial&&!voiceMissing(p,item,shown).length
    const row=el('div','')
    row.className=lines.length?'vsMatched':'vsQuiet'
    row.append(el('span',playerLabel(p)),el('b',(!item?'—':lines.length+(complete?'':tr(' · Partial',' · Delvis')))),el('span',item?lines.filter(h=>h.row.reviewed).length+' / '+lines.length:'—'))
    const records=item?.records?.filter(r=>shown(r.round))||[]
    if(records.length){
     const {counts,primary,hints}=languageProfile(records)
     const stats=el('details','')
     stats.open=expandedProfiles.has(p)
     stats.ontoggle=()=>{if(stats.isConnected){if(stats.open)expandedProfiles.add(p);else expandedProfiles.delete(p)}}
     stats.className='vsLanguageStats'
     const names=counts.map(([code,n])=>languageName(code)+' × '+n)
     const retried=records.filter(r=>r.retry).length,failed=records.filter(r=>r.failed).length
     const extra=lines.filter(h=>h.row.recovery).length
     const targets=new Map()
     for(const r of records)if(r.retry)targets.set(r.retry,(targets.get(r.retry)||0)+1)
     const label=primary?tr('Weighted lead · ','Viktat huvudspråk · ')+languageName(primary):tr('No clear leader','Inget tydligt huvudspråk')
     const caption=el('summary',names.slice(0,3).join(', ')||tr('No language data','Språkdata saknas'))
     if(names.length>3)caption.append('  +'+(names.length-3))
     if(extra)caption.append(el('b',tr('Retry +','Omkontroll +')+extra))
     const info=el('small','')
     info.textContent=label+
      (hints.length?tr(' · Phrase clues · ',' · Frasledtrådar · ')+hints.map(languageName).join(', '):'')+
      (item.override?tr(' · Manual · ',' · Manuellt · ')+languageName(item.override):'')+
      tr(' · Rechecked ',' · Kontrollerade igen ')+retried+
      (targets.size?' ('+[...targets].map(([c,n])=>languageName(c)+' × '+n).join(', ')+')':'')+
      tr(' · Extra matches shown +',' · Extra träffar som visas +')+extra+
      (failed?tr(' · Retry failed ',' · Misslyckade omkörningar ')+failed:'')
     stats.append(caption,info)
     if(names.length>3)stats.append(el('small',tr('Other languages · ','Övriga språk · ')+names.slice(3).join(', ')))
     row.append(stats)
    }else row.append(el('small',item&&options[item.lang]||'—'))
    panel.append(row)
   }
   if(panel.children.length===1)panel.hidden=true
  }
  summary()
  if(playingIncident)stopPlay()
  const list=$('vsRows');list.replaceChildren()
  const target=tlPlayer.value&&subset.length?playerLabel(subset[0]):picker.value==='custom'?tr('Selected players','Valda spelare')+' ('+subset.length+')':picker.value?picker.selectedOptions[0].text.replace(/\(\d+\)$/, '('+subset.length+')'):tracks().length+tr(' voice tracks',' röstspår')
  $('vsTotal').textContent=target+(ready.length?' · '+hits.length+tr(' possible matches',' möjliga träffar'):'')
  if(ready.length&&!hits.length)list.append(el('small',tr('No matches in the available transcripts for this filter.','Inga träffar i tillgängliga utskrifter med det här filtret.')))
  if(records.length)$('vsTotal').textContent+=tr(' · From retries ',' · Från omkontroller ')+extraHits
  const strict=voiceRules($('vsWords').value)
  let serial=0
  for(const [groupIndex,group] of groups.slice(0,limit).entries()){
   const first=group[0],last=group.at(-1),p=first.p
   let parent=list
   const checks=[]
   let updateCount=()=>{}
   if(group.length>1){
    const card=el('section',''),head=el('div',''),name=el('b','#'+(groupIndex+1)+' · '+p.Name+' · R'+first.row.round)
    card.id='voiceResult'+groupIndex;card.className='vsIncident';head.className='incidentHead'
    const info=el('div',''),count=el('small','')
    info.append(name,el('small',group.length+tr(' matches',' träffar')+' · Tick ≈ '+first.row.tick+' – '+last.row.tick),count)
    const listen=el('button',tr('▶ Listen together','▶ Lyssna tillsammans'))
    listen.className='incidentListen'
    listen.onclick=()=>{
     if(playingIncident===listen){stopPlay();return}
     select(p)
     const [lo,hi]=incidentWindow(group,hz)
     playInterval(lo,hi,listen)
    }
    const label=el('label',''),all=el('input','')
    all.type='checkbox'
    label.append(all,tr('All reviewed','Alla granskade'))
    updateCount=()=>{
     const n=group.filter(h=>h.row.reviewed).length
     count.textContent=n+' / '+group.length+tr(' reviewed',' granskade')
     all.checked=n===group.length;all.indeterminate=n>0&&n<group.length
    }
    all.onchange=()=>{
     for(const {row,seen,checked} of checks){row.reviewed=seen.checked=all.checked;checked.hidden=!all.checked}
     review97.save(checks.map(c=>c.row),all.checked)
     updateCount();summary()
    }
    updateCount()
    head.append(info,listen)
    if(!window.deviceOptions.Custom.Hidden?.report&&group.every(reportableHit)){
     const review=el('button',tr('Review together','Granska tillsammans'))
     review.className='incidentReview'
     review.onclick=()=>quickOpen(p,first.row,group)
     head.append(review)
    }
    head.append(label)
    const details=el('details','')
    details.open=!foldedIncidents.has(first.row)
    details.ontoggle=()=>{
     if(!details.isConnected)return
     if(details.open)foldedIncidents.delete(first.row);else foldedIncidents.add(first.row)
    }
    details.append(el('summary',tr('Individual matches','Enskilda träffar')+' ('+group.length+')'))
    card.append(head,details);list.append(card);parent=details
   }
   for(const hit of group){
    const {p,row,text,found,continuation,alternate}=hit

   const line=el('div',''),desc=el('div',''),listen=el('button',tr('▶︎ Listen','▶︎ Lyssna')),open=el('button',tr('Review','Granska'))
   voiceTargets.set(row,line)
   if(group.length===1)line.id='voiceResult'+groupIndex
   line.className='spRow'
   const details=[]
   voiceHits(alternate||text+' '+continuation,rules,details)
   if(found.includes('profanity'))details.push(...voiceProfanity(text,row.scanLang,rules.includeUncertain))
   const active=details.filter(d=>found.includes(d.category)&&(kind==='all'||kind===d.category))
   function highlighted(value,base=0){
    const node=el('span','')
    for(const [part,mark] of voiceHighlight(value,active,base))node.append(mark?el('mark',part):part)
    return node
   }
   desc.append(el('b',(group.length===1?'#'+(groupIndex+1)+' · ':'')+p.Name+' · R'+row.round+' · Tick ≈ '+row.tick),alternate?el('span',text):highlighted(text),el('small',found.map(k=>cats[k]).join(' · ')))
   if(alternate){
    const hint=el('small',tr('Verify transcript only · ','Endast i kontrollutskriften · '))
    hint.append(highlighted(alternate));desc.append(hint)
   }
   const compared=hit.compared
   const level=compared?.state==='conflict'?'conflict':hit.context?.quoted?'quoted':hit.context?.loop?'loop':row.recovery?'retry':alternate?'alternate':found.includes('profanity')?'profanity':voiceStrength(text+' '+continuation,rules,strict,continuation,active)
   const strength={
    conflict:tr('Low · Models disagree on the phrase','Låg · Modellerna tolkar frasen olika'),
    loop:tr('Low · Repeated wording. Check the audio.','Låg · Upprepad fras. Kontrollera ljudet.'),
    quoted:tr('Low · Possible quotation. Check who said it.','Låg · Möjligt citat. Kontrollera vem som sa det.'),
    retry:tr('Low · Language retry. Check the audio.','Låg · Nytt språkförsök. Kontrollera ljudet.'),
    pause:tr('Low · One short word between phrase fragments','Låg · Ett kort ord mellan frasdelarna'),
    unclear:tr('Low · Listen before interpreting','Låg · Lyssna innan du tolkar frasen'),
    alternate:tr('Low · Check the original recording','Låg · Kontrollera originalinspelningen'),
    profanity:tr('Low · Check context. May be an exclamation.','Låg · Kontrollera sammanhanget. Kan vara ett utrop.'),
    high:tr('High · Exact text match','Hög · Exakt textträff'),
    medium:tr('Medium · Possible variant','Medel · Möjlig variant'),
    phonetic:tr('Medium · Phonetic variant','Medel · Ljudlik variant'),
    split:tr('Medium · Split word','Medel · Delat ord'),
    fuzzy:tr('Low · Similar spelling','Låg · Liknande stavning'),
    joined:tr('Low · Nearby lines','Låg · Närliggande rader'),
    custom:tr('Exact custom term','Exakt eget sökord')
   }[level]
   const languages=[...new Set(active.map(d=>d.lang).filter(Boolean))]
   if(languages.length>1)desc.append(el('small',tr('Matched languages · ','Träffar på flera språk · ')+languages.join(' / ')))
   const agreement=row.scanAgreement>1&&row.scanText===text&&!continuation&&!alternate?tr('Same wording across passes','Samma ord i flera försök'):''
   line.dataset.strength=level==='high'?'high':['medium','phonetic','split'].includes(level)?'medium':level==='custom'?'custom':'low'
   const strengthLabel=el('small','')
   strengthLabel.className='vsStrength'
   strengthLabel.append(el('strong',strength||''),[agreement,options[row.scanLang],row.scanModel].filter(Boolean).join(' · '))
   desc.append(strengthLabel)
   context96.add(desc,alternate||[text,continuation].filter(Boolean).join(' '))
   if(hit.context?.prev||hit.context?.next){
    const context=el('details','')
    context.className='vsInitial'
    context.append(el('summary',tr('Nearby speech','Närliggande tal')))
    for(const [label,value] of [[tr('Before','Före'),hit.context.prev],[tr('After','Efter'),hit.context.next]]){
     if(value){const para=el('p',label+' · ');para.append(el('bdi',value));context.append(para)}
    }
    desc.append(context)
   }
   const reasons=new Set()
   if(hit.context?.quoted)reasons.add(tr('Possible quotation introduced by ','Möjligt citat efter ')+ '“'+hit.context.cue+'”')
   if(hit.context?.loop)reasons.add(tr('The same words repeat at least three times. This may be a transcription error.','Samma ord upprepas minst tre gånger. Det kan vara ett transkriptionsfel.'))
   if(compared?.state==='conflict')reasons.add(tr('Medium did not reproduce all the flagged phrases from Small.','Medium hittade inte alla fraser som Small markerade.'))
   for(const d of active){
    if(d.gap>=0){
     const gap=voiceWords(alternate||text+' '+continuation).split(' ')[d.gap]
     reasons.add(tr('Skipped in matching · ','Hoppades över vid matchning · ')+'“'+gap+'”')
    }
    const rule=d.reason==='callout'?tr('Possible CS2 callout','Möjlig CS2-position'):d.reason==='foreign'?tr('Possible other language','Möjligen annat språk'):d.en?tr(d.en,d.sv):cats[d.category]
    reasons.add([d.lang,rule,'“'+d.term+'”'].filter(Boolean).join(' · '))
   }
   const notes=el('details','')
   notes.className='vsInitial vsReasons'
   notes.append(el('summary',tr('Why flagged?','Varför markerades detta?')))
   for(const reason of reasons)notes.append(el('small',reason))
   if(row.recovery){
    const initial=retryLanguageName(row.initialLanguage)
    const badge=el('span',tr('Recovered · ','Omkontroll · ')+initial+' → '+retryLanguageName(row.scanLang))
    badge.className='vsRetryBadge'
    badge.title=tr('Estimated first language → language used for the retry','Första språkgissning → språk valt för omkontrollen')
    desc.firstElementChild.append(badge)
    const verify=el('small',tr('Listen to the original audio to verify this retry.','Lyssna på originalet för att kontrollera den nya utskriften.'))
    verify.className='vsRetryCheck'
    desc.append(verify)
    const compare=el('details','')
    compare.className='vsInitial'
    const first=el('p',row.original||tr('No initial transcript','Första utskrift saknas'))
    first.dir='auto'
    compare.append(el('summary',tr('Initial transcription','Första utskriften')),
     el('small',tr('Automatic language estimate · ','Automatisk språkgissning · ')+initial),first)
    desc.append(compare)
   }
   if(compared){
    const comparison=compared
    const labels={
     agree:tr('Confirmed by both models','Båda modellerna matchar frasen'),
     conflict:tr('Conflicting results','Olika resultat'),
     empty:tr('No overlapping Medium transcript','Ingen överlappande utskrift från Medium'),
     error:tr('Medium check failed','Kontrollen med Medium misslyckades'),
     unavailable:tr('No reliable comparison','Ingen säker jämförelse')
    }
    const box=el(comparison.text?'details':'div','')
    box.className='vsModelCheck';box.dataset.result=comparison.state
    box.append(el(comparison.text?'summary':'span','Small + Medium · '+labels[comparison.state]))
    if(comparison.text){
     const reading=el('p',comparison.text);reading.dir='auto'
     box.append(el('small',tr('Medium transcription','Utskrift från Medium')),reading)
    }
    desc.append(box,el('small',tr('Phrase comparison only. Listen before reporting.','Jämförelsen gäller frasen. Lyssna före rapportering.')))
   }
   if(row.enhanced)desc.append(el('small',tr('Filtered audio · compare with the original recording','Filtrerat ljud · jämför med originalinspelningen')))
   if(row.tailCheck)desc.append(el('small',tr('Shortened audio · check the full segment','Förkortat ljud · kontrollera hela segmentet')))
   if(continuation){
    const next=el('small',tr('Following text · ','Följande text · '))
    next.append(highlighted(continuation,voiceWords(text).split(' ').filter(Boolean).length));desc.append(next)
   }
   listen.onclick=()=>{select(p);play(row,!!continuation)}
   open.onclick=()=>{
    stopPlay();select(p);query.value='';box.open=true;render()
    const original=cache.get(p).rows
    const target=results.children[row.recovery?original.findIndex(r=>r.mark===row.mark):original.indexOf(row)]
    target?.scrollIntoView({block:'center'});target?.firstChild.focus({preventScroll:true})
   }
   const dismiss=el('button',row.dismissed?tr('Restore','Återställ'):tr('Dismiss','Avfärda'))
   dismiss.className='vaDismiss'
   dismiss.title=tr('Hide this match in Voice review only. Existing drafts and transcript stay unchanged.','Dölj bara i Röstgranskning. Utkast och utskrift ändras inte.')
   dismiss.onclick=()=>{row.dismissed=!row.dismissed;row.falsePositive=false;drawHits()}
   if(row.dismissed)desc.append(el('small',row.falsePositive?tr('False positive · local to this transcript','Felträff · bara i denna utskrift'):tr('Dismissed','Avfärdad')))
   else{
    const feedback=el('button',tr('False positive','Felträff'))
    feedback.className='vsFeedback'
    feedback.title=tr('Hide for this transcript only. Undo under Show dismissed.','Dölj bara i denna utskrift. Ångra under Visa avfärdade.')
    feedback.onclick=()=>{row.falsePositive=true;row.dismissed=true;drawHits()}
    desc.append(feedback)
   }
   const label=el('label',''),seen=document.createElement('input')
   seen.type='checkbox';seen.checked=!!row.reviewed
   const checked=el('span',tr('✓ Reviewed','✓ Granskad'))
   checked.className='vsDone';checked.hidden=!seen.checked
   desc.firstElementChild.append(checked)
   checks.push({row,seen,checked})
   seen.onchange=()=>{row.reviewed=seen.checked;review97.save([row],seen.checked);checked.hidden=!seen.checked;updateCount();summary()}
   label.append(seen,tr(' Reviewed',' Granskad'))
   const tools=accuracy(p,row,desc)
   const toggle=el('button',tr('••• More','••• Mer')),tray=el('div','')
   toggle.className='vsActions'
   tray.className='vsTray'
   const resultID='voiceHit'+serial++
   tray.id=resultID+'Tools';toggle.setAttribute('aria-controls',tray.id)
   line.setAttribute('role','group')
   line.ariaLabel=p.Name+' · Tick '+row.tick

   function disclose(show){
    tray.hidden=!show
    toggle.setAttribute('aria-expanded',String(show))
    if(show)expandedActions.add(row);else expandedActions.delete(row)
   }
   disclose(expandedActions.has(row)||checking?.row===row)
   toggle.onclick=()=>{disclose(tray.hidden);toggle.focus({preventScroll:true})}
   line.onkeydown=e=>{if(e.key==='Escape'&&!tray.hidden){disclose(false);toggle.focus();e.stopPropagation()}}
   const feedback=desc.querySelector('.vsFeedback')
   tray.append(tools,label,csButtons(row.tick),dismiss)
   if(feedback)tray.append(feedback)
   if(reasons.size)desc.append(notes)
   listen.title=tr('Play this voice segment','Spela upp röstklippet')
   open.title=tr('Open the transcript at this moment','Öppna utskriften vid det här tillfället')
   toggle.title=tr('Context, translation, verification and more','Sammanhang, översättning, kontroll och fler val')
   line.append(desc,listen,open)
   if(reportableHit(hit)&&!window.deviceOptions.Custom.Hidden?.report){
    const btn=el('button',tr('Report','Rapportera'))
    btn.title=tr('Open a report draft for review','Öppna ett rapportutkast för granskning')
    btn.className='qrOpen';btn.onclick=()=>quickOpen(p,row);line.append(btn)
   }
   line.append(toggle,tray)
   for(const action of line.querySelectorAll(':scope > button'))action.ariaLabel=action.textContent.replace(/^[▶︎• ]+/u,'')+' · '+line.ariaLabel
   parent.append(line)
   }
  }
  if(groups.length>limit){const more=el('button',tr('Show more','Visa fler'));more.onclick=()=>{limit+=40;drawHits()};list.append(more)}
 }
 function locks(){
  context96.request()
  if($('msSummary')&&$('work').dataset.view==='overview')queueMicrotask(()=>matchViews.updateSummary())
  buildButton.disabled=!!batch||!!checking||!!task||buildButton.dataset.empty==='1'
  launch.disabled=!!batch||!!checking||!!task||launch.dataset.complete==='1'
  for(const select of $('vsOverrides').children)select.lastElementChild.disabled=!!batch||!!checking||!!task
  translating.hidden=!checking?.translation
  for(const b of document.querySelectorAll('.vaTranslate'))b.disabled=!!batch||!!task||!!checking&&!b.hasAttribute('data-cancel')
  for(const b of document.querySelectorAll('.vaCheck'))b.disabled=!!batch||!!task||!!checking&&b.textContent!==tr('Cancel check','Avbryt kontroll')
  $('vsWords').disabled=sensitivity.disabled=!!batch
  $('vsResetTune').disabled=!!batch||!!checking||!!task
  $('vsBench').disabled=!!batch||!!task||!!checking&&!checking.benchmark||!scope().length
  $('vsBench').textContent=checking?.benchmark?tr('Cancel','Avbryt'):'Benchmark'
  $('vsMemory').disabled=$('vsEngine').disabled=$('vsThreads').disabled=$('vsModel').disabled=$('vsMode').disabled=!!batch||!!checking||!!task
  scanControls()
  $('vsCheck').disabled=!!batch||!!checking||!!task
  $('vsGo').disabled=!!checking||!!task||!scope().length
  for(const input of [from,to,...$('vsChoices').querySelectorAll('input')])input.disabled=!!batch||(input.type==='checkbox'&&exclude.checked&&input.value===me)
  exclude.disabled=!!batch||!me
  picker.disabled=!!batch||!tracks().length
  $('vsPreset').disabled=!!batch||!!checking||!!task
  $('vsGo').hidden=$('vsLang').disabled=!!batch;$('spRun').disabled=!!batch||!!checking
  if(checking?.automatic)$('vsGo').hidden=true
  $('vsStop').hidden=!batch&&!checking?.automatic;$('spClear').disabled=!!batch||!!checking
 }
 function stopScan(){
  if(batch)$('vsVerifyStatus').textContent=$('vsPackage').textContent=''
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
   tlPlayer.value=tlRound.value=''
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
   picker.value=list.length?'all':'';choose.disabled=!list.length;chooseScope()
  }
 }
 function voiceDefaults(){
  const o=window.deviceOptions,c=o.Custom||{},t=$('vsThreads'),n=o.CPUCount||0
  if(n&&t.options.length===1){
   t.options[0].text='Auto · '+Math.min(4,n)
   for(let i=1;i<=n;i++)t.add(new Option(String(i),String(i)))
  }
  t.value=String(c.VoiceThreads>0&&c.VoiceThreads<=n?c.VoiceThreads:0)
  $('vsEngine').value=c.VoiceEngine==='cpu'?'cpu':'auto'
  preset.value=['fast','thorough'].includes(c.VoicePreset)?c.VoicePreset:'recommended'
  applyPreset()
 }
 voiceDefaults()
 function packageMessage(code){
  const [,reason,file]=code.split(':')
  if(['ggml-large-v3.bin','ggml-medium.bin'].includes(file))return tr('Check the optional model or select Base · ','Kontrollera den valfria modellen eller välj Base · ')+'speech/'+file
  if(file==='ggml-small.bin')return tr('Check speech/ggml-small.bin or switch to Whisper Base. Small is a separate download.','Kontrollera speech/ggml-small.bin eller välj Whisper Base. Small hämtas separat.')
  const issue=reason==='missing'?tr('Missing','Saknas'):reason==='read'?tr('Cannot read','Kan inte läsa'):tr('Verification failed','Kontrollen misslyckades')
  return issue+' · '+(file&&file!=='speech'?'speech/'+file:'speech')+' — '+tr('Close DemoCue. Extract the entire Windows Full ZIP into a new folder. Run DemoCue.exe next to the speech folder.','Stäng DemoCue. Packa upp hela Windows Full-zippen i en ny mapp. Kör DemoCue.exe bredvid mappen speech.')
 }
 async function checkWhisper(signal,query=performanceQuery()){
  const box=$('vsPackage')
  box.textContent=tr('Checking Whisper files…','Kontrollerar Whisper-filer…')
  await hardwareProbe
  signal?.throwIfAborted()
  const res=await fetch('transcribe?check=1&model='+$('vsModel').value+query,{method:'POST',headers:{'X-DemoCue':'1'},signal})
  if(!res.ok){
   const code=(await res.text()).trim()
   throw Error(code.startsWith('package')?packageMessage(code):code==='busy'?tr('Whisper is busy. Try again shortly.','Whisper är upptaget. Försök igen snart.'):tr('Restart DemoCue and reload this page.','Starta om DemoCue och ladda om sidan.'))
  }
  if(res.status!==204)throw Error(tr('Unexpected response. Restart DemoCue.','Oväntat svar. Starta om DemoCue.'))
  showHardware(res)
  box.textContent=tr('Whisper files verified','Whisper-filerna är kontrollerade')
  return res
 }
 $('vsCheck').onclick=async()=>{
  $('vsCheck').disabled=true
  try{await checkWhisper()}catch(e){$('vsPackage').textContent=e.message}
  finally{locks()}
 }
 const workerIDs=new WeakMap()
 function sessionQuery(signal){
  if(!workerIDs.has(signal)){
   const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
   workerIDs.set(signal,id)
   signal.addEventListener('abort',()=>releaseWorker(signal),{once:true})
  }
  return '&scan='+workerIDs.get(signal)
 }
 async function releaseWorker(signal){
  const id=workerIDs.get(signal)
  if(!id)return
  workerIDs.delete(signal)
  try{await fetch('transcribe?release=1&scan='+id,{method:'POST',headers:{'X-DemoCue':'1'},keepalive:true})}catch{}
 }
 async function verifySmallMatches(players,job,bar){
  const rules=matchRules(),kind=$('vsFilter').value,groups=[],strict=voiceRules('')
  const status=$('vsVerifyStatus')
  let reused=0
  for(const p of players){
   const item=cache.get(p)
   if(!item||item.partial)continue
   const playerGroups=new Map()
   for(const hit of reviewCandidates(item,rules)){
    const row=hit.row
    if(row.scanModel!=='small'||row.mark==null||row.dismissed||row.multiple||row.caption!=null||hit.alternate||
       !accepts(row.round)||!hit.found.length||(kind!=='all'&&!hit.found.includes(kind)))continue
    if(modelChecks.get(row)?.rows){reused++;continue}
    const lang=row.scanLang||'auto',key=lang+':'+row.mark
    if(!playerGroups.has(key))playerGroups.set(key,{p,lang,mark:row.mark,hits:[]})
    const group=playerGroups.get(key)
    group.priority=Math.max(group.priority||0,verificationPriority(hit,strict))
    group.hits.push(row)
   }
   groups.push(...playerGroups.values())
  }
  groups.sort((a,b)=>b.priority-a.priority)
  if(!groups.length){
   status.textContent=reused?tr('Medium · Reused checks · ','Medium · Återanvända kontroller · ')+reused:tr('No eligible Small matches to check.','Inga träffar från Small att kontrollera.')
   return
  }
  const signal=job.signal
  if(live?.job===job){
   live.phase='Medium'
   $('vmEta').textContent=tr('Estimating…','Beräknar…')
   monitorTick(live)
  }
  $('vsStatus').textContent=tr('Checking Medium…','Kontrollerar Medium…')
  bar.hidden=false;bar.max=groups.length;bar.value=0
  try{
   await releaseWorker(signal)
   signal.throwIfAborted()
   const res=await fetch('transcribe?check=1&model=medium'+tunedQuery('medium'),{method:'POST',headers:{'X-DemoCue':'1'},signal})
   if(res.status!==204)throw Error((await res.text()).trim())
  }catch(e){
   if(signal.aborted)return
   if(live?.job===job)live.incomplete=true
   status.textContent=e.message==='package:missing:ggml-medium.bin'?
    tr('Verification skipped · Missing speech/ggml-medium.bin','Kontroll överhoppad · speech/ggml-medium.bin saknas'):
    tr('Verification skipped · Could not validate Medium. Check speech/ggml-medium.bin.','Kontroll överhoppad · Kunde inte verifiera Medium. Kontrollera speech/ggml-medium.bin.')
   return
  }
  let failures=0,decodedPlayer=null,decoded=null
  const times=[]
  for(const {p,lang,mark,hits} of groups){
   const begin=performance.now()
   if(signal.aborted)return
   $('vsStatus').textContent='Smart Voice Verification · '+p.Name+' · '+(bar.value+1)+' / '+groups.length
   try{
    if(decodedPlayer!==p){
     decoded=null;decodedPlayer=null
     decoded=await speechAudio(p,signal);decodedPlayer=p
    }
    const result=await recognize(p,0,p.Seconds,lang,signal,()=>{},false,new Set([mark]),null,
     {model:'medium',mode:'fast',languages:[lang],rules,verification:true},decoded)
    if(signal.aborted)return
    times.push((performance.now()-begin)/1000)
    for(const row of hits)modelChecks.set(row,{rows:result.rows})
   }catch(e){
    if(signal.aborted)return
    failures++;if(live?.job===job)live.incomplete=true
    for(const row of hits)modelChecks.set(row,{error:true})
   }
   bar.value++
   const estimate=mediumEstimate(times,groups.length-bar.value)
   if(estimate!=null)$('vmEta').textContent=time(reviewDuration(estimate))
  }
  status.textContent=tr('Medium · Segments checked ','Medium · Kontrollerade segment ')+(groups.length-failures)+' / '+groups.length+
   (failures?tr(' · Failed ',' · Misslyckade ')+failures:'')+(reused?tr(' · Reused matches ',' · Återanvända träffar ')+reused:'')
  drawHits()
 }
 let live=null,previousScan=null
 const monitor=$('vsMonitor')
 function stopPolling(m){
  m?.request?.abort()
  if(m)m.request=null
 }
 function paintCard(c){
  $('vmLoad').textContent=Number.isFinite(c?.Load)?c.Load+' %':'—'
  $('vmMemory').textContent=Number.isFinite(c?.Used)?c.Used+(c.Total?' / '+c.Total:'')+' MiB':'—'
 }
 async function pollCard(m){
  if(live!==m||m.engine!=='vulkan'||m.request||!monitor.open||document.hidden||!$('vsDetails').open||performance.now()<m.next)return
  const request=m.request=new AbortController()
  m.next=performance.now()+2400
  let c=null
  try{
   const url='gpu-monitor'+(/nvidia/i.test(m.device)?'?vendor=nvidia':'')
   const res=await fetch(url,{method:'POST',headers:{'X-DemoCue':'1'},signal:request.signal})
   if(res.ok&&res.status!==204)c=gpuReading(await res.json(),m.device)
  }catch{}finally{if(m.request===request)m.request=null}
  if(live!==m||request.signal.aborted)return
  m.stats.card(c)
  paintCard(c)
  $('vmNote').textContent=c?(c.Name?tr('Whole card · NVIDIA','Hela kortet · NVIDIA'):tr('Windows · busiest engine','Windows · mest belastade GPU-motorn')):tr('GPU readings unavailable. Scanning continues.','GPU-värden saknas. Skanningen fortsätter.')
 }
 function monitorTick(m){
  if(!m||m!==live)return
  const speed=monitorSpeed(m.samples,(m.end??performance.now())-m.start)
  $('vmRate').textContent=speed==null?'—':speed.toFixed(2)
  $('vmBrief').textContent=[m.phase,m.label,speed!=null?speed.toFixed(1)+'×':''].filter(Boolean).join(' · ')
  if(!m.done)pollCard(m)
 }
 function toggleMonitor(){
  if(!live)return
  if(!monitor.open||document.hidden||!$('vsDetails').open){stopPolling(live);paintCard(null);live.next=0}
  else monitorTick(live)
 }
 monitor.ontoggle=toggleMonitor
 $('vsDetails').addEventListener('toggle',toggleMonitor)
 document.addEventListener('visibilitychange',toggleMonitor)
 function showAnalysis(m){
  const a=m.stats.result((m.end??performance.now())-m.start)
  lastWhisper98={engine:m.label,elapsed:a.elapsed,samples:a.samples,speed:a.speed,complete:m.complete&&!m.job.signal.aborted}
  const box=$('vsAnalysis'),grid=$('vaStats'),bars=$('vaTimes')
  box.hidden=false;box.open=monitor.open&&a.samples>0
  grid.replaceChildren();bars.replaceChildren()
  const speed=n=>n==null?'—':n.toFixed(2)+'×'
  const duration=n=>scanDuration(n/16)
  const value=(n,unit)=>n==null?'—':n+unit
  $('vaBrief').textContent=[m.job.signal.aborted?tr('Stopped','Stoppad'):!m.complete?tr('Partial','Delvis klar'):'',
   tr('Elapsed ','Skanningstid ')+scanDuration(a.elapsed),a.samples?duration(a.samples)+tr(' audio',' ljud')+' · '+speed(a.speed):tr('No new audio processed','Inget nytt ljud analyserat')].filter(Boolean).join(' · ')
  if(!a.samples){$('vaScope').textContent=tr('Only completed, uncached passes count.','Endast nya, färdiga pass räknas.');return}
  function metric(label,text){
   const cell=el('div','')
   cell.append(el('small',label),el('strong',text));grid.append(cell)
  }
  metric(tr('First-pass audio','Ljud i första passet'),duration(a.first))
  metric(tr('Rechecked audio','Omkontrollerat ljud'),duration(a.repeated))
  metric(tr('First-pass audio / scan time','Första ljudpasset / skanningstid'),speed(a.effective))
  metric(tr('GPU avg / peak','GPU snitt / topp'),value(a.avg?.toFixed(1),' %')+' / '+value(a.peak,' %'))
  metric(tr('Peak VRAM','Högsta VRAM'),value(a.vram,' MiB'))
  if(m.complete&&!m.job.signal.aborted&&a.first>0&&!m.memoHit){
   if(previousScan?.work===m.work&&previousScan.first===a.first&&previousScan.samples===a.samples){
    metric(tr('Previous → current scan','Föregående → nuvarande'),scanDuration(previousScan.elapsed)+' → '+scanDuration(a.elapsed))
   }
   previousScan={work:m.work,first:a.first,samples:a.samples,elapsed:a.elapsed}
  }
  const labels={audio:tr('Audio preparation','Ljudbearbetning'),first:tr('Whisper · first pass','Whisper · första passet'),
   retry:tr('Additional passes','Extra pass'),verify:tr('Medium verification','Medium-kontroll'),other:tr('Other','Övrigt')}
  for(const [key,ms] of Object.entries(a.times)){
   const row=el('div',''),frac=a.elapsed?ms/a.elapsed:0
   const bar=el('progress','')
   bar.max=1;bar.value=frac;bar.setAttribute('aria-hidden','true')
   row.append(el('span',labels[key]),bar,el('span',scanDuration(ms)+' · '+Math.round(frac*100)+' %'))
   bars.append(row)
  }
  $('vaScope').textContent=[
   tr('Audio includes extra passes. Cached results and padding excluded.','Ljudtiden inkluderar extra pass. Återanvända resultat och utfyllnad räknas bort.'),
   a.count||a.memCount?tr('Whole-card samples while open · GPU ','Mätningar av hela kortet vid öppen panel · GPU ')+a.count+' · VRAM '+a.memCount:tr('No GPU samples. Keep GPU monitor open during a Vulkan scan.','Inga GPU-mätningar. Håll GPU-monitorn öppen under Vulkan-skanning.'),
   m.low?tr('Low memory · no preloading.','Låg minnesanvändning · ingen förladdning.'):tr('Voices preloaded · ','Förladdade röster · ')+m.preloaded,
   a.estimated?tr('Some timings use request duration.','Vissa tider bygger på anropets längd.'):''
  ].filter(Boolean).join(' ')
 }
 function finishMonitor(job){
  if(!live||live.job!==job)return
  const m=live
  m.done=true
  m.phase=job.signal.aborted?tr('Stopped','Stoppad'):tr('Last scan','Senaste skanning')
  monitorTick(m)
  stopPolling(m);clearInterval(m.timer);live=null
  showAnalysis(m)
  $('vmEta').textContent='—'
  $('vmNote').textContent=m.samples?tr('Last sample · monitoring stopped','Senaste mätning · övervakningen stoppad'):tr('No new audio processed','Inget nytt ljud analyserat')
 }
 function startMonitor(job,start){
  if(live)finishMonitor(live.job)
  $('vsAnalysis').hidden=true
  const m=live={job,start,stats:scanAnalyzer(),samples:0,next:0,phase:tr('Scanning','Skannar')}
  paintCard(null)
  $('vmEngine').textContent=$('vmEta').textContent='—'
  $('vmNote').textContent=tr('Waiting for first result…','Väntar på första resultatet…')
  m.timer=setInterval(()=>monitorTick(m),1000)
  job.signal.addEventListener('abort',()=>finishMonitor(job),{once:true})
  monitorTick(m)
 }
 function recordPass(signal,res,size,kind,requestStart){
  const m=live
  if(!m||m.job.signal!==signal)return
  m.samples+=size
  m.stats.pass(kind,size,res.headers.get('X-Worker-Ms'),performance.now()-requestStart)
  const h=res.headers,engine=h.get('X-Engine'),device=h.get('X-Vulkan-Device')||''
  const label=engine==='vulkan'?'Vulkan':engine==='cpu'?(h.get('X-Vulkan-Status')==='fallback'?tr('CPU fallback','CPU i reservläge'):'CPU'):'—'
  if(engine===m.engine&&device===m.device&&label===m.label)return
  stopPolling(m);paintCard(null)
  Object.assign(m,{engine,device,label,next:0})
  $('vmEngine').textContent=label+(engine==='vulkan'&&device?' · '+device:'')
  $('vmNote').textContent=engine==='vulkan'?tr('Sampling GPU…','Läser av GPU…'):tr('GPU monitoring inactive','GPU-övervakning inaktiv')
  monitorTick(m)
 }
 async function scanAll(){
  if(checking||batch||task||scan.hidden)return
  if(!scope().length)return
  const initial=scanConfig()
  if(['balanced','deep'].includes(initial.mode)&&initial.languages.length<2){
   $('vsPackage').textContent=tr('Choose at least one additional language.','Välj minst ett ytterligare språk.')
   return
  }
  if(voiceProfiles.get(profileKey())?.version!==2&&($('vsEngine').value==='auto'||!+$('vsThreads').value)){
   const current=data
   if(!await optimizeVoice(true)||data!==current)return
   $('vsStatus').textContent=''
  }
  const queue=scope()
  if(!queue.length)return
  const config=scanConfig()
  const lang=$('vsLang').value,bar=$('vsProgress'),failed=[]
  let done=0,partial=0,empty=0
  const requests=queue.map(p=>{
   const old=cache.get(p)
   const override=config.recovery?overrides.get(p.ID)||'':''
   const playerConfig={...config,override,key:override?JSON.stringify([config.key,override]):config.key}
   const retry=old&&!old.partial&&(old.scanKey!==playerConfig.key&&!(old.scanKey==null&&!config.recovery&&old.performance===performanceQuery()&&config.mode==='fast'&&config.model==='base'&&old.lang===lang))
   return {p,retry,playerConfig,missing:voiceMissing(p,retry?null:old,accepts)}
  })
  if(requests.some(r=>r.retry&&r.missing.length&&cache.get(r.p).rows.length)&&
    !confirm(tr('Scan settings changed. A new transcript replaces the previous transcript and its edits for each rescanned player, including rounds outside the selected range. Continue?','Inställningarna har ändrats. En ny utskrift ersätter den gamla och dess ändringar för varje omgranskad spelare, även rundor utanför valt intervall. Fortsätta?')))return
  $('vsVerifyStatus').textContent=''
  $('vsAnalysis').hidden=true
  const job=batch=new AbortController()
  let ticker,ahead
  try{
  $('vsElapsed').hidden=true
  $('vsMissing').textContent=$('vsStatus').textContent=''
  bar.hidden=true;locks()
  if(requests.some(r=>r.missing.length)){
   try{await checkWhisper(job.signal)}
   catch(e){
    if(batch!==job)return
    batch=null;locks();$('vsPackage').textContent=e.message
    return
   }
   if(batch!==job)return
  }
  const clock=reviewTiming(requests),started=performance.now()
  startMonitor(job,started)
  const low=useLowMemory()
  if(low){lastDecode=null;passCache=new WeakMap()}
  ahead=voiceLookahead(requests,job.signal,speechAudio,low)
  live.low=low;live.preloaded=0
  // Only compare like-for-like work in this demo. No names or transcripts.
  live.work=JSON.stringify([config.mode,config.model,config.languages,config.recovery,$('vsVerify').checked,
   requests.map(r=>[r.p.ID,r.playerConfig.override,r.missing])])
  let message=''
  function refreshEstimate(){
   if(batch!==job)return
   const {finished,total,remaining,seconds,skipped}=clock.estimate(performance.now())
   bar.max=total||1;bar.value=finished+skipped
   const rounded=reviewDuration(seconds)
   const eta=rounded==null?tr('Estimating…','Beräknar…'):tr('About ','Cirka ')+time(rounded)+tr(' left',' kvar')
   $('vmEta').textContent=remaining?(rounded==null?tr('Estimating…','Beräknar…'):time(rounded)):'—'
   const scopeLabel=queue.length>1?tr('Scan phase','Skanningsfas'):tr('Selected voice','Vald röst')
   $('vsStatus').textContent=message+(remaining?' · '+scopeLabel+' · '+(finished+skipped)+' / '+total+tr(' segments · ',' segment · ')+eta:'')
  }
  ticker=setInterval(refreshEstimate,1000)
  job.signal.addEventListener('abort',()=>clearInterval(ticker),{once:true})
  $('vsDetails').open=true;locks();bar.hidden=!clock.estimate(0).total;$('vsMissing').textContent=''
  for(const [index,{p,missing,retry,playerConfig}] of requests.entries()){
   const plan=clock.plans[index]
   const status=msg=>{message=(queue.length>1?(done+1)+' / '+queue.length+' · ':'')+msg;refreshEstimate()}
   status(p.Name)
   try{
    let item=retry&&missing.length?null:cache.get(p)
    if(item?.partial)partial++
    else{
     if(missing.length){
      const ids=new Set(missing)
      const waitStart=performance.now()
      const raw=await ahead.take(index)
      job.signal.throwIfAborted()
      if(raw){live.preloaded++;live.stats.prepare(performance.now()-waitStart)}
      const fresh=await recognize(p,0,p.Seconds,lang,job.signal,status,false,ids,{preload:()=>ahead.start(index),begin:i=>clock.begin(i,performance.now(),plan),end:(i,audible)=>clock.complete(plan,i,performance.now(),audible)},playerConfig,raw)
      if(batch!==job)return
      if(retry&&!fresh.rows.length&&cache.get(p)?.rows.length)throw Error(tr('No speech in new language. Previous transcript kept.','Inget tal på valt språk. Tidigare utskrift sparad.'))
      const covered=new Set([...(item?.covered||[]),...missing])
      const rows=[...(item?.rows||[]),...fresh.rows].sort((a,b)=>a.offset-b.offset)
      const label=tr('Scanned segments','Granskade segment')+' · '+covered.size+' / '+p.Marks.length
      item={rows,covered,label,lang,scanKey:playerConfig.key,override:playerConfig.override,
       records:[...(item?.records||[]),...fresh.records],recovered:[...(item?.recovered||[]),...fresh.recovered]}
      cache.set(p,item)
      if(owner===p){say(label);render()}
      drawHits()
     }
     if(!item.rows.some(r=>accepts(r.round))&&!item.recovered?.some(r=>accepts(r.round)))empty++
    }
   }catch(e){
    if(batch!==job)return
    if(e.message.startsWith('package')){
     clearInterval(ticker);batch=null;locks();bar.hidden=true
     $('vsPackage').textContent=packageMessage(e.message);$('vsStatus').textContent=''
     return
    }
    failed.push(p.Name+' ('+e.message.slice(0,60)+')')
    $('vsMissing').textContent=tr('Failed · ','Misslyckades · ')+failed.join(', ')
   }
   if(batch!==job)return
   clock.close(plan);done++
  }
  clearInterval(ticker)
  if(config.model==='small'&&$('vsVerify').checked){
   try{await verifySmallMatches(queue,job,bar)}
   catch(e){
    if(live?.job===job)live.incomplete=true
    if(batch===job)$('vsVerifyStatus').textContent=tr('Medium verification interrupted. Small results retained.','Kontrollen med Medium avbröts. Resultaten från Small finns kvar.')
   }
   if(batch!==job)return
  }
  bar.value=bar.max
  bar.hidden=true
  $('vsPackage').textContent=''
  batch=null;locks();if(qr)$('qrCheck').disabled=!!checking
  live.end=performance.now();live.complete=!failed.length&&!partial&&!live.incomplete
  const elapsed=$('vsElapsed')
  elapsed.replaceChildren(el('strong',time(Math.floor((live.end-started)/1000))),el('small',tr('Scan time','Skanningstid')))
  elapsed.hidden=false
  $('vsStatus').textContent=tr('Finished · ','Klart · ')+(done-failed.length-partial)+' / '+queue.length+tr(' voices',' röster')+
   (empty?tr(' · No speech detected: ',' · Utan upptäckt tal: ')+empty:'')+
   (partial?tr(' · Partial clips skipped: ',' · Delklipp hoppades över: ')+partial:'')+
   (queue.some(p=>cache.has(p))?'':tr(' · Elapsed ',' · Tidsåtgång ')+elapsed.firstChild.textContent)+
   tr(' · Listen and check the context before reporting.',' · Lyssna och kontrollera sammanhanget före rapportering.')
  }catch(e){
   if(batch===job&&!job.signal.aborted){
    $('vsStatus').textContent=tr('Scan interrupted. Completed transcripts kept.','Analysen avbröts. Färdiga utskrifter finns kvar.')
    $('vsMissing').textContent=String(e?.message||e).slice(0,160)
   }
  }finally{
   ahead?.close()
   finishMonitor(job)
   clearInterval(ticker)
   if(batch===job){batch=null;bar.hidden=true;locks()}
   await releaseWorker(job.signal)
  }
 }
 $('vsGo').onclick=scanAll
 $('vsStop').onclick=()=>{if(checking?.automatic){stopCheck();$('vsTiming').textContent=''}stopScan();drawHits();$('vsStatus').textContent=tr('Cancelled. Completed transcripts kept.','Avbruten. Färdiga utskrifter finns kvar.')}
 let filterDelay
 $('vsWords').oninput=()=>{clearTimeout(filterDelay);filterDelay=setTimeout(()=>{limit=40;drawHits()},150)}
 sensitivity.onchange=()=>{sensitivityHelp();limit=40;drawHits()}
 $('vsUncertain').onchange=$('vsFilter').onchange=()=>{limit=40;drawHits()}

 let lastDecode=null,passCache=new WeakMap()
 async function speechAudio(who,signal){
   let raw=lastDecode?.who===who?lastDecode.ref.deref():null
   if(!raw){
    const began=performance.now()
    const res=await fetch('voice/'+who.ID+'?key='+data.Key,{signal})
    if(!res.ok)throw Error('audio')
    const decoded=await new OfflineAudioContext(1,1,16000).decodeAudioData(await res.arrayBuffer())
    signal.throwIfAborted()
    raw=decoded.getChannelData(0)
    if(live?.job.signal===signal)live.stats.prepare(performance.now()-began)
    if(!useLowMemory()&&typeof WeakRef==='function')lastDecode={who,ref:new WeakRef(raw)}
   }
   return raw
 }
 async function recognize(who,a,b,lang,signal,notify,verify=false,ids=null,progress=null,config=null,decoded=null){
   signal.throwIfAborted()
   const raw=decoded??await speechAudio(who,signal)
   signal.throwIfAborted()
   if(progress&&!useLowMemory()&&!passCache.has(who))passCache.set(who,new Map())
   const parts=speechLayout(who.Marks,a,Math.min(b,raw.length/16000),ids)
   const length=parts.reduce((n,p)=>n+p.size,0)
   if(length>1800*16000||!length)throw Error('length')
   const rows=[],records=[],recovered=[]
   const auto=progress&&config?.mode==='fast'&&lang==='auto'
   const broad=auto?voiceRules('',true):null
   const queue=parts.map(part=>({part}))
   const byMark=auto&&config.recovery?new Map(parts.map(part=>[part.i,part])):null
   for(let i=0;i<=queue.length;i++){
    if(i===parts.length&&auto&&config.recovery){
     for(const retry of recoveryPlan(records,options,config.override))queue.push({...retry,part:byMark.get(retry.record.mark)})
    }
    if(i===queue.length)break
    const {part,record,language:target}=queue[i]
    let detected=''
    const retryLabel=record?who.Name+' · Smart Language Recovery · '+options[target]+' · '+(i-parts.length+1)+' / '+(queue.length-parts.length):''
    signal.throwIfAborted()
    notify(retryLabel||(progress?who.Name:who.Name+' · '+tr('Segment ','Segment ')+(i+1)+' / '+parts.length))
    // Keep each retry within the original recording.
    const stats=live?.job.signal===signal?live.stats:null
    const began=performance.now()
    const samples=speechSamples(raw,part.src,part.size)
    stats?.prepare(performance.now()-began)
    let passIndex=0
    if(!samples){if(!record)progress?.end(part.i,false);continue}
    if(!record)progress?.begin(part.i)
    const cfg=config||{mode:'fast',languages:[lang],model:'base',rules:voiceRules('')}
    const readSection=async(language,retry,tail,section,enhanced)=>{
     signal.throwIfAborted()
     const kind=cfg.verification?'verify':(record||passIndex>0)?'retry':'first'
     passIndex++
     const key=[cfg.model,tunedQuery(cfg.model),language,section.src,section.size,enhanced?'filtered':retry?1:0].join(':')
     const memo=progress&&!useLowMemory()?passCache.get(who):null
     if(memo?.has(key)){
      if(stats)live.memoHit=true
      const saved=memo.get(key)
      if(language==='auto')detected=saved.detected||''
      return speechMap(saved.lines,section,data.Replay?.Rate||64)
     }
     const prep=performance.now()
     let payload=samples
     if(enhanced){
      payload=speechEnhanced(raw,section)
      if(!payload)return []
     }else if(tail){
      const suffix=speechSamples(raw,section.src,section.size)
      if(!suffix)return []
      payload=new Int16Array(section.size+6400)
      payload.set(suffix)
     }
     signal.throwIfAborted()
     stats?.prepare(performance.now()-prep)
     if(progress&&!record)notify(who.Name+' · '+options[language]+(enhanced?tr(' · Filtered audio',' · Filtrerat ljud'):retry||tail?tr(' · Retry',' · Nytt försök'):''))
     await hardwareProbe
     signal.throwIfAborted()
     const requestStart=performance.now()
     const pendingResponse=fetch('transcribe?lang='+language+'&model='+cfg.model+tunedQuery(cfg.model)+((progress||cfg.verification||task?.signal===signal)?sessionQuery(signal):'')+(cfg.translate?'&translate=1':(verify||retry)?'&verify=1':''),{method:'POST',headers:{'X-DemoCue':'1'},body:payload,signal})
     progress?.preload?.()
     const response=await pendingResponse
     if(!response.ok)throw Error((await response.text()).trim())
     showHardware(response)
     const lines=await response.json()
     if(language==='auto')detected=response.headers.get('X-Detected-Language')||''
     signal.throwIfAborted()
     if(memo){
      if(memo.size>=1600)memo.delete(memo.keys().next().value)
      memo.set(key,{lines,detected})
     }
     recordPass(signal,response,section.size,kind,requestStart)
     return speechMap(lines,section,data.Replay?.Rate||64)
    }
    const decode=async(language,retry,tail=false,enhanced=false)=>{
     if(!enhanced)return readSection(language,retry,tail,tail?scanTail(part):part,false)
     const alternate=[]
     for(const section of speechSections(raw,part)){
      alternate.push(...await readSection(language,false,false,{...section,pad:2560},true))
     }
     return alternate
    }
    if(record){
     record.retry=target
     try{
      const later=await decode(target,false)
      const pass=scanPass(later,target,broad,cfg.model)
      if(pass.candidates.length){
       for(const row of later){
        row.recovery=true;row.scanLang=target;row.scanModel=cfg.model;row.exclude=true
        row.original=record.original
        row.initialLanguage=record.code
       }
       recovered.push(...later)
      }
     }catch(e){signal.throwIfAborted();record.failed=true}
     continue
    }
    const primary=cfg.translate?await decode(lang,false):await scanLanguages(cfg,part.size/16000,decode)
    rows.push(...primary)
    if(auto){
     const original=primary.map(r=>r.text).join(' ')
     records.push({mark:part.i,round:part.m.Round,original,seconds:part.size/16000,hints:phraseLanguages(original,broad),code:original?detected:'',score:recoveryScore(primary,part.size/16000,broad)})
    }
    progress?.end(part.i,true)
   }
   const label=rows.length?options[lang]+' · '+stamp(a)+' – '+stamp(b)+' · '+tr('Voice track time · approximate ticks','Tid i röstspåret · ungefärliga ticks'):tr('No speech detected. Try a specific language or longer selection.','Inget tal hittades. Prova att välja språk eller ett längre intervall.')
   return {rows,label,lang,records,recovered}
 }
 function stopPlay(){
  if(timelinePlaying){
   timelinePlaying.setAttribute('aria-pressed','false')
   $('vsRows').querySelector('.tlPlaying')?.classList.remove('tlPlaying')
   timelinePlaying=null
  }
  if(playingIncident){playingIncident.textContent=tr('▶ Listen together','▶ Lyssna tillsammans');playingIncident=null}
  if(timer!==null){clearInterval(timer);timer=null;audio.pause()}
 }
 function play(row,context=false,pad=5){
  const [lo,hi]=speechWindow(selected,row,data.Replay?.Rate||64,context,pad)
  playInterval(lo,hi)
 }
 function playInterval(lo,hi,button=null){
  stopPlay();halt();looping=false;controls();seek(lo,true)
  playingIncident=button
  if(button)button.textContent=tr('■ Stop','■ Stoppa')
  timer=setInterval(()=>{if(audio.ended||audio.paused||audio.currentTime>=hi)stopPlay()},20)
 }
 let checking=null,hardwareProbe=null
 const performanceQuery=()=>tunedQuery()
 function showHardware(res){
  const h=res.headers,count=Number(h.get('X-CPU-Count')),device=h.get('X-Vulkan-Device')
  if(!count)return
  const threads=$('vsThreads')
  if(threads.options.length!==count+1){
   threads.length=1
   threads.options[0].text='Auto · '+Math.min(4,count)
   for(let i=1;i<=count;i++)threads.add(new Option(String(i),String(i)))
  }
  const status=h.get('X-Vulkan-Status'),actual=h.get('X-Engine')
  if(h.has('X-Vulkan-Device')||!$('vsHardware').textContent)
   $('vsHardware').textContent='CPU × '+count+' · '+(device?'Vulkan · '+device:status==='worker'?tr('Check Vulkan files','Kontrollera Vulkan-filerna'):status==='not-installed'?tr('CPU build','CPU-version'):status?tr('Vulkan unavailable','Vulkan saknas'):'CPU')
  const phase=h.get('X-Worker-Phase')
  const label=phase==='warm'?tr(' · Model reused',' · Modell återanvänd'):phase==='cold'?tr(' · Model loaded',' · Modell laddad'):''
  if(actual)$('vsLast').textContent=tr('Last run · ','Senast · ')+(actual==='vulkan'?'Vulkan · '+device:status==='fallback'?tr('CPU fallback','CPU i reservläge'):'CPU')+' · '+h.get('X-Threads')+' '+tr('threads','trådar')+label
 }
 $('vsPerf').ontoggle=async()=>{
  if(!$('vsPerf').open||checking||task||batch||hardwareProbe||$('vsHardware').textContent)return
  try{
   hardwareProbe=fetch('transcribe?check=1&hardware=1&engine=auto',{method:'POST',headers:{'X-DemoCue':'1'}}).catch(()=>null)
   const r=await hardwareProbe
   if(r?.ok)showHardware(r)
  }finally{hardwareProbe=null}
 }
 const useLowMemory=()=>lowMemoryMode($('vsMemory').value,window.deviceOptions.MemoryMiB)
 function memoryHint(){
  $('vsMemoryHint').textContent=useLowMemory()?tr('Low memory · no preloading or extra pass cache.','Låg minnesanvändning · ingen förladdning eller extra passcache.'):tr('Standard · preloads up to one voice while Whisper works.','Standard · förladdar högst en röst medan Whisper arbetar.')
 }
 $('vsMemory').onchange=()=>{
  if(useLowMemory()){passCache=new WeakMap();lastDecode=null}
  memoryHint()
 }
 memoryHint()
 const voiceProfiles=new Map()
 const profileKey=(model=$('vsModel').value)=>[model,$('vsEngine').value,$('vsThreads').value].join('/')
 const storageKey='DemoCue.voiceTuning.1'
 const hardwareClass=()=>[window.deviceOptions.CPUCount||0,window.deviceOptions.MemoryMiB||0].join('/')
 function saveProfiles(){
  try{
   if(!voiceProfiles.size)localStorage.removeItem(storageKey)
   else localStorage.setItem(storageKey,JSON.stringify({hardware:hardwareClass(),entries:[...voiceProfiles]}))
  }catch{}
 }
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey))
  if(saved?.hardware===hardwareClass())for(const [key,r] of saved.entries){
   if(['auto','cpu'].includes(r.engine)&&Number.isInteger(r.threads)&&r.threads>=1&&r.threads<=window.deviceOptions.CPUCount&&Number.isFinite(r.ms)&&r.ms>0&&Number.isFinite(r.seconds)&&r.seconds>0)voiceProfiles.set(key,r)
  }
 }catch{}
 function tunedQuery(model=$('vsModel').value){
  const best=voiceProfiles.get(profileKey(model))
  const engine=$('vsEngine').value==='cpu'?'cpu':best?.engine||'auto'
  const threads=+$('vsThreads').value||best?.threads||0
  return '&engine='+engine+'&threads='+threads
 }
 function tuningSummary(){
  const o=window.deviceOptions,best=voiceProfiles.get(profileKey())
  const ram=o.MemoryMiB||0
  const info=[o.CPUName?.trim(),ram?(ram/1024).toFixed(1)+' GB RAM':''].filter(Boolean)
  if(best){
   const model=voiceModelAdvice($('vsModel').value,best,ram,o)
   if(best.version===2&&best.before>0){
    const saved=Math.round(100*(best.before-best.ms)/best.before)
    info.push(tr('Test clip · ','Testklipp · ')+best.before+' → '+best.ms+' ms'+(saved>0?' · '+saved+tr('% less time',' % kortare tid'):tr(' · settings retained',' · inställningarna behölls')))
   }
   info.push((best.engine==='cpu'?'CPU':'Vulkan')+' · '+best.threads+tr(' threads',' trådar')+' · '+best.ms+' ms')
   info.push(tr('Suggested model · ','Föreslagen modell · ')+model)
  }else info.push(tr('First scan measures local performance. Manual choices are preserved.','Första sökningen mäter lokal prestanda. Manuella val behålls.'))
  $('vsTuned').textContent=info.join(' · ')
 }
 $('vsResetTune').onclick=()=>{
  voiceProfiles.clear();saveProfiles();$('vsTiming').textContent='';tuningSummary()
 }
 for(const id of ['vsEngine','vsThreads','vsModel','vsPreset'])$(id).addEventListener('change',()=>{$('vsTiming').textContent='';tuningSummary()})
 async function optimizeVoice(automatic){
  const result=$('vsTiming'),model=$('vsModel').value,key=profileKey()
  if(checking?.benchmark){if(checking.automatic)$('vsStatus').textContent=tr('Cancelled','Avbrutet');stopCheck();result.textContent=tr('Cancelled','Avbrutet');return false}
  const candidates=scope()
  if(!candidates.length||checking||batch||task)return false
  const job=new AbortController(),signal=job.signal,lang=$('vsLang').value
  checking={job,benchmark:true,automatic};locks()
  const status=text=>{result.textContent=text;if(automatic)$('vsStatus').textContent=text}
  status(tr('Measuring local performance…','Mäter lokal prestanda…'))
  try{
   const engine=$('vsEngine').value,manual=+$('vsThreads').value
   const check=await checkWhisper(signal,'&engine='+engine+'&threads='+manual)
   signal.throwIfAborted()
   const count=+check.headers.get('X-CPU-Count')
   if(!count)return true
   let body
   for(const who of candidates){
    if(!who.Marks.some(m=>accepts(m.Round)))continue
    const raw=await speechAudio(who,signal)
    for(const part of speechLayout(who.Marks,0,raw.length/16000)){
     if(!accepts(part.m.Round)||part.size<4000)continue
     body=speechSamples(raw,part.src,Math.min(80000,part.size))
     if(body)break
    }
    if(body)break
   }
   if(!body)throw Error(tr('No usable sample.','Inget användbart ljudprov.'))
   const gpu=engine==='auto'&&!!check.headers.get('X-Vulkan-Device')
   const tests=optimizerTrials(count,manual,gpu,voiceProfiles.get(key))
   const lines=[]
   async function measure(t,step){
    const name=(t.engine==='cpu'?'CPU':'Vulkan')+' × '+t.threads
    const runs=[]
    try{
     for(let pass=0;pass<4&&runs.length<3;pass++){
      signal.throwIfAborted()
      status(step+' · '+name+' · '+(runs.length+1)+'/3')
      const res=await fetch('transcribe?lang='+lang+'&model='+model+'&engine='+t.engine+'&threads='+t.threads+sessionQuery(signal),{method:'POST',headers:{'X-DemoCue':'1'},body,signal})
      if(!res.ok||res.headers.get('X-Engine')!==(t.engine==='cpu'?'cpu':'vulkan'))throw Error()
      const rows=await res.json()
      signal.throwIfAborted()
      showHardware(res)
      const phase=res.headers.get('X-Worker-Phase')
      if(phase==='single'||phase==='warm'){
       const text=rows.map(r=>r.Text.trim()).join(' ').replace(/\s+/g,' ').trim()
       runs.push({text,ms:Number(res.headers.get('X-Worker-Ms'))})
      }
     }
     const mid=measuredTrial(t,runs)
     if(!mid)throw Error()
     lines.push(name+' '+mid.ms+' ms')
     return mid
    }catch(e){
     signal.throwIfAborted()
     lines.push(name+tr(' unavailable or inconsistent',' otillgänglig eller ojämn'))
     await releaseWorker(signal)
     return null
    }
   }
   let base=null,fastest=null
   for(const [i,t] of tests.entries()){
    const trial=await measure(t,tr('Optimizing','Optimerar')+' '+(i+1)+'/'+tests.length)
    signal.throwIfAborted()
    if(!trial){
     if(i===0)throw Error(tr('Unreliable baseline.','Osäkert utgångsvärde.'))
     continue
    }
    if(!base)base=trial
    else if(improvesVoice(base,trial)&&(!fastest||trial.ms<fastest.ms))fastest=trial
    if(!base.text){lines.push(tr('No speech in sample.','Inget tal i provet.'));break}
   }
   if(!base)throw Error(tr('No reliable measurement.','Inget tillförlitligt mätvärde.'))
   let chosen=base,before=base.ms
   if(fastest){
    const test=await measure(fastest,tr('Confirming change','Bekräftar ändring'))
    const control=await measure(base,tr('Rechecking baseline','Kontrollerar utgångsvärdet'))
    signal.throwIfAborted()
    if(control?.text===base.text&&improvesVoice(control,test)){
     chosen=test;before=control.ms
    }else lines.push(tr('Retest failed · previous settings restored','Omtestet misslyckades · tidigare inställningar återställdes'))
   }
   // Do not store the test transcript, clip or player in the profile.
   const best={version:2,engine:chosen.engine,threads:chosen.threads,ms:chosen.ms,before,seconds:body.length/16000}
   voiceProfiles.set(key,best);saveProfiles();tuningSummary()
   result.textContent=model+' · '+best.seconds.toFixed(2)+' s · '+lines.join(' · ')
   return true
  }catch(e){
   if(signal.aborted)return false
   result.textContent=e.message+tr(' Keeping current settings.',' Behåller aktuella inställningar.')
   return true
  }finally{
   await releaseWorker(signal)
   if(checking?.job===job){checking=null;locks()}
   if(signal.aborted)return false
  }
 }
 $('vsBench').onclick=()=>optimizeVoice(false)
 tuningSummary()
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
   const language=row.scanLang||item.lang
   const result=await recognize(p,lo,hi,language,job.signal,()=>{},true,null,null,{mode:'fast',languages:[language],model:row.scanModel||'base',rules:voiceRules('')})
   if(checking?.job!==job||cache.get(p)!==item)return
   row.second=result.rows.map(x=>x.text).join(' ')
   row.checkError=false
  }catch(e){if(!job.signal.aborted)row.checkError=true}
  finally{if(checking?.job===job){checking=null;locks();updateCheck()}}
 }
 function updateCheck(){
  drawHits();render()
 }
 // Keep translations out of the transcript, search, scan scores and exports.
 const translations=new WeakMap(),visibleTranslations=new WeakSet()
 function translationInfo(p,row){
  const item=cache.get(p)
  if(!item)return
  const range=translationRange(p,row,item)
  if(!range)return
  const lang=row.scanLang||item.lang||'auto',model=row.scanModel||'base'
  const key=[row.mark,lang,model,...range].join(':')
  if(!translations.has(item))translations.set(item,new Map())
  const memo=translations.get(item)
  return {item,range,lang,model,key,memo}
 }
 async function translateSegment(p,row,info){
  if(checking||batch||task||cache.get(p)!==info.item)return
  const {item,range,lang,model,key,memo}=info
  const job=new AbortController()
  checking={job,row,translation:true};locks()
  translationStatus.textContent=tr('Translating audio to English locally','Översätter ljud till engelska lokalt')+' · '+p.Name+' · '+stamp(range[0])
  visibleTranslations.add(row)
  memo.delete(key)
  updateCheck()
  try{
   const result=await recognize(p,range[0],range[1],lang,job.signal,()=>{},false,new Set([row.mark]),null,{mode:'fast',model,translate:true})
   if(checking?.job!==job||cache.get(p)!==item)return
   const text=result.rows.map(r=>r.text).join(' ').trim()
   const targets=item.rows.filter(r=>r.mark===row.mark).flatMap(r=>phraseMeanings(r.text,glossRules))
   const issue=text&&translationIssue(text,targets)
   memo.set(key,issue?{issue}:{text})
  }catch(e){
   if(!job.signal.aborted&&checking?.job===job)memo.set(key,{error:true})
  }finally{
   if(checking?.job===job){checking=null;locks();updateCheck()}
  }
 }
 const glossRules=voiceRules('',true)
 function translationControl(p,row,desc,controls){
  const info=translationInfo(p,row)
  if(!info)return
  const active=checking?.translation&&checking.row===row
  const saved=info.memo.get(info.key),open=visibleTranslations.has(row)
  const unchanged=row.caption==null||row.caption===row.text
  const hints=unchanged?phraseHints(voiceFold(row.text).split(' ')):[]
  const targets=unchanged?phraseMeanings(row.text,glossRules):[]
  const shown=new Set()
  for(const {lang,term,meaning} of hints){
   if(lang==='English'||shown.has(lang+meaning))continue
   shown.add(lang+meaning)
   const card=el('div','')
   card.className='vaGloss'
   const value=el('span','“'+meaning+'”')
   value.lang='en'
   card.append(el('b',tr('Possible phrase meaning · ','Möjlig frasbetydelse · ')+lang+' → English'),value,
    el('small',tr('Dictionary estimate for “','Ungefärlig betydelse av “')+term+tr('”. Verify by ear.','”. Lyssna och kontrollera.')))
   desc.append(card)
  }
  if(targets.length){
   const gloss=el('div','')
   gloss.className='vaGloss'
   const meaning=el('span',targets.map(t=>'“Fuck your '+t+'”').join(' / '))
   meaning.lang='en'
   gloss.append(el('b',tr('Possible phrase meaning · Albanian → English','Möjlig frasbetydelse · albanska → engelska')),meaning,
    el('small',tr('Dictionary estimate for part of the line. Verify by ear.','Ungefärlig betydelse enligt ordlistan för en del av raden. Lyssna och kontrollera.')))
   desc.append(gloss)
  }
  const button=el('button',targets.length||shown.size?tr('Translate audio','Översätt ljud'):tr('Translate to English','Översätt till engelska'))
  button.type='button';button.className='vaTranslate'
  button.title=tr('Translate this recorded segment locally. Edits are ignored.','Översätt detta inspelade segment lokalt. Textändringar påverkar inte översättningen.')
  button.disabled=!!batch||!!task||!!checking&&!active
  if(active){
   button.dataset.cancel='1';button.textContent=stopTranslation.textContent
   button.onclick=stopTranslation.onclick
  }else if(saved?.text||saved?.issue){
   button.textContent=saved.issue?(open?tr('Hide warning','Dölj varning'):tr('Show warning','Visa varning')):open?tr('Hide English','Dölj engelska'):tr('Show English','Visa engelska')
   button.setAttribute('aria-expanded',String(open))
   button.onclick=()=>{if(open)visibleTranslations.delete(row);else visibleTranslations.add(row);updateCheck()}
  }else{
   if(saved)button.textContent=tr('Retry translation','Försök översätta igen')
   button.onclick=()=>translateSegment(p,row,info)
  }
  controls.append(button)
  if(!active&&(!saved||!open))return
  const panel=el('div','');panel.className='vaEnglish';panel.setAttribute('role','status')
  if(active)panel.append(tr('Translating locally…','Översätter lokalt…'))
  else if(saved.error)panel.append(tr('Translation failed. Check Whisper and try again.','Översättningen misslyckades. Kontrollera Whisper och försök igen.'))
  else if(saved.issue){
   panel.append(el('b',tr('No reliable audio translation','Ingen tillförlitlig ljudöversättning')),
    el('small',saved.issue==='repeat'?tr('Whisper repeated the same wording. Listen to the original.','Whisper upprepade samma formulering. Lyssna på originalet.'):tr('The audio translation and phrase dictionary disagree. Check the original.','Ljudöversättningen och ordlistan ger olika besked. Kontrollera originalet.')))
   const listen=el('button',tr('▶ Play segment','▶ Spela segment'))
   listen.onclick=()=>{select(p);play({...row,offset:info.range[0],finish:info.range[1]})}
   panel.append(listen)
  }
  else if(!saved.text)panel.append(tr('No English text returned. Listen to the recording.','Ingen engelsk text hittades. Lyssna på inspelningen.'))
  else{
   const [start,end]=info.range
   const listen=el('button','▶ '+stamp(start)+' – '+stamp(end))
   listen.onclick=()=>{select(p);play({...row,offset:start,finish:end})}
   const english=el('span',saved.text);english.lang='en'
   const title=info.item.partial?tr('English · clip','Engelska · klipp'):tr('English · whole segment','Engelska · hela segmentet')
   panel.append(el('b',title+' · '+options[info.lang]+' → English'),english,listen,
    el('small',tr('Experimental · Can change the meaning. Check the original audio before reporting.','Experimentell · Betydelsen kan ändras. Kontrollera originalljudet före rapportering.')))
  }
  desc.append(panel)
 }
 function accuracy(p,row,desc){
  const controls=el('span','');controls.className='vaTools'
  const context=el('button','▶ ±5 s'),verify=el('button',tr('Verify transcript','Kontrollera text'))
  context.title=tr('Nearby voice in this round, up to 5 s either side. Gaps are compressed.','Närliggande tal i rundan, upp till 5 s före och efter. Pauser är förkortade.')
  context.onclick=()=>{select(p);play(row,true)}
  verify.className='vaCheck'
  verify.disabled=!!batch||!!task||!!checking&&(checking.row!==row||!!checking.translation)
  if(checking?.row===row&&!checking.translation){
   verify.textContent=tr('Cancel check','Avbryt kontroll')
   verify.onclick=()=>{stopCheck();updateCheck()}
  }else verify.onclick=()=>recheck(p,row)
  controls.append(context,verify)
  translationControl(p,row,desc,controls)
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
 $('qrPlay').onclick=()=>{if(qr?.group)playInterval(...incidentWindow(qr.group,data.Replay?.Rate||64,+$('qrPad').value))
  else if(qr)play(qr.row,true,+$('qrPad').value)}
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
  const source=cache.get(p).rows,hz=data.Replay?.Rate||64,pad=+$('qrPad').value
  if(qr.group){
   const [lo,hi]=incidentWindow(qr.group,hz,pad)
   qr.visible=source.filter(r=>!r.dismissed&&!r.multiple&&r.round===row.round&&r.offset<hi&&r.finish>lo)
  }else qr.visible=quickContext(source,row,hz,pad)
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
  if(qr.group){$('qrResult').textContent=tr('Check every selected quote. Uncheck any you want to leave out.','Kontrollera varje valt citat. Avmarkera de du vill lämna utanför.');return}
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
 function quickOpen(p,row,group=null){
  if(task||checking){$('vsStatus').textContent=tr('Finish or cancel the current check first.','Avsluta eller avbryt pågående kontroll först.');return}
  if(row.dismissed||!cache.get(p)?.rows.includes(row))return
  stopPlay();halt();audio.pause();select(p)
  const chosen=group?group.map(h=>h.row):[row]
  if(chosen.some(r=>r.dismissed||!cache.get(p).rows.includes(r)))return
  qr={p,row,group,edits:new Map(),chosen:new Set(chosen)}
  $('qrCheck').hidden=$('qrDismiss').hidden=!!group
  $('qrTitle').textContent=group?tr('Review incident','Granska incident'):tr('Quick report','Snabbrapport')
  const d=drafts[p.ID]
  $('qrWho').textContent=p.Name+' · R'+row.round+' · Tick ≈ '+row.tick
  if(group)$('qrWho').textContent+=' – '+group.at(-1).row.tick+' · '+group.length+tr(' matches',' träffar')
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
  const matches=rows.filter(r=>(r.caption??r.text).toLowerCase().includes(needle)||r.alternatives?.some(a=>a.text.toLowerCase().includes(needle)))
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
   showAlternatives(words,row)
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
  summaryHits=[];summaryReady=0;summaryPlayers.clear()
  // Unhook closures over groups and player objects before the next demo.
  launch.onclick=buildButton.onclick=null
  launch.hidden=buildButton.hidden=true
  videoExports.clear()
  if(eb.open)eb.close()
  if(reviewDialog.open){queueState=null;reviewDialog.close()}
  $('vsTiming').textContent=$('vsLast').textContent=''
  endQuick();clearTimeout(filterDelay)
  $('vsCompare').hidden=true;$('vsCompare').open=false;$('vsCompare').lastElementChild.replaceChildren()
  $('vsBreakdown').hidden=true;$('vsBreakdown').open=false
  $('vsVerifyStatus').textContent='';$('vsSettings').open=false;voiceDefaults();tuningSummary()
  $('vsElapsed').hidden=true;expandedProfiles.clear();$('vsMatchesOnly').checked=false;$('vsOverview').hidden=true;$('vsGroupHint').hidden=true;$('vsMetrics').replaceChildren()
  overrides.clear();$('vsOverrides').replaceChildren();$('vsProfiles').open=false
  teams=null;me='';manual.clear();$('vsChoices').replaceChildren();$('vsSummary').replaceChildren();$('vsRoster').textContent='';lastDecode=null;flagPlayer=null;ranges=[];flags.hidden=true
  stopCheck();$('vsCaution').checked=$('vaShow').checked=false;stopScan();activeMatch=null;limit=40;picker.replaceChildren()
  tl.hidden=true;$('tlStrip').replaceChildren();tlPlayer.replaceChildren();tlRound.replaceChildren();$('tlInfo').textContent=''
  $('vsWords').value='';$('vsFilter').value='all';$('vsRows').replaceChildren()
  $('vsPackage').textContent=$('vsTotal').textContent=$('vsMissing').textContent=$('vsStatus').textContent=''
  $('vsDetails').open=false;$('vsProgress').hidden=true
  lastWhisper98=null;previousScan=null;$('vsAnalysis').hidden=true;$('vaStats').replaceChildren();$('vaTimes').replaceChildren();$('vaBrief').textContent=$('vaScope').textContent=''
  paintCard(null);$('vmBrief').textContent=$('vmNote').textContent=''
  $('vmEngine').textContent=$('vmEta').textContent=$('vmRate').textContent='—'
  cancel();builder.hidden=true;$('sbRows').replaceChildren();$('sbWho').textContent='';cache.clear();passCache=new WeakMap();owner=null;syncCaptions(true);query.value='';box.open=false;results.replaceChildren();say('')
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
   if(rows.length)cache.set(who,{...item,performance:performanceQuery(),partial:clip})
   else cache.delete(who)
   drawHits();syncCaptions(true);query.value='';say(label)
  }catch(e){
   if(signal.aborted)return
   const errors={package:tr('Speech package missing or changed. Extract the entire ZIP including the speech folder.','Talpaketet saknas eller har ändrats. Packa upp hela ZIP-filen inklusive mappen speech.'),length:tr('Choose 0.25 seconds to 30 minutes of audio.','Välj 0,25 sekunder till 30 minuter ljud.'),busy:tr('Another transcription is running. Please retry.','En transkribering pågår redan. Försök igen.'),engine:tr('Could not run Whisper. Check the x64 Visual C++ runtime and speech folder.','Kunde inte köra Whisper. Kontrollera Visual C++ för x64 och mappen speech.')}
   if(e.message.startsWith('package'))return say(packageMessage(e.message))
   say(errors[e.message]||tr('Unable to transcribe. Check playback and retry.','Kunde inte transkribera. Kontrollera uppspelningen och försök igen.'))
  }finally{await releaseWorker(signal);if(task===job){task=null;render()}}
 }
 $('spRun').onclick=runSpeech
 $('spStop').onclick=()=>{cancel();render();say(tr('Cancelled.','Avbruten.'))}
 $('spClear').onclick=()=>{stopPlay();cache.delete(owner);passCache.delete(owner);drawHits();query.value='';say('');render()}
 query.oninput=render
 window.addEventListener('pagehide',reset)
 scanSettings()
 return {refresh,reset,rowsFor,scanSettings,paintFlags,matchSummary,jumpVoice}
})()
