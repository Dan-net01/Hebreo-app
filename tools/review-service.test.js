'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {reviewPackage}=require('./review-service');
const fields=['translation','niqqud','grammar','example','level','image','hebrewAudio','spanishAudio','exampleAudio'];
function fixture(){
 const bytes=Buffer.from('synthetic fixture, not real media');
 const sha256=createHash('sha256').update(bytes).digest('hex');
 const words=Array.from({length:20},(_,i)=>['מִלָּה '+i,'palabra '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','test','test','test']);
 const assets=words.flatMap(w=>['image','hebrew','spanish','example'].map(role=>({word:w[0],role,path:w[0]+'/'+role,sha256})));
 assets.push({role:'daily',path:'daily',sha256});
 const pass=()=>({...Object.fromEntries(fields.map(f=>[f,'pass'])),evidence:'synthetic evidence',evidenceByCriterion:Object.fromEntries(fields.map(f=>[f,'synthetic evidence for '+f]))});
 return {pkg:{lesson:{words},assets},opts:{producer:'producer',reviewer:'reviewer',readAsset:async()=>bytes,reviewWord:async()=>pass(),reviewDaily:async()=>({decision:'pass',evidence:'synthetic evidence'})},pass,bytes};
}
test('accepts complete simulated review and passes original bytes',async()=>{const {pkg,opts,pass,bytes}=fixture();let calls=0;opts.reviewWord=async({assets})=>{calls++;assert.equal(assets.length,4);for(const a of assets)assert.deepEqual(a.bytes,bytes);return pass()};const r=await reviewPackage(pkg,opts);assert.equal(calls,20);assert.equal(r.words.length,20);assert.equal(r.daily.decision,'pass')});
test('rejects same producer and reviewer',async()=>{const {pkg,opts}=fixture();opts.reviewer=opts.producer;await assert.rejects(reviewPackage(pkg,opts),/Independent/)});
for(const field of fields)test('rejects failed '+field,async()=>{const {pkg,opts,pass}=fixture();opts.reviewWord=async()=>({...pass(),[field]:'fail'});await assert.rejects(reviewPackage(pkg,opts),/Word review failed/)});
test('rejects missing criterion',async()=>{const {pkg,opts,pass}=fixture();opts.reviewWord=async()=>{const r=pass();delete r.image;return r};await assert.rejects(reviewPackage(pkg,opts),/Word review failed/)});
test('rejects missing evidence',async()=>{const {pkg,opts,pass}=fixture();opts.reviewWord=async()=>({...pass(),evidence:' '});await assert.rejects(reviewPackage(pkg,opts),/Word review failed/)});
test('rejects modified asset',async()=>{const {pkg,opts}=fixture();opts.readAsset=async()=>Buffer.from('modified');await assert.rejects(reviewPackage(pkg,opts),/Asset changed/)});
test('rejects missing word asset',async()=>{const {pkg,opts}=fixture();pkg.assets.shift();await assert.rejects(reviewPackage(pkg,opts),/Incomplete word assets/)});
test('rejects missing daily evidence',async()=>{const {pkg,opts}=fixture();opts.reviewDaily=async()=>({decision:'pass',evidence:''});await assert.rejects(reviewPackage(pkg,opts),/Daily audio review failed/)});
test('rejects daily rejection',async()=>{const {pkg,opts}=fixture();opts.reviewDaily=async()=>({decision:'fail',evidence:'synthetic'});await assert.rejects(reviewPackage(pkg,opts),/Daily audio review failed/)});

test('final gate rejects missing daily evidence',async()=>{const {pkg,opts}=fixture();const {validateReview}=require('./validate-review');pkg.semanticReview=await reviewPackage(pkg,opts);assert.equal(validateReview(pkg).ok,true);delete pkg.semanticReview.daily.evidence;assert.equal(validateReview(pkg).ok,false)});
test('final gate rejects whitespace daily evidence',async()=>{const {pkg,opts}=fixture();const {validateReview}=require('./validate-review');pkg.semanticReview=await reviewPackage(pkg,opts);pkg.semanticReview.daily.evidence=' ';assert.equal(validateReview(pkg).ok,false)});

for(const field of fields){
 test('service rejects missing evidence for '+field,async()=>{const {pkg,opts,pass}=fixture();opts.reviewWord=async()=>{const r=pass();delete r.evidenceByCriterion[field];return r};await assert.rejects(reviewPackage(pkg,opts),/Word review failed/)});
 test('final gate rejects missing evidence for '+field,async()=>{const {pkg,opts}=fixture();const {validateReview}=require('./validate-review');pkg.semanticReview=await reviewPackage(pkg,opts);assert.equal(validateReview(pkg).ok,true);delete pkg.semanticReview.words[0].evidenceByCriterion[field];assert.equal(validateReview(pkg).ok,false)});
}
