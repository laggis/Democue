// Merge duplicate freeze-time starts, but keep earlier played attempts seekable.
function cueRounds(raw,origin,end){
 let list=[]
 for(let item of raw||[]){
  if(item.Start>end)continue
  let s={...item},prior=list.at(-1)
  if(prior&&prior.Num===s.Num&&(!prior.Live&&!prior.End||prior.Start===s.Start)){
   s.Start=prior.Start;s.Live=s.Live||prior.Live
   list.pop()
  }
  list.push(s)
 }
 if(!list.length)list.push({Num:1,Start:origin,Live:origin})
 let seen=new Set(),earlier=0
 for(let i=list.length-1;i>=0;i--){
  let s=list[i]
  if(seen.has(s.Num)){s.before=true;earlier++}
  seen.add(s.Num)
 }
 let index=0
 for(let s of list)s.label=s.before?'P'+(++index):String(s.Num)
 return {list,count:seen.size,earlier}
}
