'use strict';
const assert=require('node:assert/strict');
(async()=>{
 const cjs=require('@smschi/sdk'); const esm=await import('@smschi/sdk');
 assert.deepEqual(Object.keys(cjs).sort(),Object.keys(esm).sort());
 for(const name of Object.keys(cjs)) assert.equal(esm[name],cjs[name]);
 let calls=0;
 for(const mod of [cjs,esm]){
  const client=new mod.SmschiClient({apiKey:'smk_package_fixture',fetch:async(url,init)=>{
   calls++;assert.equal(init.method,'POST'); assert.equal(init.redirect,'error');
   const input=JSON.parse(init.body);
   return new Response(JSON.stringify({messages:[{id:'package-'+calls,to:input.to,status:'queued',simId:null,deviceId:null}]}),{status:202});
  }});
  assert.equal((await client.sms.send({to:'+12025550101',body:'Package fixture only'})).messages[0].status,'queued');
 }
 assert.equal(calls,2);
 console.log(JSON.stringify({passed:true,moduleSystems:['CommonJS','ESM'],exports:Object.keys(cjs).sort(),syntheticCalls:calls,networkRequests:0,node:process.version}));
})().catch(()=>{console.error('Installed package smoke failed');process.exitCode=1;});
