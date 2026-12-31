// Matchroom URLs are parsed as text only. The only external navigation is
// the user's ordinary link click. No FACEIT requests, embeds or credentials.
function roomCode(input){
 const text=input.trim()
 const re=/^([1-9]\d{0,3}-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i
 if(re.test(text))return text.toLowerCase()
 if(!/^(?:https:\/\/)?(?:www\.)?faceit\.com\//i.test(text)||/[\\\s]/.test(text))return ''
 try{
  const url=new URL(/^https:/i.test(text)?text:'https://'+text)
  const m=url.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?cs2\/room\/([^/]+)(?:\/.*)?$/i)
  return m&&re.test(m[1])?m[1].toLowerCase():''
 }catch{return ''}
}
function roomFile(name,id){
 if(!id||!name.toLowerCase().startsWith(id))return false
 return /^(?:-\d+){0,3}(?: \(\d+\))?\.dem(?: \(\d+\))?(?:\.(?:zst|bz2|gz))?$/i.test(name.slice(id.length))
}
function demoRoomID(name){
 if(typeof name!=='string')return ''
 const id=roomCode(name.split('-').slice(0,6).join('-').split(/[ .]/)[0])
 return id&&roomFile(name,id)?id:''
}
function setDemoRoomLink(link,name){
 const id=demoRoomID(name)
 link.hidden=!id
 if(id)link.href='https://www.faceit.com/en/cs2/room/'+id
 else link.removeAttribute('href')
}
function selfSummary(m,id){
 const p=m.Players?.[id]
 if(!p)return null
 const diff=p.Side===3?m.CT-m.T:p.Side===2?m.T-m.CT:0
 const result={id,k:p.K,d:p.D,h:p.HS,dmg:p.Damage,rounds:m.CT+m.T,w:+(diff>0),l:+(diff<0),kr:0,kast:0}
 const replay=m.Replay
 if(replay?.Version>=6&&replay.Frames?.length&&replay.IDs.includes(id)){
  const rounds=cueRounds(replay.Rounds,replay.Frames[0][0],replay.Frames.at(-1)[0]).list
  const analysis=cueAnalysis(replay,rounds,replay.IDs.map(key=>m.Players[key]))
  const rows=analysis.rows[replay.IDs.indexOf(id)]
  if(!analysis.ambiguous){result.kr=rows.length;result.kast=rows.reduce((a,r)=>a+r.kast,0)}
 }
 return result
}
function totals(rows){
 const sum={k:0,d:0,h:0,dmg:0,rounds:0,kr:0,kast:0,w:0,l:0}
 for(const r of rows)for(const k in sum)sum[k]+=r[k]||0
 return sum
}
const finder=(()=>{
 const sv=document.documentElement.lang==='sv',t=(en,se)=>sv?se:en
 const tab=el('button',''),page=el('section','')
 tab.id='navFaceit';tab.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m16 16 5 5"/></svg>FACEIT'
 $('navdl').after(tab)
 const dash=el('button',t('Dashboard','Min översikt'))
 dash.id='navDash';$('navlib').after(dash)
 dash.insertAdjacentHTML('afterbegin','<svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 14V9M7 14V2M12 14V6"/></svg>')
 const reports=el('button',t('Reports','Rapporter'))
 reports.id='navReports';dash.after(reports)
 reports.insertAdjacentHTML('afterbegin','<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h10l4 4v14H5z M14 3v6h5 M9 13h6 M9 17h4"/></svg>')
 let globalView=false
 page.id='faceitFinder';page.hidden=true;$('gallery').prepend(page)
 page.innerHTML=`<article><div class=ffHead><h1>FACEIT Demo Finder</h1><small>${t('Local import','Lokal import')}</small></div>
 <div class=ffBody><label for=ffInput>${t('CS2 matchroom link or match ID','Länk till CS2-matchrummet eller match-ID')}</label>
 <div class=ffLine><input id=ffInput type=text spellcheck=false autocomplete=off maxlength=2048 placeholder="https://www.faceit.com/en/cs2/room/1-…">
 <button id=ffFind class=primary>${t('Find demo','Hitta demo')}</button></div>
 <div id=ffStatus role=status></div>
 <div id=ffChoice hidden><div class=ffLine><a id=ffRoom target=_blank rel="noopener noreferrer" referrerpolicy=no-referrer>${t('Open matchroom','Öppna matchrum')} ↗</a><button id=ffStop>${t('Stop watching','Sluta bevaka')}</button></div><div id=ffFiles></div></div>
 <div class=ffPath><small>${t('Demo folders','Demomappar')}</small><code id=ffFolder></code><button id=ffPrefs>${t('Change folders','Ändra mappar')}</button></div></div></article>
 <div class=ffSteps>
 <div><b>01</b><strong>${t('Paste a match link','Klistra in en matchlänk')}</strong><p>${t('Find demo checks your library and watches your folders for one match.','Hitta demo söker i biblioteket och bevakar mapparna för en enda match.')}</p></div>
 <div><b>02</b><strong>${t('Download on FACEIT','Ladda ner på FACEIT')}</strong><p>${t('Open the matchroom and use Watch Demo if available. Save the original filename in one of the folders above.','Öppna matchrummet och välj Watch Demo om det finns. Spara filen med originalnamnet i någon av mapparna ovan.')}</p></div>
 <div><b>03</b><strong>${t('Return to DemoCue','Tillbaka till DemoCue')}</strong><p>${t('Keep this tab open. One matching file opens automatically. Choose a file if several match.','Låt fliken vara öppen. En matchande fil öppnas automatiskt. Vid flera träffar väljer du själv fil.')}</p></div></div>
 <p class=ffNote>${t('Independent tool. DemoCue reads filenames locally and never accesses your FACEIT account. Only import demos you have permission to use.','Fristående verktyg. DemoCue läser filnamn lokalt och får ingen åtkomst till ditt FACEIT-konto. Importera bara demos som du har rätt att använda.')}</p>`
 const input=$('ffInput'),status=$('ffStatus'),choices=$('ffChoice'),files=$('ffFiles')
 let active=false,epoch=0,timer=0,id='',previous='',since=0,watched=''
 const path=()=>[window.deviceOptions.Custom.Folder||window.deviceOptions.DefaultFolder,...(window.deviceOptions.Custom.ExtraFolders||[])].join(' · ')
 // Only library records with a recognized local match filename appear here.
 const singles=el('div','')
 while(page.firstChild)singles.append(page.firstChild)
 const menu=el('div',''),view=el('article','')
 menu.id='localTabs';view.id='localView';page.append(menu,singles,view);view.hidden=true
 const labels=['Demo Finder',t('Match history','Matchhistorik'),t('Player search','Spelarsökning'),t('My profile','Min profil'),t('Import queue','Importkö')]
 let screen=0,revision=0,localList=[],batchText='',myID='',summaryCache=new Map()
 const profileID=()=>window.deviceOptions.Custom.MyID||''
 const stampDay=x=>new Date(x.Imported).toLocaleDateString(sv?'sv-SE':'en-GB',{day:'numeric',month:'short',year:'numeric'})
 const roomOf=f=>demoRoomID(f.File)
 function roomLink(id){
  const a=el('a',t('Matchroom ↗','Matchrum ↗'));a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer'
  a.href='https://www.faceit.com/en/cs2/room/'+id
  return a
 }
 const button=(label,fn)=>{const b=el('button',label);b.onclick=fn;return b}
 const box=cls=>{const b=el('div','');b.className=cls;return b}
 function notice(s){const p=el('p',s);p.className='localMsg';return p}
 function roster(f){return (f.Names||[]).map(s=>{const i=s.lastIndexOf(' ');return {name:s.slice(0,i),id:s.slice(i+1)}})}
 const hasID=(f,id)=>roster(f).some(x=>x.id===id)
 function openLocal(f,who){return loadFile({name:f.File},'open?key='+f.Key,who)}
 labels.forEach((s,i)=>menu.append(button(s,()=>switchView(i))))
 async function switchView(i){
  if(!active)return
  clear();const token=++revision;screen=i;myID=profileID()
  Array.from(menu.children).forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)))
  singles.hidden=i!==0;view.hidden=i===0;view.replaceChildren()
  $('location').textContent=globalView&&screen===5?reports.textContent:globalView?dash.textContent:'FACEIT / '+labels[i]
  if(!i){input.focus();return}
  const head=box('ffHead'),body=box('ffBody')
  head.append(el('h1',i===5?reports.textContent:globalView?t('Personal dashboard','Personlig översikt'):labels[i]),el('small',i===5?t('This device only','Endast denna dator'):t('Local demos only','Endast lokala demos')))
  if(globalView&&i===3)head.append(button(t('Player Study','Spelarstudie'),()=>window.replay.study()))
  view.append(head,body)
  body.textContent=t('Reading library…','Läser biblioteket…')
  try{
   const idx=await api('index')
   if(token!==revision)return
   localList=(idx.Items||[]).filter(f=>globalView||roomOf(f))
   body.replaceChildren()
   if(i===1||i===2)historyView(body,i===2)
   if(i===5)await reportHistoryUI.page(body,localList)
   if(i===3){if(globalView)await reportHistoryUI.dashboard(body);if(token===revision)await personal(body,token)}
   if(i===4)batchView(body,token)
  }catch{if(token===revision)body.textContent=t('Could not read the local library.','Kunde inte läsa det lokala biblioteket.')}
 }
 function renderCards(container,items,who=''){
  container.replaceChildren()
  if(!items.length){container.append(notice(t('No matching demos. History uses original FACEIT filenames.','Inga träffar. Historiken utgår från FACEIT-filernas originalnamn.')));return}
  const initial=items.slice(),mounted=new Map()
  items=initial.slice().sort(favoritesFirst)
  let shown=0
  function more(){
   const list=items.slice(shown,shown+20);shown+=list.length
   for(const f of list){
    const row=box('localRow'),title=box('localName'),tools=box('localActions'),line=box('localLine')
    const img=art(f);img.title=f.File
    title.append(el('strong',mapName(f)),el('small',t('Imported ','Importerad ')+stampDay(f)))
    const star=button('',async()=>{
     star.disabled=true
     try{
      await toggleFavorite(f);paintStar()
      if(!container.contains(row))return
      // Move existing rows so unsaved match notes and expanded details survive.
      const visible=initial.filter(x=>mounted.has(x)).sort(favoritesFirst)
      const next=container.querySelector(':scope > button')
      for(const x of visible)container.insertBefore(mounted.get(x),next)
      if(f.Star)row.scrollIntoView({block:'nearest'})
     }
     catch{msg.textContent=t('Could not save.','Kunde inte spara.')}finally{star.disabled=false}
    })
    function paintStar(){star.textContent=f.Star?'★':'☆';star.setAttribute('aria-pressed',String(f.Star))}
    star.title=t('Favorite','Favorit');paintStar()
    const detail=el('details',''),txt=el('textarea',''),msg=el('small','')
    const members=el('summary','')
    function detailLabel(){members.textContent=roster(f).length+t(' players · Match note',' spelare · Matchanteckning')+(f.Note?' ●':'')}
    detailLabel()
    txt.maxLength=500;txt.rows=2;txt.placeholder=t('Private match note. Avoid personal information.','Privat matchanteckning. Undvik personuppgifter.')
    txt.value=f.Note||''
    const save=button(t('Save note','Spara anteckning'),async()=>{
     save.disabled=true
     try{const r=await api('note?key='+f.Key,JSON.stringify(txt.value));f.Note=r.Note||'';detailLabel();msg.textContent=t('Saved locally','Sparad lokalt')}
     catch{msg.textContent=t('Could not save.','Kunde inte spara.')}finally{save.disabled=false}
    })
    txt.oninput=()=>{msg.textContent=''}
    detail.append(members,el('p',roster(f).map(p=>p.name).join(' · ')),txt,save,msg)
    tools.append(star,...(roomOf(f)?[roomLink(roomOf(f))]:[]),button(t('Open','Öppna'),()=>openLocal(f,who)))
    line.append(img,title,el('b',score(f)),tools)
    row.append(line,detail);mounted.set(f,row);container.append(row)
   }
   if(shown<items.length){const next=button(t('Show more','Visa fler'),()=>{next.remove();more()});container.append(next)}
  }
  more()
 }
 function historyView(body,players){
  const q=el('input',''),total=el('small',''),list=box('localList'),tools=box('ffLine')
  q.id='localQuery';q.type='search';q.placeholder=players?t('Name from a demo or SteamID64','Namn från ett demo eller SteamID64'):t('Search maps, match IDs or notes','Sök efter kartor, match-ID eller anteckningar')
  q.setAttribute('aria-label',q.placeholder)
  tools.append(q,total);body.append(tools)
  if(players)body.append(notice(t('Search your imported demos, not FACEIT accounts. Names can be shared by different players.','Sök i dina importerade demos. Flera spelare kan använda samma namn.')))
  body.append(list)
  q.oninput=()=>{
   const value=q.value.trim().toLowerCase()
   const found=localList.filter(f=>players?value&&roster(f).some(p=>p.name.toLowerCase().includes(value)||p.id===value):[f.Map,f.File,f.Note].some(x=>(x||'').toLowerCase().includes(value)))
   total.textContent=found.length+' '+t('demos','demos')
   if(players&&!value){list.replaceChildren();return}
   renderCards(list,found,players&&/^\d{17}$/.test(value)?value:'')
  }
  q.oninput();q.focus()
 }
 async function personal(body,token){
  const user=profileID(),line=box('ffLine'),status=el('small','')
  const change=button(t('Profile settings','Profilinställningar'),()=>{$('settingsButton').click();$('cfgTabs').children[1].click();$('cfgMyID').focus()})
  line.append(el('strong',user?'SteamID64 · •••• '+user.slice(-4):t('Set your own SteamID64 in Settings','Ange ditt eget SteamID64 i Inställningar')),change);body.append(line)
  if(!user){body.append(notice(t('Optional. Your ID matches you to imported demos on this computer. No Steam sign-in is needed.','Valfritt. Ditt ID kopplar dig till importerade demos på den här datorn. Ingen Steam-inloggning behövs.')));return}
  const files=localList.filter(f=>hasID(f,user))
  if(!files.length){body.append(notice(t('This ID has no demos in this selection.','Det här ID:t har inga demos i urvalet.')));return}
  const rows=[]
  body.append(status)
  for(const [j,f] of files.entries()){
   if(token!==revision)return
   status.textContent=t('Reading saved analyses','Läser sparade analyser')+' · '+(j+1)+' / '+files.length
   let s=summaryCache.get(f.Key)
   if(!s||s.id!==user||s.size!==f.Size){
    try{
     const m=await api('open?key='+f.Key)
     if(token!==revision)return
     s=selfSummary(m,user)
     if(!s)continue
     s.size=f.Size;summaryCache.set(f.Key,s)
    }catch{continue}
   }
   rows.push({...s,f})
  }
  if(token!==revision)return
  status.remove()
  if(!rows.length){body.append(notice(t('Could not read analyses.','Kunde inte läsa analyserna.')));return}
  dashboard(body,rows,user,files.length-rows.length)
 }
 function dashboard(body,rows,user,failed){
  const toolbar=box('localLine dashBar'),range=el('select',''),filter=el('select',''),out=box('dashBody')
  range.id='dashRange';filter.id='dashMap'
  range.ariaLabel=t('Import range','Importurval');filter.ariaLabel=t('Map','Karta')
  for(const n of [0,5,10,20])range.add(new Option(n?t('Last ','Senaste ')+n:t('All imports','Alla importer'),n))
  filter.add(new Option(t('All maps','Alla kartor'),''))
  for(const name of [...new Set(rows.map(r=>mapName(r.f)))].sort())filter.add(new Option(name,name))
  toolbar.append(filter,range,el('small',t('Ordered by import date','Sorterade efter importdatum')))
  body.append(toolbar,out)
  const pct=(a,b)=>b?Math.round(a*100/b)+'%':'—'
  const kd=s=>s.d?(s.k/s.d).toFixed(2):s.k?'∞':'—',adr=s=>s.rounds?(s.dmg/s.rounds).toFixed(1):'—'
  function paint(){
   const subset=rows.filter(r=>!filter.value||mapName(r.f)===filter.value).slice(0,+range.value||rows.length)
   const s=totals(subset),cards=box('localMetrics'),split=box('dashSplit'),trend=box('dashPanel'),records=box('dashPanel'),maps=box('dashPanel')
   out.replaceChildren(cards,split,maps);split.append(trend,records)
   for(const [label,val] of [['Demos',subset.length],[t('Wins / losses','Vinster / förluster'),s.w+' / '+s.l],[t('Win rate','Vinstprocent'),pct(s.w,s.w+s.l)],['K/D',kd(s)],['ADR',adr(s)],['KAST',pct(s.kast,s.kr)],['HS %',pct(s.h,s.k)],[t('Kills','Kills'),s.k]]){
    const c=box('metric');c.append(el('small',label),el('b',val));cards.append(c)
   }
   const head=box('localLine'),axis=box('dashChart'),metric=el('select',''),caption=el('small','')
   metric.id='dashMetric';metric.ariaLabel=t('Trend metric','Trendmått')
   const scores={'ADR':r=>r.rounds?r.dmg/r.rounds:null,'K/D':r=>r.d?r.k/r.d:null,'HS %':r=>r.k?r.h*100/r.k:null,'Kills':r=>r.k}
   for(const name in scores)metric.add(new Option(name,name))
   head.append(el('h3',t('Performance','Utveckling')),metric);trend.append(head,axis,caption)
   function chart(){
    axis.replaceChildren()
    const seq=subset.slice(0,20).reverse(),values=seq.map(scores[metric.value]),max=Math.max(1,...values)
    for(const [j,r] of seq.entries()){
     const v=values[j],str=v==null?'—':v.toFixed(metric.value==='Kills'?0:metric.value==='K/D'?2:1)
     const bar=button('',()=>openLocal(r.f,user)),fill=el('i','')
     bar.title=stampDay(r.f)+' · '+mapName(r.f)+' · '+metric.value+' '+str
     bar.ariaLabel=bar.title
     fill.style.height=Math.max(2,Math.round(v/max*100))+'%'
     if(v==null)fill.style.background='#6d7f90'
     bar.append(el('span',str),fill);bar.onfocus=bar.onmouseenter=()=>caption.textContent=bar.title
     bar.onblur=bar.onmouseleave=()=>caption.textContent=hint
     axis.append(bar)
    }
    const hint=t('Latest ','Senaste ')+seq.length+t(' · Oldest → newest. Select a bar to open.',' · Äldst → nyast. Klicka på en stapel för att öppna.')
    caption.textContent=hint
   }
   metric.onchange=chart;chart()
   records.append(el('h3',t('Personal bests in selection','Personbästa i urvalet')))
   for(const [label,value] of [['Kills',r=>r.k],['ADR',scores.ADR],[t('Headshots','Huvudskott'),r=>r.h]]){
    const best=subset.filter(r=>value(r)!=null).sort((a,b)=>value(b)-value(a))[0]
    if(!best)continue
    const row=button('',()=>openLocal(best.f,user))
    row.append(el('b',label+'  '+value(best).toFixed(label==='ADR'?1:0)),el('small',mapName(best.f)+' · '+stampDay(best.f)+' ↗'));records.append(row)
   }
   const table=el('table',''),header=el('tr','')
   for(const h of [t('Map','Karta'),'Demos',t('Win rate','Vinstprocent'),'K/D','ADR','HS %','KAST'])header.append(el('th',h))
   table.append(header)
   const groups=new Map()
   for(const r of subset){const name=mapName(r.f);if(!groups.has(name))groups.set(name,[]);groups.get(name).push(r)}
   for(const [map,group] of [...groups].sort((a,b)=>b[1].length-a[1].length)){
    const a=totals(group),row=el('tr','')
    for(const v of [map,group.length,pct(a.w,a.w+a.l),kd(a),adr(a),pct(a.h,a.k),pct(a.kast,a.kr)])row.append(el('td',v))
    table.append(row)
   }
   maps.append(table)
   out.append(notice('KAST · '+s.kr+t(' live rounds. Estimated wins use decided demos with a known final side. Each file counts separately.',' spelade rundor. Uppskattade vinster bygger på avgjorda demos med känd slutsida. Varje fil räknas separat.')))
   if(failed)out.append(notice(t('Skipped analyses · ','Överhoppade analyser · ')+failed))
   const list=box('localList');out.append(list);renderCards(list,subset.map(r=>r.f),user)
  }
  range.onchange=filter.onchange=paint;paint()
 }
 function batchView(body,token){
  const area=el('textarea',''),tools=box('ffLine'),rows=box('localList'),message=el('small',''),meter=el('progress','')
  area.id='batchInput';area.rows=4;area.maxLength=12000;area.value=batchText
  area.placeholder=t('One CS2 matchroom link or ID per line','En CS2-matchlänk eller ett ID per rad')
  area.setAttribute('aria-label',area.placeholder)
  area.oninput=()=>{batchText=area.value}
  let epoch=0,activeImport
  const stop=button(t('Stop queue','Stoppa kö'),()=>{
   epoch++;activeImport?.cancel();stop.hidden=true;start.hidden=area.disabled=false;message.textContent=t('Queue stopped.','Kön stoppades.')
  })
  stop.hidden=true;meter.hidden=true
  const start=button(t('Watch folders & import','Bevaka mappar och importera'),async()=>{
   const lines=area.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),ids=[...new Set(lines.map(roomCode))]
   if(!ids.length||ids.includes('')||ids.length>10){message.textContent=t('Use 1–10 valid links or IDs.','Ange 1–10 giltiga länkar eller ID:n.');return}
   const run=++epoch,folder=path(),valid=()=>token===revision&&run===epoch&&active
   rows.replaceChildren();meter.hidden=stop.hidden=false;meter.max=ids.length;meter.value=0
   area.disabled=start.hidden=true
   const tasks=ids.map(id=>{
    const row=box('batchRow'),badge=el('small',t('Waiting for file','Väntar på fil')),label=el('code',id)
    row.append(label,roomLink(id),badge);rows.append(row)
    return {id,badge,row,done:false}
   })
   const finish=(job,msg)=>{
    job.done=true;job.badge.textContent=msg;meter.value=tasks.filter(x=>x.done).length
   }
   const wait=ms=>new Promise(r=>setTimeout(r,ms))
   try{
    while(valid()&&tasks.some(x=>!x.done)){
     if(path()!==folder){stop.click();return}
     if($('configDialog').open){await wait(1000);continue}
     const idx=await api('index?scan=1')
     if(!valid())return
     if(!idx.Folder)throw Error('folder')
     for(const job of tasks){
      if(!valid()||$('configDialog').open||path()!==folder)break
      if(job.done)continue
      const matches=f=>roomFile(f,job.id)
      if((idx.Items||[]).some(f=>matches(f.File))){finish(job,t('In library','I biblioteket'));continue}
      const hits=(idx.Downloads||[]).filter(f=>matches(f.Name))
      if(hits.length!==1){
       job.last=''
       if(hits.length>1)finish(job,t('Multiple files · use Demo Finder','Flera filer · använd Demo Finder'))
       else job.badge.textContent=t('Waiting for file','Väntar på fil')
       continue
      }
      const f=hits[0],finger=JSON.stringify(f)
      if(job.last!==finger){job.last=finger;job.since=performance.now();job.badge.textContent=t('Checking file…','Kontrollerar fil…');continue}
      if(performance.now()-job.since<4000)continue
      job.badge.textContent=t('Importing…','Importerar…')
      try{
       activeImport=importUI.task((p,c)=>{if(valid())job.badge.textContent=importUI.stage(p,c)+(p?.Total?' · '+importUI.percent(p)+'%':'')})
       await activeImport.run('download?brief=1&name='+encodeURIComponent(f.Name)+'&size='+f.Size+'&modified='+f.Date+'&source='+f.Source)
       if(!valid())return
       finish(job,t('Imported','Importerad'))
      }catch{if(!valid())return;finish(job,t('Failed · retry after download','Fel · försök efter nedladdning'))}
     }
     if(!valid())return
     message.textContent=meter.value+' / '+tasks.length+t(' processed',' behandlade')
     if(tasks.some(x=>!x.done))await wait(2500)
    }
   }catch{if(valid())message.textContent=t('Check your demo folder.','Kontrollera din demomapp.')}
   finally{if(valid()){stop.hidden=true;area.disabled=start.hidden=false;refresh().catch(problem)}}
  })
  start.id='batchStart';start.className='primary';stop.id='batchStop'
  tools.append(start,stop,message)
  body.append(notice(t('Up to 10 matches. Download each demo yourself on FACEIT. Keep this view open to import matching files one at a time.','Högst 10 matcher. Ladda själv ner varje demo på FACEIT. Håll vyn öppen för att importera matchande filer en i taget.')),area,tools,meter,rows)
  const folder=el('small',path());folder.className='batchFolder';body.append(folder)
 }
 function cancel(){
  epoch++;clearTimeout(timer);previous='';since=0
  $('ffStop').hidden=true
 }
 function clear(){
  cancel();status.textContent='';choices.hidden=true;files.replaceChildren();id=''
  $('ffRoom').removeAttribute('href')
 }
 function sync(){
  page.hidden=!active;$('libraryView').hidden=active
  tab.classList.toggle('active',active&&!globalView);dash.classList.toggle('active',active&&globalView&&screen!==5);reports.classList.toggle('active',active&&globalView&&screen===5);menu.hidden=globalView
  if(active){
   $('navlib').classList.remove('active');$('intro').hidden=true
   $('location').textContent=globalView&&screen===5?reports.textContent:globalView?dash.textContent:'FACEIT / '+labels[screen]
  }else if(!$('gallery').hidden)$('intro').hidden=false
  if(active&&screen===3&&myID!==profileID()){summaryCache.clear();switchView(3)}
  if(active&&screen===4&&$('ffFolder').textContent!==path())switchView(4)
  $('ffFolder').textContent=path()
  if(id&&watched!==path()){clear();status.textContent=t('Folder changed. Search again.','Mappen ändrades. Sök igen.')}
 }
 function leave(){revision++;active=false;clear();view.replaceChildren();summaryCache.clear();sync()}
 tab.onclick=()=>navigate(false)
 dash.onclick=()=>navigate(true)
 reports.onclick=()=>navigate(true,5)
 async function navigate(all,target=all?3:0){
  if(busy)return
  if(!$('work').hidden)await home()
  if($('gallery').hidden)return
  globalView=all;screen=target;active=true;downloadOnly=starOnly=false;navState();sync()
  switchView(target);window.scrollTo(0,0)
 }
 $('ffPrefs').onclick=()=>{$('settingsButton').click();$('cfgTabs').children[1].click()}
 input.oninput=clear
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search()}}
 $('ffFind').onclick=search
 $('ffStop').onclick=()=>{clear();status.textContent=t('Stopped watching.','Bevakningen stoppades.')}
 function search(){
  if(!active||busy)return
  clear();id=roomCode(input.value)
  if(!id){status.textContent=t('Paste a FACEIT CS2 matchroom link or match ID. Player profiles are not supported.','Ange en FACEIT-matchlänk för CS2 eller ett match-ID. Spelarprofiler stöds inte.');return}
  watched=path();choices.hidden=false;$('ffStop').hidden=false
  $('ffRoom').href='https://www.faceit.com/en/cs2/room/'+id
  status.textContent=t('Checking local files…','Kontrollerar lokala filer…')
  poll(epoch)
 }
 function openItem(f,saved){
  if(!active||busy)return
  const url=saved?'open?key='+encodeURIComponent(f.Key):'download?name='+encodeURIComponent(f.Name)+'&size='+f.Size+'&modified='+f.Date+'&source='+f.Source
  loadFile({name:saved?f.File:f.Name},url)
 }
 function choose(items,saved){
  cancel()
  status.textContent=saved?t('Already in your library.','Finns redan i biblioteket.'):t('Several files match. Choose one to import.','Flera filer matchar. Välj en att importera.')
  for(const f of items){
   const row=el('div','');row.className='ffLine'
   row.append(el('span',saved?f.File:f.Name+" · "+f.Directory),el('small',mb(f.Size)),actionButton(saved?t('Open','Öppna'):t('Import','Importera'),()=>openItem(f,saved)))
   files.append(row)
  }
 }
 async function poll(token){
  if(token!==epoch||!active||busy)return
  const again=()=>{timer=setTimeout(()=>poll(token),2500)}
  if($('configDialog').open){again();return}
  try{
   const idx=await api('index?scan=1')
   if(token!==epoch||!active||busy)return
   if($('configDialog').open){again();return}
   const saved=(idx.Items||[]).filter(f=>roomFile(f.File,id))
   if(saved.length){choose(saved,true);return}
   if(!idx.Folder){cancel();status.textContent=t('Folder unavailable. Change folder and search again.','Mappen är inte tillgänglig. Byt mapp och sök igen.');return}
   const hits=(idx.Downloads||[]).filter(f=>roomFile(f.Name,id))
   const fingerprint=JSON.stringify(hits)
   if(!hits.length){
    previous='';status.textContent=t('Watching your folders for ','Bevakar dina mappar för ')+id;again();return
   }
   if(previous!==fingerprint){previous=fingerprint;since=performance.now()}
   if(performance.now()-since<4000){status.textContent=t('Found a match. Waiting for the file to finish…','Träff hittad. Väntar tills filen är klar…');again();return}
   if(hits.length>1){choose(hits,false);return}
   openItem(hits[0],false)
  }catch{if(token===epoch){cancel();status.textContent=t('Could not check the folder. Try again.','Kunde inte kontrollera mappen. Försök igen.')}}
 }
 window.addEventListener('pagehide',leave)
 return {sync,leave,async findLater(code){await navigate(false);if(active){input.value=code;search()}}}
})()

