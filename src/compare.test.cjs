const assert=require('node:assert/strict')
const read=f=>require('node:fs').readFileSync(__dirname+'/'+f,'utf8')
const [stats,heat,trend]=new Function(read('compare.js').split(';(()=>')[0]+';return [comparisonStats,comparisonHeat,comparisonTrend]')()
const f={Imported:20}
const a={f,k:2,hs:1,end:100,deathTick:101,opening:1,damage:120,kast:1,won:true,heat:new Map([['1,0',3],['2,0',1]])}
const b={...a,f:{Imported:10},k:0,hs:0,deathTick:100,opening:-1,damage:30,kast:0,won:false}
const c={...a,k:1,hs:0,opening:0,damage:60}
const s=stats([a,b,c])
assert.equal(s.adr,70)
assert.equal(s.opening,.5)
assert.equal(s.kd,3)
assert.equal(s.hs,1/3)
assert.equal(s.kast,2/3)
assert.equal(s.d,1)
assert.equal(stats([a]).survival,1)
assert.equal(stats([a]).kd,Infinity)
assert.equal(stats([c]).opening,null)
assert.equal(stats([]).win,null)
assert.equal(stats([a,{...b,kast:null}]).adr,null)
assert.equal(heat([a,a]).get('1,0'),.75)
assert.deepEqual(heat([a]),heat([a,a,a]))
assert.deepEqual(trend([a,b,c]).map(s=>s.adr),[30,90])
console.log('Player Comparison passed')
