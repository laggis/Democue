const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/speech.js','utf8')
const [layout,map]=new Function(code.split('const speechUI=')[0]+';return [speechLayout,speechMap]')()
const marks=[{Offset:0,Round:1,Tick:100},{Offset:2,Round:4,Tick:6720}]
const test=(a,b)=>({Start:a,End:b,Text:'abc'})
const all=layout(marks,0,6)
assert.equal(all.length,2)
assert.equal(all[0].size,32000)
assert.equal(all[1].src,32000)
assert.equal(all[1].size,64000)
const rows=[...map([test(0,1),test(2.1,2.4)],all[0],64),...map([test(.5,1.5)],all[1],64)]
assert.equal(rows.length,2)
assert.equal(rows[1].offset,2.5)
assert.equal(rows[1].tick,6752)
assert.equal(rows[1].round,4)
assert.equal(map([test(.2,3.8)],all[0],64)[0].finish,2)
const [clip]=layout(marks,3.25,4.5)
assert.equal(clip.size,20000)
assert.equal(map([test(0,2)],clip,64)[0].tick,6800)
assert.equal(map([test(0,2)],clip,64)[0].finish,4.5)
const windowFor=new Function(code.split('const speechUI=')[0]+';return speechWindow')()
const player={Marks:marks,Seconds:6}
assert.deepEqual(windowFor(player,rows[1],64,true),[2,6])
assert.deepEqual(windowFor(player,rows[0],64,true),[0,2])
assert.deepEqual(windowFor(player,rows[1],64,false),[2.25,3.8])
const same={Marks:[marks[0],{...marks[1],Round:1}],Seconds:6}
assert.deepEqual(windowFor(same,rows[1],64,true),[2,6])
same.Marks[1].Tick=100+64*4
assert.deepEqual(windowFor(same,rows[0],64,true),[0,4])
assert.deepEqual(windowFor(same,rows[1],64,true),[0,6])
console.log('Transcript selection and timing checks passed')
const [subtitles,srt]=new Function(code.split('const speechUI=')[0]+';return [cueSubtitles,cueSrt]')()
const phrase={offset:1,finish:4,text:'Original',caption:'Köttbulle!'}
const spans=[{mark:1,index:0,lo:0,hi:2,at:0,speed:1},{mark:1,index:0,lo:2,hi:3,at:2,speed:.5},{mark:1,index:0,lo:3,hi:5,at:4,speed:1}]
const formatted=subtitles([phrase],spans)
assert.deepEqual(formatted.cues,[{start:1,stop:5,text:'Köttbulle!'}])
assert.equal(srt(formatted.cues),'1\r\n00:00:01,000 --> 00:00:05,000\r\nKöttbulle!\r\n')
for(const alt of [{multiple:true},{exclude:true},{caption:'  '}])assert.deepEqual(subtitles([{...phrase,...alt}],spans).cues,[])
for(const changes of [{index:2},{mark:3},{at:2.5}])assert(!subtitles([phrase],[spans[0],{...spans[1],...changes},spans[2]]).cues.length)
assert.equal(subtitles([phrase],spans.slice(1)).omitted,1)
assert.equal(subtitles([phrase],[]).cues.length,0)
const repeated=subtitles([phrase],[...spans,...spans.map(s=>({...s,index:1,at:s.at+6}))])
assert.deepEqual(repeated.cues.map(c=>c.start),[1,7])
console.log('Subtitle timing, slow motion, omissions and SRT passed')
const [rulesFor,findTerms]=new Function(code.split('const speechUI=')[0]+';return [voiceRules,voiceHits]')()
const phrases=rulesFor('köttbulle, good game')
assert.deepEqual(findTerms('HÅLL, käften!',phrases),['insult'])
assert.deepEqual(findTerms('Good... game! Köttbulle?',phrases),['custom'])
assert.deepEqual(findTerms('I will kill you in real life',phrases),['threat'])
assert.deepEqual(findTerms('I will kill you on mid',phrases),[])
assert.deepEqual(findTerms('köttbullesås goodbye game',phrases),[])
assert.deepEqual(findTerms('you’re trash!',phrases),['insult'])
const [context28,samples28]=new Function(code.split('const speechUI=')[0]+';return [quickContext,speechSamples]')()
const h={round:3,tick:640,offset:8,finish:9}
const near={round:3,tick:512,offset:7,finish:8}
const after={round:3,tick:960,offset:9,finish:10}
const distant={round:3,tick:32,offset:6,finish:7}
const other={round:4,tick:975,offset:10,finish:11}
const set28=[distant,near,h,after,other]
assert.deepEqual(context28(set28,h,64,5),[near,h,after])
assert.deepEqual(context28(set28,h,64,3),[near,h])
assert.deepEqual(context28([h,{...after,dismissed:true}],h,64,5),[h])
assert.deepEqual(context28([h,{...after,tick:10}],h,64,5),[h])
assert.equal(samples28(new Float32Array(4000),0,4000),null)
assert.equal(samples28([.9,.0001],1,1)[0],3)
assert.equal(samples28([1,0],1,1),null)
console.log('Quick report context, round boundaries, silence and quiet speech passed')

