// Stable sorting preserves the active order for regular matches and older
// favorites that predate StarredAt. Keep the underlying catalog chronological.
function favoritesFirst(a,b){
 return Number(!!b.Star)-Number(!!a.Star)||(a.Star?(b.StarredAt||0)-(a.StarredAt||0):0)
}
async function toggleFavorite(item){
 const state=await api('star?key='+item.Key)
 for(const target of [item,catalog.find(x=>x.Key===item.Key)]){
  if(target){target.Star=state.Star;target.StarredAt=state.StarredAt||0}
 }
 return state
}
// The match owns its labels. Removing the last membership removes an empty collection.
const smartLibrary=(()=>{
 const sv=document.documentElement.lang==='sv',t=(en,se)=>sv?se:en
 const colors={teal:'#61dbce',blue:'#82baff',purple:'#c2a1ff',orange:'#ffba78',pink:'#f795b1',green:'#98da81'}
 const palette=Object.keys(colors),lower=s=>s.trim().toLowerCase()
 let sources={}
 const group=el('select','')
 group.id='slGroup';group.setAttribute('aria-label',t('Collection','Samling'))
 const more=el('button',''),panel=el('div','')
 more.id='slMore';panel.id='slFilters';panel.hidden=true;more.setAttribute('aria-controls',panel.id)
 more.setAttribute('aria-expanded','false')
 more.onclick=()=>{panel.hidden=!panel.hidden;more.setAttribute('aria-expanded',String(!panel.hidden));update()}
 $('reload').before(group,more);$('filters').append(panel)
 function field(id,title,type){
  const label=el('label',title),node=el(type==='select'?'select':'input','')
  if(type!=='select')node.type=type
  node.id=id;label.append(node);panel.append(label);return node
 }
 const folder=field('slFolder',t('Demo folder','Demomapp'),'select')
 const tag=field('slTag',t('Tag','Tagg'),'select')
 const from=field('slFrom',t('Imported from','Importerad från'),'date'),to=field('slTo',t('Through','Till och med'),'date')
 const length=field('slDuration',t('Replay length','Replaylängd'),'select')
 const marked=field('slMarked',t('Saved content','Sparat innehåll'),'select')
 for(const [i,v] of [t('All lengths','Alla längder'),'< 15 min','15 – < 30 min','30 – < 45 min','≥ 45 min',t('Unknown','Okänd')].entries())length.add(new Option(v,i||''))
 for(const [i,v] of [t('All matches','Alla matcher'),t('With bookmarks','Med bokmärken'),t('With notes','Med anteckningar'),t('Notes & bookmarks','Anteckningar och bokmärken'),t('In progress','Påbörjade repriser')].entries())marked.add(new Option(v,i||''))
 const inputs=[group,folder,tag,from,to,length,marked]
 for(const node of inputs)node.onchange=()=>render()
 const clear=el('button',t('Clear filters','Rensa filter'))
 clear.onclick=()=>{for(const n of inputs)n.value='';$('find').value=$('mapFilter').value='';render()}
 const hint=el('small',t('Search by player or SteamID64 above. Older matches get a duration when opened.','Sök efter spelare eller SteamID64 ovan. Äldre matcher får en längd när de öppnas.'))
 panel.append(clear,hint)
 function options(node,title,entries){
  const old=node.value
  node.replaceChildren(new Option(title,''))
  for(const [k,v] of entries)node.add(new Option(v,k))
  if(entries.has(old))node.value=old
 }
 function groups(){
  const m=new Map()
  for(const i of catalog)for(const c of i.Collections||[])m.set(lower(c.Name),c)
  return m
 }
 // Refresh replaces the catalog. Only the favorite flag mutates in place.
 let indexed=null
 const searchText=new WeakMap()
 function contains(item,q){
  if(!q)return true
  let fields=searchText.get(item)
  if(!fields){
   fields=[item.File,item.Map,...(item.Names||[]),...(item.Tags||[]),...(item.Collections||[]).map(c=>c.Name)].map(v=>String(v??'').toLowerCase())
   searchText.set(item,fields)
  }
  return fields.some(v=>v.includes(q))
 }
 function rebuildOptions(){
  const filter=$('mapFilter')
  const maps=new Set([...new Set(catalog.map(mapName))].sort())
  const old=filter.value
  filter.length=1
  for(const name of maps)filter.add(new Option(name,name))
  filter.value=maps.has(old)?old:''
  const names=new Map(),tags=new Map(),dirs=new Map()
  for(const [k,c] of groups())names.set(k,c.Name)
  for(const i of catalog){
   for(const v of i.Tags||[])tags.set(lower(v),v)
   if(i.Source&&sources[i.Source])dirs.set(i.Source,sources[i.Source])
   else dirs.set('unknown',t('Other / unknown','Annan / okänd'))
  }
  options(group,t('All collections','Alla samlingar'),names)
  options(tag,t('All tags','Alla taggar'),tags)
  options(folder,t('All folders','Alla mappar'),dirs)
  indexed=catalog
 }
 function update(){
  if(indexed!==catalog)rebuildOptions()
  folder.title=folder.selectedOptions[0].textContent
  const n=inputs.slice(1).filter(x=>x.value).length
  more.textContent=t('Filters','Filter')+(n?' · '+n:'')+(panel.hidden?' ▾':' ▴')
  more.classList.toggle('slActive',!!n)
  return inputs.map(x=>x.value).join('|')
 }
 const day=ms=>{const d=new Date(ms);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
 function matches(i){
  if(group.value&&!i.Collections?.some(c=>lower(c.Name)===group.value))return false
  if(tag.value&&!i.Tags?.some(v=>lower(v)===tag.value))return false
  if(folder.value&&folder.value!==(sources[i.Source]?i.Source:'unknown'))return false
  if(from.value&&day(i.Imported)<from.value||to.value&&day(i.Imported)>to.value)return false
  if(length.value&&+length.value!==(i.Duration>0?Math.min(4,1+Math.floor(i.Duration/900)):5))return false
  if(!marked.value)return true
  const pins=Object.values(i.Pins||{}).some(p=>p?.length)
  return !marked.value||[true,pins,i.Note,pins&&i.Note,i.ResumeTick][+marked.value]
 }
 const dialog=el('dialog','');dialog.id='slDialog';dialog.setAttribute('aria-labelledby','slTitle');document.body.append(dialog)
 function edit(i){
  const selected=new Map((i.Collections||[]).map(c=>[lower(c.Name),c])),all=groups()
  for(const [Name,Color] of [['Pro Players','blue'],[t('Matches to study','Matcher att studera'),'teal'],[t('Reports','Rapporter'),'pink'],[t('Utility practice','Utilityträning'),'orange']]){
   if(!all.has(lower(Name)))all.set(lower(Name),{Name,Color})
  }
  const title=el('h2',t('Organize match','Ordna match'));title.id='slTitle'
  const choices=el('div','');choices.className='slChoices'
  function paint(){
   choices.replaceChildren()
   for(const [k,c] of all){
    const button=el('button',(selected.has(k)?'✓ ':'+ ')+c.Name)
    button.style.color=colors[c.Color];button.setAttribute('aria-pressed',String(selected.has(k)))
    button.onclick=()=>{selected.has(k)?selected.delete(k):selected.set(k,c);paint();choices.children[[...all.keys()].indexOf(k)].focus()}
    choices.append(button)
   }
  }
  paint()
  const line=el('div',''),name=el('input',''),color=el('select',''),add=el('button',t('Add','Lägg till'))
  line.className='slRow';name.id='slName';name.maxLength=48;name.placeholder=t('New collection','Ny samling');name.setAttribute('aria-label',name.placeholder)
  color.id='slColor';color.setAttribute('aria-label',t('Color','Färg'))
  palette.forEach((v,j)=>color.add(new Option((sv?['Turkos','Blå','Lila','Orange','Rosa','Grön']:['Teal','Blue','Purple','Orange','Pink','Green'])[j],v)))
  color.onchange=()=>color.style.color=colors[color.value];color.onchange()
  line.append(name,color,add)
  const error=el('small','');error.setAttribute('role','alert')
  function create(){
   const k=lower(name.value)
   if(!k||k.includes(',')){error.textContent=t('Enter a name without commas.','Ange ett namn utan kommatecken.');return false}
   if(!all.has(k))all.set(k,{Name:name.value.trim(),Color:color.value})
   selected.set(k,all.get(k));name.value='';error.textContent='';paint();return true
  }
  add.onclick=create;name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();create()}}
  const label=el('label',t('Tags · separate with commas','Taggar · separera med kommatecken')),tags=el('input','')
  tags.id='slTags';tags.placeholder='Mirage, AWP, Tournament';tags.value=(i.Tags||[]).join(', ');label.append(tags)
  const actions=el('div',''),cancel=el('button',t('Cancel','Avbryt')),save=el('button',t('Save','Spara'))
  save.className='primary';save.id='slSave';cancel.onclick=()=>dialog.close();actions.className='slRow';actions.append(cancel,save)
  save.onclick=async()=>{
   if(name.value.trim()&&!create())return
   const values=new Map()
   for(const s of tags.value.split(','))if(s.trim()&&!values.has(lower(s)))values.set(lower(s),s.trim())
   if(selected.size>32||values.size>32||[...values.values()].some(s=>s.length>48)){error.textContent=t('Use up to 32 collections and 32 tags, each up to 48 characters.','Använd högst 32 samlingar och 32 taggar med högst 48 tecken vardera.');return}
   save.disabled=true
   try{
    await api('organize?key='+i.Key,JSON.stringify({Collections:[...selected.values()],Tags:[...values.values()]}))
    await refresh();dialog.close()
   }catch{error.textContent=t('Could not save. Try again.','Kunde inte spara. Försök igen.')}finally{save.disabled=false}
  }
  dialog.replaceChildren(title,el('small',i.File),el('h3',t('Collections','Samlingar')),choices,line,label,error,actions)
  dialog.showModal()
 }
 function decorate(i,details,tools){
  const list=el('div','');list.className='slBadges'
  for(const c of i.Collections||[]){const b=el('span',c.Name);b.style.color=colors[c.Color];list.append(b)}
  for(const v of i.Tags||[])list.append(el('span','#'+v))
  if(i.Duration>0)list.append(el('small',time(i.Duration)))
  if(i.ResumeTick>0){
   const b=el('button','▷ '+t('Continue ','Fortsätt ')+time(i.ResumeSeconds))
   b.onclick=e=>{e.stopPropagation();loadFile({name:i.File},'open?key='+i.Key,null,false,false,true)}
   list.append(b)
  }
  if(list.childElementCount)details.append(list)
  const b=el('button','');b.className='slEdit';b.title=t('Organize match','Ordna match');b.setAttribute('aria-label',b.title)
  b.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 3h9l10 10-9 9L3 12Z"/><circle cx="8" cy="8" r="1.6"/></svg>'
  b.onclick=()=>edit(i);tools.append(b)
 }
 return {update,matches,contains,decorate,setSources:s=>{
  const next=s||{}
  if(JSON.stringify(sources)!==JSON.stringify(next))indexed=null
  sources=next
 }}
})()

