const test=require('node:test');
const assert=require('node:assert/strict');
const {generateKeyPairSync,sign,createHash}=require('node:crypto');
const {createRemoteReceiptVerifier}=require('./prepublication-receipt');
const hash=b=>createHash('sha256').update(b).digest('hex');
test('remote receipt checks signature, selection and every asset',async()=>{
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 const lesson={date:'2026-12-24',title:'Fixture',words:[]},expectedDigest=hash(JSON.stringify(lesson)),head='a'.repeat(40);
 const bytes=Buffer.from('fixture'),assets=Array.from({length:81},(_,i)=>({path:'content/'+lesson.date+'/'+i+'.mp3',bytes:bytes.length,sha256:hash(bytes)}));
 const payload=JSON.stringify({schema:1,lessons:[lesson],assets});
 const envelope={payload,signature:sign(null,Buffer.from('HebreoAlef/sync/v1\n'+payload),privateKey).toString('base64')};
 let count=0,corrupt=false;
 const verify=createRemoteReceiptVerifier({repository:'test/repo',publicKey:publicKey.export({type:'spki',format:'pem'}),fetchImpl:async url=>{
 if(url.includes('/git/ref/'))return new Response(JSON.stringify({object:{sha:head}}));
 assert.ok(url.endsWith('?ref='+head));
 if(url.includes('/releases/'))return new Response(JSON.stringify(envelope));
 count++;return new Response(corrupt?Buffer.from('damaged'):bytes);
 }});
 assert.deepEqual(await verify({lesson,expectedDigest}),{lessonDigest:expectedDigest,commitSha:head});assert.equal(count,81);
 corrupt=true;await assert.rejects(verify({lesson,expectedDigest}),/integrity/);
 await assert.rejects(verify({lesson,expectedDigest,commitSha:'b'.repeat(40)}),/head changed/);
});
