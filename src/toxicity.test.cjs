const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/speech.js','utf8')
const [rules,hits,candidates,report,langs,prof]=new Function(code.split('const speechUI=')[0]+';return [voiceRules,voiceHits,voiceCandidates,reportableHit,phraseLanguages,voiceProfanity]')()
const strict=rules(''),balanced=rules('',true)
for(const text of ['Easy, польский мясо','Ізі польський м’ясо','Мясо польское, мясо польское','Міа-со-польське, міа-со-польське','easy poliskemiasso','Fucking info black','Факкин Инфоблэк','ты trash','you сміття','Polish idiot','польский мусор']){
 const details=[]
 const found=hits(text,balanced,details)
 assert.ok(found.includes('unclear'),text)
 assert.ok(details.some(d=>d.en&&d.sv&&d.end>d.start),text)
 assert.equal(report({row:{},found}),false)
 assert.deepEqual(hits(text,strict),[],text)
}
for(const text of ['Polish player','Russian team','easy B','one mid','info black','fucking smoke','Polish meat','I bought Polish meat','мясо польское','польский игрок','ти на б','go contact B','ізі раунд','easy Polish meat recipe'])
 assert.deepEqual(hits(text,balanced),[],text)
for(const text of ['ты тупой бот','ти шматок лайна','ти нікчема','ты кусок мусора','ty tupyi bot'])assert.ok(hits(text,balanced).includes('insult'),text)
assert.ok([...langs('ти шматок лайна',balanced)].includes('uk'))
assert.ok(prof('пиздець','uk',false).length)
const rows=['easy','польский','мясо'].map((text,i)=>({text,mark:1,round:2,offset:i,finish:i+.9}))
assert.ok(candidates(rows,balanced,true)[0].found.includes('unclear'))
rows[2].round++
assert.ok(!candidates(rows,balanced,true)[0].found.length)
