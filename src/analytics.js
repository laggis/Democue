// Build one record per player and completed live round. Array indices match Replay.IDs.
function cueAnalysis(rec,rounds,people){
 const detailed=rec.Version>=6,events=(rec.Events||[]).filter(e=>e.Kind==='kill').sort((a,b)=>a.Tick-b.Tick)
 const ids=new Map(rec.IDs.map((id,i)=>[id,i])),names=new Map()
 people.forEach((p,i)=>{if(p)names.set(p.Name,names.has(p.Name)?-1:i)})
 const resolve=(id,name)=>id?ids.get(id)??-1:names.get(name)??-1
 const rows=people.map(()=>[]),rate=rec.Rate||64,frames=rec.Frames
 let fi=0,ambiguous=0,total=0
 for(const [roundIndex,r] of rounds.entries()){
  // End is the decision tick. Damage and kills can continue until the next start.
  const cutoff=rounds[roundIndex+1]?.Start??Infinity
  if(r.before||!r.Live||!r.End||r.End<r.Live||![2,3].includes(r.Winner))continue
  total++
  const team=new Map(),stats=new Map(),last=new Map()
  function ensure(i,side){
   if(!people[i]||![2,3].includes(side))return
   if(!stats.has(i)){
    const row={i,r,side,k:0,d:0,a:0,hs:0,dmg:0,op:0,od:0,traded:0,clutch:0,attempt:0,won:side===r.Winner,kills:[],deaths:[],high:[],duels:[]}
    team.set(i,side);stats.set(i,row);rows[i].push(row)
   }
  }
  while(fi<frames.length&&frames[fi][0]<r.Start)fi++
  const first=fi
  while(fi<frames.length&&frames[fi][0]<cutoff){
   const f=frames[fi++]
   if(f[0]>=r.Live-rate)for(let j=1;j<f.length;j+=7)ensure(f[j],f[j+4])
  }
  const kills=events.filter(e=>e.Tick>=r.Live&&e.Tick<cutoff).map(e=>{
   const a=resolve(e.ActorID,e.Actor),v=resolve(e.TargetID,e.Target)
   ensure(a,e.ActorSide);ensure(v,e.TargetSide)
   if(v<0||(a<0&&e.Actor))ambiguous++
   return {e,a,v}
  })
  for(const h of rec.Hits||[])if(h.Tick>=r.Live&&h.Tick<cutoff){
   const q=stats.get(ids.get(h.ID));if(q)q.dmg+=h.Damage
  }
  const alive=new Set(team.keys()),dead=[],streak=new Map()
  let open=true,f=first
  const sideCount=s=>[...team.values()].filter(x=>x===s).length
  const reliable=sideCount(2)===5&&sideCount(3)===5&&kills.every(x=>stats.has(x.v))
  function highlight(q,label,from,to,kind){
   q.high.push({label,from,to,kind})
  }
  for(const {e,a,v} of kills){
   while(f<fi&&frames[f][0]<=e.Tick){
    const row=frames[f++]
    for(let n=1;n<row.length;n+=7)last.set(row[n],[row[n+1],row[n+2],row[0]])
   }
   function locate(id){
    const p=last.get(id);return p&&e.Tick-p[2]<=rate*.5?p:null
   }
   const q=stats.get(a),b=stats.get(v)
   if(!b||!alive.delete(v))continue
   b.d++;b.deaths.push(locate(v))
   if(q&&q.side!==b.side){
    q.duels.push({other:v,tick:e.Tick,win:true,hs:!!e.HS})
    b.duels.push({other:a,tick:e.Tick,win:false,hs:!!e.HS})
    q.k++;q.kills.push({t:e.Tick,xy:locate(a),hs:!!e.HS})
    if(open&&e.Tick<=r.End){q.op++;b.od++;open=false}
    const helper=stats.get(ids.get(e.AssistID))
    if(helper&&helper!==q&&helper.side===q.side)helper.a++
    for(const d of dead)if(d.by===v&&d.player.side===q.side&&e.Tick-d.tick<=rate*5)d.player.traded=1
    dead.push({by:a,player:b,tick:e.Tick})
    if(e.HS){
     q.hs++
     let run=streak.get(a)||[]
     run.push(e.Tick);streak.set(a,run)
     if(run.length===2)highlight(q,'2 HS',run[0],e.Tick,'hs')
     if(run.length>2){let h=q.high.at(-1);h.to=e.Tick;h.label=run.length+' HS'}
    }else streak.delete(a)
   }
   if(reliable&&e.Tick<=r.End){
    const same=[...alive].filter(id=>team.get(id)===b.side),n=alive.size-same.length
    if(same.length===1&&n>=1){
     const survivor=stats.get(same[0])
     if(!survivor.attempt){survivor.attempt=n;survivor.since=e.Tick}
    }
   }
  }
  for(const q of stats.values()){
   q.kast=Number(!!(q.k||q.a||!q.d||q.traded))
   if(q.k>=3)highlight(q,q.k===5?'ACE':q.k+'K',q.kills[0].t,q.kills.at(-1).t,'multi')
   if(q.attempt&&q.won){
    q.clutch=1
    if(q.attempt>=2)highlight(q,'1v'+q.attempt,q.since,r.End,'clutch')
   }
  }
 }
 cueEconomy(rec,rows)
 return {rows,detailed,total,ambiguous}
}
function cueSummary(rows,detailed){
 const sum=k=>rows.reduce((n,r)=>n+r[k],0),n=rows.length,k=sum('k')
 const ratio=(a,b)=>b?(a/b).toFixed(1):'—'
 const pct=(a,b)=>b?Math.round(a*100/b)+'%':'—'
 return {rounds:n,k,d:sum('d'),a:detailed?sum('a'):'—',adr:detailed?ratio(sum('dmg'),n):'—',kast:detailed?pct(sum('kast'),n):'—',hs:pct(sum('hs'),k),op:sum('op'),od:sum('od'),multi:rows.filter(r=>r.k>=2).length,clutch:sum('clutch')+' / '+rows.filter(r=>r.attempt).length}
}

