'use strict';
const {createHash,verify,createPublicKey}=require('node:crypto');
function canonical(value){
 if(value===null||typeof value==='string'||typeof value==='boolean'||(typeof value==='number'&&Number.isFinite(value)))return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value&&typeof value==='object'&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null))return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
 throw Error('Unsupported attestation value');
}
function payloadDigest(value){return createHash('sha256').update(canonical(value)).digest('hex')}
function verifyAttestation({review,lesson,assets,attestation,trustedReviewer,producer}){
 try{
 if(!trustedReviewer||!producer||trustedReviewer.id===producer||review.producer!==producer||review.reviewer!==trustedReviewer.id||attestation.version!==1||attestation.reviewer!==trustedReviewer.id)return false;
 const key=createPublicKey(trustedReviewer.publicKey);
 if(key.asymmetricKeyType!=='ed25519')return false;
 const payload={version:1,producer,reviewer:trustedReviewer.id,lessonDigest:payloadDigest(lesson),assetsDigest:payloadDigest(assets),reviewDigest:payloadDigest(review)};
 return verify(null,Buffer.from(canonical(payload)),key,Buffer.from(attestation.signature,'base64'));
 }catch{return false}
}
module.exports={canonical,payloadDigest,verifyAttestation};
