'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash,generateKeyPairSync,sign}=require('node:crypto');
const {publicationGate}=require('./publication-gate');
const {reviewPackage}=require('./review-service');
const {canonical,payloadDigest}=require('./review-attestation');
async function fixture(){
 const words=Array.from({length:20},(_,i)=>['מִלָּה '+i,'palabra '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','test','test','test']);
 const lesson={date:'2026-12-23',title:'Synthetic test',words};
 const files=new Map(),assets=[];
 function add(role,word,i){
 const b=role==='image'?Buffer.from([137,80,78,71,13,10,26,10]):Buffer.from('ID3 synthetic');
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
test('signed complete synthetic package passes',async()=>{const x=await fixture();assert.equal((await publicationGate(x.pkg,x.historical,x.readAsset,x.trust)).ok,true)});
for(const [name,stage,mutate] of [
 ['missing trust','reviewer',x=>delete x.trust],
 ['legacy callback cannot bypass','reviewer',x=>x.trust=()=>true],
 ['missing signature','reviewer',x=>delete x.pkg.attestation],
 ['changed evidence','reviewer',x=>x.pkg.semanticReview.words[0].evidence='changed'],
 ['missing criterion','semantic',x=>delete x.pkg.semanticReview.words[0].evidenceByCriterion.image],
 ['changed bytes','technical',x=>x.files.set(x.pkg.assets[0].path,Buffer.from('bad'))],
 ['historical duplicate','technical',x=>x.historical.push(x.pkg.lesson)],
 ['wrong trusted key','reviewer',x=>x.trust.trustedReviewer.publicKey=generateKeyPairSync('ed25519').publicKey.export({type:'spki',format:'pem'})]
])test(name,async()=>{const x=await fixture();mutate(x);const r=await publicationGate(x.pkg,x.historical,x.readAsset,x.trust);assert.equal(r.ok,false);assert.equal(r.stage,stage)});
