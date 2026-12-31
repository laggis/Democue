const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/speech.js','utf8')
const [gpu,speed,eta,timing]=new Function(code.split('const speechUI=')[0]+';return [gpuReading,monitorSpeed,mediumEstimate,reviewTiming]')()
const card={Name:'NVIDIA GeForce RTX 3050',Load:0,Used:512,Total:8192}
assert.equal(gpu([card],card.Name),card)
assert.equal(gpu([card,card],card.Name),null)
assert.equal(gpu([card],'another'),null)
assert.equal(gpu([{Name:'',Load:7}],'AMD').Load,7)
assert.equal(speed(16000*12,2000),6)
assert.equal(speed(0,2000),null)
assert.equal(eta([30,2],10),null)
assert.equal(eta([30,2,2,2,30],10),20)
assert.equal(eta([30,2,2],0),null)
const c=timing([{p:{Seconds:30,Marks:Array.from({length:30},(_,Offset)=>({Offset}))},missing:Array.from({length:30},(_,i)=>i)}])
let t=0
for(let i=0;i<16;i++){
 c.begin(i,t,c.plans[0]);t+=i<12?1000:3000;c.complete(c.plans[0],i,t,true)
}
assert.ok(c.estimate(t).seconds>21)
