// Build one record per player and completed live round. Array indices match Replay.IDs.
function cueAnalysis(rec,rounds,people){
 const detailed=rec.Version>=6,events=(rec.Events||[]).filter(e=>e.Kind==='kill').sort((a,b)=>a.Tick-b.Tick)
 const ids=new Map(rec.IDs.map((id,i)=>[id,i])),names=new Map()
 people.forEach((p,i)=>{if(p)names.set(p.Name,names.has(p.Name)?-1:i)})
 const resolve=(id,name)=>id?ids.get(id)??-1:names.get(name)??-1
 const trades=new Map(),rows=people.map(()=>[]),rate=rec.Rate||64,frames=rec.Frames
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
  for(const q of stats.values())q.clutchKnown=reliable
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
   b.deathTick=e.Tick;b.d++;b.deaths.push(locate(v))
   if(q&&q.side!==b.side){
    q.duels.push({other:v,tick:e.Tick,win:true,hs:!!e.HS})
    b.duels.push({other:a,tick:e.Tick,win:false,hs:!!e.HS})
    q.k++;q.kills.push({t:e.Tick,xy:locate(a),hs:!!e.HS})
    if(open&&e.Tick<=r.End){q.op++;b.od++;open=false}
    const helper=stats.get(ids.get(e.AssistID))
    if(helper&&helper!==q&&helper.side===q.side)helper.a++
    for(const d of dead)if(d.by===v&&d.player.side===q.side&&e.Tick-d.tick<=rate*5){
     d.player.traded=1
     if(e.Tick>r.End)continue
     d.player.answered=e.Tick
     if(!trades.has(e)){
      trades.set(e,{by:a,victims:[]})
      q.tradeKills=(q.tradeKills||0)+1
     }
     trades.get(e).victims.push(d.player.i)
    }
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
 return {rows,detailed,total,ambiguous,trades}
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

// Live-round metrics stop at the decision tick. A single reply can cover several deaths.
function cueIntel(rows){
 const groups=new Map(),clutches=Array.from({length:5},()=>[])
 let kills=0,answered=0,deaths=0,won=0
 for(const q of rows){
  const key=q.teamBuy?.kind||'unknown'
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(q)
  if(q.attempt>=1&&q.attempt<=5)clutches[q.attempt-1].push(q)
  kills+=q.tradeKills||0
  answered+=Number(q.answered!=null)
  deaths+=Number(q.duels.some(d=>!d.win&&d.tick<=q.r.End))
  won+=Number(q.won)
 }
 return {groups,clutches,kills,answered,deaths,won}
}
function cueTimeline(q,events,trades){
 const live=q.r.Live,end=q.r.End
 const out=[{tick:live,kind:'start'}]
 for(const e of events){
  if(e.Tick<live||e.Tick>end)continue
  out.push({tick:e.Tick,kind:e.Kind,e,trade:trades.get(e)})
 }
 if(q.attempt)out.push({tick:q.since,kind:'clutch'})
 out.push({tick:end,kind:'end'})
 return out.sort((a,b)=>a.tick-b.tick)
}

// Gear is delta encoded. Require a recent living frame in the same round.
function cueUtility(rec,rows,i){
 const id=rec.IDs[i],events=[],actions=(rec.Actions||[]).filter(e=>e.ID===id)
 const gear=rec.Gear?.[i]||[],frames=rec.Frames||[],hz=rec.Rate||64
 const last=(list,t,key)=>{
  let lo=0,hi=list.length
  while(lo<hi){const m=(lo+hi)>>1;if(key(list[m])<t)lo=m+1;else hi=m}
  return lo-1
 }
 for(const q of rows){
  const group=actions.filter(e=>e.Tick>=q.r.Live&&e.Tick<=q.r.End)
  for(const e of group)events.push({...e,q})
  const t=q.deathTick
  if(!(t>=q.r.Live&&t<=q.r.End))continue
  let sample
  for(let n=last(frames,t,f=>f[0]);n>=0;n--){
   const f=frames[n]
   if(f[0]<q.r.Live||t-f[0]>hz*.5)break
   for(let j=1;j<f.length;j+=7)if(f[j]===i&&f[j+4]===q.side){sample=f[0];break}
   if(sample!=null)break
  }
  let items=null
  if(sample!=null&&!group.some(e=>e.Kind==='throw'&&e.Tick>sample&&e.Tick<=t)){
   const g=gear[last(gear,sample+1,x=>x.Tick)]
   if(g?.Tick>=q.r.Start&&Number.isInteger(g.Utility)){
    items=[]
    for(const [bit,key] of [[1,'smoke'],[2,'flash'],[4,'flash'],[8,'he'],[16,'fire'],[32,'fire'],[64,'decoy']])if(g.Utility&bit)items.push(key)
   }
  }
  events.push({Tick:t,q,Kind:'left',items})
 }
 return events.sort((a,b)=>a.Tick-b.Tick)
}
function cueUtilitySummary(events){
 const thrown={},damage={},left=events.filter(e=>e.Kind==='left'),known=left.filter(e=>e.items!=null)
 const flashes={}
 for(const key of ['enemy','team','self']){
  const list=events.filter(e=>e.Kind==='blind'&&e.Relation===key)
  flashes[key]={hits:list.length,unique:new Set(list.map(e=>e.Target).filter(Boolean)).size,
   ms:list.every(e=>e.Amount>0)?list.reduce((v,e)=>v+e.Amount,0):null}
 }
 for(const e of events){
  if(e.Kind==='throw')thrown[e.Type]=(thrown[e.Type]||0)+1
  if(e.Kind==='damage'&&e.Relation==='enemy')damage[e.Type]=(damage[e.Type]||0)+e.Amount
 }
 return {thrown,damage,flashes,deaths:left.length,samples:known.length,unused:known.reduce((n,e)=>n+e.items.length,0)}
}

// Store only per-match totals. Ratios use the combined denominators.
function cueInsightTotals(rows){
 const sum=k=>rows.reduce((n,q)=>n+q[k],0)
 return {n:rows.length,k:sum('k'),d:sum('d'),hs:sum('hs'),kast:sum('kast'),dmg:sum('dmg'),clutch:sum('clutch'),attempts:rows.filter(q=>q.attempt).length,won:sum('won')}
}
function cueInsightRates(list){
 const sum=k=>list.reduce((n,q)=>n+q[k],0),n=sum('n'),k=sum('k')
 return {adr:n?sum('dmg')/n:null,kpr:n?k/n:null,kast:n?100*sum('kast')/n:null,hs:k?100*sum('hs')/k:null,win:n?100*sum('won')/n:null}
}
function cueInsightFiles(files,current,id,sameMap){
 const here=files.find(f=>f.Key===current.Key)
 if(!here||!id||id==='0')return []
 return files.filter(f=>f.Key!==here.Key&&f.Imported<here.Imported&&(!sameMap||f.Map===here.Map)&&f.Names?.some(name=>name.endsWith(' '+id))).sort((a,b)=>b.Imported-a.Imported)
}
function cueInsightHistory(m,id){
 const rec=m.Replay,i=rec?.IDs?.indexOf(id)
 if(!(i>=0)||!(rec.Version>=6)||!rec.Frames?.length||!m.Players[id])return null
 const first=rec.Frames[0][0],last=rec.Frames.at(-1)[0]
 const list=cueRounds(rec.Rounds,first,last).list
 const a=cueAnalysis(rec,list,rec.IDs.map(key=>m.Players[key]))
 if(a.ambiguous)return null
 const rows=a.rows[i]
 return [0,2,3].map(side=>cueInsightTotals(rows.filter(q=>!side||q.side===side)))
}
function cueInsightSpread(rows){
 if(!rows.length)return null
 const avg=rows.reduce((v,q)=>v+q.dmg,0)/rows.length
 const sd=Math.sqrt(rows.reduce((v,q)=>v+(q.dmg-avg)**2,0)/rows.length)
 const ranked=rows.slice().sort((a,b)=>b.dmg-a.dmg||b.k-a.k||a.d-b.d)
 return {avg,sd,ranked}
}
