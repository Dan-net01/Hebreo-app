'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {generateKeyPairSync,sign}=require('node:crypto');
const {canonical,payloadDigest,verifyAttestation}=require('./review-attestation');
function fixture(){
 const {publicKey,privateKey}=generateKeyPairSync('ed25519');
 const x={producer:'producer',trustedReviewer:{id:'reviewer',publicKey:publicKey.export({type:'spki',format:'pem'})},lesson:{words:['word']},assets:[{sha256:'hash'}],review:{producer:'producer',reviewer:'reviewer',evidence:'example'}};
 const payload={version:1,producer:x.producer,reviewer:x.trustedReviewer.id,lessonDigest:payloadDigest(x.lesson),assetsDigest:payloadDigest(x.assets),reviewDigest:payloadDigest(x.review)};
 x.attestation={version:1,reviewer:'reviewer',signature:sign(null,Buffer.from(canonical(payload)),privateKey).toString('base64')};
 return x;
}
test('valid independent signature',()=>assert.equal(verifyAttestation(fixture()),true));
for(const [name,mutate] of [
 ['modified lesson',x=>x.lesson.words.push('other')],
 ['modified assets',x=>x.assets[0].sha256='other'],
 ['modified review',x=>x.review.evidence='other'],
 ['false signature',x=>x.attestation.signature=Buffer.alloc(64).toString('base64')],
 ['wrong public key',x=>x.trustedReviewer.publicKey=fixture().trustedReviewer.publicKey],
 ['same producer',x=>x.producer='reviewer'],
 ['wrong reviewer',x=>x.attestation.reviewer='other'],
 ['missing attestation',x=>delete x.attestation],
 ['missing trust anchor',x=>delete x.trustedReviewer],
 ['wrong version',x=>x.attestation.version=2]
])test(name,()=>{const x=fixture();mutate(x);assert.equal(verifyAttestation(x),false)});
test('canonical object order',()=>assert.equal(payloadDigest({a:1,b:2}),payloadDigest({b:2,a:1})));
