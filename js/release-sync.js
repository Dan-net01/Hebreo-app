import {createReleaseTransport} from './release-transport.js';
import {installVerifiedRelease} from './release-install.js';
// The caller must supply an independently pinned publication key, never one from the release.
export function createReleaseSync({db,trustedPublicKey,fetchImpl=globalThis.fetch}={}){
 if(!db||typeof trustedPublicKey!=='string'||!trustedPublicKey.trim())throw Error('Trusted publication key required');
 let busy=false;
 return {
 get busy(){return busy},
 async sync({commit,date}={}){
  if(busy)throw Error('Synchronization already in progress');
  busy=true;
  try{
   const transport=createReleaseTransport({commit,fetchImpl});
   const envelope=await transport.fetchEnvelope(date);
   // This preliminary check is not authentication; the installer verifies the signature.
   const payload=JSON.parse(envelope.payload);
   if(payload?.lessons?.length!==1||payload.lessons[0].date!==date)throw Error('Release date mismatch');
   return await installVerifiedRelease({db,envelope,trustedPublicKey,fetchAsset:transport.fetchAsset});
  }finally{busy=false}
 }
 };
}
