'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {readFileSync}=require('node:fs');
const path=require('node:path');
test('build emits matching CJS/ESM exports and declarations for both module systems',async()=>{
 const root=path.resolve(__dirname,'..');
 const run=spawnSync(process.execPath,['scripts/build.cjs'],{cwd:root,encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 const cjs=require('../dist/index.cjs'); const esm=await import('../dist/index.mjs');
 assert.deepEqual(Object.keys(esm).sort(),Object.keys(cjs).sort());
 for(const key of Object.keys(cjs)) assert.equal(esm[key],cjs[key]);
 assert.equal(readFileSync(path.join(root,'src/index.cjs'),'utf8'),readFileSync(path.join(root,'dist/index.cjs'),'utf8'));
 for(const ext of ['d.ts','d.mts','d.cts']) assert.equal(readFileSync(path.join(root,'types/index.d.ts'),'utf8'),readFileSync(path.join(root,'dist/index.'+ext),'utf8'));
});