// Peaks are immutable for a decoded track. Keep just the visible envelope.
// The audio clock excludes gaps. Only recorded marker starts have exact ticks.
const voiceTimeline=(()=>{
 const sv=document.documentElement.lang==='sv',preview=el('span',''),row=el('div','')
 preview.id='voiceHint';preview.hidden=true;$('scope').append(preview)
 row.id='voiceNeighbors';$('overview').after(row)
 const label=m=>'R'+m.Round+' · '+time(Math.max(0,m.Time))+' · Tick '+m.Tick
 function update(m){
  const list=selected.Marks,i=list.indexOf(m)
  row.replaceChildren()
  for(const [delta,title] of [[-1,sv?'‹ Föregående':'‹ Previous'],[1,sv?'Nästa ›':'Next ›']]){
   const n=list[i+delta]
   if(!n)continue
   const b=el('button',title+'  '+label(n))
   b.type='button'
   b.classList.toggle('roundJump',n.Round!==m.Round)
   b.onclick=()=>{audio.pause();seek(n.Offset)}
   row.append(b)
  }
  const box=$('marks'),btn=m.btn
  if(btn&&box.clientHeight){
   const b=btn.getBoundingClientRect(),r=box.getBoundingClientRect()
   if(b.top<r.top||b.bottom>r.bottom)box.scrollTop+=b.top-r.top-(r.height-b.height)/2
  }
 }
 function paintSegments(c,x,w,h,m){
  let labelEnd=-6,previous
  c.save()
  for(let i=0;i<selected.Marks.length;i++){
   const a=selected.Marks[i],left=x(a.Offset)
   if(left>w)break
   const end=x(selected.Marks[i+1]?.Offset??selected.Seconds)
   const change=previous!==a.Round
   previous=a.Round
   if(end<0)continue
   if(a===m){
    c.fillStyle='#57dfdc22';c.fillRect(left,19,end-left,h-19)
    c.fillStyle='#67e4df';c.fillRect(left,h-4,end-left,4)
   }
   if(left<0)continue
   if(!change){
    c.fillStyle='#8496a7';c.fillRect(left,h-6,1,6)
    continue
   }
   // Keep pointers and labels on separate rows so close rounds stay distinct.
   const pos=Math.max(4,Math.min(w-4,left))
   c.fillStyle='#c2cfdb'
   c.beginPath();c.moveTo(pos-3,35);c.lineTo(pos+3,35);c.lineTo(pos,39);c.fill()
   const text='R'+a.Round,width=c.measureText(text).width
   const start=Math.max(4,Math.min(w-width-4,pos-width/2))
   if(start>=labelEnd+6&&start+width<=w){
    c.fillStyle='#d3dfe9';c.fillText(text,start,31);labelEnd=start+width
   }
  }
  c.restore()
 }
 function hide(){preview.hidden=true}
 wave.addEventListener('pointermove',e=>{
  if(!selected?.Seconds||drag||e.pointerType==='touch')return hide()
  const t=pointer(e),m=at(t)
  if(!m)return hide()
  preview.textContent=stamp(t)+(sv?' · Segmentstart ':' · Segment start ')+label(m)
  preview.hidden=false
  const b=wave.getBoundingClientRect()
  preview.style.left=clamp(e.clientX-b.left-preview.offsetWidth/2,0,Math.max(0,b.width-preview.offsetWidth))+'px'
 })
 for(const event of ['pointerleave','pointerdown','pointercancel'])wave.addEventListener(event,hide)
 return {update,paintSegments,hide}
})()
function waveformBars(values,start,length,width){
 const bars=new Float64Array(Math.ceil(width/3))
 for(let i=0;i<width;i+=3){
  const lo=Math.floor((start+i*length/width)*200)
  const hi=Math.min(values.length,Math.ceil((start+(i+3)*length/width)*200))
  let v=0
  for(let j=lo;j<hi;j++)v=Math.max(v,values[j])
  bars[i/3]=Math.max(1,53*Math.sqrt(v))
 }
 return bars
}
let visibleWave,trackRequest
function releaseTrack(){
 trackRequest?.abort()
 trackRequest=visibleWave=null
}
function drawWave(context,values,start,length,width,position){
 let w=visibleWave
 if(!w||w.values!==values||w.start!==start||w.length!==length||w.width!==width)
  w=visibleWave={values,start,length,width,bars:waveformBars(values,start,length,width)}
 context.fillStyle='#61d6df'
 let played=true
 for(let i=0;i<width;i+=3){
  if(played&&i>=position){context.fillStyle='#50728c';played=false}
  const a=w.bars[i/3]
  context.fillRect(i,79-a,2,a*2)
 }
}
