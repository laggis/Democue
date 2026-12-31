const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/speech.js','utf8')
const check=new Function(code.split('const speechUI=')[0]+';return inspectChat')()
for(const text of ['gg wp','watch car','one kar banana','fan room','big fan of this map','du har en bok','Polish player','classic','you suck it up','nice shot','скажи инфо','go B','<img src=x>']){
 assert.deepEqual(check(text).categories,[],text)
}
for(const text of ['fan!','FUCK you!','din jävla idiot','kys','ты тупой бот','ти нікчема','kurwa','du bist ein idiot','f u c k','sh1t','easy польский мясо','<b>fuck</b>','shit shit']){
 const r=check(text)
 assert.ok(r.categories.length&&r.pieces.some(p=>p[1]),text)
 assert.equal(r.pieces.map(p=>p[0]).join(''),text)
}
const line='бля ебаный сын шлюхи в тиме'
const mixed=check(line)
assert.deepEqual(new Set(mixed.categories),new Set(['profanity','insult']))
assert.ok(mixed.meanings.some(m=>m.original==='сын шлюхи'&&m.en==='son of a bitch'&&m.sv==='horunge'))
for(const text of ['f**k you','k.y.s','s_t_f_u','sh1t','idi0t','f.u.c.k','b*tch','су*а','a$$hole','syn kurwy','orospu çocuğu','син повії','hurensohn','bir kurve','fiu de curvă','horunge']){
 const r=check(text)
 assert.ok(r.categories.length,text)
 assert.ok(r.pieces.some(p=>p[1]),text)
 assert.equal(r.pieces.map(p=>p[0]).join(''),text)
}
for(const text of ['luckyshot','k.y.something','we have a fan room','one car','1v3','son of a teammate','привет сын','чай в тиме','go short','smoke CT','classic'])assert.deepEqual(check(text).categories,[],text)
