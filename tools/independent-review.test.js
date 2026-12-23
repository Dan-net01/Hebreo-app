'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash,generateKeyPairSync,sign}=require('node:crypto');
const {publicationGate}=require('./publication-gate');
const {independentReview}=require('./independent-review');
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
 const {publicKey,privateKey}=generateKeyPairSync('ed25519');
 const trust={producer:'producer',trustedReviewer:{id:'reviewer',publicKey:publicKey.export({type:'spki',format:'pem'})}};
 return {pkg,trust,readAsset,files,historical:[],opts:{readAsset,producer:'producer',reviewer:'reviewer',privateKey:privateKey.export({type:'pkcs8',format:'pem'}),reviewWord:async()=>({...Object.fromEntries(fields.map(f=>[f,'pass'])),evidence:'synthetic',evidenceByCriterion:Object.fromEntries(fields.map(f=>[f,'synthetic '+f]))}),reviewDaily:async()=>({decision:'pass',evidence:'synthetic'})}};
}

test('fresh review passes gate and ignores producer verdicts',async()=>{const x=await fixture();x.pkg.semanticReview={forged:true};x.pkg.attestation={forged:true};let calls=0;const original=x.opts.reviewWord;x.opts.reviewWord=async(...a)=>{calls++;return original(...a)};const p=await independentReview(x.pkg,[],x.opts);assert.equal(calls,20);assert.equal(p.semanticReview.forged,undefined);assert.equal(p.attestation.forged,undefined);assert.equal((await publicationGate(p,[],x.readAsset,x.trust)).ok,true)});
for(const [name,mutate] of [
 ['historical duplicate',x=>x.historical.push(x.pkg.lesson)],
 ['corrupt asset',x=>x.files.set(x.pkg.assets[0].path,Buffer.from('bad'))],
 ['word review fails',x=>x.opts.reviewWord=async()=>({translation:'fail'})],
 ['daily review fails',x=>x.opts.reviewDaily=async()=>({decision:'fail',evidence:'bad'})],
 ['reviewer unavailable',x=>x.opts.reviewWord=async()=>{throw Error('offline')}],
 ['signing key invalid',x=>x.opts.privateKey='invalid']
])test(name,async()=>{const x=await fixture();mutate(x);await assert.rejects(()=>independentReview(x.pkg,x.historical,x.opts))});
