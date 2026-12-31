// Stable local review identifiers contain neither names nor transcript excerpts.
function reviewKey97(kind,parts){
 const value=JSON.stringify(parts)
 let a=2166136261,b=5381
 for(let i=0;i<value.length;i++){
  const c=value.charCodeAt(i)
  a=Math.imul(a^c,16777619)
  b=Math.imul(b,33)^c
 }
 return kind+[a,b].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('')
}
function priority97(e){
 if(e.done)return 0
 if(e.kind==='afk')return 1
 if(e.cue||e.caution||e.comparison==='conflict')return 1
 if(e.tags?.some(t=>t==='threat'||t==='slur')||e.comparison==='agree'||e.signal>=.8&&!e.only)return 3
 return 2
}
function onlyAI97(text,result){
 return !!result&&!result.cut&&!gameCue96(text)&&Math.max(...result.scores)>=.8
}
const review97=(()=>{
 const ids=new WeakMap(),saving=new WeakMap()
 let redraw,dirty=false,owner
 function bind(obj,kind,parts){
  const key=reviewKey97(kind,parts)
  ids.set(obj,key)
  return data?.Review97?.[key]===true
 }
 function note(){
  const s=saving.get(data)
  return s?.failed?tr('Some changes could not be saved.','Vissa ändringar kunde inte sparas.'):s?.n?tr('Saving…','Sparar…'):tr('Reviewed marks are stored locally. Voice marks return after a matching scan.','Granskningar sparas lokalt. Röstmarkeringar visas efter en matchande skanning.')
 }
 function save(objects,checked){
  const m=data
  if(!m?.Key)return
  const keys=[...new Set(objects.map(o=>ids.get(o)).filter(Boolean))]
  if(!keys.length)return
  const marks=m.Review97??={}
  for(const key of keys)if(checked)marks[key]=true;else delete marks[key]
  const s=saving.get(m)||{n:0,failed:false}
  saving.set(m,s)
  for(let i=0;i<keys.length;i+=256){
   const body=JSON.stringify({Keys:keys.slice(i,i+256),Checked:checked})
   s.n++
   pending=pending.then(()=>api('review-marks?key='+m.Key,body)).catch(()=>{s.failed=true}).finally(()=>{
    s.n--
    if(m===data&&$('reviewSave97'))$('reviewSave97').textContent=note()
   })
  }
 }
 function schedule(chatChanged=false){
  if(owner!==data){owner=data;dirty=false}
  dirty||=chatChanged
  if(redraw)return
  redraw=setTimeout(()=>{
   redraw=null
   if(!data||owner!==data)return
   if(dirty&&chatMatch===data){
    dirty=false
    const box=$('chat'),top=box.scrollTop
    const focused=document.activeElement,line=data.Chat.find(x=>chatTargets.get(x)?.contains(focused))
    renderMatchChat(data,true)
    box.scrollTop=top
    if(line)chatTargets.get(line)?.querySelector(focused.tagName)?.focus({preventScroll:true})
   }
   matchViews.updateSummary()
  },400)
 }
 return {bind,save,note,schedule,reset(){clearTimeout(redraw);redraw=null;dirty=false;owner=null}}
})()
