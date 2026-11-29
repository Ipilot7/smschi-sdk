'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
test('send accepts the documented batch wrapper as exactly one POST',async()=>{
 const {SmschiClient}=require('../src/index.cjs'); let calls=0;
 const messages=[{to:'+12025550101',body:'one'},{to:'+12025550102',body:'two'}];
 const c=new SmschiClient({apiKey:'smk_unit',fetch:async(url,init)=>{calls++;assert.deepEqual(JSON.parse(init.body),{messages});return new Response(JSON.stringify({messages:messages.map((m,i)=>({id:'m'+i,to:m.to,status:'queued',simId:null,deviceId:null}))}),{status:202});}});
 const result=await c.sms.send({messages}); assert.equal(result.messages.length,2); assert.equal(calls,1);
});