const selectVoices=new Function(code.split('const speechUI=')[0]+';return voiceScope')()
const roster=[{ID:'1',Side:3},{ID:'2',Side:2},{ID:'3',Side:0},{ID:'4',Side:3}]
for(const [key,expected] of Object.entries({ct:['1','4'],t:['2'],all:['1','2','3','4'],'3':['3'],'':[]})){
 assert.deepEqual(selectVoices(roster,key).map(p=>p.ID),expected)
}

const [teamsFor,missingFor]=new Function(code.split('const speechUI=')[0]+';return [voiceTeams,voiceMissing]')()
const voiceFixture={Players:roster,Replay:{IDs:['1','2','4'],Rounds:[{Num:1,Start:1,Live:2,End:10}],
 Frames:[[2,0,0,0,0,2,100,0,1,0,0,0,3,100,0],[20,0,0,0,0,3,100,0]]}}
const initial=teamsFor(voiceFixture)
assert.equal(initial.starting,true)
assert.equal(initial.sides.get('1'),2)
assert.equal(initial.sides.get('4'),2)
assert.equal(teamsFor({Players:roster}).starting,false)
const idsFor=(key,skip)=>selectVoices(roster,key,initial.sides,'1',new Set(['1','2','3']),skip).map(p=>p.ID)
assert.deepEqual(idsFor('mine',true),['4'])
assert.deepEqual(idsFor('other',false),['2'])
assert.deepEqual(idsFor('custom',true),['2','3'])
const parts43={Marks:[{Round:1},{Round:2},{Round:2},{Round:3}]}
assert.deepEqual(missingFor(parts43,null,r=>r===2),[1,2])
assert.deepEqual(missingFor(parts43,{covered:new Set([1,2])},r=>r>=2),[3])
assert.deepEqual(missingFor(parts43,{partial:true},()=>true),[])