// Store references only. The existing importer and FACEIT finder own all
// file access. Queue changes never launch an import or a network lookup.
const laterQueue=(()=>{
 const t=(en,sv)=>document.documentElement.lang==='sv'?sv:en
 const panel=el('details',''),title=t('Review later','Granska senare')
 panel.id='laterQueue'
 panel.innerHTML=`<summary>${title} · <span id=laterCount>…</span></summary>
 <div class="tools"><input id=laterRoom type=text autocomplete=off placeholder="${t('FACEIT matchroom link or ID','FACEIT-matchlänk eller ID')}">
 <input id=laterNote type=text maxlength=240 autocomplete=off placeholder="${t('Optional note · player, round…','Valfri anteckning · spelare, runda…')}">
 <button class=primary id=laterAdd>${t('Save room','Spara matchrum')}</button>
 <button id=laterPick>${t('Choose demo','Välj demo')}</button><input id=laterFile hidden type=file accept=".dem,.zst,.bz2,.gz"></div>
 <small>${t('Drop a demo here or use a match link. Only references and notes are stored locally. Keep the file. No automatic reports.','Släpp en demo här eller ange en matchlänk. Bara referenser och anteckningar sparas lokalt. Behåll filen. Inga automatiska rapporter.')}</small>
 <p role=status id=laterStatus></p><section id=laterList></section>`
 $('libraryView').prepend(panel)
 const room=$('laterRoom'),note=$('laterNote'),status=$('laterStatus'),list=$('laterList'),pick=$('laterFile')
 for(const field of [room,note])field.setAttribute('aria-label',field.placeholder)
 let rows=[],revision=0
 const fileRef=f=>({Name:f.name,Size:f.size,Date:f.lastModified})
 const same=(a,b)=>a.Room?a.Room===b.Room:a.Key?a.Key===b.Key:!b.Key&&a.Name===b.Name&&a.Size===b.Size&&a.Date===b.Date
 const validFile=f=>f&&/\.dem(?:\.(?:zst|bz2|gz))?$/i.test(f.name)&&f.size>0
 const openSaved=f=>loadFile({name:f.File},'open?key='+f.Key)
 async function save(op='',entry){
  const n=++revision
  try{
   const result=await api('review-later'+(op?'?op='+op:''),entry?JSON.stringify(entry):null)
   if(n===revision){rows=result||[];paint()}
   return true
  }catch(e){panel.open=true;status.textContent=t('Queue unavailable · ','Kön är inte tillgänglig · ')+e.message;return false}
 }
 async function add(entry,fromForm=false){
  const old=rows.some(x=>same(x,entry))
  const memo=fromForm?note.value.trim():''
  if(!await save('add',{...entry,Note:memo}))return
  panel.open=true
  status.textContent=old?t('Already saved. Edit the existing note below.','Redan sparad. Redigera befintlig anteckning nedan.'):t('Saved for later.','Sparad för senare.')
  if(fromForm&&!old){note.value='';if(entry.Room)room.value=''}
  if(!fromForm)panel.scrollIntoView({block:'nearest'})
 }
 function saveRoom(){
  const id=roomCode(room.value)
  if(!id){status.textContent=t('Enter a FACEIT CS2 matchroom link or match ID.','Ange en FACEIT-matchlänk för CS2 eller ett match-ID.');return}
  return add({Room:id},true)
 }
 function addFile(f){
  if(!validFile(f)){status.textContent=t('Choose a non-empty .dem or compressed demo.','Välj en demofil eller komprimerad demo med innehåll.');return}
  return add(fileRef(f),true)
 }
 $('laterAdd').onclick=saveRoom
 room.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();saveRoom()}}
 $('laterPick').onclick=()=>pick.click()
 pick.onchange=()=>{if(pick.files.length)addFile(pick.files[0]);pick.value=''}
 panel.ondrop=e=>{
  e.preventDefault();e.stopPropagation();document.body.classList.remove('drag');panel.open=true
  if(e.dataTransfer.files.length>1){status.textContent=t('Drop one demo at a time.','Släpp en demo i taget.');return}
  if(e.dataTransfer.files.length)addFile(e.dataTransfer.files[0])
  else{room.value=e.dataTransfer.getData('text/plain');saveRoom()}
 }
 async function open(x){
  if(x.Room){await finder.findLater(x.Room);return}
  if(x.Key){await openSaved({File:x.Name,Key:x.Key});return}
  const index=await api('index?scan=1')
  const files=(index.Downloads||[]).filter(f=>f.Name===x.Name&&f.Size===x.Size&&f.Date===x.Date)
  if(files.length===1){
   const f=files[0]
   await loadFile({name:f.Name},'download?name='+encodeURIComponent(f.Name)+'&size='+f.Size+'&modified='+f.Date+'&source='+f.Source)
  }else{
   status.textContent=t('No unique file in your demo folders. Use Choose again for ','Ingen entydig fil i dina demomappar. Använd Välj igen för ')+x.Name
  }
 }
 function paint(){
  $('laterCount').textContent=rows.length
  list.replaceChildren()
  for(const x of rows){
   const row=el('div',''),info=el('div',''),actions=el('div','')
   row.className='laterRow';actions.className='tools'
   info.append(el('bdi',x.Room?'FACEIT · '+x.Room:x.Name),el('small',new Date(x.Added).toLocaleString(document.documentElement.lang)+(x.Note?' · '+x.Note:'')))
   actions.append(actionButton(x.Room?t('Find demo','Hitta demo'):t('Open','Öppna'),()=>open(x)))
   if(x.Room){
    const link=el('a',t('Matchroom ↗','Matchrum ↗'))
    link.href='https://www.faceit.com/en/cs2/room/'+encodeURIComponent(x.Room);link.target='_blank';link.rel='noopener noreferrer'
    actions.append(link)
   }else if(!x.Key){
    const file=el('input','');file.type='file';file.hidden=true;file.accept=pick.accept
    file.onchange=()=>{
     const f=file.files[0];file.value=''
     if(!f)return
     if(!same(x,fileRef(f))){status.textContent=t('File name, size or date differs. Check the original file.','Filnamn, storlek eller datum skiljer sig. Kontrollera originalfilen.');return}
     loadFile(f)
    }
    actions.append(file,actionButton(t('Choose again','Välj igen'),()=>file.click()))
   }
   actions.append(actionButton(t('Note','Anteckning'),async()=>{
    const v=prompt(t('Note (max 240 characters)','Anteckning (max 240 tecken)'),x.Note)
    if(v!==null&&await save('edit',{...x,Note:v}))status.textContent=t('Note saved.','Anteckning sparad.')
   }),actionButton(t('Remove','Ta bort'),async()=>{
    if(confirm(t('Remove this reminder and its note? The demo stays.','Ta bort påminnelsen och anteckningen? Demon finns kvar.'))&&await save('remove',x))status.textContent=t('Removed from queue.','Borttagen från kön.')
   }))
   row.append(info,actions);list.append(row)
  }
 }
 function shortcut(x){
  const b=actionButton(t('+ Later','+ Senare'),()=>add(x))
  if(x.Key){
   b.className='laterClock'
   b.innerHTML='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 6.8V12l3.6 2.2"/></svg>'
  }
  b.title=title;b.setAttribute('aria-label',title+' · '+x.Name);return b
 }
 panel.ontoggle=()=>{if(panel.open)save()}
 save()
 return {shortcut}
})()
