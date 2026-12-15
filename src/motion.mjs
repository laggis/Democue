// Build stride phase from distance at import time. Seeking and offline rendering
// use exactly the same poses as normal playback, independent of display FPS.
export function strides(frames,rate){
 const last=[]
 return frames.map(f=>{
  const out=[]
  for(let n=1;n<f.length;n+=7){
   const id=f[n],x=f[n+1],y=f[n+2],a=last[id],dt=a?(f[0]-a.tick)/rate:0
   const d=a?Math.hypot(x-a.x,y-a.y):0
   const moving=dt>0&&dt<.5&&d<150&&d>1
   const length=48+Math.min(1,d/Math.max(.001,dt)/240)*55
   const phase=dt>0&&dt<.5&&d<150?a.phase+(moving?Math.PI*2*d/length:0):0
   last[id]={tick:f[0],x,y,phase}
   out[id]=phase
  }
  return out
 })
}
export function localVelocity(dx,dy,dt,yaw){
 const speed=Math.hypot(dx,dy)/dt
 if(!(speed>=9))return {speed:0,forward:0,sideways:0}
 const r=yaw*Math.PI/180,n=speed*dt
 return {speed,forward:(dx*Math.cos(r)+dy*Math.sin(r))/n,sideways:(dx*Math.sin(r)-dy*Math.cos(r))/n}
}
export function angle(a,b,t){return a+(((b-a)%360+540)%360-180)*t}
export function stance(hist,n,t,rate){
 // Equipment changes must not restart a jump or shorten a landing.
 function transition(flag,window){
  const on=!!hist[n]?.[flag]
  let i=n
  while(i>0&&t-hist[i].Tick<rate*window&&!!hist[i-1][flag]===on)i--
  const age=i<0?Infinity:(t-hist[i].Tick)/rate
  return {on,age,prev:!!hist[i-1]?.[flag]}
 }
 function blend({on,age,prev},duration){
  const v=Math.max(0,Math.min(1,age/duration))
  return Number(prev)+(Number(on)-Number(prev))*v*v*(3-2*v)
 }
 const air=transition('Air',.22)
 return {duck:blend(transition('Crouch',.16),.16),air:blend(air,.1),landing:air.prev&&!air.on&&air.age<.22?Math.sin(air.age/.22*Math.PI):0}
}

// Monotone cubic Hermite. Limit tangents at corners so a turn never
// moves the player outside either endpoint's coordinate range.
export function tween(a,b,c,d,t){
 const delta=c-b
 if(!delta)return [b,0]
 const tangent=(x,y)=>x*y>0?2*x*y/(x+y):0
 const m=a==null?delta:tangent(b-a,delta),n=d==null?delta:tangent(delta,d-c)
 const p=3*delta-2*m-n,q=m+n-2*delta
 return [b+t*(m+t*(p+t*q)),m+t*(2*p+3*t*q)]
}
export function motionSample(frames,index,j,k,t,rate,stageStart,stageEnd){
 const b=frames[index],c=frames[index+1],dt=c[0]-b[0]
 if(dt<=0||dt>=rate*.5||c[0]>=stageEnd||b[0]<stageStart||b[j+4]!==c[k+4]||
    Math.hypot(b[j+1]-c[k+1],b[j+2]-c[k+2],b[j+3]-c[k+3])>=150)return null
 function neighbor(row,base,slot){
  if(!row||row[0]<stageStart||row[0]>=stageEnd||Math.abs(row[0]-base[0])!==dt)return null
  for(let n=1;n<row.length;n+=7)if(row[n]===b[j]){
   if(row[n+4]!==b[j+4]||Math.hypot(...[1,2,3].map(i=>row[n+i]-base[slot+i]))>=150)return null
   return row.slice(n,n+7)
  }
  return null
 }
 const a=neighbor(frames[index-1],b,j),d=neighbor(frames[index+2],c,k)
 const axis=i=>tween(a?.[i],b[j+i],c[k+i],d?.[i],t)
 const [x,dx]=axis(1),[y,dy]=axis(2),[z]=axis(3)
 return {x,y,z,dx,dy}
}
// Symmetric, finite window anchored to replay time. Seeking to a tick
// produces the same framing as playing through it.
export function trackCenter(frames,index,id,u,tick,rate,start,end){
 let x=u.wx*2,y=u.wy*2,z=u.z*2,total=2
 for(let j=index;j>=0&&frames[j][0]>=tick-rate*.36;j--)sample(frames[j])
 for(let j=index+1;j<frames.length&&frames[j][0]<=tick+rate*.36;j++)sample(frames[j])
 function sample(f){
  if(f[0]<start||f[0]>=end)return
  const w=(1+Math.cos(Math.PI*(f[0]-tick)/(.36*rate)))/2
  for(let n=1;n<f.length;n+=7)if(f[n]===id){
   if(Math.hypot(f[n+1]-u.wx,f[n+2]-u.wy,f[n+3]-u.z)>140)return
   x+=w*f[n+1];y+=w*f[n+2];z+=w*f[n+3];total+=w;return
  }
 }
 return [x/total,y/total,z/total+40-6*u.duck]
}
