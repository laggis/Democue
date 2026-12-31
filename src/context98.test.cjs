const assert=require('node:assert/strict')
const text=require('node:fs').readFileSync(__dirname+'/custom.js','utf8')
const vm=require('node:vm')
const timers=new Set(),workers=[]
let queries=0
class Worker{
 constructor(){workers.push(this);this.jobs=[]}
 postMessage({text}){this.jobs.push(text)}
 finish(ms=10){this.onmessage({data:{ms,load:0,scores:[0]}})}
 terminate(){this.stopped=true}
}
const ctx={
 Worker,URL,window:{addEventListener(){}},performance,Event,queueMicrotask,
 document:{baseURI:'http://localhost/',querySelectorAll(){queries++;return []},dispatchEvent(){}},
 customSettings:{ContextMode:'balanced'},localOptions:{Custom:{}},
 review97:{schedule(){}},onlyAI97:()=>false,speechUI:{matchSummary:()=>({hits:[{aiText:'a'}]})},
 tr:x=>x,el:()=>({}),$:()=>({parentElement:{after(){}}}),
 setTimeout:f=>{timers.add(f);return f},clearTimeout:f=>timers.delete(f)
}
const ai=vm.runInNewContext(text.slice(text.indexOf('const context96='),text.indexOf('// Both views'))+';context96',ctx)
async function demo(...texts){
 ai.stop()
 ctx.data={Chat:texts.map(Text=>({Text}))}
 ai.request();ai.request()
 await Promise.resolve()
}
async function run(){
 await demo('a',' a ',...Array.from({length:1000},(_,i)=>String(i)))
 const w=workers[0]
 for(let i=0;i<1001;i++)w.finish()
 assert.equal(queries,1)
 assert.equal(ai.status().count,1001)
 assert.equal(w.jobs.length,1001)
 await demo('a')
 assert.equal(ai.status().reused,true)
 assert.equal(ai.result('a'),undefined)
 assert.equal(w.jobs.length,1002)
 w.finish()
 assert.equal(timers.size,1)
 ;[...timers][0]()
 assert(w.stopped)
 assert.equal(ai.status().resident,false)
 ai.request();await Promise.resolve()
 assert.equal(workers.length,1)
 assert.equal(ai.result('a').ms,10)
 await demo('b')
 await demo('c')
 assert(workers[1].stopped)
 workers[1].finish()
 assert.equal(ai.status().count,0)
 ctx.customSettings.ContextMode='standard'
 ai.reset();await Promise.resolve()
 assert(workers[2].stopped)
 assert.equal(timers.size,0)
}
run().catch(e=>{console.error(e);process.exitCode=1})
