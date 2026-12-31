const assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/smart.js','utf8')
const compare=new Function(code.split('const smartLibrary=')[0]+';return favoritesFirst')()
const items=[{}, {Star:true}, {Star:true,StarredAt:12}, {Star:false}, {Star:true,StarredAt:100}, {Star:true}]
const order=()=>items.slice().sort(compare).map(x=>items.indexOf(x))
assert.deepEqual(order(),[4,2,1,5,0,3])
items[4].Star=false
assert.deepEqual(order(),[2,1,5,0,3,4])
