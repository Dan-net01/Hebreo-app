const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {createBackend}=require('./backend-orchestrator');
const {deadline}=require('./prepublication-state');
const {criteria}=require('./linguistic-review');
test('daily lifecycle protects persisted selection against duplicates, failed reviews and media failure',async()=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'hebrew-backend-'));
 try{
 const date='2099-01-01',words=[...'אבגדהוזחטיכלמנסעפצקר'].map((l,i)=>['זַז'+l+'ז','fixture '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','fixture','מַשְׁפָּט','fixture']);
 const lesson={date,title:'Fixture',words};
 let now=deadline(date)-7200000,fail=false,mediaCalls=0,commits=0;
 const reviewer=async()=>({...Object.fromEntries(criteria.map(k=>[k,fail?'fail':'pass'])),evidenceByCriterion:Object.fromEntries(criteria.map(k=>[k,'synthetic evidence']))});
 const no=async()=>{throw Error('unexpected provider')};
 const options={directory,loadHistory:async()=>[],primary:reviewer,secondary:async x=>reviewer(x),clock:()=>now,
 media:{image:async()=>{mediaCalls++;throw Error('deliberate media failure')},speech:no},assembleDaily:no,
 reviewProviders:{linguistic:no,visual:no,transcribe:no,inspectAcoustics:no,alignDaily:no,inspectDailyAcoustics:async()=>({decision:'pass',evidence:'fixture'})},
 loadPublicationContext:async()=>({expectedHead:'a'.repeat(40)}),findVerifiedReceipt:async()=>null,commitAtomically:async()=>{commits++;throw Error('unexpected commit')}};
 let backend=createBackend(options);
 const draft=await backend.propose(lesson);assert.equal(draft.status,'draft');
 assert.equal((await backend.tick(date)).status,'draft');assert.equal(mediaCalls,0);
 const duplicate=structuredClone(lesson);duplicate.words[1][0]=duplicate.words[0][0];
 await assert.rejects(backend.replace(date,draft.digest,duplicate),/Duplicate/);
 const next=structuredClone(lesson);next.words[0][0]='קַקַק';
 fail=true;await assert.rejects(backend.replace(date,draft.digest,next),/review failed/);
 assert.deepEqual(await backend.status(date),draft);
 fail=false;const revised=await backend.replace(date,draft.digest,next);
 backend=createBackend(options);assert.deepEqual(await backend.status(date),revised);
 now=deadline(date);
 await assert.rejects(backend.tick(date),/deliberate media failure/);
 const locked=await backend.status(date);assert.equal(locked.status,'locked');assert.equal(locked.digest,revised.digest);
 await assert.rejects(backend.replace(date,locked.digest,lesson),/closed/);
 await assert.rejects(backend.tick(date),/deliberate media failure/);
 assert.deepEqual(await backend.status(date),locked);assert.equal(commits,0);assert.equal(mediaCalls,2);
 }finally{await fs.rm(directory,{recursive:true,force:true})}
});
