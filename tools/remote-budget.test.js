const test=require('node:test'),assert=require('node:assert/strict'),{ledger}=require('./remote-budget');
test('durable, fail closed, atomic, no refunds on error',async()=>{
 const env={GITHUB_TOKEN:'mock',GITHUB_REPOSITORY:'Dan-net01/Hebreo-app',GITHUB_REF:'refs/heads/main',HEBREO_PUBLICATION_PRIVATE_KEY:require('crypto').generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'pem'})};
 let file,n=0,sent=0;
 const api=async(_,o)=>{
  if(o.body){
   const {sha,content}=JSON.parse(o.body);
   if(file?.sha!==sha)return {ok:false,status:409};
   file={sha:String(++n).padStart(40,'0'),content};
   return Response.json({content:file});
  }
  return Response.json(file);
 };
 const db=()=>ledger(env,api),call=()=>db().guard(()=>490000,()=>{sent++;throw Error('network')})('test',{});
 await db().open(true);await assert.rejects(call(),/Unverified/);
 await assert.rejects(db().open(true),/409/);
 env.HEBREO_BUDGET_OPENING=new Date().toISOString().slice(0,7)+'=3.5';
 await db().open();await Promise.allSettled([call(),call()]);assert.equal(sent,1);
 await db().open();await assert.rejects(call(),/exhausted/);
 file.content='broken';await assert.rejects(call());assert.equal(sent,1);
});
test('encrypted opening is month-bound, immutable and shared after restart',async()=>{
 const crypto=require('node:crypto');
 const env={GITHUB_TOKEN:'mock',GITHUB_REPOSITORY:'Dan-net01/Hebreo-app',GITHUB_REF:'refs/heads/main',HEBREO_PUBLICATION_PRIVATE_KEY:crypto.generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'pem'})};
 let file,n=0;
 const db=()=>ledger(env,async(_,o)=>{
  if(!o.body)return Response.json(file);
  file={sha:String(++n).padStart(40,'0'),content:JSON.parse(o.body).content};
  return Response.json({content:file});
 });
 await db().open(true);
 const pub=crypto.createPublicKey({key:Buffer.from(await db().check(),'base64'),type:'spki',format:'der'});
 const month=new Date().toISOString().slice(0,7);
 const seal=(micros,m=month)=>crypto.publicEncrypt({key:pub,oaepHash:'sha256',oaepLabel:Buffer.from('alef-opening/'+m)},Buffer.from(JSON.stringify({month:m,micros}))).toString('base64');
 await assert.rejects(db().open(false,seal(5,'2000-01')));
 await assert.rejects(db().open(false,seal(4000001)));
 const sealed=seal(200000);

 await db().open(false,sealed);
 await assert.rejects(db().guard(()=>3790001,async()=>{})("test",{}),/exhausted/);
 await db().guard(()=>100000,async()=>{})('test',{});
 await db().open(false,sealed);
 assert.equal(await db().check(sealed),null);
 assert.equal((await db().read()).data.months[month].reserved,100000);
 await assert.rejects(db().open(false,seal(0)));
});
