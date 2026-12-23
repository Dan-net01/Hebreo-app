'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {generateKeyPairSync,createHash}=require('node:crypto');
const {reviewPackage}=require('./review-service');
const {signReview}=require('./reviewer-sign');
const {verifyAttestation}=require('./review-attestation');
async function fixture(){
 const bytes=Buffer.from('synthetic');
 const sha256=createHash('sha256').update(bytes).digest('hex');
 const words=Array.from({length:20},(_,i)=>['מִלָּה '+i,'word '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','test','test','test']);
 const assets=words.flatMap(w=>['image','hebrew','spanish','example'].map(role=>({word:w[0],role,path:w[0]+'/'+role,sha256})));
 assets.push({role:'daily',path:'daily',sha256});
 const pkg={lesson:{words},assets};
 const fields=['translation','niqqud','grammar','example','level','image','hebrewAudio','spanishAudio','exampleAudio'];
 pkg.semanticReview=await reviewPackage(pkg,{producer:'producer',reviewer:'reviewer',readAsset:async()=>bytes,reviewWord:async()=>({...Object.fromEntries(fields.map(f=>[f,'pass'])),evidence:'synthetic',evidenceByCriterion:Object.fromEntries(fields.map(f=>[f,'synthetic '+f]))}),reviewDaily:async()=>({decision:'pass',evidence:'synthetic'})});
 const pair=generateKeyPairSync('ed25519');
 return {pkg,opts:{producer:'producer',reviewer:'reviewer',privateKey:pair.privateKey.export({type:'pkcs8',format:'pem'})},trustedReviewer:{id:'reviewer',publicKey:pair.publicKey.export({type:'spki',format:'pem'})}};
}
test('sign and verify complete review',async()=>{const x=await fixture();const attestation=signReview(x.pkg,x.opts);assert.equal(verifyAttestation({review:x.pkg.semanticReview,lesson:x.pkg.lesson,assets:x.pkg.assets,attestation,trustedReviewer:x.trustedReviewer,producer:x.opts.producer}),true)});
for(const [name,mutate] of [
 ['missing evidence',x=>delete x.pkg.semanticReview.words[0].evidenceByCriterion.image],
 ['failed criterion',x=>x.pkg.semanticReview.words[0].translation='fail'],
 ['missing daily evidence',x=>delete x.pkg.semanticReview.daily.evidence],
 ['same identity',x=>x.opts.reviewer=x.opts.producer],
 ['wrong reviewer',x=>x.opts.reviewer='other'],
 ['wrong producer',x=>x.opts.producer='other'],
 ['invalid key',x=>x.opts.privateKey='invalid'],
 ['public key instead of private',x=>x.opts.privateKey=x.trustedReviewer.publicKey],
 ['wrong algorithm',x=>x.opts.privateKey=generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({type:'pkcs8',format:'pem'})]
])test(name,async()=>{const x=await fixture();mutate(x);assert.throws(()=>signReview(x.pkg,x.opts))});