const [candidates51,clock51]=new Function(code.split('const speechUI=')[0]+';return [voiceCandidates,reviewTiming]')()
const wide51=rulesFor('',true)
for(const text of ['fuck you sister','Fuck your sister!','f*** your sister','fuk ur sister','fuck yo mother','knulla din syster']){
 assert.deepEqual(findTerms(text,wide51),['insult'],text)
}
for(const text of ['your sister','ask your sister','you are my sister','fucking nice shot','fuk ur sisterhood']){
 assert.deepEqual(findTerms(text,wide51),[],text)
}
assert.deepEqual(findTerms('fuck your sister',rulesFor('')),[])
const one51={mark:1,round:3,offset:1,finish:2,text:'fuck'}
const two51={mark:1,round:3,offset:2.1,finish:3,text:'your sister'}
const pair51=(changes={})=>candidates51([one51,{...two51,...changes}],wide51,true)[0]
assert.equal(pair51().continuation,'your sister')
for(const x of [{mark:2},{round:4},{offset:4},{dismissed:true},{caption:'nice shot'}])assert.deepEqual(pair51(x).found,[])
assert.equal(one51.text,'fuck')
const duration=new Function(code.split('const speechUI=')[0]+';return reviewDuration')()
assert.equal(duration(null),null)
assert.equal(duration(681.5),690)
assert.equal(duration(62),60)
assert.equal(duration(1),5)
const request=n=>({p:{Seconds:n,Marks:Array.from({length:n},(_,Offset)=>({Offset}))},missing:Array.from({length:n},(_,i)=>i)})
const clock=clock51([request(27),request(12),request(17),request(22),request(12)])
const plan=clock.plans[0]
assert.equal(clock.estimate(0).total,90)
let now=0
function finish(i,ms){
 clock.begin(i,now,plan)
 now+=ms
 clock.complete(plan,i,now,ms>0)
}
for(const [i,ms] of [24000,1000,1000,14000,1000,1000].entries()){
 assert.equal(clock.estimate(now).seconds,null)
 finish(i,ms)
}
const left=clock.estimate(now)
assert.equal(left.remaining,84)
assert.ok(Math.abs(left.seconds-84)<=1)
finish(6,0)
assert.ok(clock.estimate(now).seconds<82)
clock.close(plan)
assert.equal(clock.estimate(now).skipped,20)
assert.equal(clock.estimate(now).remaining,63)
for(const other of clock.plans.slice(1))clock.close(other)
assert.deepEqual(clock.estimate(now),{total:90,finished:7,skipped:83,remaining:0,seconds:null})
const long=request(7)
long.p.Seconds=46
const timed=clock51([long])
for(let i=0;i<6;i++){
 timed.begin(i,i*1000,timed.plans[0])
 timed.complete(timed.plans[0],i,(i+1)*1000,true)
}
timed.begin(6,6000,timed.plans[0])
const last=timed.estimate(6000).seconds
assert.ok(last>1)
assert.equal(timed.estimate(7000).seconds,last-1)
assert.equal(timed.estimate(99999).seconds,null)
const notes52=new Function(code.split('const speechUI=')[0]+';return voiceNotes')()
for(const [line,category] of [
 ['Ta qifsha motrën!','sexual'],['TA QIFSHA GRUAN','sexual'],['иди на хуй','insult'],
 ['Ty debilu','insult'],['Ananı sikeyim','sexual'],['Du Vollidiot','insult'],
 ['Ești un idiot','insult'],['fuck you','insult'],['din hora','insult']
])assert.ok(findTerms(line,rulesFor('')).includes(category),line)
for(const line of ['ta cifesha bre motram','ta cifsha gruje','idi nahuy','anani sikeyim','esti un idiot','jebalem ci matke']){
 assert.ok(findTerms(line,wide51).length,line)
 assert.equal(findTerms(line,rulesFor('')).length,0,line)
}
assert.equal(notes52('Flash mid, ta qifsha motren',wide51)[0].lang,'Shqip')
for(const line of ['ta qifsha','motren','flash mid please','smoke short','rush B','one car','иди на б','Spela lugnt','Kurwa','take the bomb','du vollidioten']){
 assert.deepEqual(findTerms(line,wide51),[],line)
}
const alb=(mark)=>candidates51([{...one51,text:'ta qifsha'},{...two51,mark,text:'motrën'}],wide51,true)[0]
assert.deepEqual(alb(1).found,['sexual'])
assert.deepEqual(alb(2).found,[])
console.log('Eight-language phrase checks passed')
async function checkModes53(){
 const scan=new Function(code.split('const speechUI=')[0]+';return scanLanguages')()
 const base={languages:['auto','sq','sq'],model:'base',rules:wide51}
 const run=async(mode,first,next)=>{
  const calls=[]
  const rows=await scan({...base,mode},3,async(lang,retry)=>{
   calls.push([lang,retry])
   return (lang==='auto'?first:next).map((text,i)=>({text,round:1,mark:3,offset:i,finish:i+1}))
  })
  return {calls,rows}
 }
 const one=['ta qifsha motrën']
 assert.equal((await run('fast',[],one)).calls.length,1)
 assert.equal((await run('balanced',['flash smoke on mid'],one)).calls.length,1)
 const retry=await run('balanced',[],one)
 assert.deepEqual(retry.calls,[['auto',false],['sq',false]])
 assert.equal(retry.rows[0].scanLang,'sq')
 const deep=await run('deep',one,one)
 assert.equal(deep.calls.length,2)
 assert.equal(deep.rows.length,1)
 assert.equal(deep.rows[0].scanAgreement,2)
 assert.equal((await run('deep',['safe'],[...one,...one])).rows.length,2)
 assert.deepEqual(findTerms('ta cif sha motren',wide51),['sexual'])
 assert.deepEqual(findTerms('ta cif sha motren',rulesFor('')),[])
 assert.deepEqual(findTerms('ta cif sha flash mid',wide51),[])
 await assert.rejects(scan({...base,mode:'deep'},1,async()=>{throw Error('abort')}),/abort/)
}
checkModes53().catch(e=>{console.error(e);process.exitCode=1})
async function check54(){
 const [scan,tail]=new Function(code.split('const speechUI=')[0]+';return [scanLanguages,scanTail]')()
 for(const text of ['[S]','[M]','[BLANK_AUDIO]','(upbeat music)','[Music]','[Silence]']){
  assert.equal(map([{Start:0,End:1,Text:text}],all[0],64).length,0)
 }
 assert.equal(map([{Start:0,End:1,Text:'Play music on B'}],all[0],64).length,1)
 const part=tail(all[1])
 assert.equal(part.src+part.size,all[1].src+all[1].size)
 assert.equal(part.m,all[1].m)
 assert.equal(map([test(0,8)],part,64)[0].tick,part.m.Tick+Math.round((part.src/16000-part.m.Offset)*64))
 for(const t of ['ta qivsha motren','ta qiv shak gruj','ta qifša be môtram','ta cifsiabe motram'])assert.deepEqual(findTerms(t,wide51),['sexual'])
 for(const t of ['gruj','ta qiv shak','ta qiv shak smoke','ta qifsha mid','ta qifsha grujungle'])assert.deepEqual(findTerms(t,wide51),[])
 let calls=0
 const cfg={mode:'deep',languages:['auto','sq','en'],model:'base',rules:wide51}
 const run=await scan(cfg,2,async(lang,retry,shortened)=>{
  calls++
  return [{text:shortened?'you suck':lang==='sq'?'hey hey hey hey':'nice',mark:1,round:2,offset:shortened?.7:0,finish:2}]
 })
 assert.equal(calls,4)
 assert.equal(run.length,1)
 assert.equal(run[0].alternatives.length,2)
 assert.equal(run[0].exclude,true)
 assert.equal(run[0].tailCheck,true)
 assert.equal(run[0].scanLang,'sq')
 assert.equal(run[0].alternatives[0].text,'nice')
}
check54().catch(e=>{console.error(e);process.exitCode=1})
{
 const strength=new Function(code.split('const speechUI=')[0]+';return voiceStrength')()
 const broad=rulesFor('',true),strict=rulesFor('')
 for(const text of ["T'a qivxha ben motrën, pil t'a qivxha, t'a shkar laivxha motrën, kar.",'Male, male, male, marte a qiv shak gruja.']){
  assert.deepEqual(findTerms(text,broad),['sexual'])
  assert.deepEqual(findTerms(text,strict),[])
  assert.equal(strength(text,broad,strict,''),'phonetic')
 }
 for(const text of ['you fucking moron','din jävla sopa','ti je budalla','ты конченый идиот','ty kretynie','sen salaksın','du arschloch','ești un imbecil']){
  assert.deepEqual(findTerms(text,broad),['insult'],text)
 }
 for(const text of ['motër','motren','gruaja','sister','my sister','a qiv shak mid','qivxha','du arsch','my mother','ta qivxha grujungle','you absolute player','du archlok']){
  assert.deepEqual(findTerms(text,broad),[],text)
 }
 for(const [text,level] of [['du arsch loch','split'],['du arschluch','fuzzy'],['du arschlloch','fuzzy'],['du arschlch','fuzzy'],['du vollidiot','high'],['du arschloch','medium']]){
  assert.equal(strength(text,broad,strict,''),level,text)
  assert.deepEqual(findTerms(text,broad),['insult'])
 }
 assert.deepEqual(findTerms('friendly',rulesFor('frienxly',true)),[])
 assert.equal(strength('friendly',rulesFor('friendly',true),rulesFor('friendly'),''),'custom')
 const pair=mark=>candidates51([{...one51,text:'a qiv'},{...two51,mark,text:'shak gruja'}],broad,true)[0]
 assert.deepEqual(pair(1).found,['sexual'])
 assert.deepEqual(pair(2).found,[])
 assert.equal(strength('a qiv shak gruja',broad,strict,pair(1).continuation),'joined')
}
{
 const strict=rulesFor(''),balanced=rulesFor('',true),aggressive=rulesFor('',true,true)
 const hits=(text,rules)=>candidates51([{...one51,text}],rules,rules.wide)[0].found
 for(const [direct,variant,exclamation] of [
  ['you dumb fuck','you bloody wanker','Fuck, I missed!'],
  ['ditt jävla svin','du e en idiot','Fan, jag missade!'],
  ['ta qifsha familjen','ta qivsha ropt','qivxha'],
  ['ты мудак','ty debil','Блять!'],
  ['ty pajacu','ty frajerze','Kurwa'],
  ['sen bir salaksın','siktir ol git','amk'],
  ['du dummkopf','du depp','Scheiße!'],
  ['ești un cretin','bă prostule','căcat']
 ]){
  assert.ok(hits(direct,strict).includes('insult'),direct)
  assert.deepEqual(hits(variant,strict),[],variant)
  assert.ok(hits(variant,balanced).includes('insult'),variant)
  assert.deepEqual(hits(exclamation,balanced),[],exclamation)
  assert.deepEqual(hits(exclamation,aggressive),['profanity'],exclamation)
  assert.deepEqual(hits(direct,aggressive),['insult'],direct)
  assert.deepEqual(hits(exclamation,strict),[],exclamation)
 }
 for(const text of ['shift','fanatic','spela kort','flash mid','motër','sister','gruja','smoke window'])assert.deepEqual(hits(text,aggressive),[],text)
 assert.deepEqual(hits('fuck you',aggressive),['insult'])
 assert.deepEqual(hits('fuck',rulesFor('fuck',true,true)),['custom','profanity'])
 const pair=mark=>candidates51([{...one51,text:'fuck'},{...two51,mark,text:'you'}],aggressive,true)[0]
 assert.deepEqual(pair(1).found,['insult'])
 assert.deepEqual(pair(2).found,['profanity'])
 assert.deepEqual(hits("T'a qivxha ben motrën",balanced),['sexual'])
 assert.deepEqual(hits('a qiv shak gruja',balanced),['sexual'])
 console.log('Sensitivity and profanity checks passed for all eight languages')
}
{
 const [spans,prof]=new Function(code.split('const speechUI=')[0]+';return [voiceHighlight,voiceProfanity]')()
 const r=rulesFor('',true,true)
 const lines=["T'a qivxha ben motrën, pil t'a qivxha, t'a shkar laivxha motrën, kar.",'Male, male, male, marte a qiv shak gruja.','Kar, kar, karbi.','Jave smoka jala, aide no.','Kar.']
 const run=()=>candidates51(lines.map((text,mark)=>({...one51,text,mark,scanLang:'sq'})),r,true).map(x=>x.found)
 assert.deepEqual(run(),[['sexual'],['sexual'],[],[],[]])
 r.includeUncertain=true
 assert.deepEqual(run(),[['sexual'],['sexual'],['profanity'],['profanity'],['profanity']])
 for(const t of ['kar','kar kar karbi','one kar long','short kar','banana kar','kar B','one car','top banana','long','short'])assert.deepEqual(prof(t,'sq',false),[])
 assert.equal(prof('kar kar','sq',true)[0].reason,'callout')
 assert.equal(prof('jala','sq',true)[0].lang,'Svenska')
 assert.equal(prof('jala','sq',true)[0].reason,'foreign')
 assert.equal(prof('jala','sv',false)[0].lang,'Svenska')
 assert.equal(prof('fuck, car','sq',false)[0].lang,'English')
 assert.deepEqual(findTerms('kar',rulesFor('kar',true,true)),['custom'])
 for(const [text,expected] of [[lines[0],"T'a qivxha ben motrën"],[lines[1],'a qiv shak gruja'],['A du arsch loch!','du arsch loch'],['<b>DU Arschluch!</b>','DU Arschluch'],['Flash, fuck you!','fuck you'],['Hej, håll käften!','håll käften']]){
  const details=[]
  findTerms(text,r,details)
  const parts=spans(text,details)
  assert.equal(parts.map(p=>p[0]).join(''),text)
  assert.equal(parts.filter(p=>p[1]).map(p=>p[0]).join(' '),expected)
 }
 const detail=[]
 findTerms('fuck you',r,detail)
 assert.deepEqual(spans('you',detail,1),[['you',true]])
 console.log('Context, pack provenance and original transcript highlighting passed')
}
async function checkMaximum(){
 const [scan,enhance,sections,diff]=new Function(code.split('const speechUI=')[0]+';return [scanLanguages,speechEnhanced,speechSections,speechDisagreement]')()
 const part={src:3200,size:64000,i:4,m:{Round:2,Offset:.2,Tick:100}}
 const raw=new Float32Array(70000)
 for(let i=0;i<raw.length;i++)raw[i]=i>28000&&i<36000?0:Math.sin(i*.22)*.04
 const saved=raw.slice(),cuts=sections(raw,part)
 assert.equal(cuts.length,2)
 assert.equal(cuts[0].src+cuts[0].size,cuts[1].src)
 assert.equal(cuts[1].src+cuts[1].size,67200)
 const pcm=enhance(raw,part)
 assert.deepEqual(raw,saved)
 assert.ok(pcm.subarray(0,2560).every(x=>x===0))
 assert.ok(pcm.subarray(2560,5000).some(x=>x>2000))
 assert.equal(enhance(new Float32Array(70000),part),null)
 const padded={...part,pad:2560}
 const timed=map([test(.66,5)],padded,64)[0]
 assert.equal(timed.tick,132);assert.equal(timed.finish,4.2)
 assert.equal(map([test(0,.1)],padded,64).length,0)
 assert.equal(diff('a b c d','A B c D!'),false)
 const cfg={mode:'maximum',languages:['sq'],model:'small',rules:wide51}
 const row=text=>[{text,offset:.2,finish:2,mark:4,round:2}]
 const calls=[]
 const rows=await scan(cfg,4,async(l,r,t,e)=>{
  calls.push([l,!!e]);return row(e?'ta qifsha motrën':'can you smoke')
 })
 assert.deepEqual(calls,[['sq',false],['auto',false],['sq',true]])
 assert.ok(rows[0].enhanced&&rows[0].exclude)
 assert.equal(rows[0].alternatives[0].text,'can you smoke')
 assert.equal(rows[0].comparison.before,'can you smoke')
 const other=await scan(cfg,4,async(l,r,t,e)=>row(e?'purple push banana':'blue rush the site'))
 assert.equal(other[0].comparison.after,'purple push banana')
 assert.deepEqual(findTerms(other[0].text,wide51),[])
 let n=0
 await scan(cfg,4,async()=>{n++;return row('ta qifsha motrën')})
 assert.equal(n,1)
 await assert.rejects(scan(cfg,4,async()=>{throw Error('abort')}),/abort/)
 console.log('Maximum Accuracy passes, comparison and padding tests passed')
}
checkMaximum().catch(e=>{console.error(e);process.exitCode=1})
{
 const [range,repeats]=new Function(code.split('const speechUI=')[0]+';return [translationRange,translationRepeats]')()
 const player={Marks:[{Offset:0},{Offset:3.5}],Seconds:6}
 const row={mark:1,offset:4,finish:5}
 assert.deepEqual(range(player,row,{}),[3.5,6])
 assert.deepEqual(range(player,{mark:0},{}),[0,3.5])
 assert.deepEqual(range(player,row,{partial:true,rows:[{mark:0,offset:1,finish:2},row]}),[4,5])
 assert.equal(range(player,{mark:2},{}),null)
 assert.equal(range(player,{...row,multiple:true},{}),null)
 assert.equal(repeats("I don't want to do this, I don't want to do this."),true)
 assert.equal(repeats("Good morning, I live in Sweden."),false)
 assert.equal(repeats("Go go go!"),true)
 console.log('Translation boundaries and repetition warning passed')
}
{
 const [meaning,issue]=new Function(code.split('const speechUI=')[0]+';return [phraseMeanings,translationIssue]')()
 assert.deepEqual(meaning("T'a qivxha ben motrën, pil t'a qivxha, t'a shkar laivxha motrën, kar.",wide51),['sister'])
 assert.deepEqual(meaning('Male, male, male, marte a qiv shak gruja.',wide51),['wife'])
 for(const t of ['Kar kar','Jave smoka jala','motren','ta qifsha mid','my sister','gruja'])assert.deepEqual(meaning(t,wide51),[])
 assert.equal(issue("I don't give a shit. I don't give a shit.",['sister']),'repeat')
 assert.equal(issue('I do not care.', ['wife']),'conflict')
 assert.equal(issue('Your sister', ['sister']),'')
 assert.equal(issue('Good morning', []),'')
 console.log('Translation repetition and conflicting phrase checks passed')
}

