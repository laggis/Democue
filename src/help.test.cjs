const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const script=fs.readFileSync(__dirname+'/help.js','utf8')
const scope={}
vm.runInNewContext(script.slice(0,script.indexOf(';(()=>')),scope)
const forbidden='ExampleUser private-path private-chat 76561199999999999'
const env={location:forbidden,navigator:{userAgent:forbidden},VideoEncoder:class{},isSecureContext:true}
const options={SpeechWorker:true,SpeechModel:false,DefaultFolder:forbidden,Custom:{MyID:forbidden}}
const result=JSON.parse(scope.diagnosticSummary(env,options))
assert.deepEqual(result,{
 version:'0.50.0',channel:'public-beta',speechWorkerPresent:true,speechModelPresent:false,
 secureContext:true,audioDecoder:false,videoEncoder:true,audioEncoder:false,mediaRecorder:false,
 webgl2Interface:false,screenCapture:false
})
options.SpeechWorker=forbidden
assert.equal(JSON.parse(scope.diagnosticSummary(env,options)).speechWorkerPresent,false)
