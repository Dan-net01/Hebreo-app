import {readVerifiedCardMedia} from './verified-card-media.js';
export function createCardMediaSession({db,trustedPublicKey,read=readVerifiedCardMedia}={}){
 let generation=0,current=null,closed=false;
 const urls=new Map(),pending=new Set();
 function clear(){generation++;current=null;pending.clear();for(const url of urls.values())URL.revokeObjectURL(url);urls.clear()}
 return {
 select({date,word}){if(closed)throw Error('Media session closed');clear();current={date,word}},
 async load(role){
  if(closed||!current)throw Error('No active card');
  if(!['image','hebrew','spanish','example','daily'].includes(role))throw Error('Invalid media role');
  if(urls.has(role))return urls.get(role);
  if(pending.has(role))throw Error('Media already loading');
  const ticket=generation,card={...current};pending.add(role);
  try{
   const blob=await read({db,trustedPublicKey,...card,role});
   if(closed||ticket!==generation)throw Error('Card changed during media load');
   const url=URL.createObjectURL(blob);urls.set(role,url);return url;
  }finally{if(ticket===generation)pending.delete(role)}
 },
 clear,
 close(){clear();closed=true}
 };
}
