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

test('signed daily publication survives remote corruption and retries without duplicate commit',async()=>{
 const {generateKeyPairSync}=require('node:crypto');
 const {createRemoteReceiptVerifier}=require('./prepublication-receipt');
 const {prepareSignedSync}=require('./signed-sync');
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'hebrew-success-'));
 try{
 const date='2099-01-02',lesson={date,title:'Fixture',words:[...'אבגדהוזחטיכלמנסעפצקר'].map((l,i)=>['זַז'+l+'ז','fixture '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','fixture','מַשְׁפָּט','fixture'])};
 const key=()=>{const k=generateKeyPairSync('ed25519');return {privateKey:k.privateKey.export({type:'pkcs8',format:'pem'}),publicKey:k.publicKey.export({type:'spki',format:'pem'})}};
 const reviewer=key(),publisher=key(),db={version:1,lessons:[],cards:{existing:{due:123}},history:[{rating:3}]};
 const pass=keys=>({...Object.fromEntries(keys.map(k=>[k,'pass'])),evidenceByCriterion:Object.fromEntries(keys.map(k=>[k,'synthetic evidence']))});
 const files=new Map();let head='a'.repeat(40),commits=0,images=0,speech=0,corrupt=true,visualFail=true,now=deadline(date)-7200000;
 const verify=createRemoteReceiptVerifier({repository:'test/repo',publicKey:publisher.publicKey,fetchImpl:async url=>{
 if(url.includes('/git/ref/'))return new Response(JSON.stringify({object:{sha:head}}));
 const p=url.split('/contents/')[1].split('?')[0];if(!files.has(p))return new Response(null,{status:404});
 return new Response(corrupt&&p.endsWith('01-image.png')?Buffer.alloc(files.get(p).length):files.get(p));
 }});
 const options={directory,clock:()=>now,loadHistory:async()=>[],primary:async()=>pass(criteria),secondary:async()=>pass(criteria),
 media:{image:async()=>{images++;return Buffer.from([137,80,78,71,13,10,26,10])},speech:async()=>{speech++;return Buffer.from('ID3 synthetic')}},
 assembleDaily:async({segments,pauseSeconds})=>{assert.equal(segments.length,100);assert.equal(pauseSeconds,2);return Buffer.from('ID3 daily')},
 reviewProviders:{linguistic:async()=>pass(criteria),visual:async()=>({...pass(['image']),image:visualFail?'uncertain':'pass'}),transcribe:async()=>({decision:'pass',evidence:'synthetic'}),inspectAcoustics:async({criteria})=>Object.fromEntries(criteria.map(k=>[k,{decision:'pass',evidence:'synthetic'}])),
 alignDaily:async()=>({complete:true,duration:300,segments:lesson.words.flatMap(w=>[['he',w[0]],['es',w[1]],['he',w[0]],['es',w[1]],['he',w[4]]]).map(([language,text],i)=>({language,text,start:i*3,end:i*3+1}))}),inspectDailyAcoustics:async()=>({decision:'pass',evidence:'synthetic'})},
 loadPublicationContext:async()=>({db,producer:'producer',reviewer:'reviewer',reviewerPrivateKey:reviewer.privateKey,publicationPrivateKey:publisher.privateKey,trust:{producer:'producer',trustedReviewer:{id:'reviewer',publicKey:reviewer.publicKey}},expectedHead:head}),
 findVerifiedReceipt:verify,commitAtomically:async input=>{assert.equal(input.expectedHead,head);assert.equal(input.files.length,82);assert.ok(input.files.every(f=>f.createOnly));for(const f of input.files)files.set(f.path,Buffer.from(f.bytes));commits++;head='b'.repeat(40);return {commitSha:head}}};
 let backend=createBackend(options);const draft=await backend.propose(lesson);
 await assert.rejects(backend.approve(date,draft.digest),/Review blocked: image/);assert.equal(commits,0);
 visualFail=false;await assert.rejects(backend.tick(date),/integrity/);assert.equal(commits,1);assert.equal((await backend.status(date)).status,'locked');
 const generated=[images,speech];corrupt=false;backend=createBackend(options);
 const published=await backend.tick(date);assert.equal(published.status,'published');assert.equal(published.digest,draft.digest);
 assert.deepEqual([images,speech],generated);assert.equal(commits,1);assert.equal(files.size,82);
 const envelope=JSON.parse(files.get('releases/'+date+'.json'));const synced=prepareSignedSync(db,envelope,publisher.publicKey);
 assert.equal(synced.added,1);assert.deepEqual(synced.next.lessons,[lesson]);assert.deepEqual(synced.next.cards,db.cards);assert.deepEqual(synced.next.history,db.history);
 assert.equal(prepareSignedSync(synced.next,envelope,publisher.publicKey).added,0);
 assert.deepEqual(await backend.tick(date),published);assert.equal(commits,1);
 }finally{await fs.rm(directory,{recursive:true,force:true})}
});
