import {motionSample,trackCenter,angle,strides,stance,localVelocity} from './motion.mjs'
// Orthographic replay. World X,Y,Z become graphics X,Z,-Y.
import * as T from './three.module.min.js'
const V=T.Vector3, TAU=2*Math.PI
const world=(x,y,z)=>new V(x,z,-y)
const material=color=>new T.MeshStandardMaterial({color,roughness:.82})
const solid=color=>new T.MeshBasicMaterial({color})
function mesh(parent,geometry,mat,x=0,y=0,z=0){
 const item=new T.Mesh(geometry,mat)
 item.position.set(x,y,z);parent.add(item);return item
}
function model(){
 const body=new T.Group(),upper=new T.Group(),suit=material(0xffffff),trim=material(0x102234)
 const limbs=[]
 const panels=material(0x294058),visor=new T.MeshStandardMaterial({color:0x102a3b,metalness:.27,roughness:.22})
 const band=solid(0x98e7fb)
 const cap=(r,l)=>new T.CapsuleGeometry(r,l,4,8)
 body.add(upper)
 mesh(upper,new T.CylinderGeometry(11,8,19,10),suit,0,11).scale.z=.68
 mesh(upper,cap(8,4),trim,0,12,-4).scale.z=.52
 mesh(upper,new T.CylinderGeometry(8,8,4,10),trim,0,1).scale.z=.8
 mesh(upper,cap(4,4),trim,0,22)
 mesh(upper,new T.SphereGeometry(7,14,10),suit,0,30,1).scale.y=1.09
 mesh(upper,new T.SphereGeometry(7.1,16,10),visor,0,30,2.2).scale.y=.49
 mesh(upper,new T.SphereGeometry(7.5,16,10,0,TAU,0,1.42),panels,0,30,1)
 mesh(upper,new T.BoxGeometry(8,.65,.6),band,0,31,8.8)
 mesh(upper,new T.BoxGeometry(13,10,3),panels,0,13,5.1)
 mesh(upper,new T.BoxGeometry(9,1.6,.6),suit,0,15,6.8)
 mesh(upper,new T.BoxGeometry(10,11,3),panels,0,12,-7)
 mesh(upper,new T.BoxGeometry(8,1.8,.7),suit,0,14,-8.6)
 for(const d of [-1,1]){
  mesh(upper,new T.BoxGeometry(4,4,3),trim,d*3,7,5.8)
  mesh(upper,new T.BoxGeometry(2.1,4,5),trim,d*7,29,1)
 }
 for(const dir of [-1,1]){
  const arm=new T.Group(),leg=new T.Group(),elbow=new T.Group(),knee=new T.Group()
  arm.position.set(dir*11,18,0);arm.rotation.z=dir*.13
  upper.add(arm);body.add(leg)
  mesh(arm,cap(3.6,8),suit,0,-5,0);mesh(arm,new T.CylinderGeometry(3.75,3.75,2,10),trim,0,-6,0)
  elbow.position.y=-12;arm.add(elbow)
  mesh(elbow,cap(3,8),suit,0,-5)
  mesh(elbow,new T.SphereGeometry(3,8,6),trim,0,-11)
  mesh(leg,cap(4.5,10),suit,0,-8)
  body.add(knee);mesh(knee,new T.SphereGeometry(3.9,10,8),trim)
  mesh(knee,cap(3.6,9),suit,0,-8)
  mesh(knee,new T.SphereGeometry(3.2,8,6),panels,0,-1,2)
  const foot=mesh(body,new T.BoxGeometry(7,4.5,12),trim)
  mesh(foot,new T.BoxGeometry(7.3,1,12.5),panels,0,-2.1,0)
  limbs.push({arm,elbow,leg,knee,foot,dir})
 }
 const shade=new T.MeshBasicMaterial({transparent:true,opacity:.43,color:0x020811,depthWrite:false})
 const shadowGeo=new T.CircleGeometry(24,40),colors=[]
 for(let i=0;i<shadowGeo.attributes.position.count;i++)colors.push(1,1,1,i===0?1:0)
 shadowGeo.setAttribute('color',new T.Float32BufferAttribute(colors,4));shade.vertexColors=true
 const shadow=mesh(body,shadowGeo,shade,0,.5,-2)
 shadow.rotation.x=-Math.PI/2;shadow.scale.y=.74
 const ring=mesh(body,new T.RingGeometry(22,24,40),solid(0x73f9df),0,1);ring.rotation.x=-Math.PI/2
 const pointer=mesh(body,new T.ConeGeometry(8,17,4),suit,0,3,33);pointer.rotation.x=Math.PI/2
 return {body,pose(u,scale,phase,active){
  const {duck,air,landing,forward,sideways}=u,run=u.motion*(1-air)
  const hip=33-13*duck-2*run*Math.abs(Math.sin(phase))-5*landing
  body.position.copy(world(u.wx,u.wy,u.z+2));body.scale.setScalar(scale)
  body.rotation.y=Math.PI/2+u.yaw*Math.PI/180
  upper.position.set(0,hip,-4*duck)
  upper.rotation.set(.04+run*.2*forward+duck*.32+landing*.18,.13*run*Math.sin(phase),-sideways*run*.13)
  suit.color.setHex(u.side===3?0x53baff:0xff9b36)
  suit.emissive.copy(suit.color).multiplyScalar(.28)
  ring.visible=active
  shade.opacity=.82*(1-air)
  band.color.setHex(u.side===3?0x9feaff:0xffcd86)
  const down=new V(0,-1,0)
  for(const {arm,leg,knee,foot,elbow,dir} of limbs){
   const stride=Math.sin(phase)*dir*run,lift=Math.max(0,Math.cos(phase)*dir)*run
   arm.rotation.x=stride*.64*forward+.09-air*.33
   arm.rotation.z=dir*(.12+air*.52)+sideways*stride*.25
   elbow.rotation.x=-.24-.96*run-.52*duck-.34*air
   // Calculate knee from hip and foot target with equal 16-unit segments.
   const root=new V(dir*4.5,hip,-4*duck)
   const ankle=new V(dir*(5+duck*2)+stride*sideways*7,2.6+lift*8+air*(9+dir*4),
    forward*stride*12+air*dir*9)
   const axis=ankle.clone().sub(root)
   const len=Math.min(31.99,axis.length());axis.normalize()
   ankle.copy(root).addScaledVector(axis,len)
   const bend=new V(dir*.14,0,1)
   bend.addScaledVector(axis,-bend.dot(axis)).normalize()
   const joint=root.clone().lerp(ankle,.5).addScaledVector(bend,Math.sqrt(256-len*len/4))
   leg.position.copy(root)
   leg.quaternion.setFromUnitVectors(down,joint.clone().sub(root).normalize())
   knee.position.copy(joint)
   knee.quaternion.setFromUnitVectors(down,ankle.clone().sub(joint).normalize())
   foot.position.copy(ankle);foot.position.z+=1.7
   foot.rotation.x=.27*lift+.23*air
  }
 }}
}
// Collect frequently sampled elevations separately to keep overpasses distinct.
function surface(scene,frames,bounds){
 const [x0,x1,y0,y1]=bounds,step=Math.max(48,Math.max(x1-x0,y1-y0)/100)
 const cells=new Map(),heights=[]
 for(const f of frames)for(let j=1;j<f.length;j+=7){
  const x=Math.round(f[j+1]/step),y=Math.round(f[j+2]/step),z=f[j+3]
  if(!Number.isFinite(z)||Math.abs(z)>32768)continue
  heights.push(z)
  const key=x+','+y
  if(!cells.has(key))cells.set(key,[])
  const row=cells.get(key)
  let a=row.find(v=>Math.abs(v.z-z)<80)
  if(!a){a={x,y,z,n:0};row.push(a)}
  a.n++;a.z+=(z-a.z)/a.n
 }
 heights.sort((a,b)=>a-b)
 const mid=heights[heights.length>>1]||0,low=heights[Math.floor(heights.length*.01)]||mid
 const tiles=[]
 for(const row of cells.values())for(const cell of row){
  if(cell.n===1&&row.length>1)continue
  tiles.push(cell)
 }
 // Share surface vertices at matching elevations. Keep distinct floors separate.
 const pos=[],rgb=[]
 const vertex=(p,c)=>{pos.push(p[0]*step,p[2],-p[1]*step);rgb.push(...c)}
 function tri(a,b,c,shade){for(const p of [a,b,c])vertex(p,shade)}
 function quad(a,b,c,d,shade){tri(a,b,c,shade);tri(a,c,d,shade)}
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
 const drop=(p,d)=>[p[0],p[1],p[2]-d]
 const near=(x,y,z)=>cells.get(x+','+y)?.find(q=>Math.abs(q.z-z)<55&&q.keep)
 for(const q of tiles)q.keep=true
 for(const {x,y,z} of tiles){
  const center=[x,y,z-6]
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
   const a=near(x+i,y,z),b=near(x,y+j,z)
   const group=[a,b,near(x+i,y+j,z)].filter(Boolean)
   return {p:[x+i*.5,y+j*.5,(z+group.reduce((v,q)=>v+q.z,0))/(1+group.length)-6],round:!a&&!b}
  })
  const h=T.MathUtils.clamp((z-mid)/600,-.5,.5)
  const top=[.047+h*.031,.096+h*.069,.134+h*.104]
  const rim=[.116,.231,.277],wall=[.028,.057,.086]
  function segment(a,b,outer){
   if(!outer){tri(center,a,b,top);return}
   const innerA=mix(a,center,.085),innerB=mix(b,center,.085)
   const edgeA=drop(a,3),edgeB=drop(b,3)
   tri(center,innerA,innerB,top)
   quad(innerA,edgeA,edgeB,innerB,rim)
   quad(edgeA,drop(a,78),drop(b,78),edgeB,wall)
  }
  for(let i=0;i<4;i++){
   const prev=corners[(i+3)%4],cur=corners[i],next=corners[(i+1)%4]
   const a=mix(cur.p,next.p,cur.round?.29:0),b=mix(next.p,cur.p,next.round?.29:0)
   if(cur.round){
    const first=mix(cur.p,prev.p,.29),middle=mix(cur.p,center,.14)
    segment(first,middle,true);segment(middle,a,true)
   }
   const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][i]
   segment(a,b,!near(x+dx,y+dy,z))
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.computeVertexNormals()
 mesh(scene,geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96}))
 const grid=new T.GridHelper(step*180,90,0x152939,0x0e1d29)
 grid.position.set((x0+x1)/2,low-170,-(y0+y1)/2);scene.add(grid)
 return world((x0+x1)/2,(y0+y1)/2,mid)
}
export function createScene(frames,bounds,players,rate){
 const steps=strides(frames,rate)
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false})
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,150000)
 scene.background=new T.Color(0x08121d)
 scene.add(new T.HemisphereLight(0xe0f3ff,0x465974,1.45))
 const sun=new T.DirectionalLight(0xfff6df,2.25);sun.position.set(-5,9,4);scene.add(sun)
 const rim=new T.DirectionalLight(0x87ceff,1.1);rim.position.set(3,4,-7);scene.add(rim)
 renderer.localClippingEnabled=true
 const routes=new T.Group()
 scene.add(routes)
 const center=surface(routes,frames,bounds)
 const roof=new T.Plane(new V(0,-1,0),1e7),floor=new T.Plane(new V(0,1,0),1e7)
 const cuts=[roof,floor]
 routes.traverse(o=>{if(o.isMesh)o.material.clippingPlanes=cuts})
 let level=null
 function loadMap({pos,idx}){
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.BufferAttribute(pos,3))
  geom.setIndex(new T.BufferAttribute(idx,1))
  geom.computeBoundingSphere()
  const mat=new T.MeshStandardMaterial({roughness:.96,color:0x567280,flatShading:true,side:T.DoubleSide,clippingPlanes:cuts})
  // Give sloped surfaces, floor plates, and vertical facades different tones.
  mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 nW=inverseTransformDirection(normal,viewMatrix);
    float plate=smoothstep(.35,.91,abs(nW.y));
    diffuseColor.rgb=mix(vec3(.21,.32,.38),vec3(.032,.068,.096),plate);
    float distTop=clippingPlanes[0].w-dot(vClipPosition,clippingPlanes[0].xyz);
    if(distTop<4.0 && plate<.5) diffuseColor.rgb=vec3(.26,.65,.68);
   `)
  }
  if(level){scene.remove(level);level.geometry.dispose();level.material.dispose()}
  level=mesh(scene,geom,mat)
  routes.visible=false
 }
 function chooseMap(on){
  if(level)level.visible=on
  routes.visible=!level||!on
 }

 const models=players.map(()=>model())
 for(const m of models)scene.add(m.body)
 const [x0,x1,y0,y1]=bounds,span=Math.max(500,x1-x0,y1-y0)
 let az,tilt,px,py,mag,focus
 function reset(){az=.45;tilt=.76;px=py=0;mag=1;focus=center.clone()}
 reset()
 let hits=[],w,h
 function render({smooth,stageEnd,g,cv,now,index,tick,rate,stage,chosen,following,names,areas,trails,talking,mic,cutMode,cutZ}){
  if(renderer.getContext().isContextLost())throw Error('WebGL')
  w=cv.clientWidth;h=cv.clientHeight
  const factor=cv.width/w
  if(renderer.domElement.width!==Math.floor(w*factor)||renderer.domElement.height!==Math.floor(h*factor))renderer.setSize(w*factor,h*factor,false)
  const k=Math.min(w/(span*1.36),h/(span*1.1))*mag
  const u=now[chosen]
  const zRef=cutMode==='slice'?cutZ:u?.z??center.y
  if(cutMode==='player'&&!u)cutMode='all'
  roof.constant=cutMode==='all'?1e7:zRef+(cutMode==='player'?96:98)
  floor.constant=cutMode==='player'?96-zRef:cutMode==='slice'?100-zRef:1e7
  const visible=z=>z<=roof.constant&&z>=-floor.constant
  if(following&&u){
   focus.copy(smooth?world(...trackCenter(frames,index,chosen,u,tick,rate,stage.Start,stageEnd)):world(u.wx,u.wy,u.z+40))
   px=py=0
  }
  const up=Math.sin(tilt),across=Math.cos(tilt)
  camera.position.set(Math.sin(az)*across,up,Math.cos(az)*across).multiplyScalar(70000).add(focus)
  camera.lookAt(focus)
  camera.left=(-w/2-px)/k;camera.right=(w/2-px)/k;camera.top=(h/2+py)/k;camera.bottom=(-h/2+py)/k
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const size=Math.max(1,31/(k*72))
  models.forEach((m,i)=>{
   m.body.visible=!!now[i]&&visible(now[i].z)
   if(now[i]){
    const a=steps[index][i]||0,b=steps[index+1]?.[i]??a
    const dt=(frames[index+1]?.[0]??tick)-frames[index][0]
    const fraction=dt>0&&b>=a?(tick-frames[index][0])/dt:0
    m.pose(now[i],size,a+(b-a)*fraction,i===chosen)
   }
  })
  renderer.render(scene,camera)
  g.drawImage(renderer.domElement,0,0,w,h)
  function project(x,y,z){
   let a=world(x,y,z).project(camera);return [(1+a.x)*w/2,(1-a.y)*h/2]
  }
  hits=[];g.save()
  if(trails){
   const last=[]
   for(let j=index;j>=0&&frames[j][0]>=Math.max(stage.Start,tick-rate*3);j--){
    const f=frames[j]
    for(let n=1;n<f.length;n+=7){
     let id=f[n],a=last[id],p=project(f[n+1],f[n+2],f[n+3]+4)
     if(a&&a.visible&&now[id]&&visible(now[id].z)&&visible(f[n+3])&&a.t-f[0]<rate*.4&&Math.hypot(p[0]-a.x,p[1]-a.y)<k*150){
      g.strokeStyle=f[n+4]===3?'#7fcaff':'#ffb96a';g.globalAlpha=.85*(1-(tick-f[0])/(3*rate))
      g.lineWidth=id===chosen?3:1.6;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(...p);g.stroke()
     }
     last[id]={visible:visible(f[n+3]),x:p[0],y:p[1],t:f[0]}
    }
   }
   g.globalAlpha=1
  }
  const used=[]
  function reserve(x,y,width,height){
   if(x<1||x+width>w||y<0||y+height>h||used.some(([a,b,c,d])=>x<a+c+3&&x+width+3>a&&y<b+d+3&&y+height+3>b))return false
   used.push([x,y,width,height]);return true
  }
  g.textAlign='left';g.font='600 11px Arial'
  for(const i of [...models.keys()].sort((a,b)=>(b===chosen)-(a===chosen))){
   const p=now[i];if(!p||!visible(p.z))continue
   const [x,y]=project(p.wx,p.wy,p.z+(72-13*p.duck)*size),[bx,by]=project(p.wx,p.wy,p.z)
   if(x<0||x>w||by<0||y>h)continue
   const tint=p.side===3?'#93d3ff':'#ffbe77'
   hits.push([bx-11,y-3,22,by-y+8,i])
   let label=players[i].Name.slice(0,17),talk=talking(i)
   if(!names&&i!==chosen){if(talk)mic(x+12,y);continue}
   let width=Math.ceil(g.measureText(label).width)+43+(talk?22:0)
   let left=Math.max(2,Math.min(w-width-2,x-width/2))
   for(let offset of [0,24,48,72,96]){
    let top=y-26-offset
    if(!reserve(left,top,width,21))continue
    g.strokeStyle=i===chosen?'#68f4dc':'#7a9bae';g.lineWidth=1
    g.beginPath();g.moveTo(x,y);g.lineTo(left+width/2,top+20);g.stroke()
    g.fillStyle='#06101bef';g.beginPath();g.roundRect(left,top,width,20,4);g.fill()
    if(i===chosen)g.stroke()
    g.fillStyle=tint;g.fillText(label,left+5,top+13)
    g.fillRect(left+3,top+18,(width-6)*Math.min(1,p.hp/100),2)
    g.fillStyle='#eef7ff';g.fillText(p.hp,left+width-29-(talk?20:0),top+13)
    if(talk)mic(left+width-11,top+9)
    hits.push([left,top,width,21,i]);break
   }
  }
  g.font='11px Arial';g.textAlign='center'
  for(const [name,x,y] of areas.slice(0,22)){
   let [a,b]=project(x,y,cutMode==="player"||cutMode==="slice"?zRef:center.y),width=g.measureText(name).width+8
   if(reserve(a-width/2,b-10,width,15)){
    g.fillStyle='#07121acd';g.fillRect(a-width/2,b-10,width,15);g.fillStyle='#b8d0dd';g.fillText(name,a,b+1)
   }
  }
  g.restore()
 }
 return {motionSample,loadMap,chooseMap,render,reset,angle,stance,localVelocity,
 snapshot(){
  return {Zoom:mag,Azimuth:az%TAU,Tilt:tilt,Focus:focus.toArray(),PanX:px/w,PanY:py/h}
 },
 restore(v,width=w,height=h){
  az=v.Azimuth;tilt=v.Tilt;mag=v.Zoom;focus.fromArray(v.Focus);px=v.PanX*width;py=v.PanY*height
 },
 preset(angle){az=angle==='top'?0:.45;tilt=angle==='top'?1.55:.76;px=py=0},
 close(){mag=16;tilt=.43;px=py=0},
 get zoom(){return mag},zoomTo(v){mag=Math.min(24,Math.max(.5,v))},
 rotate(dx,dy){az-=dx*.009;tilt=T.MathUtils.clamp(tilt+dy*.007,.23,1.48)},
 pan(x,y){px+=x;py+=y},
 move(x,z,y,dt){
  const speed=span*.43*dt/mag
  focus.x+=speed*(Math.cos(az)*x-Math.sin(az)*z)
  focus.z+=speed*(-Math.sin(az)*x-Math.cos(az)*z)
  focus.y+=speed*y
 },
 hit(x,y){return hits.find(([l,t,a,b])=>x>=l&&x<=l+a&&y>=t&&y<=t+b)?.[4]},
 dispose(){scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()});renderer.dispose();renderer.forceContextLoss()}
 }
}
