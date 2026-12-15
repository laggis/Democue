import {strides,localVelocity,angle,stance} from './motion.mjs'
import assert from 'node:assert/strict'
const rows=[[0,0],[8,20],[16,20],[24,40],[32,999],[96,1019]].map(([t,x])=>[t,0,x,0,0,3,100,0])
const p=strides(rows,64).flat()
assert(p[1]>0&&p[1]===p[2]&&p[3]>p[2]&&p[4]===0&&p[5]===0)
assert.equal(angle(359,1,.5),360)
assert.equal(localVelocity(20,0,.1,180).forward,-1)
assert.equal(localVelocity(0,20,.1,0).sideways,-1)
assert.equal(localVelocity(0,0,.1,90).speed,0)
const h=[{Tick:0},{Tick:100,Air:true},{Tick:150,Crouch:true}]
assert.equal(stance(h,1,125,100).air,1)
assert(stance(h,2,161,100).landing>.99)
assert.equal(stance(h,2,200,100).duck,1)
console.log('Motion tests passed')
import {motionSample,tween,trackCenter} from './motion.mjs'
for(let i=0;i<=100;i++){
 const [x]=tween(99,0,10,-70,i/100)
 assert(x>=0&&x<=10)
}
assert.deepEqual(tween(-5,0,5,10,.5),[2.5,5])
assert.equal(motionSample(rows,0,1,1,0,64,0,60).x,0)
assert.equal(motionSample(rows,0,1,1,1,64,0,60).x,20)
assert.equal(motionSample(rows,3,1,1,.5,64,0,60),null)
assert.equal(motionSample(rows,0,1,1,.5,64,0,8),null)
const u={wx:20,wy:0,z:0,duck:0}
assert.deepEqual(trackCenter(rows,1,0,u,8,64,8,16),[20,0,40])
const pan=trackCenter(rows,1,0,u,8,64,0,60)
assert(pan[0]<20&&pan[0]>0)
console.log('Smooth interpolation, cut boundaries and follow camera passed')
assert.equal(stance([...h,{Tick:155,Crouch:true}],3,161,100).landing,stance(h,2,161,100).landing)
assert.equal(stance([],-1,50,64).air,0)
