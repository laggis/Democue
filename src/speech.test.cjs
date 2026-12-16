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
