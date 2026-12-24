import {test} from 'node:test';
import assert from 'node:assert/strict';
import {indexedDB} from 'fake-indexeddb';
import {migrateLegacyState} from '../js/legacy-migration.js';
import {openReleaseStorage} from '../js/release-storage.js';
import {readActiveState,saveStudyState} from '../js/verified-state.js';
const raw=JSON.stringify({version:1,lessons:[{date:'2026-12-24',words:[['סֵפֶר','libro']]}],cards:{a:{s:4.2,d:5,due:123,reps:7}},history:[{id:'a',rating:3}]});
const storage={getItem:()=>raw};
test('migration preserves exact original and rejects conflicting study writes',async()=>{
 const result=await migrateLegacyState({storage,indexedDBImpl:indexedDB});
 assert.equal(result.status,'copied');assert.equal(result.cards,1);assert.equal(result.reviews,1);
 const db=await openReleaseStorage(indexedDB);
 try{
 assert.equal(await readActiveState(db),raw);
 assert.equal((await migrateLegacyState({storage,indexedDBImpl:indexedDB})).status,'already-migrated');
 const next=JSON.parse(raw);next.cards.a.reps++;
 const serialized=JSON.stringify(next);
 await saveStudyState(db,raw,serialized);
 await assert.rejects(saveStudyState(db,raw,raw),/Concurrent/);
 await assert.rejects(migrateLegacyState({storage,indexedDBImpl:indexedDB}),/differs/);
 assert.equal(await readActiveState(db),serialized);
 assert.equal(storage.getItem(),raw);
 }finally{db.close();}
});

test('release transaction rolls back all writes on duplicate media',async()=>{
 const {IDBFactory}=await import('fake-indexeddb');
 const {commitVerifiedRelease,initializeReleaseState}=await import('../js/release-storage.js');
 const db=await openReleaseStorage(new IDBFactory());
 try{
 await initializeReleaseState(db,raw);
 const next=JSON.stringify({...JSON.parse(raw),lessons:[]});
 const media=Array.from({length:81},(_,i)=>({path:'asset-'+i,bytes:new Uint8Array([i]).buffer}));
 media[80].path=media[0].path;
 await assert.rejects(commitVerifiedRelease({db,expectedState:raw,nextState:next,media,date:'2026-12-25'}));
 assert.equal(await readActiveState(db),raw);
 const counts=await new Promise((resolve,reject)=>{
 const tx=db.transaction(['media','backups'],'readonly'),a=tx.objectStore('media').count(),b=tx.objectStore('backups').count();
 tx.oncomplete=()=>resolve([a.result,b.result]);tx.onabort=()=>reject(tx.error);
 });
 assert.deepEqual(counts,[0,0]);
 media[80].path='asset-80';
 await assert.rejects(commitVerifiedRelease({db,expectedState:next,nextState:next,media,date:'2026-12-25'}),/State changed/);
 assert.equal(await readActiveState(db),raw);
 await commitVerifiedRelease({db,expectedState:raw,nextState:next,media,date:'2026-12-25'});
 assert.equal(await readActiveState(db),next);
 }finally{db.close();}
});