// One candidate per completed round. Post-decision kills remain in match stats.
function cueMoments(rows,rounds,origin,end,rate,pad){
 const result=[]
 for(const q of rows){
  const r=q.r
  if(r.before||!r.Live||!r.End||![2,3].includes(r.Winner))continue
  const kills=q.kills.filter(k=>k.t>=r.Live&&k.t<=r.End&&k.t>=origin&&k.t<end)
  const count=kills.length,clutch=q.won&&q.clutch&&q.since>=origin&&r.End<=end?q.attempt:0
  let run=0,hs=0
  for(const k of kills){run=k.hs?run+1:0;hs=Math.max(hs,run)}
  const opening=!!q.op&&!!count
  if(count<2&&!clutch&&!opening&&!hs)continue
  const points=kills.map(k=>k.t)
  if(clutch)points.push(q.since,r.End)
  const left=Math.max(origin,r.Start),right=Math.min(end,rounds[rounds.indexOf(r)+1]?.Start??end)
  const cuts=[]
  for(const t of points.sort((a,b)=>a-b)){
   const a=Math.max(left,Math.floor(t-pad*rate)),b=Math.min(right,Math.ceil(t+pad*rate))
   if(b-a<rate)continue
   const prev=cuts.at(-1)
   if(prev&&a<=prev[1])prev[1]=Math.max(prev[1],b)
   else cuts.push([a,b])
  }
  // Split long continuous ranges without dropping the start of the play.
  const ranges=[]
  for(let [a,b] of cuts){
   while(b-a>60*rate){const m=Math.min(b-rate,a+Math.floor(60*rate));ranges.push([a,m]);a=m}
   ranges.push([a,b])
  }
  if(!ranges.length)continue
  result.push({q,count,clutch,hs,opening,focus:kills[0]?.t??q.since,cuts:ranges,score:(count===5?100:0)+clutch*12+count*9+hs*3+Number(opening)})
 }
 return result
}
function cueReel(list){
 const cuts=list.flatMap(m=>m.cuts).sort((a,b)=>a[0]-b[0])
 return cuts
}
function cueBest(list,allowed){
 const best=[]
 for(const m of list.slice().sort((a,b)=>b.score-a.score||a.q.r.Start-b.q.r.Start)){
  if(allowed(cueReel([...best,m])))best.push(m)
  if(best.length===6)break
 }
 return best
}

// Use one contemporaneous sample per round. Never fill gaps from another round.
function cueBuy(gear,cash,pistol){
 if(pistol)return 'pistol'
 if(gear>=20000)return 'full'
 if(gear<6000)return 'eco'
 return cash<5000?'force':'partial'
}
function cueEconomy(rec,rows){
 const samples=rec.Economy||[],hz=rec.Rate||64
 const byRound=new Map()
 for(const player of rows)for(const q of player){
  if(!byRound.has(q.r))byRound.set(q.r,[])
  byRound.get(q.r).push(q)
 }
 for(const [r,team] of byRound){
  const firstDeath=Math.min(...team.flatMap(q=>q.duels.map(d=>d.tick)),r.End)
  const snap=samples.filter(s=>s[0]>=r.Start&&s[0]<firstDeath&&Math.abs(s[0]-r.Live)<=hz*.6)
    .sort((a,b)=>Math.abs(a[0]-r.Live)-Math.abs(b[0]-r.Live))[0]
  if(!snap)continue
  const values=new Map()
  for(let j=1;j+2<snap.length;j+=3){
   const cash=snap[j+1],gear=snap[j+2]
   if(Number.isFinite(cash)&&cash>=0&&Number.isFinite(gear)&&gear>=0)values.set(snap[j],{cash,gear})
  }
  for(const q of team)q.money=values.get(q.i)
  const pistol=r.Num===1||r.Num===13&&team.some(q=>rows[q.i].some(prev=>prev.r.Num===12&&prev.side!==q.side))
  const sides={}
  for(const s of [2,3]){
   const five=team.filter(q=>q.side===s)
   if(five.length!==5||five.some(q=>!q.money))continue
   const sum=k=>five.reduce((acc,q)=>acc+q.money[k],0)
   const cash=sum('cash'),gear=sum('gear')
   sides[s]={gear,cash,kind:cueBuy(gear,cash,pistol)}
  }
  for(const q of team){q.teamBuy=sides[q.side];q.enemyBuy=sides[5-q.side]}
 }
}
function cueOpponents(rows,all){
 const sides=new Map(rows.map(q=>[q.r,q.side])),out=[]
 for(const [i,player] of all.entries()){
  const shared=player.filter(q=>sides.has(q.r)&&sides.get(q.r)!==q.side)
  if(!shared.length)continue
  const events=rows.flatMap(q=>q.duels.filter(d=>d.other===i).map(d=>({...d,q})))
  const k=events.filter(d=>d.win).length
  out.push({i,events,k,d:events.length-k,hs:events.filter(d=>d.win&&d.hs).length,rounds:shared.length})
 }
 return out.sort((a,b)=>b.events.length-a.events.length||a.i-b.i)
}
