'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
test('public distribution declares MIT and its public source repository',()=>{
 const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
 assert.equal(pkg.license,'MIT');assert.notEqual(pkg.private,true);
 assert.equal(pkg.name,'@smschi/sdk');assert.equal(pkg.version,'0.1.2');
 assert.equal(pkg.repository.url,'git+https://github.com/Ipilot7/smschi-sdk.git');
 assert(pkg.files.includes('LICENSE'));assert.equal(pkg.publishConfig.access,'public');
});
test('MIT license contains the permission grant and copyright notice',()=>{
 const license=fs.readFileSync(path.join(root,'LICENSE'),'utf8');
 assert(license.startsWith('MIT License'));assert(license.includes('Copyright (c) 2026 Ipilot7'));
 assert(license.includes('Permission is hereby granted, free of charge'));
 assert(license.includes('THE SOFTWARE IS PROVIDED "AS IS"'));
});
test('public documentation and tree do not expose internal deployment evidence',()=>{
 const readme=fs.readFileSync(path.join(root,'README.md'),'utf8');
 assert(!/main-prod-|provenance\/|\/data\/services\/|UNLICENSED/.test(readme));
 for(const name of ['provenance','integration','ACCEPTANCE_RU.md','fix-result.json','types-result.json','integration-result.json']) assert(!fs.existsSync(path.join(root,name)),name+' must stay private');
 assert(readme.includes('npm install @smschi/sdk'));assert(readme.includes('MIT'));
});