test('signed release rejects tampering and corrupt media',async()=>{
 const {generateKeyPairSync,sign,createHash}=await import('node:crypto');
 const {stageSignedRelease}=await import('../js/signed-release.js');
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 const trustedPublicKey=publicKey.export({type:'spki',format:'der'}).toString('base64');
 const bytes=new Uint8Array([1,2,3]);
 const sha256=createHash('sha256').update(bytes).digest('hex');
 const payload=JSON.stringify({schema:1,lessons:[{date:'2026-12-25',words:Array(20).fill(['test'])}],assets:Array.from({length:81},(_,i)=>({path:'content/2026-12-25/a'+i+'.mp3',bytes:3,sha256}))});
 const envelope={payload,signature:sign(null,Buffer.from('HebreoAlef/sync/v1\\n'.replace('\\n','\n')+payload),privateKey).toString('base64')};
 let reads=0;
 const fetchAsset=async()=>{reads++;return bytes.slice().buffer};
 const input={envelope,trustedPublicKey,fetchAsset};
 await assert.rejects(stageSignedRelease({...input,envelope:{...envelope,payload:payload+' '}}),/Untrusted/);
 assert.equal(reads,0);
 await assert.rejects(stageSignedRelease({...input,fetchAsset:async()=>new Uint8Array([1,2,4]).buffer}),/integrity/);
 let active=0,peak=0;
 const staged=await stageSignedRelease({...input,fetchAsset:async()=>{
  active++;peak=Math.max(active,peak);await new Promise(resolve=>setImmediate(resolve));active--;return bytes.slice().buffer;
 }});
 assert.equal(peak,3);
 assert.equal(staged.media.length,81);
 assert.deepEqual(staged.media.map(m=>m.path),JSON.parse(payload).assets.map(m=>m.path));
});

test('quota exhaustion aborts release without losing existing state',async()=>{
 const {IDBFactory,IDBObjectStore}=await import('fake-indexeddb');
 const {commitVerifiedRelease,initializeReleaseState}=await import('../js/release-storage.js');
 const db=await openReleaseStorage(new IDBFactory());
 const original=IDBObjectStore.prototype.add;
 try{
 await initializeReleaseState(db,raw);
 let writes=0;
 IDBObjectStore.prototype.add=function(...args){
 if(this.name==='media'&&++writes===40)throw new DOMException('Simulated full storage','QuotaExceededError');
 return original.apply(this,args);
 };
 const media=Array.from({length:81},(_,i)=>({path:'asset-'+i,bytes:new Uint8Array([i]).buffer}));
 await assert.rejects(commitVerifiedRelease({db,expectedState:raw,nextState:raw,media,date:'2026-12-26'}),{name:'QuotaExceededError'});
 assert.equal(await readActiveState(db),raw);
 const counts=await new Promise((resolve,reject)=>{
 const tx=db.transaction(['media','backups'],'readonly'),a=tx.objectStore('media').count(),b=tx.objectStore('backups').count();
 tx.oncomplete=()=>resolve([a.result,b.result]);tx.onabort=()=>reject(tx.error);
 });
 assert.deepEqual(counts,[0,0]);
 }finally{IDBObjectStore.prototype.add=original;db.close();}
});

