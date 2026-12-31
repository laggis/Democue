const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/speech.js','utf8')
const [rules,hits,prof,candidates]=new Function(code.split('const speechUI=')[0]+';return [voiceRules,voiceHits,voiceProfanity,voiceCandidates]')()
const balanced=rules('',true)
for(const text of ['one in fan room','guy crossing kar with deagle','awper kar careful guys','can you molotov kar please','he is playing kar guys']){
 assert.deepEqual(prof(text,'en',false),[],text)
 assert.equal(prof(text,'en',true)[0].reason,'callout')
}
assert.equal(prof('o kar','sq',false)[0].term,'kar')
assert.equal(prof('vad fan','sv',false)[0].term,'fan')
assert.deepEqual(hits('can you suck it up',balanced),[])
assert.deepEqual(hits('can you suck it up',rules('you suck',true)),['custom'])
const details=[]
assert.deepEqual(hits('you suck it up then you suck',balanced,details),['insult'])
assert.equal(details[0].start,5)
assert.ok(hits('molotov kar you fucking idiot',balanced).includes('insult'))
const test=(text,x={})=>candidates([{text,...x}],balanced,true)[0]
for(const start of ['she called me','han sa att','она сказала','ai tha','on powiedział','dedi ki','sie sagte','ea a spus']){
 const h=test(start+' fuck you')
 assert.ok(h.context?.quoted,start)
 assert.equal(h.text,start+' fuck you')
}
for(const text of ['fuck you he said','he said watch short now you suck','you suck you suck','you suck you suck you suck now go']){
 const h=test(text)
 assert.ok(h.found.length&&!h.context?.quoted&&!h.context?.loop,text)
}
assert.ok(test('you suck, you suck, you suck!').context.loop)
assert.ok(!test('hi',{caption:'you suck you suck you suck'}).context?.loop)
console.log('Smart False Positive Reduction passed')
