import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const source=readFileSync(new URL('./mapworker.mjs',import.meta.url),'utf8')
const fixture={}
const {physics,support}=new Function('readResource',source.slice(source.indexOf('function numbers'),source.indexOf('async function archive'))+';return {physics,support}')(()=>({kv:()=>fixture}))
const blob=a=>new Uint8Array(a.buffer)
const positions=blob(new Float32Array([0,0,0,400,0,0,400,400,0,0,400,0]))
const triangles=blob(new Uint32Array([0,1,2,0,2,3]))
const shape={m_meshes:[{m_Mesh:{m_Vertices:positions,m_Triangles:triangles}}]}
fixture.m_parts=[{m_rnShape:shape}]
const points=[[40,30,0],[220,90,8],[32,170,0],[333,290,150]]
assert.equal(support(physics(),points),75)
shape.m_meshes=[]
shape.m_hulls=[{m_Hull:{m_VertexPositions:positions,m_Edges:Uint8Array.from([1,0,0,0,2,0,1,0,3,0,2,0,0,0,3,0]),m_Faces:Uint8Array.of(0)}}]
assert.equal(support(physics(),points),75)
assert.equal(support(physics(),[[3,3,120]]),0)
assert.equal(support(physics(),[]),null)
console.log('Floor and collision checks passed')