test('installer preserves progress and rejects historical duplicates',async()=>{
 const {IDBFactory}=await import('fake-indexeddb');
 const {generateKeyPairSync,sign,createHash}=await import('node:crypto');
 const {installVerifiedRelease}=await import('../js/release-install.js');
 const {initializeReleaseState}=await import('../js/release-storage.js');
 const db=await openReleaseStorage(new IDBFactory());
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 const trustedPublicKey=publicKey.export({type:'spki',format:'der'}).toString('base64');
 const bytes=new Uint8Array([1,2,3]),sha256=createHash('sha256').update(bytes).digest('hex');
 const words=Array.from('אבגדהוזחטיכלמנסעפצקר', (w,i)=>[w+'ָ','fixture '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','fixture','fixture','fixture']);
 const make=(date,words)=>{
 const assets=words.flatMap((w,i)=>['image','hebrew','spanish','example'].map(role=>({word:w[0],role,path:'content/'+date+'/'+i+'-'+role+(role==='image'?'.png':'.mp3'),bytes:3,sha256})));
 assets.push({role:'daily',path:'content/'+date+'/daily.mp3',bytes:3,sha256});
 const payload=JSON.stringify({schema:1,lessons:[{date,title:'Fixture',words}],assets});
 return {payload,signature:sign(null,Buffer.from('HebreoAlef/sync/v1\n'+payload),privateKey).toString('base64')};
 };
 const install=envelope=>installVerifiedRelease({db,envelope,trustedPublicKey,fetchAsset:async()=>bytes.slice().buffer});
 try{
 await initializeReleaseState(db,raw);
 const envelope=make('2026-12-25',words);
 assert.equal((await install(envelope)).added,1);
 const after=await readActiveState(db);
 const {readVerifiedCardMedia}=await import('../js/verified-card-media.js');
 const read=()=>readVerifiedCardMedia({db,trustedPublicKey,date:'2026-12-25',word:words[0][0],role:'image'});
 assert.deepEqual(new Uint8Array(await (await read()).arrayBuffer()),bytes);
 const changed=JSON.parse(after);delete changed.releaseManifests;
 await assert.rejects(async()=>saveStudyState(db,after,JSON.stringify(changed)),/Protected release state/);
 await new Promise((resolve,reject)=>{
 const tx=db.transaction('media','readwrite');
 tx.objectStore('media').put(new Uint8Array([9,9,9]).buffer,'content/2026-12-25/0-image.png');
 tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
 });
 await assert.rejects(read(),/Stored media integrity mismatch/);
 assert.deepEqual(JSON.parse(after).cards,JSON.parse(raw).cards);
 assert.deepEqual(JSON.parse(after).history,JSON.parse(raw).history);
 assert.equal(JSON.parse(after).lessons.length,2);
 assert.equal((await install(envelope)).added,0);
 await assert.rejects(install(make('2026-12-26',words)),/Duplicate word/);
 assert.equal(await readActiveState(db),after);
 }finally{db.close();}
});

test('study session confirms persistence and blocks simultaneous mutations',async()=>{
 const {IDBFactory}=await import('fake-indexeddb');
 const {initializeReleaseState}=await import('../js/release-storage.js');
 const {createStudySession}=await import('../js/study-session.js');
 const db=await openReleaseStorage(new IDBFactory());
 try{
 await initializeReleaseState(db,raw);
 const session=createStudySession(db);
 const pending=session.mutate(s=>{s.cards.a.reps++;s.history.push({id:'a',rating:4});});
 await assert.rejects(session.mutate(()=>{}),/already in progress/);
 const result=await pending;
 assert.equal(result.state.cards.a.reps,8);
 assert.equal(await readActiveState(db),JSON.stringify(result.state));
 await assert.rejects(session.mutate(s=>{s.lessons=[];}),/Invalid study state/);
 assert.equal(await readActiveState(db),JSON.stringify(result.state));
 assert.equal(session.busy,false);
 }finally{db.close();}
});

test('cutover requires consent and preserves newer progress on reopen',async()=>{
 const {IDBFactory}=await import('fake-indexeddb');
 const {openMigratedStudy}=await import('../js/migration-cutover.js');
 const indexedDBImpl=new IDBFactory();
 let source=raw;
 const options={indexedDBImpl,storage:{getItem:()=>source}};
 await assert.rejects(openMigratedStudy(options),/confirmation/);
 let opened=await openMigratedStudy({...options,confirmMigration:true});
 try{
 assert.deepEqual(opened.state,JSON.parse(raw));
 opened.state.cards.a.reps++;
 await saveStudyState(opened.db,raw,JSON.stringify(opened.state));
 }finally{opened.db.close()}
 opened=await openMigratedStudy(options);
 try{assert.equal(opened.state.cards.a.reps,8)}finally{opened.db.close()}
 source=JSON.stringify({...JSON.parse(raw),history:[]});
 await assert.rejects(openMigratedStudy(options),/reconciliation/);
});
test('fresh installation retains baseline and rejects unexpected legacy source',async()=>{
 const {IDBFactory}=await import('fake-indexeddb');
 const {openMigratedStudy}=await import('../js/migration-cutover.js');
 let source=null;
 const options={indexedDBImpl:new IDBFactory(),storage:{getItem:()=>source}};
 const initialState=JSON.stringify({version:1,lessons:[],cards:{},history:[]});
 let opened=await openMigratedStudy({...options,initialState});
 try{assert.equal(await readActiveState(opened.db),initialState)}finally{opened.db.close()}
 opened=await openMigratedStudy(options);
 opened.db.close();
 source=raw;
 await assert.rejects(openMigratedStudy(options),/reconciliation/);
});
test('invalid or partial legacy state fails closed',async()=>{
 const {IDBFactory}=await import('fake-indexeddb');
 const {openMigratedStudy}=await import('../js/migration-cutover.js');
 const options={indexedDBImpl:new IDBFactory(),storage:{getItem:()=>'{broken'}};
 await assert.rejects(openMigratedStudy({...options,confirmMigration:true}),/reconciliation/);
});

test('transport pins revision and rejects unsafe paths and oversized manifest',async()=>{
 const {createReleaseTransport}=await import('../js/release-transport.js');
 const commit='a'.repeat(40),calls=[];
 const transport=createReleaseTransport({commit,fetchImpl:async(url,opts)=>{calls.push({url,opts});return new Response(JSON.stringify({payload:'fixture'}))}});
 assert.deepEqual(await transport.fetchEnvelope('2026-12-25'),{payload:'fixture'});
 assert.equal(calls[0].url,'https://raw.githubusercontent.com/Dan-net01/Hebreo-app/'+commit+'/releases/2026-12-25.json');
 assert.equal(calls[0].opts.credentials,'omit');
 assert.equal(calls[0].opts.redirect,'error');
 await assert.rejects(transport.fetchAsset('../private.json'),/Invalid asset path/);
 assert.equal(calls.length,1);
 assert.throws(()=>createReleaseTransport({commit:'main'}),/Immutable/);
 const huge=createReleaseTransport({commit,fetchImpl:async()=>new Response(new Uint8Array(6000001))});
 await assert.rejects(huge.fetchEnvelope('2026-12-25'),/size limit/);
});
test('discovery pins directory lookup and rejects incomplete results',async()=>{
 const {discoverReleases}=await import('../js/release-discovery.js');
 const commit='b'.repeat(40),calls=[];
 const entry=date=>({type:'file',name:date+'.json',path:'releases/'+date+'.json'});
 const fetchImpl=async url=>{calls.push(url);return Response.json(calls.length===1?{object:{type:'commit',sha:commit}}:[entry('2026-12-26'),entry('2026-12-25')])};
 assert.deepEqual(await discoverReleases({fetchImpl}),{commit,dates:['2026-12-25','2026-12-26']});
 assert.ok(calls[1].endsWith('?ref='+commit));
 let n=0;
 await assert.rejects(discoverReleases({fetchImpl:async()=>Response.json(++n===1?{object:{type:'commit',sha:commit}}:Array(1000).fill(entry('2026-12-25')))}),/Incomplete/);
});
test('coordinator interruption preserves existing state and releases lock',async()=>{
 const {IDBFactory}=await import('fake-indexeddb');
 const {initializeReleaseState}=await import('../js/release-storage.js');
 const {createReleaseCoordinator}=await import('../js/release-coordinator.js');
 const db=await openReleaseStorage(new IDBFactory());
 try{
 await initializeReleaseState(db,raw);
 const sync=createReleaseCoordinator({db,trustedPublicKey:'fixture',fetchImpl:async()=>{throw Error('offline')}});
 const pending=sync.synchronize();
 await assert.rejects(sync.synchronize(),/already in progress/);
 assert.deepEqual(await pending,{status:'interrupted',installed:[],repaired:[],revised:[],error:'offline'});
 assert.equal(await readActiveState(db),raw);
 assert.equal(sync.busy,false);
 }finally{db.close()}
});

test('full coordinator installs signed release, blocks corrupt next release and retries safely',async()=>{
 const {IDBFactory}=await import('fake-indexeddb');
 const {generateKeyPairSync,sign,createHash}=await import('node:crypto');
 const {initializeReleaseState}=await import('../js/release-storage.js');
 const {createReleaseCoordinator}=await import('../js/release-coordinator.js');
 const db=await openReleaseStorage(new IDBFactory());
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 const trustedPublicKey=publicKey.export({type:'spki',format:'der'}).toString('base64');
 const bytes=new Uint8Array([1,2,3]),sha256=createHash('sha256').update(bytes).digest('hex'),commit='c'.repeat(40);
 const dates=['2026-12-25','2026-12-26'];
 const envelopes=Object.fromEntries(dates.map((date,j)=>{
 const words=Array.from('אבגדהוזחטיכלמנסעפצקר',(w,i)=>[w+'ָ'+(j?'ת':'א'),'fixture '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','fixture','fixture','fixture']);
 const assets=words.flatMap((w,i)=>['image','hebrew','spanish','example'].map(role=>({word:w[0],role,path:'content/'+date+'/'+i+'-'+role+(role==='image'?'.png':'.mp3'),bytes:3,sha256})));
 assets.push({role:'daily',path:'content/'+date+'/daily.mp3',bytes:3,sha256});
 const payload=JSON.stringify({schema:1,lessons:[{date,title:'Fixture',words}],assets});
 return [date,{payload,signature:sign(null,Buffer.from('HebreoAlef/sync/v1\n'+payload),privateKey).toString('base64')}];
 }));
 let corrupt=true;
 const fetchImpl=async url=>{
 if(url.includes('/git/ref/'))return Response.json({object:{type:'commit',sha:commit}});
 if(url.includes('/contents/releases?'))return Response.json(dates.map(date=>({type:'file',name:date+'.json',path:'releases/'+date+'.json'})));
 if(!url.includes('/'+commit+'/'))throw Error('Unpinned URL');
 if(url.includes('/releases/'))return Response.json(envelopes[url.slice(-15,-5)]);
 return new Response(corrupt&&url.includes('/2026-12-26/')?new Uint8Array([9,9,9]):bytes);
 };
 try{
 await initializeReleaseState(db,raw);
 const sync=createReleaseCoordinator({db,trustedPublicKey,fetchImpl});
 const first=await sync.synchronize();
 assert.equal(first.status,'interrupted');assert.deepEqual(first.installed,[dates[0]]);
 assert.equal(JSON.parse(await readActiveState(db)).lessons.length,2);
 corrupt=false;
 const second=await sync.synchronize();
 assert.equal(second.status,'complete');assert.deepEqual(second.installed,[dates[1]]);
 const final=JSON.parse(await readActiveState(db));
 assert.equal(final.lessons.length,3);assert.deepEqual(final.cards,JSON.parse(raw).cards);assert.deepEqual(final.history,JSON.parse(raw).history);
 assert.deepEqual((await sync.synchronize()).installed,[]);
 const beforeRepair=await readActiveState(db);
 const unchanged=await sync.synchronize({skipCommit:commit});
 assert.equal(unchanged.unchanged,true);assert.equal(unchanged.available,2);
 assert.equal(await readActiveState(db),beforeRepair);
 const path='content/'+dates[1]+'/0-image.png',missing='content/'+dates[1]+'/daily.mp3';
 await new Promise((resolve,reject)=>{
 const tx=db.transaction('media','readwrite'),store=tx.objectStore('media');
 store.put(new Uint8Array([9,9,9]).buffer,path);store.delete(missing);
 tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
 });
 const inspect=()=>new Promise((resolve,reject)=>{
 const tx=db.transaction('media','readonly'),store=tx.objectStore('media'),a=store.get(path),b=store.get(missing);
 tx.oncomplete=()=>resolve([a.result,b.result]);tx.onabort=()=>reject(tx.error);
 });
 corrupt=true;
 assert.equal((await sync.synchronize()).status,'interrupted');
 assert.deepEqual(await inspect(),[new Uint8Array([9,9,9]).buffer,undefined]);
 assert.equal(await readActiveState(db),beforeRepair);
 corrupt=false;
 const repaired=await sync.synchronize();
 assert.equal(repaired.status,'complete');assert.deepEqual(repaired.repaired,[dates[1]]);
 assert.deepEqual(await inspect(),[bytes.slice().buffer,bytes.slice().buffer]);
 assert.equal(await readActiveState(db),beforeRepair);
 assert.deepEqual((await sync.synchronize()).repaired,[]);
 }finally{db.close()}
});

test('card media session rejects stale reads and revokes URLs',async()=>{
 const {createCardMediaSession}=await import('../js/card-media-session.js');
 let resolve;
 const session=createCardMediaSession({read:()=>new Promise(r=>{resolve=r})});
 session.select({date:'2026-12-25',word:'a'});
 const stale=session.load('image');
 session.select({date:'2026-12-25',word:'b'});
 resolve(new Blob(['old']));
 await assert.rejects(stale,/Card changed/);
 const fresh=session.load('image');resolve(new Blob(['new']));
 const url=await fresh;
 assert.equal(await (await fetch(url)).text(),'new');
 session.clear();
 await assert.rejects(fetch(url));
 session.close();
 await assert.rejects(session.load('image'),/No active card/);
});
test('player stops previous audio and ignores delayed playback on navigation',async()=>{
 const {createCardMediaPlayer}=await import('../js/card-media-player.js');
 let resolve,plays=0,pauses=0;
 const audio={src:'',pause(){pauses++},load(){},removeAttribute(){this.src=''},async play(){plays++}};
 const image={src:'',removeAttribute(){this.src=''}};
 const session={clear(){},select(){},close(){},load(){return new Promise(r=>{resolve=r})}};
 const player=createCardMediaPlayer({audio,image,session});
 player.select({date:'2026-12-25',word:'a'});
 const old=player.play('hebrew');
 player.select({date:'2026-12-25',word:'b'});
 resolve('blob:old');
 assert.equal(await old,false);assert.equal(plays,0);assert.equal(audio.src,'');
 const next=player.play('spanish');resolve('blob:new');
 assert.equal(await next,true);assert.equal(plays,1);assert.equal(audio.src,'blob:new');
 player.close();assert.equal(audio.src,'');assert.ok(pauses>=4);
});

test('background music restores independent volume after overlapping speech',async()=>{
 const {createBackgroundMusic}=await import('../js/background-music.js');
 const audio={volume:1,src:'',pause(){},load(){},removeAttribute(){this.src=''},async play(){}};
 const music=createBackgroundMusic({audio});
 assert.equal(audio.volume,.2);
 const a=music.beginSpeech(),b=music.beginSpeech();
 assert.equal(audio.volume,.05);
 a();a();assert.equal(audio.volume,.05);
 music.setVolume(.8);assert.equal(audio.volume,.2);
 b();assert.equal(audio.volume,.8);
 assert.throws(()=>music.setVolume(2),/Invalid volume/);
 await music.play(new Blob(['fixture'],{type:'audio/wav'}));
 const url=audio.src;music.close();await assert.rejects(fetch(url));
});
test('speech playback restores music on end, error and card change',async()=>{
 const {createBackgroundMusic}=await import('../js/background-music.js');
 const {createCardMediaPlayer}=await import('../js/card-media-player.js');
 const background={volume:1,pause(){},load(){},removeAttribute(){}};
 const music=createBackgroundMusic({audio:background});
 const audio=new EventTarget();
 Object.assign(audio,{src:'',ended:false,error:null,pause(){},load(){},removeAttribute(){this.src=''},async play(){}});
 const image={removeAttribute(){}};
 const session={clear(){},select(){},close(){},async load(){return 'blob:fixture'}};
 const player=createCardMediaPlayer({audio,image,music,session});
 player.select({date:'2026-12-25',word:'a'});
 await player.play('hebrew');assert.equal(background.volume,.05);
 audio.ended=true;audio.dispatchEvent(new Event('ended'));assert.equal(background.volume,.2);
 audio.ended=false;await player.play('spanish');assert.equal(background.volume,.05);
 player.select({date:'2026-12-25',word:'b'});assert.equal(background.volume,.2);
 await player.play('example');audio.error={code:3};audio.dispatchEvent(new Event('error'));assert.equal(background.volume,.2);
 player.close();music.close();
});
