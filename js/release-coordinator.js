import {discoverReleases} from './release-discovery.js';
import {createReleaseSync} from './release-sync.js';
import {readActiveState} from './verified-state.js';
export function createReleaseCoordinator({db,trustedPublicKey,fetchImpl=globalThis.fetch}={}){
 const installer=createReleaseSync({db,trustedPublicKey,fetchImpl});
 let busy=false;
 return {
 get busy(){return busy},
 async synchronize(){
  if(busy)throw Error('Synchronization already in progress');
  busy=true;
  const installed=[];
  try{
   const {commit,dates}=await discoverReleases({fetchImpl});
   const state=JSON.parse(await readActiveState(db));
   if(!Array.isArray(state.lessons))throw Error('Invalid active lessons');
   const known=new Set(state.lessons.map(l=>l.date));
   for(const date of dates){
    if(known.has(date))continue;
    const result=await installer.sync({commit,date});
    if(result.added===1)installed.push(date);
   }
   return {status:'complete',commit,installed};
  }catch(e){
   // Earlier successful transactions remain available. Never undo a valid lesson.
   return {status:'interrupted',installed,error:e instanceof Error?e.message:'Synchronization failed'};
  }finally{busy=false}
 }
 };
}
