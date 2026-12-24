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
 const db=()=>ledger(env,api),call=()=>db().guard(()=>500000,()=>{sent++;throw Error('network')})('test',{});
 await db().open(true);await assert.rejects(call(),/Unverified/);
 await assert.rejects(db().open(true),/409/);
 env.HEBREO_BUDGET_OPENING=new Date().toISOString().slice(0,7)+'=3.5';
 await db().open();await Promise.allSettled([call(),call()]);assert.equal(sent,1);
 await db().open();await assert.rejects(call(),/exhausted/);
 file.content='broken';await assert.rejects(call());assert.equal(sent,1);
});
