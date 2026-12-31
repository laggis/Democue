import * as ort from './ort.wasm.bundle.min.mjs'
import {Tokenizer} from './tokenizers.min.mjs'
ort.env.wasm.numThreads=1
ort.env.wasm.proxy=false
ort.env.wasm.wasmPaths=new URL('./',import.meta.url).href
let tokenizer,session
async function asset(mode,file){
 const url=new URL('../context-file',import.meta.url)
 url.searchParams.set('id',mode==='advanced'?'toxicity-base':'toxicity-small')
 url.searchParams.set('file',file)
 const r=await fetch(url,{method:'POST',headers:{'X-DemoCue':'1'}})
 if(!r.ok)throw Error(r.status===409?'checksum':'missing')
 return r
}
async function load(mode){
 tokenizer=new Tokenizer(await (await asset(mode,'tokenizer.json')).json(),{})
 const bytes=new Uint8Array(await (await asset(mode,'model_quantized.onnx')).arrayBuffer())
 session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'basic',enableCpuMemArena:false})
}
self.onmessage=async({data:{mode,text}})=>{
 try{
  const start=performance.now()
  if(!session)await load(mode)
  const ready=performance.now()
  const {ids}=tokenizer.encode(text.slice(0,2048),{add_special_tokens:true})
  if(ids[0]!==2||ids.at(-1)!==1)throw Error('tokens')
  const cut=ids.length>256||text.length>2048
  if(ids.length>256)ids.splice(255,ids.length-256)
  tokenizer.model.cache.cache.clear()
  const feeds={}
  let output
  try{
  for(const name of session.inputNames){
   if(!['input_ids','attention_mask','token_type_ids','position_ids'].includes(name))throw Error('inputs')
   const values=ids.map((id,i)=>name==='input_ids'?id:name==='attention_mask'?1:name==='position_ids'?i:0)
   feeds[name]=new ort.Tensor('int64',BigInt64Array.from(values,BigInt),[1,ids.length])
  }
  output=await session.run(feeds)
  const scores=Array.from(output[session.outputNames[0]].data,x=>1/(1+Math.exp(-x)))
  if(scores.length!==7||!scores.every(Number.isFinite))throw Error('scores')
  self.postMessage({scores,cut,load:Math.round(ready-start),ms:Math.round(performance.now()-ready)})
  }finally{
   for(const tensor of [...Object.values(feeds),...Object.values(output||{})])tensor.dispose()
  }
 }catch(e){self.postMessage({error:['checksum','missing'].includes(e.message)?e.message:'runtime'})}
}
