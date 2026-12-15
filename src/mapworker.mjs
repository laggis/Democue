// Read only the directory and requested resources. No global game archives or external paths.
import {loadVmap,readResource} from './s2.mjs'
const MB=1048576
function fail(code){throw Error(code)}
const pathKey=p=>p.replaceAll('\\','/').toLowerCase().replace(/^\/+/, '')
// Source 2 PHYS stores mesh buffers as binary KV3 blobs or numeric arrays.
function numbers(value,T){
 if(value instanceof Uint8Array){
  if(value.length%4)throw Error('alignment')
  return new T(value.slice().buffer)
 }
 if(Array.isArray(value))return T.from(value.flatMap(v=>ArrayBuffer.isView(v)?Array.from(v):v))
 return T.from(value||[])
}
function physics(bytes){
 const r=readResource(bytes),data=r.kv('PHYS')||r.kv('DATA'),meshes=[]
 for(const part of data?.m_parts||[]){
  const shape=part.m_rnShape
  for(const item of shape?.m_meshes||[]){
   const m=item.m_Mesh||item.m_mesh
   if(!m)continue
   const pos=numbers(m.m_Vertices,Float32Array),indices=numbers(m.m_Triangles,Uint32Array)
   if(pos.length&&indices.length&&!(indices.length%3||pos.length%3))meshes.push({pos,indices})
  }
  for(const item of shape?.m_hulls||[]){
   const h=item.m_Hull||item.m_hull
   if(!h)continue
   const pos=numbers(h.m_VertexPositions?.length?h.m_VertexPositions:h.m_Vertices,Float32Array)
   const e=h.m_Edges,f=h.m_Faces,indices=[]
   if(!pos.length||pos.length%3||!e?.length||e.length%4||!f?.length)continue
   for(const start of f){
    let j=start,ring=[]
    do{
     if(j*4+3>=e.length||ring.length>=256)break
     ring.push(e[j*4+2]);j=e[j*4]
    }while(j!==start)
    if(j===start&&ring.every(x=>x<pos.length/3))
     for(let k=2;k<ring.length;k++)indices.push(ring[0],ring[k-1],ring[k])
   }
   if(indices.length)meshes.push({pos,indices})
  }
 }
 return meshes
}
// Sample one position per occupied cell, so crowded spawn areas don't dominate.
function support(meshes,points){
 if(!points.length)return null
 const cells=new Map(),S=128
 let lx=Infinity,hx=-Infinity,ly=Infinity,hy=-Infinity,hits=0
 for(const [x,y,z] of points){
  const i=Math.floor(x/S),j=Math.floor(y/S)
  cells.set(i*65536+j,[x,y,z])
  lx=Math.min(lx,i);hx=Math.max(hx,i);ly=Math.min(ly,j);hy=Math.max(hy,j)
 }
 const count=cells.size
 let budget=18000000
 for(const {pos:p,indices:t,defaultHidden:hidden} of meshes){
  if(hidden||!p||!t)continue
  for(let n=0;n<t.length;n+=3){
   const a=t[n]*3,b=t[n+1]*3,c=t[n+2]*3
   const x=p[a],y=p[a+1],bx=p[b]-x,by=p[b+1]-y,cx=p[c]-x,cy=p[c+1]-y,D=bx*cy-cx*by
   if(Math.abs(D)<1)continue
   const right=Math.min(hx,Math.floor(Math.max(x,p[b],p[c])/S)),top=Math.min(hy,Math.floor(Math.max(y,p[b+1],p[c+1])/S))
   for(let i=Math.max(lx,Math.floor(Math.min(x,p[b],p[c])/S));i<=right;i++)
    for(let j=Math.max(ly,Math.floor(Math.min(y,p[b+1],p[c+1])/S));j<=top;j++){
     if(--budget<0)return null
     const key=i*65536+j,q=cells.get(key)
     if(!q)continue
     const dx=q[0]-x,dy=q[1]-y,u=(dx*cy-dy*cx)/D,v=(dy*bx-dx*by)/D
     if(u<-.001||v<-.001||u+v>1.001)continue
     const dz=q[2]-((1-u-v)*p[a+2]+u*p[b+2]+v*p[c+2])
     if(dz>=-12&&dz<=42){cells.delete(key);hits++}
    }
  }
 }
 return Math.round(100*hits/count)
}
async function archive(read,name,points){
 const head=new DataView((await read(0,28)).buffer)
 const ver=head.getUint32(4,true),base=ver===2?28:12,n=head.getUint32(8,true)
 if(head.getUint32(0,true)!==0x55aa1234||![1,2].includes(ver)||!n||n>64*MB)fail('archive')
 const tree=await read(base,n),dv=new DataView(tree.buffer),dec=new TextDecoder(),index=new Map()
 let p=0
 function word(){
  const q=tree.indexOf(0,p)
  if(q<0||q-p>4096)fail('archive')
  const s=dec.decode(tree.subarray(p,q));p=q+1;return s
 }
 for(let ext=word();ext;ext=word())for(let dir=word();dir;dir=word())for(let stem=word();stem;stem=word()){
  const pre=dv.getUint16(p+4,true),volume=dv.getUint16(p+6,true),off=dv.getUint32(p+8,true),length=dv.getUint32(p+12,true)
  if(dv.getUint16(p+16,true)!==65535||p+18+pre>n)fail('archive')
  p+=18
  if(volume===0x7fff||!length)index.set(pathKey((dir===' '?'':dir+'/')+stem+'.'+ext),{off:base+n+off,length,pre:tree.subarray(p,p+pre)})
  p+=pre
 }
 const folder='maps/'+name,root=index.has(folder+'/world.vwrld_c')?folder+'/world.vwrld_c':folder+'.vmap_c'

 let total=0,files=0,missing=0
 async function readPath(path){
  path=pathKey(path)
  if(!/\.(vmap|vphys|vmdl|vmesh|vwnod|vwrld|vents|vmat|vagrp)_c$/.test(path))return null
  const f=index.get(path)
  if(!f){if(!path.endsWith('.vmat_c'))missing++;return null}
  if(f.length>192*MB||(total+=f.length)>1200*MB)fail('limit')
  if(++files%25===0)self.postMessage({files})
  const bytes=f.length?await read(f.off,f.length):new Uint8Array()
  if(!f.pre.length)return bytes
  const out=new Uint8Array(f.pre.length+bytes.length)
  out.set(f.pre);out.set(bytes,f.pre.length);return out
 }
 const phys=[...index.keys()].find(p=>p.startsWith(folder+'/')&&/\/world_physics\.(vmdl|vphys)_c$/.test(p))
 let alternative
 if(phys)try{
  const meshes=physics(await readPath(phys))
  if(meshes.length){
   const score=support(meshes,points)
   alternative={meshes,score,kind:'VPK · PHYS'}
   if(score>=75)return alternative
  }
 }catch{}
 try{
 if(!index.has(root))fail('mismatch')
 const body=await readPath(root)
 const m=await loadVmap({name:root,path:root,arrayBuffer:async()=>body.buffer},{readPath})
 const partial=missing>0||m.info.some(x=>x.startsWith('не найдено'))
 const score=support(m.meshes,points)
 if(alternative&&alternative.score>score)return alternative
 return {meshes:m.meshes,partial,score,kind:'VPK · MODEL'}
 }catch(e){if(alternative)return alternative;throw e}
}
function obj(text){
 const pos=[],indices=[]
 for(const line of text.split('\n')){
  const row=line.trim().split('#')[0].trim().split(/\s+/)
  if(row[0]==='v')pos.push(+row[1],+row[2],+row[3])
  if(row[0]==='f'){
   const ids=row.slice(1).map(s=>{const i=Number(s.split('/')[0]);if(!Number.isInteger(i)||i===0)fail('invalid');return i<0?pos.length/3+i:i-1})
   for(let j=2;j<ids.length;j++)indices.push(ids[0],ids[j-1],ids[j])
  }
 }
 return {meshes:[{pos,indices}],partial:false}
}
self.onmessage=async({data:{file,key,name,bounds,points=[]}})=>{
 try{
  async function read(offset,length){
   let buf
   if(file)buf=await file.slice(offset,offset+length).arrayBuffer()
   else{
    const r=await fetch('localmap?key='+encodeURIComponent(key),{headers:{'X-DemoCue':'1',Range:'bytes='+offset+'-'+(offset+length-1)}})
    if(r.status===404)fail('missing')
    if(r.status!==206)fail('archive')
    buf=await r.arrayBuffer()
   }
   if(buf.byteLength!==length)fail('archive')
   return new Uint8Array(buf)
  }
  const manual=file?.name.toLowerCase().endsWith('.obj')
  if(manual&&file.size>64*MB)fail('limit')
  const {meshes,partial,score,kind}=manual?obj(await file.text()):await archive(read,name,points)
  const visible=meshes.filter(m=>!m.defaultHidden&&m.indices?.length&&m.pos?.length)
  const nv=visible.reduce((n,m)=>n+m.pos.length,0),ni=visible.reduce((n,m)=>n+m.indices.length,0)
  if(!nv||!ni||ni%3||nv%3)fail('invalid')
  if(nv>24000000||ni>18000000)fail('limit')
  const pos=new Float32Array(nv),idx=new Uint32Array(ni)
  let a=0,b=0,inside=0
  for(const m of visible){
   for(let j=0;j<m.pos.length;j+=3){
    const x=m.pos[j],y=m.pos[j+1],z=m.pos[j+2]
    if(!Number.isFinite(x+y+z)||Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>1e6)fail('invalid')
    if(x>=bounds[0]-400&&x<=bounds[1]+400&&y>=bounds[2]-400&&y<=bounds[3]+400)inside++
    pos[a+j]=x;pos[a+j+1]=z;pos[a+j+2]=-y
   }
   for(const k of m.indices){if(k<0||k>=m.pos.length/3)fail('invalid');idx[b++]=a/3+k}
   a+=m.pos.length
  }
  if(!inside)fail('mismatch')
  self.postMessage({pos,idx,partial,score,kind:manual?'OBJ':kind},[pos.buffer,idx.buffer])
 }catch(e){self.postMessage({error:e.message})}
}
