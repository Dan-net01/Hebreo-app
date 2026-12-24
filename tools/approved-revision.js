'use strict';
const {createPrivateKey,createPublicKey,sign,verify}=require('node:crypto');
const {createReviewerPipeline}=require('./reviewer-pipeline');
const {publicationGate}=require('./publication-gate');
const {createRevisionMetadata}=require('./revision-metadata');
function createApprovedRevision(providers){
 const review=createReviewerPipeline(providers);
 return async ({staged,previousEnvelope,previousLesson,revision,producer,reviewer,reviewerPrivateKey,publicationPrivateKey,trust})=>{
  const key=createPrivateKey(publicationPrivateKey),rk=createPrivateKey(reviewerPrivateKey),pub=createPublicKey(key);
  if(key.asymmetricKeyType!=='ed25519'||rk.asymmetricKeyType!=='ed25519'||pub.export({type:'spki',format:'der'}).equals(createPublicKey(rk).export({type:'spki',format:'der'})))throw Error('Distinct Ed25519 keys required');
  if(trust?.producer!==producer)throw Error('Producer trust mismatch');
  if(typeof previousEnvelope?.payload!=='string'||!verify(null,Buffer.from('HebreoAlef/sync/v1\n'+previousEnvelope.payload),pub,Buffer.from(previousEnvelope.signature,'base64')))throw Error('Untrusted parent revision');
  const {candidate,historical,readAsset}=staged;
  const metadata=createRevisionMetadata({previousEnvelope,previousLesson,nextLesson:candidate.lesson,revision});
  const pkg=await review(candidate,historical,{readAsset,producer,reviewer,privateKey:reviewerPrivateKey});
  const verdict=await publicationGate(pkg,historical,readAsset,trust);
  if(!verdict.ok)throw Error('Revision publication blocked: '+verdict.stage);
  const payload=JSON.stringify({schema:1,lessons:[pkg.lesson],assets:pkg.assets,attestation:pkg.attestation,revision:metadata});
  return {envelope:{payload,signature:sign(null,Buffer.from('HebreoAlef/sync/v1\n'+payload),key).toString('base64')},package:pkg,readAsset};
 };
}
module.exports={createApprovedRevision};