{
 const broad=rulesFor('',true),strict=rulesFor(''),aggressive=rulesFor('',true,true)
 const samples=[
  ["T'a qivxha ben modrën, pil t'a qivxha, t'a shkar laivxha modrën, kar.",'ta qifsha motren'],
  ['Malem, malem, malem hrta qiv shak gruja','ta qifsha gruan']
 ]
 for(const [text,term] of samples){
  assert.deepEqual(findTerms(text,broad),['sexual'])
  assert.deepEqual(findTerms(text,strict),[])
  const note=notes52(text,broad)[0]
  assert.equal(note.term,term)
  assert.equal(note.kind,'phonetic')
  assert.deepEqual(candidates51([{...one51,text,scanLang:'sq'}],aggressive,true)[0].found,['sexual'])
 }
 assert.equal(notes52('ta qivxha ben motrrën',broad)[0].kind,'fuzzy')
 for(const text of ['Kar','car','kar kar karbi','one kar B apps','kar mirage','gruja','modrën','qiv shak','qiv shak car','ta qivxha ben mid','ta qivxha grujungle','qiv motren','kar modren']){
  assert.deepEqual(findTerms(text,broad),[],text)
 }
 const check=(text,second,props={})=>candidates51([{...one51,text,second,scanLang:'sq',...props}],broad,true)[0]
 const second='Ta qivsha me motrën'
 assert.equal(check('ta qivxha ...',second).alternate,second)
 for(const props of [{checkError:true},{caption:'qiv'},{multiple:true}])assert.equal(check('ta qivxha',second,props).alternate,'')
 assert.deepEqual(check('car',second).found,[])
 assert.deepEqual(check('qiv shak','gruja').found,[])
 assert.equal(check(samples[0][0],second).alternate,'')
 for(const text of ['kar','one kar B apps','kar mirage'])assert.deepEqual(candidates51([{...one51,text,scanLang:'sq'}],aggressive,true)[0].found,[])
 assert.deepEqual(candidates51([{...one51,text:'ti je kar',scanLang:'sq'}],aggressive,true)[0].found,['profanity'])
}

