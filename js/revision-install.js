import {stageSignedRelease,verifyReleaseManifest} from './signed-release.js';
import {readActiveState} from './verified-state.js';
import {prepareRevisionProgress} from './revision-progress.js';
import {commitVerifiedRevision} from './revision-storage.js';
const canonical=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(v)))),b=>b.toString(16).padStart(2,'0')).join('');
const normalize=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').replace(/[־–—-]/g,' ').replace(/\s+/g,' ').trim();
export async function installVerifiedRevision({db,envelope,trustedPublicKey,fetchAsset}){
 const expectedState=await readActiveState(db),state=JSON.parse(expectedState);
 const payload=await verifyReleaseManifest({envelope,trustedPublicKey});
 const lesson=payload.lessons[0],r=payload.revision,prior=state.lessons.find(l=>l.date===lesson.date),parent=state.releaseManifests?.[lesson.date];
 if(!prior||!parent||!r||r.operation!=='replace-word'||!Number.isSafeInteger(r.index)||r.index<0||r.index>=20)throw Error('Invalid revision target');
 const previous=await verifyReleaseManifest({envelope:parent,trustedPublicKey});
 if(r.number!==(previous.revision?.number??1)+1||r.parent!==await digest(parent)||r.previousLessonDigest!==await digest(prior)||r.previousLessonDigest!==await digest(previous.lessons[0])||r.nextLessonDigest!==await digest(lesson))throw Error('Revision chain mismatch');
 if(r.removed!==normalize(prior.words[r.index][0])||r.added!==normalize(lesson.words[r.index][0]))throw Error('Revision identity mismatch');
 const counts={Sustantivo:0,Adjetivo:0,Verbo:0},roles=new Set(['daily']),known=new Set(state.lessons.filter(l=>l.date!==lesson.date).flatMap(l=>l.words.map(w=>normalize(w[0]))));
 for(const w of lesson.words){
  if(!Array.isArray(w)||w.length!==6||w.some(s=>typeof s!=='string'||!s.trim())||!Object.hasOwn(counts,w[2])||!/[\u05b0-\u05bb\u05c7]/.test(w[0]))throw Error('Invalid revised word');
  const k=normalize(w[0]);if(!k||known.has(k))throw Error('Duplicate revised word');known.add(k);counts[w[2]]++;
  for(const role of ['image','hebrew','spanish','example'])roles.add(k+':'+role);
 }
 if(counts.Sustantivo!==10||counts.Adjetivo!==5||counts.Verbo!==5)throw Error('Invalid revised category counts');
 for(const a of payload.assets){if(!roles.delete(a.role==='daily'?'daily':normalize(a.word)+':'+a.role))throw Error('Unexpected revised asset');}
 if(roles.size)throw Error('Missing revised asset');
 const next=prepareRevisionProgress({state,lesson,index:r.index,revision:r.number});
 next.releaseManifests[lesson.date]=envelope;
 const {media}=await stageSignedRelease({envelope,trustedPublicKey,fetchAsset});
 await commitVerifiedRevision({db,expectedState,nextState:JSON.stringify(next),media,date:lesson.date,revision:r.number});
 return {date:lesson.date,revision:r.number,revised:1};
}
