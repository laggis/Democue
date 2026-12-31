const matchViews=(()=>{
 const work=$('work'),rail=el('div',''),body=el('div',''),review=el('div','')
 rail.id='matchRail';body.id='matchBody';review.id='reviewPage'
 rail.setAttribute('role','navigation');rail.ariaLabel=tr('Match navigation','Matchmeny')
 work.append(rail,body)
 const overview=el('div','');overview.id='moPage'
 body.append(overview,review,analysisBox,$('hlBox'),node,$('board'))
 review.append($('vsTranslating'),$('vsPanel'),$('grid'))
 function button(id,label,path){
  const b=el('button','');b.id=id;b.title=b.ariaLabel=label
  b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
  b.append(el('span',label));rail.append(b);return b
 }
 const heading=el('div','')
 heading.className='railHeading'
 const fold=button('foldRail',tr('Collapse menu','Fäll ihop menyn'),'M3 4h18v16H3z M9 4v16 M16 9l-3 3 3 3')
 heading.append(el('strong',tr('This match','Den här matchen')),fold)
 rail.append(heading)
 const crumb=el('span','')
 crumb.id='matchLocation'
 $('location').after(crumb)
 function folding(mini){
  work.classList.toggle('folded',mini)
  fold.setAttribute('aria-expanded',String(!mini))
  fold.title=fold.ariaLabel=mini?tr('Expand menu','Visa menyn'):fold.lastChild.textContent
 }
 folding(!!prefs.FoldedMenu)
 fold.onclick=()=>{prefs.FoldedMenu=!prefs.FoldedMenu;folding(prefs.FoldedMenu);saveSettings()}
 const tabs=new Map()
 function add(key,label,icon,area,details){
  const b=button('view-'+key,label,icon)
  b.setAttribute('aria-controls',area.id)
  b.onclick=()=>openView(key)
  tabs.set(key,{b,area,details})
 }
 add('overview',tr('Overview','Översikt'),'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',overview)
 rail.append(el('small',tr('Review','Granska')))
 add('review',tr('Voice & chat','Röster och chatt'),'M3 10v4m4-8v12m4-15v18m4-14v10m4-7v4',review)
 const afk=afkReview()
 body.append(afk.page)
 add('afk',tr('AFK Review','AFK-granskning'),'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M10 9v6 M14 9v6',afk.page)
 const voice=tabs.get('review').b
 voice.onclick=()=>{
  if(!$('vsOpen').hidden)$('vsOpen').click()
  else openView('review')
 }
 const report=button('view-report',tr('Create report','Skapa rapport'),'M5 3h10l4 4v14H5z M14 3v6h5 M9 13h6 M9 17h4')
 report.setAttribute('aria-controls','reportUI')
 report.onclick=()=>jump('review',report,$('reportUI'),$('evCategory'))
 rail.append(el('small',tr('Results','Resultat')))
 add('stats',tr('Scoreboard','Resultattavla'),'M3 4h18v16H3z M3 9h18M3 14h18M12 9v11',$('board'),$('stats'))
 add('analytics',tr('Analytics','Matchanalys'),'M3 3v18h18M8 16v-5m5 5V6m5 10V9',analysisBox,anPanel)
 rail.append(el('small',tr('Playback','Uppspelning')))
 add('replay','Replay','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M10 8l6 4-6 4Z',node,panel)
 add('highlights',tr('Highlights','Höjdpunkter'),'M12 2l3 6.5 7 .9-5.1 5 .9 7-5.8-3.3-6 3.3 1-7-5-5 7-.9Z',$('hlBox'),$('hlPanel'))
 const clips=button('view-clips',tr('Clips','Klipp'),'M3 5h18v14H3z M3 10h18 M9 5l-3 5 M15 5l-3 5 M21 5l-3 5 M10 13l4 2-4 2z')
 clips.setAttribute('aria-controls','clipBar')
 clips.onclick=()=>jump('replay',clips,$('clipBar'),$('cIn'))
 function jump(key,control,area,target){
  if(control.hidden)return
  openView(key,false)
  indicate(control)
  area.scrollIntoView({block:'center'})
  if(!target.disabled)target.focus({preventScroll:true})
  else{area.tabIndex=-1;area.focus({preventScroll:true})}
 }
 function indicate(current){
  for(const b of rail.querySelectorAll('button')){
   if(b===current)b.setAttribute('aria-current','location')
   else b.removeAttribute('aria-current')
  }
  crumb.textContent=current.ariaLabel
 }
 rail.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key)||e.ctrlKey||e.altKey||e.metaKey)return
  const items=[...rail.querySelectorAll('button')].filter(b=>b.getClientRects().length&&!b.disabled)
  const pos=items.indexOf(e.target)
  if(pos<0)return
  e.preventDefault();e.stopPropagation()
  items[e.key==='Home'?0:e.key==='End'?items.length-1:(pos+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus()
 }
 let active=''
 function openView(key,scroll=true){
  if(tabs.get(key).area.hidden)key='review'
  if(active!==key){
   audio.pause()
   if(active==='replay'){halt();leaveNative();stopFlight();panel.open=false}
  }
  active=key;work.dataset.view=key
  indicate(tabs.get(key).b)
  for(const [name,{b,area,details}] of tabs){
   const on=name===key
   b.setAttribute('aria-pressed',String(on))
   area.classList.toggle('offPage',!on)
   area.inert=!on
   if(on&&details)details.open=true
  }
  if(key==='overview')paintOverview()
  if(key==='afk')afk.show()
  remember()
  if(key==='review')paint()
  if(key==='replay')layout()
  if(scroll)window.scrollTo(0,0)
 }
 function sync(){
  for(const {b,area} of tabs.values())b.hidden=area.hidden
  report.hidden=!!customSettings.Hidden?.report
  clips.hidden=!!customSettings.Hidden?.clip||!rec?.Frames?.length||node.hidden
  if(active&&rail.querySelector('[aria-current][hidden]'))indicate(tabs.get(active).b)
  if(ready&&active==='overview')paintOverview()
  if(active&&tabs.get(active).area.hidden)openView('review',false)
 }
 const resize=new ResizeObserver(()=>{if(work.hidden)return
  if(active==='review')paint()
  if(active==='replay')layout()
 })
 resize.observe(body)
 let ready=false,lastSaved=''
 function remember(visit=false){
  if(!ready||!data?.Key||!selected||work.hidden)return
  const key=data.Key,old=data.View||{}
  const state={Intel:intelFilter,IntelRound:intelRound?.Num||0,Event:old.Event||"",Utility:old.Utility||"",UtilityRound:old.UtilityRound||0,Page:active,Player:selected.ID,Tab:anTab,Side:+anSide.value,Layer:anLayer.value,Range:insightLimit,SameMap:insightMap,
   Analyst:analysis?rec?.IDs[+anPlayer.value]||'':old.Analyst||'',Opponent:analysis?rec?.IDs[+compare.value]||'':old.Opponent||''}
  data.View={...state}
  if(customSettings.ForgetPlayer)state.Player=state.Analyst=state.Opponent=''
  if(customSettings.ForgetFilters)Object.assign(state,{Tab:0,Side:0,Layer:'time',Range:5,SameMap:false,Intel:'all',IntelRound:0,Event:'',Utility:'',UtilityRound:0})
  const body=JSON.stringify(state)
  if(!visit&&lastSaved===body)return
  lastSaved=body
  pending=pending.then(()=>api('view?key='+key+(visit?'&visit=1':''),body)).catch(e=>{lastSaved='';problem(e)})
 }
 function resume(explicit){
  const s=customSettings.ForgetFilters?{}:data.View||{}
  if(customSettings.ForgetFilters&&data.View)Object.assign(data.View,{Event:'',Utility:'',UtilityRound:0})
  if(customSettings.ForgetPlayer&&data.View)data.View.Analyst=data.View.Opponent=''
  anTab=s.Tab||0;anSide.value=String(s.Side||0);anLayer.value=s.Layer||'time'
  intelFilter=s.Intel||'all';intelRound=rounds.find(r=>!r.before&&r.Num===s.IntelRound)||null
  insightLimit=s.Range??5;insightMap=!!s.SameMap
  const pref=customSettings.StartPage||'overview'
  let key=explicit?'review':pref==='resume'?(data.View?.Page||'overview'):pref
  if(!tabs.has(key)||tabs.get(key).area.hidden||key==='replay'&&!rec)key='overview'
  openView(key,false)
  ready=true;remember(true)
 }
 function resetView(){
  pbOpen=false;pbState=new WeakMap();summaryFilter='';afk.reset()
  ready=false;lastSaved='';crumb.textContent='';overview.replaceChildren()
 }
 let pbState=new WeakMap(),pbOpen=false
 function playerBehaviour(p,events,voice,activity,hidden,jump){
  const panel=$('pbPanel')
  if(!panel||!p)return
  const state=pbState.get(p)||{round:'',chosen:new Set()}
  pbState.set(p,state)
  const {chosen}=state
  const eligible=e=>e.done&&(e.kind!=='voice'||e.eligible&&!!e.detail&&
   (e.source.review??e.source.caption??e.detail).trim().length<=120)
  const allowed=new Set(events.filter(eligible).map(e=>e.source))
  for(const key of chosen)if(!allowed.has(key))chosen.delete(key)
  const done=events.filter(e=>e.done).length
  const by=k=>events.filter(e=>e.kind===k)
  const periods=by('afk'),seconds=periods.reduce((sum,e)=>sum+e.source.seconds,0)
  const title=el('summary','')
  title.append(el('b',tr('Player behaviour','Spelarbeteende')+' · '+p.Name),el('small',done+' / '+events.length+tr(' reviewed · ',' granskade · ')+(events.length-done)+tr(' left',' kvar')))
  const stats=el('div',''),strip=el('div',''),list=el('div',''),footer=el('div','')
  stats.className='pbStats';strip.className='pbRounds';list.id='pbEvents';footer.className='pbFooter'
  panel.replaceChildren(title,stats,strip,list,footer)
  const labels={voice:tr('Voice','Röst'),chat:tr('Chat','Chatt'),afk:tr('Possible AFK','Möjlig AFK')}
  const stat=(kind,value)=>{const box=el('span',labels[kind]+' · ');box.append(el('b',value));stats.append(box)}
  if(!hidden.speech)stat('voice',voice.players.has(p)?by('voice').length+tr(' with filters',' med filter'):!p.Marks?.length?tr('No track','Inget spår'):tr('Not scanned or filtered out','Inte skannad eller bortfiltrerad'))
  if(!hidden.chat)stat('chat',Object.values(data.Players).filter(x=>x.Name===p.Name).length>1?tr('Ambiguous name','Oklart namn'):String(by('chat').length))
  stat('afk',activity?.checked.has(p.ID)?periods.length+' · '+seconds.toFixed(1)+' s':tr('Unavailable','Saknas'))
  if(!events.length){
   list.append(el('small',tr('No flags in the available results for this player.','Inga träffar i tillgängliga resultat för den här spelaren.')))
   return
  }
  const rounds=new Map()
  for(const e of events)rounds.set(e.round,(rounds.get(e.round)||0)+1)
  if(!rounds.has(state.round))state.round=''
  const add=el('button',''),help=el('small',tr('Review the original first. Only checked events are added to the draft.','Granska originalet först. Bara ikryssade händelser läggs till i utkastet.'))
  add.id='pbAdd'
  if(!hidden.report)footer.append(help,add)
  const sync=()=>{
   add.disabled=!chosen.size
   add.textContent=tr('Add to draft','Lägg till i utkast')+' · '+chosen.size
  }
  add.onclick=()=>{
   const entries=events.filter(e=>chosen.has(e.source)&&eligible(e))
   if(reportUI.playerBatch(p,entries)){chosen.clear();sync()}
  }
  const comparisons={agree:tr('Models agree','Modellerna är överens'),conflict:tr('Models disagree','Modellerna skiljer sig'),empty:tr('No second transcript','Ingen andra utskrift'),error:tr('Verification failed','Verifieringen misslyckades'),unavailable:tr('Cannot compare','Kan inte jämföra')}
  function paint(){
   list.replaceChildren()
   for(const e of events){
    if(state.round!==''&&e.round!==state.round)continue
    const row=el('div',''),link=el('button',''),meta=el('small','')
    const voiceStatus=e.kind==='voice'?' · '+(comparisons[e.comparison]||tr('Not compared','Ej jämförd')):''
    meta.textContent='R'+e.round+' · '+labels[e.kind]+' · Tick '+(e.kind==='voice'?'≈ ':'')+e.tick+voiceStatus
    link.append(meta,el('span',e.detail),el('small',e.done?tr('✓ Reviewed','✓ Granskad'):tr('Review →','Granska →')))
    link.onclick=()=>jump(e)
    row.append(link)
    if(!hidden.report){
     const label=el('label',''),check=el('input','')
     check.type='checkbox';check.disabled=!eligible(e);check.checked=chosen.has(e.source)
     const msg=check.disabled?(e.done?tr('Review separately','Granska separat'):tr('Review first','Granska först')):tr('Include','Ta med')
     check.setAttribute('aria-label',msg+' · '+p.Name+' · R'+e.round+' · '+e.tick)
     check.onchange=()=>{if(check.checked)chosen.add(e.source);else chosen.delete(e.source);sync()}
     label.append(check,msg);row.append(label)
    }
    list.append(row)
   }
   sync()
  }
  for(const [round,n] of [['',events.length],...rounds]){
   const b=el('button',(round===''?tr('All rounds','Alla rundor'):'R'+round)+' · '+n)
   b.setAttribute('aria-pressed',String(round===state.round))
   b.onclick=()=>{state.round=round;for(const btn of strip.children)btn.setAttribute('aria-pressed',String(btn===b));paint()}
   strip.append(b)
  }
  paint()
 }
 let summaryFilter='',priorityHelp97=false
 function updateSummary(){
  const old=$('msSummary')
  if(!old||active!=='overview'||!data)return
  const panel=el('section',''),head=el('div',''),strip=el('div',''),list=el('div','')
  panel.className='moCard';panel.id='msSummary'
  head.className='msHead';strip.className='msStrip';list.id='msEvents'
  const voice=speechUI.matchSummary(),activity=afk.snapshot(),players=Object.values(data.Players)
  const hidden=window.deviceOptions.Custom.Hidden||{}
  const kinds=[],events=[]
  const na=tr('Unavailable','Saknas')
  if(!hidden.speech){
   const info=!voice.total?tr('No tracks','Inga spår'):voice.busy?tr('Scanning…','Skannar…'):!voice.ready?tr('Open voice review','Öppna röstgranskning'):
    voice.ready+' / '+voice.total+tr(' tracks · filtered',' spår · filtrerat')
   kinds.push(['voice',tr('Voice matches','Röstträffar'),info,voice.ready>0])
   for(const h of voice.hits)events.push({source:h.row,tags:h.tags,caution:h.caution,aiText:h.aiText,comparison:h.comparison,eligible:h.eligible,kind:'voice',p:h.p,round:h.row.round,tick:h.row.tick,detail:h.text,done:h.row.reviewed,jump:()=>speechUI.jumpVoice(h)})
  }
  if(!hidden.chat){
   kinds.push(['chat',tr('Flagged messages','Flaggade meddelanden'),(data.Chat||[]).length+tr(' in chat',' i chatten'),true])
   for(const x of chatFlags()){
    const authors=players.filter(p=>p.Name===x.Name)
    const finding=chatFinding97(x)
    events.push({source:x,tags:finding.categories,only:finding.only,kind:'chat',p:authors.length===1?authors[0]:null,name:x.Name,round:x.Round,tick:x.Tick,detail:x.Text,done:reviewedChat.has(x),jump:()=>jumpChat(x)})
   }
  }
  kinds.push(['afk',tr('Possible AFK','Möjlig AFK'),activity?.checked.size?tr('Round starts','Rundstarter'):na,!!activity?.checked.size])
  for(const h of activity?.periods||[]){
   const p=data.Players[h.id]
   if(p)events.push({source:h,kind:'afk',p,round:h.round,tick:h.tick,detail:h.seconds.toFixed(1)+' s',done:afk.seen.has(h),jump:()=>afk.jump(h)})
  }
  for(const e of events){
   if(e.kind!=='afk'){
    const text=e.aiText||e.detail,r=context96.result(text)
    e.cue=gameCue96(text)
    e.signal=r&&!r.cut?Math.max(...r.scores):0
   }
   e.rank=priority97(e)
  }
  events.sort((a,b)=>b.rank-a.rank||a.tick-b.tick)
  const unique=new Set(events.map(e=>e.p?.ID).filter(Boolean))
  const reviewed=events.filter(e=>e.done).length
  const meter=el('progress','')
  meter.max=Math.max(1,events.length);meter.value=reviewed
  const text=reviewed+' / '+events.length+tr(' reviewed',' granskade')
  meter.setAttribute('aria-label',text)
  head.append(el('h3',tr('Review dashboard','Granskningsöversikt')),el('span',text),meter)
  panel.append(head,strip,list)
  const buttons=[]
  function reveal(target){
   work.querySelectorAll('.msTarget').forEach(x=>x.classList.remove('msTarget'))
   if(!target)return
   if(target.tabIndex<0)target.tabIndex=-1
   target.focus({preventScroll:true});target.scrollIntoView({block:'center'})
   target.classList.add('msTarget')
   setTimeout(()=>target.classList.remove('msTarget'),2300)
  }
  function display(){
   list.replaceChildren()
   for(const b of buttons)b.setAttribute('aria-expanded',String(b.dataset.mode===summaryFilter))
   list.hidden=!summaryFilter
   const subset=events.filter(e=>!summaryFilter||summaryFilter==='all'||e.kind===summaryFilter||(summaryFilter==='ai'&&e.only)||(e.p&&summaryFilter==='player-'+e.p.ID))
   const first=subset.find(e=>!e.done)
   next.disabled=!first
   next.onclick=()=>{if(first)jumpItem(first)}
   if(!summaryFilter)return
   for(const item of subset){
    const row=el('button','')
    const caution=item.cue==='callout'?tr('Possible callout','Möjligt taktiskt anrop'):item.cue==='self'?tr('Possible frustration','Möjlig frustration'):item.caution?tr('Check context','Granska sammanhanget'):''
    const label=item.only?tr('AI only','Endast AI'):caution||kinds.find(k=>k[0]===item.kind)[1]
    row.append(el('b','R'+item.round+' · '+(item.p?.Name||item.name)),el('small',label+' · Tick '+(item.kind==='voice'?'≈ ':'')+item.tick),el('span',item.detail),el('small',item.done?tr('✓ Reviewed','✓ Granskad'):priorities[item.rank]+' →'))
    row.title=label+' · '+item.detail
    row.onclick=()=>{openView(item.kind==='afk'?'afk':'review');reveal(item.jump())}
    list.append(row)
   }
  }
  for(const [key,title,info,available] of [...kinds,['all',tr('Players flagged','Berörda spelare'),tr('All events','Alla händelser')+' · '+events.length,true]]){
   const n=key==='all'?unique.size:events.filter(e=>e.kind===key).length
   const b=el('button','');buttons.push(b);b.dataset.mode=key
   b.append(el('strong',available?String(n):'—'),el('span',title),el('small',info))
   const scan=key==='voice'&&!n&&voice.total
   b.disabled=!scan&&!(key==='all'?events.length:n)
   if(!scan)b.setAttribute('aria-controls',list.id)
   b.onclick=()=>{
    if(scan){openView('review');reveal(speechUI.jumpVoice());return}
    summaryFilter=summaryFilter===key?'':key;display()
   }
   strip.append(b)
  }
  const priorities=[tr('Reviewed','Granskad'),tr('Low','Låg'),tr('Medium','Medel'),tr('High','Hög')]
  const context=context96.status()
  const queue=events.filter(e=>!e.done)
  const aiCount=events.filter(e=>e.only).length
  const controls=el('div',''),summary=el('div',''),table=el('div','')
  controls.className='controls97';summary.className='summary97';table.className='players97'
  const next=el('button',tr('Review next','Granska nästa')+' →')
  next.className='primary';next.disabled=!queue.length
  const jumpItem=item=>{openView(item.kind==='afk'?'afk':'review');reveal(item.jump())}
  controls.append(next)
  if(voice.total&&!hidden.speech){
   const run=el('button',voice.busy?tr('View scan','Visa skanning'):tr('Scan voices','Skanna röster'))
   run.title=tr('Use current Voice review selection and settings','Använd aktuellt urval och inställningar i Röstgranskning')
   run.onclick=()=>{openView('review');reveal(speechUI.jumpVoice());if(!voice.busy)$('vsGo').click()}
   controls.append(run)
  }
  const aiOnly=el('button',tr('AI only','Endast AI')+' · '+aiCount)
  aiOnly.disabled=!aiCount
  aiOnly.dataset.mode='ai'
  aiOnly.setAttribute('aria-controls',list.id)
  aiOnly.onclick=()=>{summaryFilter=summaryFilter==='ai'?'':'ai';display()}
  if(context.mode!=='standard'&&!hidden.chat){controls.append(aiOnly);buttons.push(aiOnly)}
  const counts=[3,2,1].map(n=>priorities[n]+' '+queue.filter(e=>e.rank===n).length)
  summary.append(el('b',tr('Review priority','Granskningsprioritet')),el('span',counts.join(' · ')))
  const model=context.mode==='advanced'?'Base':'Small'
  const performance=el('small',context.mode==='standard'?tr('AI context off','AI-kontext av'):context.error?tr('AI unavailable · standard findings shown','AI otillgänglig · standardträffar visas'):
   'Toxicity '+model+' · CPU · '+context.count+tr(' texts',' texter')+(context.busy?tr(' · checking…',' · analyserar…'):'')+
   (context.reused&&!context.load?tr(' · model reused',' · modell återanvänd'):tr(' · load ',' · laddning ')+context.load+' ms')+
   ' · '+tr('analysis ','analys ')+context.total+' ms'+(!context.resident&&context.count?tr(' · unloaded',' · frigjord'):''))
  const w=voice.performance
  const timings=el('div','')
  timings.style.cssText='display:grid;gap:3px;margin-inline-start:auto'
  if(!hidden.speech){
   const state=voice.busy?tr('Scanning…','Skannar…'):!w?tr('Not scanned','Ej skannad'):
    (w.complete?'':tr('Partial · ','Delvis · '))+(w.samples?[w.engine,(w.elapsed/1000).toFixed(1)+' s',w.speed==null?'':w.speed.toFixed(2)+'×'].filter(Boolean).join(' · '):tr('No new audio','Inget nytt ljud'))
   timings.append(el('small','Whisper · '+state))
  }
  timings.append(performance);summary.append(timings)
  const explain=el('details',''),info=el('summary',tr('How priorities work','Så fungerar prioriteringen'))
  explain.open=priorityHelp97
  explain.ontoggle=()=>{if(explain.isConnected)priorityHelp97=explain.open}
  explain.append(info,el('small',tr('High puts threats, slurs, matching voice checks or strong AI support for a phrase first. AI-only chat needs a score of at least 80% with no phrase match. Shortened texts and likely game calls cannot trigger AI-only flags. Possible AFK, conflicting transcripts and context warnings have lower priority. Verify the original before reporting.','Hög prioritet ges vid hot, skällsord, samstämmiga röstkontroller eller starkt AI-stöd för en frasträff. Endast AI kräver minst 80 % i chatt utan frasträff. Förkortade texter och möjliga spelanrop kan inte flaggas av enbart AI. Möjlig AFK, motstridiga utskrifter och kontextvarningar prioriteras lägre. Kontrollera originalet före rapportering.')))
  const grouped=new Map()
  for(const e of events){
   if(!e.p)continue
   if(!grouped.has(e.p))grouped.set(e.p,[])
   grouped.get(e.p).push(e)
  }
  if(grouped.size){
   const labels=el('div','')
   for(const t of [tr('Player','Spelare'),tr('Voice','Röst'),tr('Chat','Chatt'),'AFK',tr('Reviewed','Granskade'),tr('Priority','Prioritet')])labels.append(el('small',t))
   table.append(labels)
   for(const [p,items] of grouped){
    const row=el('button',''),key='player-'+p.ID,rank=items[0].rank
    row.dataset.mode=key;row.dataset.rank=rank
    row.setAttribute('aria-controls',list.id)
    row.append(el('b',p.Name))
    for(const k of ['voice','chat','afk']){
     const n=items.filter(e=>e.kind===k).length
     row.append(el('span',!n&&(!kinds.find(a=>a[0]===k)?.[3]||k==='voice'&&!voice.players.has(p))?'—':String(n)))
    }
    row.append(el('span',items.filter(e=>e.done).length+' / '+items.length),el('strong',priorities[rank]))
    row.onclick=()=>{summaryFilter=summaryFilter===key?'':key;display()}
    buttons.push(row);table.append(row)
   }
  }
  list.before(summary,controls,table)
  list.after(explain)
  if(!buttons.some(b=>b.dataset.mode===summaryFilter&&!b.disabled))summaryFilter=''
  display()
  const note=el('small',''),saved=el('span',review97.note());saved.id='reviewSave97';note.append(saved)
  if(events.some(e=>!e.p))note.append(tr(' Unverified chat names are excluded from the player count.','Osäkra chattnamn räknas inte i spelarantalet.'))
  panel.append(note)
  const previous=old.querySelector('#msEvents'),roster=old.querySelector('.players97')
  const focus=old.contains(document.activeElement)?document.activeElement:null
  const scroll=previous?.scrollTop||0,tableScroll=roster?.scrollTop||0
  old.replaceWith(panel)
  list.scrollTop=scroll;table.scrollTop=tableScroll
  if(focus){
   const target=buttons.find(b=>b.dataset.mode===focus.dataset.mode)||
    (focus.closest('.controls97')?controls.children[Array.from(focus.parentElement.children).indexOf(focus)]:null)||
    (focus.closest('#msEvents')?Array.from(list.children).find(b=>b.title===focus.title&&b.textContent===focus.textContent):null)
   target?.focus({preventScroll:true})
  }
  playerBehaviour(selected,events.filter(e=>e.p===selected).sort((a,b)=>a.tick-b.tick),voice,activity,hidden,item=>{
   pbOpen=true
   openView(item.kind==='afk'?'afk':'review');reveal(item.jump())
  })
 }
 function paintOverview(){
  overview.replaceChildren()
  if(!data||!selected)return
  const n=data.CT+data.T,list=Object.values(data.Players),p=selected
  const make=(tag,cls,s='')=>{const x=el(tag,s);x.className=cls;return x}
  const hero=make('section','moHero'),title=make('div','moTitle'),info=make('div','moInfo')
  const pic=art(data,true);pic.setAttribute('aria-hidden','true')
  title.append(el('small',tr('MATCH OVERVIEW','MATCHÖVERSIKT')),el('h2',mapName(data)),el('span',n+tr(' rounds',' rundor')+'  ·  '+list.length+tr(' players',' spelare')+'  ·  '+list.filter(v=>v.Seconds>0).length+tr(' voice tracks',' röstspår')))
  const scores=make('div','moScore')
  if(n)scores.append(el('b','CT '+data.CT),el('span','–'),el('b',data.T+' T'))
  info.append(title,scores);hero.append(pic,info)
  const card=make('section','moCard'),head=make('div','riHead'),picker=el('select','')
  picker.id='moPlayer';picker.ariaLabel=tr('Player','Spelare')
  for(const u of list.sort((a,b)=>b.K-a.K))picker.add(new Option(u.Name,u.ID))
  picker.value=p.ID;picker.onchange=()=>{select(data.Players[picker.value]);$('moPlayer').focus({preventScroll:true})}
  head.append(el('b',tr('Player summary','Spelaröversikt')),picker)
  const stats=make('div','moStats')
  for(const [label,val] of [['K / D / A',p.K+' / '+p.D+' / '+p.A],['ADR',n?(p.Damage/n).toFixed(1):'—'],['HS',p.K?Math.round(p.HS*100/p.K)+'%':'—'],[tr('Voice','Röst'),p.Seconds?time(p.Seconds):'—'],[tr('Bookmarks','Bokmärken'),p.pins?.length||0]]){
   const c=el('div','');c.append(el('small',label),el('b',String(val)));stats.append(c)
  }
  const behaviour=make('details','');behaviour.id='pbPanel';behaviour.open=pbOpen
  behaviour.ontoggle=()=>{if(behaviour.isConnected)pbOpen=behaviour.open}
  card.append(head,stats,behaviour)
  const links=make('div','moActions')
  if(!analysisBox.hidden&&rec?.IDs.includes(p.ID)){
   const b=make('button','',tr('Match Insights','Matchinsikter')+' ›')
   b.id='moInsights';b.onclick=()=>{
    anTab=7;anSide.value='0';data.View.Analyst=p.ID
    if(analysis)anPlayer.value=String(rec.IDs.indexOf(p.ID))
    openView('analytics');prepareAnalytics(true)
   };links.append(b)
  }
  if(p.ID&&p.ID!=='0'){
   const profile=make('button','',tr('Player profile','Spelarprofil')+' ›')
   profile.id='moProfile';profile.onclick=()=>playerProfiles.open(p.ID);links.append(profile)
  }
  const scoresBtn=make('button','',tr('Full scoreboard','Hela resultattavlan')+' ›')
  scoresBtn.onclick=()=>openView('stats');links.append(scoresBtn);card.append(links)
  const last=make('section','moCard'),top=make('div','riHead')
  top.append(el('b',tr('Round results','Rundresultat')),el('small',tr('Winning side · select a round for replay','Vinnande sida · välj en runda för repris')))
  const strip=make('div','riTrack')
  for(const r of rounds.filter(x=>!x.before&&x.Live&&x.End&&[2,3].includes(x.Winner))){
   const b=make('button',r.Winner===3?'moCT':'moT','R'+r.Num);b.append(el('small',r.Winner===3?'CT':'T'))
   b.onclick=()=>{study.endStudy();openView('replay');goTo(r.Live)};strip.append(b)
  }
  if(n!==strip.childElementCount)top.firstChild.append(' · '+strip.childElementCount+' / '+n+' '+tr('playable','spelbara'))
  last.append(top,strip)
  const summary=el('section','');summary.id='msSummary'
  overview.append(hero,summary,card)
  updateSummary()
  if(strip.childElementCount)overview.append(last)
  if(data.Note){const note=make('section','moCard');note.append(el('b',tr('Match note','Matchanteckning')),el('p',data.Note));overview.append(note)}
  overview.append(make('small','moHint',tr('Use Ctrl K to find a view or action.','Tryck på Ctrl K för att hitta en vy eller åtgärd.')))
 }
 return {updateSummary,open:openView,sync,resetView,resume,remember,changed(){if(ready&&active==='overview')paintOverview();remember()}}
})()

