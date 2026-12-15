// Display only locally recorded outcomes. Links are constructed from validated video IDs.
const reportHistoryUI=(()=>{
 const t=(en,sv)=>document.documentElement.lang==='sv'?sv:en
 const status={saved:t('Saved','Sparad'),pending:t('Pending','Väntar på svar'),banned:t('Banned','Avstängd'),closed:t('Closed','Avslutad'),unknown:t('Unknown','Okänd')}
 const reason=r=>Array.from($('evCategory').options).find(o=>o.value===r.Reason)?.text||r.Reason||'—'
 const date=r=>new Date(r.Created).toLocaleString(document.documentElement.lang==='sv'?'sv-SE':'en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
 const box=cls=>{const b=el('div','');b.className=cls;return b}
 const btn=(s,fn)=>{const b=el('button',s);b.onclick=fn;return b}
 const options=(s,all=false)=>{if(all)s.add(new Option(t('All statuses','Alla statusar'),''));for(const [k,v] of Object.entries(status))s.add(new Option(v,k))}
 const link=(text,id,sec)=>{
  const a=el('a',text+' ↗')
  if(/^[\w-]{11}$/.test(id))a.href='https://youtu.be/'+id+(sec==null?'':'?t='+sec)
  a.target='_blank';a.rel='noopener noreferrer';return a
 }
 const failure=e=>e.message.trim()==='conflict'?t('History changed in another tab. Reopen Reports.','Historiken ändrades i en annan flik. Öppna Rapporter igen.'):t('Could not update local reports.','Kunde inte uppdatera lokala rapporter.')
 function metrics(list){
  const grid=box('localMetrics rhMetrics'),counts=new Map()
  for(const r of list){const k=reason(r);counts.set(k,(counts.get(k)||0)+1)}
  const highest=Math.max(0,...counts.values())
  const top=Array.from(counts).filter(x=>x[1]===highest).map(x=>x[0])
  for(const [k,v] of [[t('Total reports','Antal rapporter'),list.length],[status.pending,list.filter(r=>r.Status==='pending').length],[t('Recorded bans','Registrerade avstängningar'),list.filter(r=>r.Status==='banned').length],[t('Most common reason','Vanligaste orsak'),top.length>1?t('Tie','Delad förstaplats'):top[0]||'—']]){
   const card=box('metric');card.append(el('small',k),el('b',String(v)));grid.append(card)
  }
  return grid
 }
 async function dashboard(body){
  const section=box('rhDashboard');body.append(section)
  try{
   const list=await api('reports')
   if(!list.length){section.remove();return}
   const head=box('between')
   head.append(el('b',t('Reports · all time','Rapporter · hela perioden')),btn(t('View reports','Visa rapporter'),()=>$('navReports').click()))
   section.append(head,metrics(list))
  }catch{section.textContent=t('Report history unavailable.','Rapporthistoriken är inte tillgänglig.')}
 }
 async function page(body,items){
  let list
  try{list=await api('reports')}catch{body.textContent=t('Unable to read local reports.','Kunde inte läsa lokala rapporter.');return}
  const files=new Map(items.map(f=>[f.Key,f])),cards=box(''),filters=box('rhFilters'),rows=box(''),info=el('small','')
  const query=el('input',''),state=el('select',''),category=el('select','')
  query.id='rhSearch';query.type='search';query.autocomplete='off'
  query.placeholder=query.ariaLabel=t('Search players, SteamIDs, maps or notes','Sök spelare, SteamID, kartor eller anteckningar')
  options(state,true);state.id='rhFilter';state.ariaLabel=t('Status','Status')
  category.id='rhCategory';category.ariaLabel=t('Reason','Orsak')
  category.add(new Option(t('All reasons','Alla orsaker'),'*'))
  for(const o of $('evCategory').options)category.add(new Option(o.text,o.value))
  filters.append(query,state,category,info);rows.id='rhRows'
  body.append(cards,el('p',t('Statuses are entered manually. Reports stay on this device when a demo is deleted. Nothing is submitted automatically.','Status anges manuellt. Rapporter finns kvar på datorn när en demo tas bort. Inget skickas automatiskt.')),filters,rows)
  function draw(){
   cards.replaceChildren(metrics(list))
   const q=query.value.trim().toLowerCase()
   const found=list.slice().reverse().filter(r=>(!state.value||state.value===r.Status)&&(category.value==='*'||category.value===r.Reason)&&[r.Name,r.Player,mapName(r),r.Notes,r.Text,r.Context,reason(r)].some(x=>String(x).toLowerCase().includes(q)))
   info.textContent=found.length+' / '+list.length
   rows.replaceChildren()
   if(!found.length)rows.append(el('p',list.length?t('No matching reports.','Inga matchande rapporter.'):t('Open a demo and choose Save report in Report Creator to start your history.','Öppna en demo och välj Spara rapport i rapportverktyget för att börja.')))
   for(const r of found){
    const row=box('rhRow'),who=box('rhWho'),match=box('rhWho'),label=el('b',status[r.Status]||'—')
    label.className='rhStatus '+r.Status
    if(r.Days)label.textContent+=' · '+r.Days+t(' days',' dagar')
    who.append(el('b',r.Name||r.Player),el('small',date(r)))
    match.append(el('span',reason(r)),el('small',mapName(r)))
    const actions=box('tools'),op=btn(t('Open demo','Öppna demo'),()=>loadFile({name:files.get(r.Key).File},'open?key='+r.Key,r.Player))
    if(!files.has(r.Key)){op.disabled=true;op.textContent=t('Demo removed','Demo borttagen')}
    actions.append(op,btn(t('Details','Detaljer'),()=>details(r)))
    row.append(who,match,label,actions);rows.append(row)
   }
  }
  query.oninput=state.onchange=category.onchange=draw
  function details(r){
   const dialog=el('dialog','');dialog.id='rhDialog';dialog.setAttribute('aria-labelledby','rhTitle')
   const heading=el('h2',r.Name+' · '+mapName(r));heading.id='rhTitle'
   const report=el('pre',r.Text),links=box('tools'),marks=box('rhMarks'),msg=el('small','')
   msg.id='rhMsg';msg.setAttribute('role','status')
   links.append(btn(t('Copy report','Kopiera rapport'),()=>copy(r.Text,'rhMsg')))
   if(r.Video)links.append(link('YouTube',r.Video,null))
   for(const mark of r.Marks||[]){
    const line=box('rhMark')
    if(r.Video&&mark.Sec!=null)line.append(link('▶ '+window.replay.report.stamp(mark.Sec),r.Video,Math.max(0,mark.Sec-r.Lead)))
    line.append(el('span',mark.Label));marks.append(line)
   }
   const fields=box('rhFields'),state=el('select',''),days=el('input',''),notes=el('textarea','')
   const field=(s,x)=>{const l=el('label',s);l.append(x);return l}
   options(state);state.value=r.Status;state.id='rhStatus'
   days.type='number';days.id='rhDays';days.min=1;days.max=36500;days.value=r.Days||'';days.placeholder=t('Optional','Valfritt')
   const duration=field(t('Ban length in days','Avstängning i dagar'),days)
   state.onchange=()=>duration.hidden=state.value!=='banned';state.onchange()
   fields.append(field(t('Manual status','Manuell status'),state),duration)
   notes.id='rhNotes';notes.maxLength=2000;notes.rows=3;notes.autocomplete='off';notes.value=r.Notes
   const footer=box('between'),right=box('tools'),del=btn(t('Delete report','Radera rapport'),()=>submit(true)),save=btn(t('Save changes','Spara ändringar'),()=>submit(false))
   let sending=false
   function close(){
    if(sending)return
    const dirty=state.value!==r.Status||notes.value!==r.Notes||(state.value==='banned'&&Number(days.value)!==r.Days)
    if(!dirty||confirm(t('Discard unsaved changes?','Kasta osparade ändringar?')))dialog.close()
   }
   async function submit(remove){
    if(sending)return
    if(remove&&!confirm(t('Delete this report and its private notes? The demo will remain.','Radera rapporten och dess privata anteckningar? Demon finns kvar.')))return
    if(!remove&&state.value==='banned'&&!days.reportValidity())return
    sending=save.disabled=del.disabled=true
    try{
     list=await api(remove?'report-delete':'report-edit',JSON.stringify({ID:r.ID,Revision:r.Revision,Status:state.value,Days:state.value==='banned'?Number(days.value):0,Notes:notes.value}))
     dialog.close();draw()
    }catch(e){msg.textContent=failure(e)}
    finally{sending=save.disabled=del.disabled=false}
   }
   save.className='primary';del.className='rhDelete'
   right.append(btn(t('Close','Stäng'),close),save);footer.append(del,right)
   dialog.append(heading,el('small',reason(r)+' · '+date(r)+' · '+r.Player),report,links)
   if(r.Context&&!r.Text.includes(r.Context))dialog.append(el('p',r.Context))
   if(marks.childElementCount)dialog.append(marks)
   dialog.append(fields,field(t('Private notes','Privata anteckningar'),notes),msg,footer)
   dialog.oncancel=e=>{e.preventDefault();close()};dialog.onclose=()=>dialog.remove()
   document.body.append(dialog);dialog.showModal()
  }
  draw()
 }
 return {dashboard,page}
})()
