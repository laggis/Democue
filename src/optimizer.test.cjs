const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/speech.js','utf8')
const [trials,median,improves,low,look]=new Function(code.split('const speechUI=')[0]+';return [optimizerTrials,optimizerMedian,improvesVoice,lowMemoryMode,voiceLookahead]')()
for(let n=1;n<80;n++)for(const gpu of [true,false])for(const manual of [0,n]){
 const list=trials(n,manual,gpu)
 assert.equal(new Set(list.map(t=>JSON.stringify(t))).size,list.length)
 for(const t of list){
  assert.ok(t.threads>0&&t.threads<=n)
  if(manual)assert.equal(t.threads,manual)
  if(!gpu)assert.equal(t.engine,'cpu')
 }
}
assert.deepEqual(trials(12,0,true,{engine:'cpu',threads:8})[0],{engine:'cpu',threads:8})
const control=median([500,100,95].map(ms=>({ms,text:'one short'})))
assert.equal(control.ms,100)
assert.ok(improves(control,{ms:95,text:control.text}))
assert.ok(!improves(control,{ms:96,text:control.text}))
assert.ok(!improves(control,{ms:30,text:'different'}))
assert.ok(!improves(control,null))
assert.equal(median([control,control,{ms:50,text:'different'}]),null)
assert.ok(low('auto',8192)&&!low('auto',8193)&&!low('auto',0)&&low('low',32768)&&!low('standard',4096))
async function test(){
 const requests=[1,2,3,4].map(id=>({p:{Seconds:8,id},missing:id===2?[]:[0]}))
 const job=new AbortController(),calls=[]
 const load=async(p,s)=>{calls.push(s);return p.id}
 const next=look(requests,job.signal,load,false)
 next.start(0);next.start(0)
 assert.equal(calls.length,1)
 assert.equal(await next.take(1),null)
 assert.equal(await next.take(2),3)
 next.start(2);job.abort()
 assert.ok(calls[1].aborted)
 next.close()
 const other=new AbortController()
 const disabled=look(requests,other.signal,load,true)
 disabled.start(0);assert.equal(calls.length,2)
 const failed=look(requests,other.signal,async()=>{throw Error('audio')},false)
 failed.start(0);assert.equal(await failed.take(2),null)
}
test().catch(e=>{console.error(e);process.exitCode=1})
const measured=new Function(code.split('const speechUI=')[0]+';return measuredTrial')()
const earlier={engine:'auto',threads:2,text:control.text,ms:50}
const fresh=measured(earlier,[250,245,251].map(ms=>({ms,text:control.text})))
assert.equal(fresh.ms,250)
assert.ok(!improves(control,fresh))
assert.equal(measured(earlier,[]),null)