{
 const [hints,fold,bank,prof,highlight]=new Function(code.split('const speechUI=')[0]+';return [phraseHints,voiceFold,reviewPhrases,voiceProfanity,voiceHighlight]')()
 const wide=rulesFor('',true),strict=rulesFor('')
 const examples=[
  ['English','you fookin idiot','you absolute tosser'],
  ['Svenska','din jevla idiot','din jävla nöt'],
  ['Shqip','ti je bu dalla','o gomar'],
  ['Русский','idi na хуй','ты балбес'],
  ['Polski','ty glupi huju','ty baranie'],
  ['Türkçe','sikdir git','seni hödük'],
  ['Deutsch','halt deine frese','du Vollpfosten'],
  ['Română','eshti un prost','bă fraiere']
 ]
 for(const [lang,variant,slang] of examples){
  for(const sample of [variant,slang]){
   const text='One kar B apps, '+sample+'!'
   const details=[]
   assert.ok(findTerms(text,wide,details).includes('insult'),text)
   assert.ok(details.some(d=>d.lang===lang&&d.meaning),text)
   assert.equal(highlight(text,details).filter(x=>x[1]).map(x=>x[0]).join(' '),sample)
  }
  assert.deepEqual(findTerms(variant,strict),[],variant)
 }
 for(const [lang,term,meaning,variants] of bank){
  for(const sample of [term,...variants.split('|')]){
   const matches=hints(fold(sample).split(' '))
   assert.ok(matches.some(m=>m.lang===lang&&m.meaning===meaning&&m.start===0&&m.end===fold(sample).split(' ').length),sample)
  }
 }
 const mixed='one kar B apps, ty glupi huju, din jevla idiot'
 const details=[]
 assert.deepEqual(findTerms(mixed,wide,details),['insult'])
 assert.deepEqual([...new Set(details.map(d=>d.lang))].sort(),['Polski','Svenska'])
 for(const text of ['one kar and one bench','molly kar 50 hp','AWP kar dead','one kar B apps','big fan of this map','min bok','du spelar bra','one car mid','smoke market window']){
  assert.deepEqual(prof(text,'sq',false),[],text)
  assert.deepEqual(findTerms(text,wide),[],text)
 }
 assert.deepEqual(prof('kar apps, kurwa','sq',false).map(d=>d.term),['kurwa'])
 assert.equal(prof('molly kar 50 hp','sq',true)[0].reason,'callout')
 assert.equal(prof('ti je kar','sq',false)[0].term,'kar')
 assert.deepEqual(findTerms('eshti un prosto',wide),[])
 console.log('Multilingual phrase, mixed script, slang and callout regressions passed')
}

