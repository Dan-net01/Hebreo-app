'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {createApprovedReviewCache}=require('./approved-review-cache');
const {createReviewCacheStorage}=require('./review-cache-storage');
const input={word:['שלום','hola'],assets:[{role:'image',bytes:Buffer.from('original')}]};
const pass={image:'pass',evidenceByCriterion:{image:'fixture evidence'}};
function fixture(){
 const entries=new Map();let calls=0,clock=1000;
 const config={read:async id=>entries.get(id),write:async(id,v)=>entries.set(id,structuredClone(v)),key:Buffer.alloc(32,7),version:'v1',scope:'visual',criteria:['image'],maxAgeMs:100,now:()=>clock};
 const build=(extra={},verdict=pass)=>createApprovedReviewCache({...config,...extra})(async()=>{calls++;return structuredClone(verdict)});
 return {entries,build,calls:()=>calls,advance:()=>{clock+=101}};
}
test('identical approved content is reused, modified bytes or version are not',async()=>{
 const f=fixture(),run=f.build();await run(input);await run(input);assert.equal(f.calls(),1);
 await run({...input,assets:[{role:'image',bytes:Buffer.from('changed')}]});
 await f.build({version:'v2'})(input);assert.equal(f.calls(),3);
});
test('tampered evidence and expired verdict are re-evaluated',async()=>{
 const f=fixture(),run=f.build();await run(input);
 [...f.entries.values()][0].payload.verdict.evidenceByCriterion.image='forged';
 await run(input);assert.equal(f.calls(),2);f.advance();await run(input);assert.equal(f.calls(),3);
});
test('uncertain verdict is never cached',async()=>{
 const f=fixture(),run=f.build({},{image:'uncertain',evidenceByCriterion:{image:'ambiguous'}});
 await run(input);await run(input);assert.equal(f.calls(),2);assert.equal(f.entries.size,0);
});
test('private disk storage survives new cache instance and rejects path traversal',async()=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'review-cache-'));
 try{
 const f=fixture(),storage=createReviewCacheStorage({directory});
 await f.build(storage)(input);
 await f.build(createReviewCacheStorage({directory}))(input);
 assert.equal(f.calls(),1);
 await assert.rejects(storage.read('../escape'),/Invalid cache ID/);
 const files=await fs.readdir(directory);assert.equal(files.length,1);
 assert.equal((await fs.stat(path.join(directory,files[0]))).mode&0o777,0o600);
 }finally{await fs.rm(directory,{recursive:true,force:true})}
});
