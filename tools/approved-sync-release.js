'use strict';
const {createPrivateKey,createPublicKey,sign}=require('node:crypto');
const {publicationGate}=require('./publication-gate');
const {prepareSignedSync}=require('./signed-sync');
const {createReviewerPipeline}=require('./reviewer-pipeline');
function createApprovedSyncRelease(providers){
 const review=createReviewerPipeline(providers);
 return async ({candidate,historical,db,readAsset,producer,reviewer,reviewerPrivateKey,publicationPrivateKey,trust})=>{
  const key=createPrivateKey(publicationPrivateKey);
  const reviewKey=createPrivateKey(reviewerPrivateKey);
  if(key.asymmetricKeyType!=='ed25519'||reviewKey.asymmetricKeyType!=='ed25519')throw Error('Ed25519 keys required');
  const publicKey=createPublicKey(key);
  const publicDer=publicKey.export({type:'spki',format:'der'});
  if(publicDer.equals(createPublicKey(reviewKey).export({type:'spki',format:'der'})))throw Error('Reviewer and publication keys must differ');
  if(trust?.producer!==producer)throw Error('Producer trust mismatch');
  const pkg=await review(candidate,historical,{readAsset,producer,reviewer,privateKey:reviewerPrivateKey});
  const verdict=await publicationGate(pkg,historical,readAsset,trust);
  if(!verdict.ok)throw Error('Publication blocked: '+verdict.stage);
  const payload=JSON.stringify({schema:1,lessons:[pkg.lesson],assets:pkg.assets,attestation:pkg.attestation});
  const envelope={payload,signature:sign(null,Buffer.from('HebreoAlef/sync/v1\n'+payload),key).toString('base64')};
  prepareSignedSync(db,envelope,publicKey.export({type:'spki',format:'pem'}));
  return {envelope,package:pkg};
 };
}
module.exports={createApprovedSyncRelease};
