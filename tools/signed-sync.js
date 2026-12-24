'use strict';
const {prepareSync}=require('./sync-transaction');
const {verify,createPublicKey}=require('node:crypto');
const DOMAIN='HebreoAlef/sync/v1\n';
function verifySignedSync(envelope, trustedKey){
  if(!envelope||typeof envelope.payload!=='string'||envelope.payload.length>5000000||typeof envelope.signature!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(envelope.signature))throw Error('Invalid signed envelope');
  const key=createPublicKey(trustedKey);
  if(key.asymmetricKeyType!=='ed25519')throw Error('Invalid trusted key type');
  const signature=Buffer.from(envelope.signature,'base64');
  if(signature.toString('base64')!==envelope.signature||!verify(null,Buffer.from(DOMAIN+envelope.payload,'utf8'),key,signature))throw Error('Invalid signature');
  return JSON.parse(envelope.payload);
}
function prepareSignedSync(db,envelope,trustedKey){
  return prepareSync(db,verifySignedSync(envelope,trustedKey));
}
module.exports={verifySignedSync,prepareSignedSync};
