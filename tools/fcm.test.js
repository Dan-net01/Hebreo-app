const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const vm = require('node:vm');
const {signal,notify} = require('./fcm');
const env = {FCM_PROJECT:'alef-test',FCM_TOKEN:'mock',FCM_COUNT:'2',
 GITHUB_REPOSITORY:'Dan-net01/Hebreo-app',GITHUB_REF:'refs/heads/main'};
test('only acknowledged nonempty catalog emits count',async t=>{
 const dir=await fs.mkdtemp(require('node:os').tmpdir()+'/alef-');
 t.after(()=>fs.rm(dir,{recursive:true}));
 const config={GITHUB_OUTPUT:dir+'/out'};
 const receipt={ok:true,json:async()=>({content:{path:'mobile-catalog.json'},commit:{sha:'a'.repeat(40)}})};
 await signal(config,[],receipt);
 await assert.rejects(signal(config,[{}],{...receipt,ok:false}));
 await assert.rejects(signal(config,[{}],{ok:true,json:async()=>({})}));
 await signal(config,[{},{}],receipt);
 assert.equal(await fs.readFile(config.GITHUB_OUTPUT,'utf8'),'count=2\n');
});
test('FCM sends only a data hint to the expected topic',async()=>{
 await notify(env,async(url,opts)=>{
  assert.equal(url,'https://fcm.googleapis.com/v1/projects/alef-test/messages:send');
  const {message}=JSON.parse(opts.body);
  assert.equal(message.topic,'alef-catalog-v1');
  assert.deepEqual(message.data,{event:'catalog-v1',count:'2'});
  assert.equal(message.notification,undefined);
  assert.equal(opts.redirect,'error');
  return {ok:true,json:async()=>({name:'receipt'})};
 });
});
test('invalid context never contacts FCM',async()=>{
 let calls=0;
 for(const change of [{FCM_COUNT:'0'},{FCM_COUNT:'1000'},{FCM_PROJECT:'../bad'},{FCM_TOKEN:''},{GITHUB_REF:'refs/heads/test'},{GITHUB_REPOSITORY:'fork'}])
  await assert.rejects(notify({...env,...change},()=>calls++));
 assert.equal(calls,0);
});
test('FCM rejection is visible',async()=>{
 await assert.rejects(notify(env,async()=>({ok:false,status:403})),/403/);
});
test('WebView waits for initialization, study and open dialogs',async()=>{
 const code=(await fs.readFile('android/Main.java','utf8')).match(/"(\(\(\)=>\{if\(typeof releaseCoordinator.*)"/)[1];
 let calls=0;
 const ctx={syncUpdates:()=>calls++,pendingSync:null,studyBusy:false,view:'home',document:{querySelector:()=>null}};
 assert.equal(vm.runInNewContext(code,ctx),false);
 ctx.releaseCoordinator={};
 for(const change of [{studyBusy:true},{view:'study'},{pendingSync:{}},{document:{querySelector:()=>true}}])
  assert.equal(vm.runInNewContext(code,{...ctx,...change}),false);
 assert.equal(vm.runInNewContext(code,ctx),true);
 assert.equal(calls,1);
});
test('actual catalog builder skips unchanged entries and sends only after a successful write',async()=>{
 const source=(await fs.readFile('tools/mobile-catalog.js','utf8')).replace('build(process.env);','build');
 const crypto=require('node:crypto');
 const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
 const stamp='b'.repeat(40);
 const name='2026-12-23.json';
 const entry={name,path:'releases/'+name,type:'file',sha:stamp};
 let prior=[], writes=0, signals=0, ok=false;
 const mocks={
  'node:crypto':crypto,
  'node:fs/promises':{readdir:async()=>[name],readFile:async()=>'{}'},
  './signed-sync':{verifySignedSync:()=>({lessons:[{date:name.slice(0,10)}],assets:Array(81)})},
  'node:child_process':{execFileSync:()=>stamp},
  './fcm':{signal:async()=>signals++}
 };
 const build=vm.runInNewContext(source,{Buffer,require:id=>mocks[id],console:{log(){}},fetch:async(url,options)=>{
  if(options.method==='PUT'){
   writes++;
   const data=JSON.parse(Buffer.from(JSON.parse(options.body).content,'base64'));
   assert.ok(crypto.verify(null,Buffer.from('HebreoAlef/mobile-catalog/v1\n'+data.payload),publicKey,Buffer.from(data.signature,'base64')));
   return {ok,status:ok?200:409};
  }
  const payload=JSON.stringify({commit:stamp,entries:prior});
  const signature=crypto.sign(null,Buffer.from('HebreoAlef/mobile-catalog/v1\n'+payload),privateKey).toString('base64');
  return {ok:true,json:async()=>({sha:stamp,content:Buffer.from(JSON.stringify({payload,signature})).toString('base64')})};
 }});
 const config={...env,GITHUB_SHA:stamp,HEBREO_PUBLICATION_PRIVATE_KEY:privateKey};
 await assert.rejects(build(config),/409/);
 assert.equal(signals,0);
 ok=true;
 await build(config);
 assert.equal(signals,1);
 prior=[entry];
 await build(config);
 assert.equal(writes,2);
 assert.equal(signals,1);
});
