import {createReleaseTransport} from './release-transport.js';
import {discoverReleases} from './release-discovery.js';
import {createReleaseSync} from './release-sync.js';
import {verifyReleaseManifest} from './signed-release.js';
import {readActiveState} from './verified-state.js';
export function createReleaseCoordinator({db,trustedPublicKey,fetchImpl=globalThis.fetch}={}){
 const installer=createReleaseSync({db,trustedPublicKey,fetchImpl});
 let busy=false;
 return {
 get busy(){return busy},
 async synchronize({skipCommit=null}={}){
  if(busy)throw Error('Synchronization already in progress');
  busy=true;
  const installed=[],repaired=[],revised=[];
  try{
   const {commit,dates}=await discoverReleases({fetchImpl});
   if(commit===skipCommit)return {status:'complete',commit,installed,repaired,revised,unchanged:true,available:dates.length};
   const transport=createReleaseTransport({commit,fetchImpl});
   const state=JSON.parse(await readActiveState(db));
   if(!Array.isArray(state.lessons))throw Error('Invalid active lessons');
   const known=new Set(state.lessons.map(l=>l.date));
   for(const date of dates){
    if(known.has(date)){
     const envelope=state.releaseManifests?.[date];
     if(!envelope)continue;
     const remote=await transport.fetchEnvelope(date);
     if(remote.payload!==envelope.payload||remote.signature!==envelope.signature){
      const result=await installer.sync({commit,date});
      if(result.revised)revised.push(date);
      continue;
     }
     const payload=await verifyReleaseManifest({envelope,trustedPublicKey});
     const assets=await new Promise((resolve,reject)=>{
      const tx=db.transaction('media','readonly'),store=tx.objectStore('media');
      const requests=payload.assets.map(a=>store.get(a.path));
      tx.oncomplete=()=>resolve(requests.map(r=>r.result));
      tx.onabort=()=>reject(tx.error||Error('Media audit aborted'));
     });
     let damaged=false;
     for(let i=0;i<assets.length;i++){
      const bytes=assets[i],asset=payload.assets[i];
      if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==asset.bytes){damaged=true;break;}
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
      if(digest!==asset.sha256){damaged=true;break;}
     }
     if(!damaged)continue;
    }
    const result=await installer.sync({commit,date});
    if(result.added===1)installed.push(date);
    if(result.repaired)repaired.push(date);
   }
   return {status:'complete',commit,installed,repaired,revised,available:dates.length};
  }catch(e){
   // Earlier successful transactions remain available. Never undo a valid lesson.
   return {status:'interrupted',installed,repaired,revised,error:e instanceof Error?e.message:'Synchronization failed'};
  }finally{busy=false}
 }
 };
}
