const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/report.js','utf8')
const [ranges,draft]=new Function(code.split('const reportUI=')[0]+';return [reportRanges,reportText]')()
const voice=tick=>({tick,round:2,type:'voice'})
const chat={tick:920,round:4,type:'chat',name:'Player',text:'Quote <b>test</b>'}
assert.deepEqual(ranges([voice(500),voice(40),voice(530)],10,10,1000,5),[[10,90],[450,580]])
assert.deepEqual(ranges([chat],10,10,1000,5),[[870,1000]])
assert.equal(ranges([voice(1001)],10,10,1000,5),null)
assert.equal(ranges(Array.from({length:7},(_,i)=>voice(100+110*i)),10,10,1000,5),null)
assert.equal(ranges(Array.from({length:6},(_,i)=>({...chat,tick:200+i*400})),10,10,3000,15),null)
const t=draft('Player','Mirage','abusive language','Context',[voice(500),chat])
assert(t.includes('round 2, tick 500')&&t.includes(chat.text)&&t.includes('possible abusive language'))
assert(!t.includes('YouTube'))
console.log('Report ranges, merging, limits and draft checks passed')
const [id,parse,stamp,offset,link]=new Function(code.split('const reportUI=')[0]+';return [evidenceID,evidenceTime,evidenceStamp,evidenceOffset,evidenceLink]')()
const token='aB_4-678901'
for(const url of ['https://youtu.be/'+token+'?si=abc&t=22','www.youtube.com/watch?v='+token+'&list=abc','https://m.youtube.com/shorts/'+token,'https://youtube.com/live/'+token])assert.equal(id(url),token)
for(const url of ['https://youtube.com.evil.test/watch?v='+token,'https://youtube.com@evil.test/watch?v='+token,'javascript:alert(1)','https://youtu.be/abcd','https://youtube.com/watch?v='+token+'&v='+token])assert.equal(id(url),'')
assert.equal(parse('2:30'),150);assert.equal(parse('2.30'),150);assert.equal(parse('1:02:30'),3750)
assert.equal(stamp(150),'02:30');assert.equal(stamp(3750),'01:02:30')
for(const bad of ['2:60','-2:30','2.3','2:3','1:67:00','NaN',''])assert.equal(parse(bad),null)
const plan=[{a:40,b:160,at:0,speed:1},{a:250,b:300,at:12,speed:1},{a:300,b:350,at:17,speed:.5}]
assert.equal(offset(plan,40,10),0);assert.equal(offset(plan,160,10),null)
assert.equal(offset(plan,270,10),14);assert.equal(offset(plan,330,10),23)
assert.equal(link(token,150,3),'https://youtu.be/'+token+'?t=147')
assert.equal(link(token,2,5),'https://youtu.be/'+token+'?t=0')
console.log('Evidence URL, offset and time checks passed')
const [batch,compose]=new Function(code.split('const reportUI=')[0]+';return [evidenceBatch,evidenceDraft]')()
const prior=[voice(120),chat]
const line={tick:520,round:2,offset:1,finish:2,text:'Original',review:'Edited'}
const merged=batch(prior,[{...line,tick:120},line,line],10)
assert.equal(merged.duplicates,2)
assert.deepEqual(merged.rows.map(r=>r.tick),[120,520,920])
assert.equal(merged.added[0].voiceEnd,530)
assert.deepEqual(prior,[voice(120),chat])
for(const invalid of [{multiple:true},{review:' '},{review:'a'.repeat(121)}])assert.equal(batch([], [{...line,...invalid}],10),null)
line.review='Later change'
const opts={compact:true,withLinks:true,video:'https://youtu.be/'+token,lead:3,context:''}
const timed=[{...merged.added[0],sec:150}]
assert.equal(compose('Player','Mirage',opts,timed).split('\n').at(-1),'02:30 R2 T520 Voice ≈ “Edited” https://youtu.be/'+token+'?t=147')
assert(!compose('Player','Mirage',{...opts,withLinks:false},timed).includes('youtu.be'))
console.log('Evidence selection, snapshots and time links passed')

const [timing79,report79]=new Function(code.split('const reportUI=')[0]+';return [exportTiming,smartReport]')()
const parts79=[{a:1664,b:2496,at:0,speed:1},{a:18880,b:19584,at:13,speed:1}]
const hits79=[1984,2080,19200].map(tick=>({row:{tick,round:tick===19200?4:1},quote:'test'}))
const export79=timing79(hits79.map(h=>h.row),parts79,64)
assert.deepEqual(export79.times,[5,6,18])
assert.equal(timing79([{tick:2496}],parts79,64),null)
export79.url='https://youtube.com/watch?v=abcdefghijk&t=99'
const groups79=[hits79.slice(0,2),hits79.slice(2)]
const result79=report79('Test','Mirage',groups79,'faceit',export79)
assert.match(result79.text,/FACEIT/)
assert.match(result79.text,/2 incidents · 3 quotes/)
assert.equal(result79.links[2].href,'https://youtu.be/abcdefghijk?t=18')
assert.equal(report79('Test','Mirage',groups79,'general',null).links.length,0)
assert.equal(report79('Test','Mirage',groups79,'general',{...export79,url:'https://example.net'}).links.length,0)
