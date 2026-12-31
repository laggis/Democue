const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/speech.js','utf8')
const [groups,windowFor,allowed]=new Function(code.split('const speechUI=')[0]+';return [voiceIncidents,incidentWindow,reportableHit]')()
const player={Marks:[{Round:1,Offset:0,Tick:100},{Round:1,Offset:2,Tick:740},{Round:2,Offset:4,Tick:900}],Seconds:6}
const hit=(tick,offset,mark=0,p=player)=>({p,row:{tick,offset,finish:offset+0.5,mark,round:p.Marks[mark].Round},found:['insult']})
const a=hit(100,0),b=hit(740,2,1),c=hit(741,2.1,1),d=hit(900,4,2)
const other=hit(110,0.2,0,{...player})
assert.deepEqual(groups([a,other,b,c,d],64),[[a,b],[other],[c],[d]])
assert.deepEqual(groups([a,b],64,false),[[a],[b]])
assert.deepEqual(groups([a,b],32),[[a],[b]])
assert.deepEqual(groups([a,b],128),[[a,b]])
assert.deepEqual(windowFor([a,b],64),[0,2.8])
assert.deepEqual(windowFor([a,b],64,10),[0,4])
assert(Math.abs(windowFor([a,{...b,endRow:{...b.row,finish:3.3}}],64)[1]-3.6)<1e-6)
for(const k of ['dismissed','multiple']){
 const x={...b,row:{...b.row,[k]:true}}
 assert.equal(groups([a,x],64).length,2)
 assert(!allowed(x))
}
for(const k of ['recovery','enhanced','tailCheck'])assert(!allowed({...a,row:{...a.row,[k]:true}}))
assert(!allowed({...a,continuation:'joined'}))
assert(!allowed({...a,found:['unclear']}))
assert(allowed(a))
for(const mid of [{Round:2,Tick:200,Offset:1},{Round:1,Tick:30,Offset:1}]){
 const p={...player,Marks:[player.Marks[0],mid,player.Marks[1]]}
 assert.equal(groups([hit(100,0,0,p),hit(740,2,2,p)],64).length,2)
}
assert.equal(groups(Array.from({length:5},(_,i)=>hit(100+64*i,i)),64)[0].length,5)

const orderQueueTest=new Function(code.split('const speechUI=')[0]+';return orderVoiceQueue')()
const entriesTest=[{index:4,agreed:[{row:{}}]},{index:3,agreed:[{row:{reviewed:true}}]},{index:2,agreed:[{row:{}}]},{index:1,agreed:[]}]
assert.deepEqual(orderQueueTest(entriesTest,true).map(e=>e.index),[2,4,1,3])
assert.deepEqual(orderQueueTest(entriesTest,false).map(e=>e.index),[1,2,3,4])

const reviewedGroups=new Function(code.split('const speechUI=')[0]+';return reviewedVoiceGroups')()
const anna={},ben={}
const line77=(p,opts={})=>({p,row:{reviewed:true,...opts},text:'example',found:['insult']})
const batch77=reviewedGroups([[line77(anna,{review:'edited'}),line77(anna,{reviewed:false}),line77(ben)],
 [line77(anna,{dismissed:true}),line77(anna,{recovery:true}),line77(anna,{multiple:true}),line77(anna,{review:' '})],
 [line77(ben,{caption:'corrected'})]])
assert.equal(batch77.get(anna).length,1)
assert.deepEqual(batch77.get(anna)[0].map(h=>h.quote),['edited'])
assert.equal(batch77.get(ben).length,2)
assert.equal(batch77.get(ben)[1][0].quote,'corrected')

const clips78=new Function(code.split('const speechUI=')[0]+';return reviewedClipRows')()
const ranges78=new Function(require('node:fs').readFileSync(__dirname+'/report.js','utf8').split('const reportUI=')[0]+';return reportRanges')()
const quote78=(tick,offset,finish)=>({row:{tick,offset,finish},quote:'checked'})
const rows78=clips78([[quote78(1984,0,1),quote78(2080,1.5,3)],[quote78(19200,4,5)]],64)
assert.equal(rows78[1].voiceEnd,2176)
assert.equal(rows78[1].text,'checked')
assert.deepEqual(ranges78(rows78,64,0,50000,5),[[1664,2496],[18880,19584]])
assert.deepEqual(ranges78(rows78,64,1800,19400,5),[[1800,2496],[18880,19400]])
assert.equal(ranges78([],64,0,50000,5),null)
