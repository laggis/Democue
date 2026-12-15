const importUI=(()=>{
 const text=(en,sv)=>document.documentElement.lang==='sv'?sv:en
 const panel=el('div',''),meter=el('progress',''),label=el('span',''),stop=el('button',text('Cancel import','Avbryt import'))
 panel.id='importBox';stop.id='importCancel';panel.hidden=true;meter.max=100
 label.id='importStage';meter.setAttribute('aria-labelledby',label.id)
 panel.append(label,meter,stop);$('status').after(panel)
 function task(display){
  let active='',cancelled=false,controller
  const info=(id,halt=false)=>api('import-progress?job='+id+(halt?'&stop=1':''))
  async function cancel(){
   if(!active)return
   const id=active
   cancelled=true
   display(null,true)
   try{
    const p=await info(id,true)
    if(active!==id)return
    if(p?.Phase==='save'){cancelled=false;display(p,false);return}
    if(!p)controller.abort()
   }catch{if(active===id)controller.abort()}
  }
  async function run(url,body=null){
   if(cancelled)throw Error('cancel')
   const id=active=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
   controller=new AbortController()
   let timer
   const poll=async()=>{
    try{const p=await info(id);if(p&&id===active&&!cancelled)display(p,false)}catch{}
    if(id===active&&!cancelled)timer=setTimeout(poll,260)
   }
   display(null,false);timer=setTimeout(poll,100)
   try{
    const res=await fetch(url+'&job='+id,{method:'POST',headers:{'X-DemoCue':'1'},body,signal:controller.signal})
    if(!res.ok)throw Error((await res.text()).trim())
    display({Phase:'save'},false)
    const result=await res.json()
    if(result&&res.headers.get('X-DemoCue-Reused'))result.Reused=true
    return result
   }catch(e){if(cancelled||e.name==='AbortError')throw Error('cancel');throw e}
   finally{clearTimeout(timer);active=''}
  }
  return {run,cancel}
 }
 function stage(p,cancelling){
  if(cancelling||p?.Phase==='cancel')return text('Cancelling…','Avbryter…')
  if(p?.Phase==='save')return text('Finishing…','Slutför…')
  if(!p||p.Phase==='wait')return text('Preparing…','Förbereder…')
  if(p.Phase==='hash')return text('Checking for duplicates','Söker efter dubbletter')
  return p.Total>0&&p.Done>=p.Total?text('Finishing analysis…','Slutför analys…'):text('Analyzing demo','Analyserar demo')
 }
 const percent=p=>p?.Total>0?Math.min(100,Math.floor(p.Done*100/p.Total)):null
 async function load(f,endpoint){
  if(endpoint?.startsWith('open?'))return api(endpoint)
  const size=f.size??Number(new URLSearchParams(endpoint?.split('?')[1]).get('size'))
  if(size>2147483648)throw Error('size-limit')
  const known=catalog.some(it=>it.File===f.name||size>0&&it.SourceBytes===size)
  const op=task((p,c)=>{
   const n=percent(p)
   stop.disabled=c||p?.Phase==='save'
   label.textContent=stage(p,c)+(n==null?'':' · '+n+text('% read','% läst'))
   if(n==null)meter.removeAttribute('value');else meter.value=n
  })
  stop.onclick=op.cancel;panel.hidden=false
  try{
   if(endpoint)return await op.run(endpoint+(known?'&reuse=1':''))
   const q='?name='+encodeURIComponent(f.name)
   if(known){const old=await op.run('reuse'+q,f);if(old)return old}
   return await op.run('parse'+q,f)
  }finally{stop.onclick=null;panel.hidden=true}
 }
 function message(e){
  const m=e.message.trim()
  if(m==='cancel')return text('Import cancelled.','Importen avbröts.')
  if(/size-limit|2 GiB|body too large/.test(m))return text('File unavailable or over 2 GiB.','Filen saknas eller är större än 2 GiB.')
  if(m==='expanded-limit')return text('Expanded demo exceeds 4 GiB.','Uppackad demo överstiger 4 GiB.')
  if(/File changed/.test(m))return text('File changed. Wait for the download to finish.','Filen ändrades. Vänta tills nedladdningen är klar.')
  if(/invalid|unexpected|EOF|checksum|corrupt|no players|magic|unsupported|truncated|bz2|gzip/i.test(m))return text('Incomplete, damaged or unsupported CS2 demo. Check the download and try again.','Ofullständig, skadad eller inkompatibel CS2-demo. Kontrollera nedladdningen och försök igen.')
  return text('Could not open demo. ','Kunde inte öppna demon. ')+m
 }
 return {load,message,task,stage,percent}
})()
