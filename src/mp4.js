// ISO BMFF. Each track is one contiguous chunk. AVC is encoded without reordering.
function cueMovie(video,audio){
 const u=(...a)=>Uint8Array.from(a),z=n=>new Uint8Array(n),txt=s=>new TextEncoder().encode(s)
 const w=n=>u(n>>>8,n),d=n=>u(n>>>24,n>>>16,n>>>8,n)
 function join(...parts){
  let b=z(parts.reduce((n,x)=>n+x.length,0)),p=0
  for(let x of parts){b.set(x,p);p+=x.length}
  return b
 }
 function box(type,...parts){let body=join(...parts);return join(d(body.length+8),txt(type),body)}
 const full=(type,flags,...parts)=>box(type,d(flags),...parts)
 const matrix=join(d(65536),z(12),d(65536),z(12),d(0x40000000))
 const ftyp=box('ftyp',txt('isom'),d(512),txt('isomiso2avc1mp41'))
 const tracks=audio?[video,audio]:[video]
 for(const t of tracks)t.seal()
 const duration=Math.round(video.samples.length*1000/video.fps)
 const mvhd=full('mvhd',0,z(8),d(1000),d(duration),d(65536),w(256),z(10),matrix,z(24),d(3))
 function desc(tag,...parts){let body=join(...parts);return join(u(tag,body.length),body)}
 function track(t,id,offset){
  const v=id===1,n=t.samples.length,unit=v?90000/video.fps:t.codec==='opus'?960:1024
  const head=join(z(6),w(1))
  let entry
  if(v){
   if(!t.config)throw Error('Missing AVC configuration')
   entry=box('avc1',head,z(16),w(video.width),w(video.height),d(72<<16),d(72<<16),z(4),w(1),z(32),w(24),w(65535),box('avcC',t.config))
  }else{
   const ah=join(head,z(8),w(1),w(16),z(4),d(48000*65536))
   if(t.codec==='opus'){
    const skip=t.config?.length>=12?t.config[10]+256*t.config[11]:312
    entry=box('Opus',ah,box('dOps',u(0,1),w(skip),d(48000),w(0),u(0)))
   }else{
    const dec=desc(4,u(64,21),z(3),d(128000),d(96000),desc(5,t.config||u(17,136)))
    entry=box('mp4a',ah,full('esds',0,desc(3,w(2),u(0),dec,desc(6,u(2)))))
   }
  }
  const tk=full('tkhd',7,z(8),d(id),z(4),d(duration),z(12),w(v?0:256),z(2),matrix,d(v?video.width<<16:0),d(v?video.height<<16:0))
  const md=full('mdhd',0,z(8),d(v?90000:48000),d(n*unit),w(0x55c4),w(0))
  const hd=full('hdlr',0,z(4),txt(v?'vide':'soun'),z(12),txt('DemoCue'),u(0))
  const st=box('stbl',full('stsd',0,d(1),entry),full('stts',0,d(1),d(n),d(unit)),
   full('stsc',0,d(1),d(1),d(n),d(1)),full('stsz',0,d(0),d(n),...t.samples.map(d)),
   full('stco',0,d(1),d(offset)),v?full('stss',0,d(t.keys.length),...t.keys.map(d)):z(0))
  const minf=box('minf',v?full('vmhd',1,z(8)):full('smhd',0,z(4)),box('dinf',full('dref',0,d(1),full('url ',1))),st)
  return box('trak',tk,box('mdia',md,hd,minf))
 }
 const size=t=>t.samples.reduce((a,x)=>a+x,0)
 const moov=off=>box('moov',mvhd,track(video,1,off),audio?track(audio,2,off+size(video)):z(0))
 const header=moov(ftyp.length+moov(0).length+8)
 return new Blob([ftyp,header,d(8+tracks.reduce((a,t)=>a+size(t),0)),txt('mdat'),...tracks.flatMap(t=>t.payload)],{type:'video/mp4'})
}