// Match-only UI. Photos never leave this document or enter the match store.
const matchTools=(()=>{
 const search=el('input',''),empty=el('p',tr('No players found','Inga spelare hittades'))
 search.type='search';search.id='playerFind';search.autocomplete='off'
 search.ariaLabel=search.placeholder=tr('Player or SteamID64','Spelare eller SteamID64')
 $('count').after(search);$('people').after(empty);empty.id='playerEmpty'
 const players=()=>Object.values(data?.Players||{}).filter(p=>p.btn)
 // Reuse Voice review's fixed team membership, including players without audio.
 // Keep the original controls alive when the profile changes.
 let groups=[],profile=null
 function orderTeams(){
  const my=window.deviceOptions.Custom.MyID||''
  if(profile===my)return
  profile=my
  const mine=groups.find(g=>my&&g.members.some(p=>String(p.ID)===my))
  for(const g of groups){
   const own=g===mine&&g.side!==0
   g.mine.hidden=!own
   if(own)$('people').prepend(g.node)
  }
  if(!mine?.side&&groups.length)$('people').append(...groups.map(g=>g.node))
 }
 function groupPlayers(){
  const {sides,starting}=voiceTeams(data)
  const list=players().sort((a,b)=>a.Slot-b.Slot)
  groups=[];profile=null
  for(const side of [3,2,0]){
   const members=list.filter(p=>{
    const value=sides.get(p.ID)
    return side?value===side:value!==2&&value!==3
   })
   if(!members.length)continue
   const node=el('div',''),head=el('div',''),mine=el('span',tr('My team','Mitt lag')),count=el('span','')
   const name=side?tr('Team ','Lag ')+(side===3?'1':'2'):tr('Unknown team','Okänt lag')
   node.className='playerTeam';node.dataset.side=side
   node.setAttribute('role','group');node.ariaLabel=name
   head.className='playerTeamHead';mine.className='ownTeam';count.className='teamSize'
   head.append(el('b',name),mine,count)
   if(side){
    const code=side===3?'CT':'T'
    head.append(el('small',(starting?tr('Started as ','Började som '):tr('Match stats · ','Matchstatistik · '))+code))
   }
   node.append(head,...members.map(p=>p.btn.closest('.person')))
   groups.push({side,node,members,count,mine})
  }
  $('people').replaceChildren(...groups.map(g=>g.node))
  orderTeams()
 }
 function filter(){
  const q=search.value.trim().toLowerCase(),list=players()
  let n=0
  for(const p of list){
   const show=p.Name.toLowerCase().includes(q)||String(p.ID).includes(q)
   p.btn.closest('.person').hidden=!show
   if(show)n++
  }
  for(const {node,members,count} of groups){
   const visible=members.filter(p=>!p.btn.closest('.person').hidden).length
   node.hidden=!visible
   count.textContent=(q?visible+' / ':'')+members.length
  }
  empty.hidden=n>0
  $('count').textContent=tr('Players','Spelare')+' · '+(q?n+' / ':'')+list.length
 }
 search.oninput=filter
 search.onkeydown=e=>{
  if(e.key==='Enter'){
   const found=players().filter(p=>!p.btn.closest('.person').hidden)
   if(found.length===1)found[0].btn.click()
  }
 }
 const photo=el('button',''),file=el('input','')
 photo.id='playerPhoto';file.id='playerImage';file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true
 $('name').before(photo,file)
 const initials=p=>Array.from(p.Name.trim()).slice(0,2).join('').toUpperCase()||'?'
 const images=new Map()
 function avatar(p){
  if(!images.has(p))return document.createTextNode(initials(p))
  const c=el('canvas','');c.width=c.height=80;c.getContext('2d').drawImage(images.get(p),0,0);return c
 }
 function update(){
  if(!data||!selected?.btn)return
  orderTeams()
  const my=window.deviceOptions.Custom.MyID
  for(const p of players()){
   p.btn.querySelector('.youTag')?.remove()
   if(my&&String(p.ID)===my){
    const tag=el('b',tr('YOU','DU'));tag.className='youTag';p.btn.lastChild.before(tag)
   }
  }
  $('name').querySelector('.youTag')?.remove()
  if(my&&String(selected.ID)===my){
   const tag=el('b',tr('YOU','DU'));tag.className='youTag';$('name').append(tag)
  }
  photo.replaceChildren(avatar(selected))
  photo.title=photo.ariaLabel=images.has(selected)?tr('Remove local photo','Ta bort lokal bild'):tr('Choose local photo for this match only','Välj lokal bild endast för denna match')
  if(selected.btn.closest('.person').hidden){search.value='';filter()}
 }
 let target
 photo.onclick=()=>{
  if(images.delete(selected)){selected.btn.querySelector('canvas')?.remove();update();return}
  target=selected;file.click()
 }
 file.onchange=async()=>{
  const f=file.files[0],p=target;file.value=''
  if(!f||!p)return
  try{
   if(f.size>5242880||!['image/png','image/jpeg','image/webp'].includes(f.type))throw Error()
   const bmp=await createImageBitmap(f),c=el('canvas',''),s=Math.min(bmp.width,bmp.height)
   c.width=c.height=80;c.getContext('2d').drawImage(bmp,(bmp.width-s)/2,(bmp.height-s)/2,s,s,0,0,80,80);bmp.close()
   if(data?.Players[p.ID]!==p)return
   images.set(p,c);p.btn.querySelector('canvas')?.remove();p.btn.prepend(avatar(p));update()
  }catch{if(p===selected)$('note').textContent=tr('Choose a PNG, JPEG or WebP up to 5 MB.','Välj PNG, JPEG eller WebP på högst 5 MB.')}
 }
 const note=el('button',''),editor=el('dialog',''),title=tr('Match note','Matchanteckning')
 note.id='matchNote';$('vsOpen').before(note)
 editor.id='noteEditor';editor.setAttribute('aria-labelledby','noteHeading')
 editor.innerHTML='<h2 id=noteHeading></h2><p></p><textarea id=noteText rows=5 maxlength=500 autocomplete=off></textarea><div class=between><small role=status id=noteCount></small><div class=tools><button id=noteCancel></button><button id=noteSave class=primary></button></div></div>'
 document.body.append(editor)
 const txt=$('noteText'),cancel=$('noteCancel'),save=$('noteSave'),msg=$('noteCount')
 $('noteHeading').textContent=txt.ariaLabel=title
 editor.querySelector('p').textContent=tr('Saved on this device with the match. Leave blank to delete. Never included in reports.','Sparas med matchen på den här datorn. Lämna tomt för att radera. Ingår aldrig i rapporter.')
 cancel.textContent=tr('Cancel','Avbryt');save.textContent=tr('Save note','Spara anteckning')
 const label=()=>{note.textContent=title+(data?.Note?' ●':'')}
 txt.oninput=()=>msg.textContent=txt.value.length+' / 500'
 note.onclick=()=>{txt.value=data.Note||'';txt.oninput();editor.showModal();txt.focus()}
 cancel.onclick=()=>editor.close()
 editor.oncancel=e=>{if(save.disabled)e.preventDefault()}
 save.onclick=async()=>{
  const m=data
  save.disabled=cancel.disabled=txt.disabled=true
  try{
   const r=await api('note?key='+m.Key,JSON.stringify(txt.value))
   m.Note=r.Note||'';label();editor.close();matchViews.sync()
  }catch{msg.textContent=tr('Could not save. Try again.','Kunde inte spara. Försök igen.')}
  finally{save.disabled=cancel.disabled=txt.disabled=false}
 }
 function clear(){groups=[];profile=null;images.clear();target=null;photo.replaceChildren();file.value='';txt.value='';search.value='';editor.close()}
 function mount(){label();groupPlayers();filter()}
 return {clear,mount,update}
})()

