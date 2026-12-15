const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/finder.js','utf8')
const [room,file]=new Function(code.split('const finder=')[0]+';return [roomCode,roomFile]')()
const id='1-12345678-4321-4abc-8765-123456789abc'
for(const url of [id,'https://www.faceit.com/en/cs2/room/'+id,'faceit.com/sv/cs2/room/'+id+'/scoreboard?x=3','https://faceit.com/cs2/room/'+id.toUpperCase()+'#score'])assert.equal(room(url),id)
for(const url of ['https://www.faceit.com.example.org/en/cs2/room/'+id,'https://www.faceit.com@invalid.com/en/cs2/room/'+id,'https://www.faceit.com/en/players/Player','http://faceit.com/en/cs2/room/'+id,'https://www.faceit.com/en/cs2/room/'+id+'abc','javascript:alert(1)'])assert.equal(room(url),'')
for(const ext of ['-1-1.dem.zst','-2-1 (1).dem.zst','-1-1.dem (2).zst','.dem','.dem.bz2','.dem.gz'])assert(file(id+ext,id))
for(const ext of ['-1-1.dem.zst.crdownload','-1-1.dem.zst.part','a.dem','-bad.dem','-1-1.exe','-1-1.zip'])assert(!file(id+ext,id))
console.log('FACEIT URL and filename checks passed')
const [sum,summary]=new Function(code.split('const finder=')[0]+';return [totals,selfSummary]')()
const testMatch={CT:13,T:8,Players:{p:{K:20,D:0,Damage:2100,HS:10,Side:3}}}
assert.equal(summary(testMatch,'x'),null)
const first=summary(testMatch,'p')
assert.equal(first.w,1)
testMatch.Players.p.Side=2
const second=summary(testMatch,'p')
assert.equal(second.l,1)
testMatch.CT=8
const draw=summary(testMatch,'p')
assert.equal(draw.w+draw.l,0)
assert.deepEqual(sum([first,second,draw]),{k:60,d:0,h:30,dmg:6300,rounds:58,kr:0,kast:0,w:1,l:1})
