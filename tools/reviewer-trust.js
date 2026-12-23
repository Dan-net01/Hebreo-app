'use strict';
const {createPublicKey}=require('node:crypto');
function loadReviewerTrust(env=process.env){
 const producer=env.HEBREO_PRODUCER_ID?.trim();
 const id=env.HEBREO_REVIEWER_ID?.trim();
 const publicKey=env.HEBREO_REVIEWER_PUBLIC_KEY;
 if(!producer||!id||producer===id||!publicKey)throw Error('Independent reviewer trust configuration required');
 if(publicKey.includes('PRIVATE KEY'))throw Error('Private key prohibited in publication environment');
 const key=createPublicKey(publicKey);
 if(key.asymmetricKeyType!=='ed25519')throw Error('Expected Ed25519 reviewer public key');
 return Object.freeze({producer,trustedReviewer:Object.freeze({id,publicKey:key.export({type:'spki',format:'pem'})})});
}
module.exports={loadReviewerTrust};