// Keep the original controls so existing visibility rules and callbacks still apply.
function mountQuickNavigation(){
 const skip=el('button',tr('Skip to content','Hoppa till innehållet'))
 skip.id='skipContent'
 document.body.prepend(skip)
 skip.onclick=()=>{
  const area=$('work').hidden?$('gallery'):$('matchBody')
  const target=area.getClientRects().length?area:document.querySelector('main')
  target.tabIndex=-1
  target.focus({preventScroll:true})
  target.scrollIntoView({block:'start'})
 }

 const tools=el('div','')
 tools.id='playerTools'
 tools.setAttribute('role','group')
 tools.ariaLabel=tr('Player tools','Spelarverktyg')
 $('filters').before(tools)
 for(const [id,path,hint] of [
  ['ppLibrary','M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v2',tr('Track stats across matches','Följ statistik över flera matcher')],
  ['studyLibrary','M4 19V6l6-3 5 3 6-3v15l-6 3-5-3-6 3z M10 3v15m5-12v15',tr('Explore movement and positions','Studera rörelser och positioner')],
  ['compareLibrary','M12 3v18M8 7H3v10h5zM16 10h5v7h-5z',tr('Compare two players side by side','Jämför två spelare sida vid sida')]
 ]){
  const b=$(id),label=b.textContent
  b.setAttribute('aria-label',label)
  b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
  const copy=el('span','');copy.append(el('b',label),el('small',hint))
  b.append(copy);tools.append(b)
 }
 const title=tr('Quick actions','Snabbval'),trigger=el('button',title)
 trigger.id='quickOpen';trigger.append(el('kbd','Ctrl K'));trigger.setAttribute('aria-haspopup','dialog')
 trigger.setAttribute('aria-keyshortcuts','Control+k Meta+k')
 $('trail').append(trigger)
 const modal=el('dialog',''),field=el('input',''),list=el('div',''),close=el('button','×'),bar=el('div','')
 modal.id='quickMenu';modal.ariaLabel=title
 field.placeholder=tr('Find a view or action…','Sök efter en vy eller åtgärd…')
 field.ariaLabel=field.placeholder;field.autocomplete='off';field.autofocus=true
 close.ariaLabel=tr('Close','Stäng');close.onclick=()=>modal.close()
 bar.append(field,close);modal.append(bar,list);document.body.append(modal)
 // Keep global destinations in reach without duplicating the match navigation.
 const globalNav=$('navlib').closest('nav')
 globalNav.id='globalNav'
 globalNav.ariaLabel=tr('Main navigation','Huvudmeny')
 globalNav.append($('navlib'),$('favs'),$('navdl'),$('navFaceit'),$('navDash'),$('navReports'))
 const mainToggle=el('button',tr('☰  Main menu','☰  Huvudmeny'))
 mainToggle.id='globalToggle'
 mainToggle.setAttribute('aria-controls',globalNav.id)
 globalNav.before(mainToggle)
 function expandGlobal(show){
  mainToggle.setAttribute('aria-expanded',String(show))
  globalNav.classList.toggle('expandedNav',show)
 }
 expandGlobal(false)
 mainToggle.onclick=()=>{expandGlobal(!globalNav.classList.contains('expandedNav'))}
 document.addEventListener('click',e=>{
  if(e.target!==mainToggle)expandGlobal(false)
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&globalNav.classList.contains('expandedNav')){
   expandGlobal(false);mainToggle.focus()
  }
 })
 document.addEventListener('focusin',e=>{
  if(e.target!==mainToggle&&!globalNav.contains(e.target))expandGlobal(false)
 })
 new MutationObserver(()=>expandGlobal(false)).observe($('work'),{attributes:true,attributeFilter:['hidden']})
 const ids=['view-overview','view-review','view-afk','view-report','view-stats','view-analytics','view-replay','view-highlights','view-clips','find','open','ppLibrary','studyLibrary','compareLibrary','navlib','navDash','navReports','favs','navdl','navFaceit','openCS2','helpOpen','settingsButton']
 const available=b=>b&&!b.disabled&&(b.getClientRects().length||globalNav.contains(b))&&!b.closest('[inert],[hidden]')
 function refresh(){
  list.replaceChildren()
  const query=field.value.trim().toLowerCase()
  for(const id of ids){
   const b=$(id)
   if(!available(b))continue
   const label=id==='view-overview'?tr('Match overview','Matchöversikt'):id==='navDash'?tr('Dashboard','Personlig översikt'):id==='find'?tr('Search library','Sök i biblioteket'):id==='settingsButton'?tr('Settings','Inställningar'):(b.getAttribute('aria-label')||b.textContent.trim())
   const keywords=({'view-afk':'semi afk inactivity spawn inaktivitet','view-review':'voice review chat röster röst granska chatt whisper','view-report':'report rapport draft utkast','view-clips':'clips clip creator klipp video export','view-stats':'statistics match stats statistik','view-replay':'camera kamera repris'})[id]||''
   if(![label,keywords,b.textContent].join(' ').toLowerCase().includes(query))continue
   const row=el('button',label)
   row.dataset.target=id
   row.append(el('small',b.hasAttribute('aria-current')?tr('Current view','Aktuell vy'):'↗'))
   row.onclick=()=>{
    if(!available(b)){refresh();return}
    modal.close()
    if(id==='find'){b.focus();b.select()}
    else b.click()
   }
   list.append(row)
  }
  if(!list.children.length)list.append(el('p',tr('No matching actions','Inga matchande snabbval')))
  list.scrollTop=0
 }
 trigger.onclick=()=>{
  if(document.querySelector('dialog[open]')||document.fullscreenElement)return
  field.value='';refresh();modal.showModal();field.focus()
 }
 field.oninput=refresh
 modal.onkeydown=e=>{
  e.stopPropagation()
  const rows=[...list.querySelectorAll('button')]
  if(e.key==='Enter'&&e.target===field){e.preventDefault();rows[0]?.click()}
  if(!['ArrowDown','ArrowUp'].includes(e.key)||!rows.length)return
  e.preventDefault()
  const i=rows.indexOf(e.target)
  if(i<0)rows[e.key==='ArrowDown'?0:rows.length-1].focus()
  else (rows[i+(e.key==='ArrowDown'?1:-1)]||field).focus()
 }
 document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='k'&&available(trigger)&&!document.querySelector('dialog[open]')&&!document.fullscreenElement){
   e.preventDefault();trigger.click()
  }
 })
}
