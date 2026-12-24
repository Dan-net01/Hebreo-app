'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash,generateKeyPairSync,sign}=require('node:crypto');
const {publicationGate}=require('./publication-gate');
const {reviewPackage}=require('./review-service');
const {canonical,payloadDigest}=require('./review-attestation');
async function fixture(){
 const words=Array.from({length:20},(_,i)=>['מִלָּה '+i,'palabra '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','test','test','test']);
 const lesson={date:'2020-12-23',title:'Synthetic test',words};
 const files=new Map(),assets=[];
 function add(role,word,i){
 const b=Buffer.concat([role==='image'?Buffer.from([137,80,78,71,13,10,26,10]):Buffer.from('ID3 synthetic'),Buffer.from(role+i)]);
 const path='content/'+lesson.date+'/'+i+'_'+role+(role==='image'?'.png':'.mp3');
 files.set(path,b);assets.push({role,...(word?{word}:{}),path,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')});
 }
 words.forEach((w,i)=>['image','hebrew','spanish','example'].forEach(role=>add(role,w[0],i)));add('daily',null,20);
 const pkg={lesson,assets,review:{linguistic:true,media:true}};
 const readAsset=async path=>files.get(path);
 const fields=['translation','niqqud','grammar','example','level','image','hebrewAudio','spanishAudio','exampleAudio'];
 pkg.semanticReview=await reviewPackage(pkg,{readAsset,producer:'producer',reviewer:'reviewer',reviewWord:async()=>({...Object.fromEntries(fields.map(f=>[f,'pass'])),evidence:'synthetic',evidenceByCriterion:Object.fromEntries(fields.map(f=>[f,'synthetic '+f]))}),reviewDaily:async()=>({decision:'pass',evidence:'synthetic'})});
 const {publicKey,privateKey}=generateKeyPairSync('ed25519');
 const trust={producer:'producer',trustedReviewer:{id:'reviewer',publicKey:publicKey.export({type:'spki',format:'pem'})}};
 const payload={version:1,producer:'producer',reviewer:'reviewer',lessonDigest:payloadDigest(lesson),assetsDigest:payloadDigest(assets),reviewDigest:payloadDigest(pkg.semanticReview)};
 pkg.attestation={version:1,reviewer:'reviewer',signature:sign(null,Buffer.from(canonical(payload)),privateKey).toString('base64')};
 return {pkg,trust,readAsset,files,historical:[]};
}
const {publish,eligible}=require('./publish-ready');
const {digest}=require('./validate-review');
test('Israel cutoff in winter and summer',()=>{
 for(const [date,h] of [['2026-01-01',8],['2026-07-01',7]]){
  const d=new Date(date+'T0'+h+':00:00Z');
  assert.ok(eligible(date,d));assert.ok(!eligible(date,new Date(+d-1)));
 }
});
test('only approved immutable selection reaches one commit and receipt',async()=>{
 const x=await fixture(),keys=generateKeyPairSync('ed25519');let commits=0;
 const options={...x,selection:digest(x.pkg.lesson),publicationPrivateKey:keys.privateKey.export({type:'pkcs8',format:'pem'}),
 commit:async({files})=>{assert.equal(files.length,82);commits++;return {commitSha:'a'.repeat(40)}},
 verify:async({commitSha,expectedDigest})=>({commitSha,lessonDigest:expectedDigest})};
 await assert.rejects(publish({...options,selection:'invalid'}));
 await assert.rejects(publish({...options,readAsset:async()=>Buffer.from('bad')}));
 assert.equal(commits,0);await publish(options);assert.equal(commits,1);
 x.pkg.semanticReview.daily.evidence='changed';await assert.rejects(publish(options));assert.equal(commits,1);
});
