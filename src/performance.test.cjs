const assert = require('node:assert/strict')
const vm = require('node:vm')
const src = require('node:fs').readFileSync(__dirname+'/smart.js','utf8')
const scope = {}
vm.runInNewContext(src.slice(src.indexOf('function waveformBars(')),scope)
let builds=0
const original=scope.waveformBars
scope.waveformBars=(...args)=>{builds++;return original(...args)}
const values=Float32Array.from({length:4000},(_,i)=>(i%53)/53)
function check(samples,start,len,width,position){
 const rects=[]
 scope.drawWave({fillRect(...rect){rects.push([this.fillStyle,...rect])}},samples,start,len,width,position)
 const expected=[]
 for(let i=0;i<width;i+=3){
  const lo=Math.floor((start+i*len/width)*200),hi=Math.ceil((start+(i+3)*len/width)*200)
  const a=Math.max(1,53*Math.sqrt(Math.max(0,...samples.slice(lo,hi))))
  expected.push([i<position?'#61d6df':'#50728c',i,79-a,2,a*2])
 }
 assert.deepEqual(rects,expected)
}
check(values,0,20,814,0)
check(values,0,20,814,126)
assert.equal(builds,1)
check(values,0,20,800,400)
check(values,0,5,800,400)
check(values,3,5,800,400)
const second=new Float32Array(4000)
check(second,3,5,800,400)
assert.equal(builds,5)
scope.releaseTrack()
check(second,3,5,800,400)
assert.equal(builds,6)