{
 const broad=rulesFor('',true),strict=rulesFor(''),aggressive=rulesFor('',true,true)
 const [meaning,highlight]=new Function(code.split('const speechUI=')[0]+';return [phraseMeanings,voiceHighlight]')()
 const unclear='Ta shkarlajp shab motrëm'
 const interrupted='Malë, malë, malë mar ta qiv që shak gruja'
 for(const sample of [unclear,unclear+', kar','Ta shkar lajp shab motrëm, car']){
  assert.deepEqual(findTerms(sample,broad),['unclear'],sample)
  assert.deepEqual(findTerms(sample,strict),[])
  assert.deepEqual(meaning(sample,broad),[])
  assert.deepEqual(candidates51([{...one51,text:sample,scanLang:'sq'}],aggressive,true)[0].found,['unclear'])
 }
 const details=[]
 assert.deepEqual(findTerms(interrupted,broad,details),['sexual'])
 assert.deepEqual(findTerms(interrupted,strict),[])
 assert.equal(details[0].kind,'pause')
 assert.deepEqual(highlight(interrupted,details).filter(x=>x[1]).map(x=>x[0]),['ta','qiv','shak','gruja'])
 for(const text of ['Kar','Ta shkarlajp shab','shkarlajp shab motrëm','Ta shkarlajp shab car','Ta qiv mid shak gruja','ta qiv që që shak gruja','qiv që shak gruja','ta qiv që shak mid','ta qiv që shak grujungle','ta qiv që shak ben gruja','du nicht vollidiot','du mid vollidiot']){
  assert.deepEqual(findTerms(text,broad),[],text)
 }
 for(const text of ['du äh vollidiot','du voll id iot','you um stupid prick','ty uh idioto','sen eh aptalsın','ты эм дебил','ditt uh jävla svin','ești um un cretin']){
  assert.ok(findTerms(text,broad).includes('insult'),text)
  assert.deepEqual(findTerms(text,strict),[],text)
 }
 const fragments=(parts,change={})=>candidates51(parts.map((text,i)=>({...one51,offset:i*.6,finish:i*.6+.5,text,...(i===1?change:{})})),broad,true)
 const parts=['Ta qiv','që shak','gruja']
 assert.deepEqual(fragments(parts).map(x=>x.found),[['sexual'],[],[]])
 assert.equal(fragments(parts)[0].continuation,'që shak gruja')
 for(const change of [{mark:2},{round:4},{offset:1.9},{dismissed:true},{multiple:true},{caption:''}])assert.deepEqual(fragments(parts,change)[0].found,[])
 assert.deepEqual(fragments(['Ta','qiv shak','gruja']).map(x=>x.found),[[],['sexual'],[]])
 assert.deepEqual(fragments(['ta','qiv','që shak','gruja'])[0].found,[])
 assert.deepEqual(findTerms('alpha uh bravo',rulesFor('alpha bravo',true)),[])
 console.log('Adaptive phrase matching and Small/Medium boundaries passed')
}

