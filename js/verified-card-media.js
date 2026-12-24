import {verifyReleaseManifest} from './signed-release.js';
import {readActiveState} from './verified-state.js';
const normalize=s=>s.normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/gu,'').trim();
export async function readVerifiedCardMedia({db,trustedPublicKey,date,word,role,cryptoImpl=globalThis.crypto}){
 if(!['image','hebrew','spanish','example','daily'].includes(role))throw Error('Invalid media role');
 const state=JSON.parse(await readActiveState(db));
 const envelope=state.releaseManifests?.[date];
 const payload=await verifyReleaseManifest({envelope,trustedPublicKey,cryptoImpl});
 const lesson=payload.lessons[0];
 if(lesson.date!==date||JSON.stringify(lesson)!==JSON.stringify(state.lessons.find(l=>l.date===date)))throw Error('Lesson integrity mismatch');
 if(role!=='daily'&&!lesson.words.some(w=>w[0]===word))throw Error('Unknown card');
 const matches=payload.assets.filter(a=>a.role===role&&(role==='daily'||typeof a.word==='string'&&normalize(a.word)===normalize(word)));
 if(matches.length!==1)throw Error('Ambiguous or missing media');
 const asset=matches[0];
 const bytes=await new Promise((resolve,reject)=>{
  const tx=db.transaction('media','readonly'),req=tx.objectStore('media').get(asset.path);
  tx.oncomplete=()=>resolve(req.result);
  tx.onabort=()=>reject(tx.error||Error('Media read aborted'));
 });
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==asset.bytes)throw Error('Stored media length mismatch');
 const digest=Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==asset.sha256)throw Error('Stored media integrity mismatch');
 const types={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',mp3:'audio/mpeg'};
 const type=types[asset.path.split('.').pop()];
 if(!type||(role==='image'?!type.startsWith('image/'):type!=='audio/mpeg'))throw Error('Media role/type mismatch');
 return new Blob([bytes],{type});
}
