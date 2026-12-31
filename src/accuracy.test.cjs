const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/speech.js','utf8')
const [rules,hits,candidates,priority,plan,langs,prof,score]=new Function(code.split('const speechUI=')[0]+';return [voiceRules,voiceHits,voiceCandidates,verificationPriority,recoveryPlan,phraseLanguages,voiceProfanity,recoveryScore]')()
const strict=rules(''),balanced=rules('',true)
for(const text of ['you fookin moron','din jevla sopa','ti je go mar','ты полный debil','jestes idi ota','sen bir aptal sin','du bist ein idi ot','esti un idi ot']){
 assert.ok(hits(text,balanced).includes('insult'),text)
 assert.deepEqual(hits(text,strict),[],text)
}
for(const text of ["T'a qivxha ben modrën",'ta qiv që shak gruja','ta qivsha mod rem','ta qiv sha gru ja']){
 assert.ok(hits(text,balanced).includes('sexual'),text)
}
for(const text of ['one short one long','he is at kar with a scout','can you check kar please','one car','smoke short','you are not an idiot','my sister','long story short']){
 assert.deepEqual(hits(text,balanced),[],text)
 assert.deepEqual(prof(text,'sq',false),[],text)
}
assert.deepEqual(hits('ta qivsha mid rem',balanced),[])
assert.equal(prof('ta qivsha mid rem','sq',false)[0].term,'qivsha')
assert.equal(prof('can you check kar please','sq',true)[0].reason,'callout')
assert.equal(score([{text:'watch kar long short'}],3,balanced),0)
assert.deepEqual(hits('check kar, you fookin moron',balanced),['insult'])
assert.deepEqual(hits('one short',rules('short',true)),['custom'])
assert.deepEqual(langs('din jevla sopa, ты полный debil',balanced).sort(),['ru','sv'])
const rows=['he said','fuck you','watch short'].map((text,i)=>({text,mark:3,round:5,offset:i,finish:i+.9}))
const run=x=>candidates(x,balanced,true)[1]
const quoted=run(rows)
assert.ok(quoted.context.quoted)
assert.equal(quoted.context.next,'watch short')
assert.equal(quoted.text,'fuck you')
for(const x of [{round:4},{mark:5},{dismissed:true},{multiple:true}])assert.ok(!run([{...rows[0],...x},...rows.slice(1)]).context.quoted)
const exact=run([{...rows[0],text:'nice'},...rows.slice(1)])
const variant=run([{...rows[0],text:'nice'},{...rows[1],text:'din jevla sopa'},rows[2]])
assert.ok(priority(quoted,strict)>priority(variant,strict)&&priority(variant,strict)>priority(exact,strict))
const tied=[{mark:0,round:3,hints:['sq']},{mark:1,round:3,code:'en',score:4},{mark:2,round:3,hints:['sv']}]
assert.deepEqual(plan(tied,{sq:1,sv:1}),[])
console.log('Advanced Voice Accuracy passed')
for(let n=1;n<80;n++){
 const sample=Array.from({length:n},(_,mark)=>({mark,round:2,code:'en',score:2,hints:[mark%2?'sq':'sv']}))
 assert.ok(plan(sample,{en:1,sv:1,sq:1}).length<=Math.ceil(n/5))
}
