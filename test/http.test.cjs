'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
async function serve(t,handler){const server=http.createServer(handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{server.closeAllConnections();server.close(r);}));return 'http://127.0.0.1:'+server.address().port;}
test('native fetch never resubmits a POST when the server accepts its body but loses the acknowledgement',async t=>{
 const {SmschiClient,SmschiNetworkError}=require('../src/index.cjs');let accepted=0;
 const origin=await serve(t,(req,res)=>{req.resume();req.on('end',()=>{accepted++;req.socket.destroy();});});
 const client=new SmschiClient({apiKey:'smk_native_unit',baseUrl:origin,maxRetries:3,timeoutMs:2000});
 await assert.rejects(()=>client.sms.send({to:'+12025550101',body:'synthetic native transport test'}),SmschiNetworkError);assert.equal(accepted,1);
});
test('native fetch does not follow a redirect or forward an API key to its target',async t=>{
 const {SmschiClient,SmschiNetworkError}=require('../src/index.cjs');let target=0;let source=0;
 const origin=await serve(t,(req,res)=>{if(req.url==='/api/v1/sms'){source++;res.writeHead(307,{Location:'/do-not-follow'});res.end();}else{target++;res.end();}});
 const client=new SmschiClient({apiKey:'smk_native_unit',baseUrl:origin,maxRetries:3,timeoutMs:2000});
 await assert.rejects(()=>client.sms.send({to:'+12025550101',body:'synthetic redirect test'}),SmschiNetworkError);assert.equal(source,1);assert.equal(target,0);
});
test('native fetch body-read timeout aborts the socket and leaves POST count at one',async t=>{
 const {SmschiClient,SmschiTimeoutError}=require('../src/index.cjs');let accepted=0;let closed;
 const closedPromise=new Promise(resolve=>{closed=resolve;});
 const origin=await serve(t,(req,res)=>{req.resume();req.on('end',()=>{accepted++;res.on('close',closed);res.writeHead(202,{'Content-Type':'application/json'});res.write('{"messages":');});});
 const client=new SmschiClient({apiKey:'smk_native_unit',baseUrl:origin,maxRetries:3,timeoutMs:120});
 await assert.rejects(()=>client.sms.send({to:'+12025550101',body:'synthetic deadline test'}),SmschiTimeoutError);
 await closedPromise;assert.equal(accepted,1);
});
