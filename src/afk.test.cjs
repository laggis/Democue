const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/afk.js','utf8')
const [find,evidence]=new Function(code+';return [afkPeriods,afkEvidence]')()
function fixture(change=()=>{},events=[],rate=64){
 const r={IDs:['a','b','c','d'],Rate:rate,Frames:[],Activity:events}
 const stages=[{Num:1,Start:1,Live:rate*20,End:rate*55}]
 for(let k=0;k<=55*rate;k+=8){
  const t=k/rate-20,x=Math.min(Math.max(0,t)*160,900)
  const f=[k,0,100,100,0,2,100,0,1,100+x,200,0,2,100,0,2,100+x,300,0,2,100,0,3,2000,300,0,3,100,0]
  if(change(f,t)!==false)r.Frames.push(f)
 }
 return find(r,stages).periods
}
const [h]=fixture()
assert.equal(h.seconds,35);assert.equal(h.tick,1280);assert.ok(h.still)
assert.equal(evidence(h).voiceEnd,h.end)
assert.equal(fixture(()=>{},[],128)[0].seconds,35)
for(const kind of ['shot','aim','disconnect'])assert.deepEqual(fixture(()=>{},[{ID:'a',Kind:kind,Tick:1500}]),[])
assert.deepEqual(fixture((f,t)=>{if(t>=1)f[2]+=200}),[])
assert.deepEqual(fixture((f,t)=>{if(t>=2)f[7]=85}),[])
assert.deepEqual(fixture((f,t)=>{if(t>=2)f[6]=75}),[])
assert.deepEqual(fixture((f,t)=>{if(t>=5)f.splice(1,7)}),[])
assert.deepEqual(fixture((f,t)=>t<2||t>5),[])
assert.deepEqual(fixture((f,t)=>{if(t>=8)f.splice(8,14)}),[])
assert.deepEqual(fixture(f=>{f[9]=f[16]=100}),[])
assert.deepEqual(fixture((f,t)=>{if(t>=1)f[2]+=900;if(t>=20)f[2]-=900}),[])
assert.equal(fixture((f,t)=>{f[7]=t<2?359:1})[0].turn,2)
assert.equal(fixture((f,t)=>{if(t>=0&&t<12)f[2]+=Math.round(40*Math.sin(t*Math.PI/4)**2)})[0].returns,3)
assert.equal(fixture((f,t)=>{if(t>=15)f[2]+=200})[0].still,false)
assert.deepEqual(fixture(()=>{},[{ID:'a',Kind:'disconnect',Tick:2700}]),[])
assert.deepEqual(find({Rate:64,Frames:[[1]],IDs:[]},[{before:true,Live:1,End:3000}]).periods,[])
for(const k of ['Hits','Actions','Events']){
 const sample={Rate:64,IDs:['a','b','c','d'],Frames:[],[k]:[{Tick:320,ID:'a',ActorID:'a',Kind:'kill'}]}
 for(let t=64;t<=2048;t+=8)sample.Frames.push([t,0,100,100,0,2,100,0,1,100+t,200,0,2,100,0,2,100+t,300,0,2,100,0,3,2000,300,0,3,100,0])
 const stages=[{Num:1,Start:1,Live:64,End:2050}]
 assert.deepEqual(find(sample,stages).periods,[])
 sample[k]=[]
 assert.equal(find(sample,stages).periods.length,1)
}
