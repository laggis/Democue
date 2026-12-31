const assert=require('node:assert/strict')
const js=require('node:fs').readFileSync(__dirname+'/replay.js','utf8')
const cmd=new Function(js.slice(js.indexOf('function csCommand'),js.indexOf('function csButtons'))+';return csCommand')()
assert.equal(cmd(1337,64,0),'demo_gototick 1337')
assert.equal(cmd(1337,64,5),'demo_gototick 1017')
assert.equal(cmd(100,64,5),'demo_gototick 0')
assert.equal(cmd(1337,128,5),'demo_gototick 697')
for(const x of [null,NaN,-1,'1337',Infinity]) assert.equal(cmd(x,64,5),'')

// A six-tick offset is about 94 ms at 64 Hz. A compressed gap can
// put adjacent markers thousands of demo ticks apart.
for(const page of ['en.html','index.html']){
 const html=require('node:fs').readFileSync(__dirname+'/'+page,'utf8')
 const marker=html.slice(html.indexOf('function voiceMarker'),html.indexOf('function seek('))
 const target=new Function(marker+js.slice(js.indexOf('function voiceTarget('),js.indexOf('const voiceMode='))+';return voiceTarget')()
 const gap={Marks:[{Round:9,Offset:49,Tick:55225},{Round:12,Offset:49.75,Tick:71833}]}
 for(const [t,k] of [[49.2,55225],[49.749,55225],[49.75,71833],[49.8,71833]]){
  assert.equal(cmd(target(gap,t,'segment',64),64,0),'demo_gototick '+k)
 }
 const player={Marks:[{Offset:0,Tick:5001},{Offset:49.75,Tick:71833}],clip:[50.75,53]}
 assert.equal(target(player,49.85,'segment',64),71833)
 assert.equal(target(player,49.85,'cursor',64),71839)
 assert.equal(target(player,49.85,'selection',64),71897)
 assert.equal(cmd(target(player,49.85,'segment',64),64,5),'demo_gototick 71513')
 assert.equal(target(player,49.7499997,'segment',64),71833)
 assert.equal(target(player,49.74,'segment',64),5001)
 assert.equal(target(player,49.85,'cursor',128),71846)
 assert.equal(target({...player,clip:null},49.85,'selection',64),null)
 assert.equal(target({Marks:[]},0,'segment',64),null)
}
assert.equal(cmd(110569,64,5),'demo_gototick 110249')
assert.equal(cmd(110569,64,0),'demo_gototick 110569')
