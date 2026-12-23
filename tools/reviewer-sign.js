'use strict';
const {createPrivateKey,sign}=require('node:crypto');
const {canonical,payloadDigest}=require('./review-attestation');
const {validateReview}=require('./validate-review');
function signReview(pkg,{producer,reviewer,privateKey}){
 if(!producer||!reviewer||producer===reviewer||pkg.semanticReview?.producer!==producer||pkg.semanticReview?.reviewer!==reviewer)throw Error('Independent reviewer identity mismatch');
 if(!validateReview(pkg).ok)throw Error('Semantic review incomplete');
 const key=createPrivateKey(privateKey);
 if(key.asymmetricKeyType!=='ed25519')throw Error('Expected Ed25519 private key');
 const payload={version:1,producer,reviewer,lessonDigest:payloadDigest(pkg.lesson),assetsDigest:payloadDigest(pkg.assets),reviewDigest:payloadDigest(pkg.semanticReview)};
 return {version:1,reviewer,signature:sign(null,Buffer.from(canonical(payload)),key).toString('base64')};
}
module.exports={signReview};
