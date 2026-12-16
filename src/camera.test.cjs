const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/camera.js','utf8')
const check=new Function('active','start','stop','repeat','target','seekTo',`
 const loop={checked:repeat},tracks=new Map([[0,{marker:3}]])
 let lastPaint=0,stopped=false
 function halt(){stopped=true}
 function release(){active=false}
 ${code.slice(code.indexOf(' function boundary('),code.indexOf(' function controls('))}
 if(seekTo!=null)seek(seekTo)
 const tick=boundary(target)
 return [tick,active,stopped,tracks.get(0).marker]
`)
assert.deepEqual(check(false,null,null,false,100),[100,false,false,3])
assert.deepEqual(check(true,50,100,false,99),[99,true,false,3])
assert.deepEqual(check(true,50,100,false,107),[100,false,true,3])
assert.deepEqual(check(true,50,100,true,100),[50,true,false,-1])
assert.deepEqual(check(true,50,100,true,213),[63,true,false,-1])
assert.deepEqual(check(true,50,100,true,105,101),[105,false,false,3])
assert.deepEqual(check(true,50,100,true,30,29),[30,false,false,3])