{
 const [profile,plan,score,review]=new Function(code.split('const speechUI=')[0]+';return [languageProfile,recoveryPlan,recoveryScore,reviewCandidates]')()
 const support={sq:1,en:1,sv:1}
 const records=codes=>codes.map((code,mark)=>({mark,code,score:1}))
 for(const codes of [['sq'],['en','sv'],['en','sv','sv','en'],['en','sv','sv','sq','de'],['','','']]){
  assert.equal(profile(records(codes)).primary,null)
  assert.deepEqual(plan(records(codes),support),[])
 }
 assert.deepEqual(plan(records(['ja','ja','sq']),support),[])
 const first=records(['en','sq','sq','sq','de'])
 first[4].score=5
 assert.deepEqual(plan(first,support),[{record:first[4],language:'sq'}])
 const second=records(['en','en','en','en','de','sv'])
 assert.deepEqual(plan(second,support).map(x=>x.language),['en','en'])
 assert.equal(profile(first).primary,'sq')
 const wide=rulesFor('',true)
 const rank=text=>score([{...one51,text}],3,wide)
 for(const line of ['one car','kar kar karbi','ta qiv shak gruja','fuck you'])assert.equal(rank(line),0,line)
 assert.ok(rank('qiv')>rank('short story'))
 const item={rows:[{...one51,text:'unknown'}],recovered:[{...one51,scanLang:'sq',recovery:true,text:'ta qiv shak gruja'}]}
 assert.equal(review(item,wide).filter(x=>x.found.length).length,1)
 assert.equal(review(item,rulesFor('')).filter(x=>x.found.length).length,0)
 item.rows[0].caption='fuck you'
 assert.equal(review(item,wide).filter(x=>x.found.length).length,1)
 assert.equal(item.rows[0].text,'unknown')
 console.log('Per-player language vote, budget, sensitivity and duplicate checks passed')
}
{
 const [profile,plan,hints,rules]=new Function(code.split('const speechUI=')[0]+';return [languageProfile,recoveryPlan,phraseLanguages,voiceRules]')()
 const wide=rules('',true),supported={en:1,sq:1,de:1}
 const clue=hints('malem hrta qiv shak gruja',wide)
 assert.deepEqual(clue,['sq'])
 for(const text of ['kar','car','kar kar karbi','qiv'])assert.deepEqual(hints(text,wide),[])
 const rows=['en','en','en','sq','sq'].map((code,mark)=>({code,mark,round:5,seconds:mark<3?1:4,score:1}))
 assert.equal(profile(rows).primary,'sq')
 const clips=Array.from({length:123},(_,mark)=>({code:'en',mark,score:1,round:mark<5?5:6}))
 Object.assign(clips[4],{score:0,hints:clue})
 assert.deepEqual(plan(clips,supported).map(x=>x.record.mark),[3,2,1,0])
 assert.equal(plan(clips,supported)[0].language,'sq')
 assert.equal(plan(clips,supported,'de').length,25)
 assert.equal(plan(clips,supported,'en').length,0)
 clips.forEach((r,i)=>{if(i>5)r.code='de'})
 const out=plan(clips,supported,'sq')
 assert.equal(new Set(out.map(x=>x.record.mark)).size,25)
 assert.ok(out.every(x=>x.language==='sq'))
}
{
 const [compare,candidates,rulesFor]=new Function(code.split('const speechUI=')[0]+';return [modelComparison,voiceCandidates,voiceRules]')()
 const rules=rulesFor('',true)
 const row=(text,offset=0)=>({text,offset,finish:offset+2,round:2,mark:3,scanLang:'sq'})
 const check=(a,b)=>compare(candidates([row(a)],rules,true)[0],b,rules,'all').state
 assert.equal(check('ta qiv shak gruja',[row('ta qifsha gruan')]),'agree')
 assert.equal(check('ta qiv shak gruja',[row('ta qifsha motren')]),'conflict')
 assert.equal(check('fuck you',[row('hello there')]),'conflict')
 assert.equal(check('fuck you',[]),'empty')
 assert.equal(check('fuck you',[row('fuck you',3)]),'empty')
 assert.equal(check('fuck you',[{...row('fuck you'),mark:9}]),'empty')
 assert.equal(check('fuck you',[row('FUCK you!')]),'agree')
}

// Verification of sparse segments uses the same bounds and ordering as a full pass.
const many80=Array.from({length:2000},(_,i)=>({Offset:i/2,Tick:100+32*i,Round:1}))
for(const ids of [new Set([1999,0,9,800]),new Set(),new Set(many80.map((_,i)=>i).filter(i=>i%2))]){
 assert.deepEqual(layout(many80,.1,999.9,ids),layout(many80,.1,999.9).filter(part=>ids.has(part.i)))
}
