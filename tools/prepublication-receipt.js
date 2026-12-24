'use strict';
const {createHash}=require('node:crypto');
const {verifySignedSync}=require('./signed-sync');
const hash=b=>createHash('sha256').update(b).digest('hex');
function createRemoteReceiptVerifier({repository,branch='main',publicKey,token,fetchImpl=globalThis.fetch}){
 if(!/^[\w.-]+\/[\w.-]+$/.test(repository)||!publicKey||!/^[\w.-]+$/.test(branch))throw Error('Invalid receipt configuration');
 const base='https://api.github.com/repos/'+repository;
 async function get(url,limit,missing=false){
  const r=await fetchImpl(base+url,{headers:{Accept:'application/vnd.github.raw+json',...(token?{Authorization:'Bearer '+token}:{})},redirect:'error',signal:AbortSignal.timeout(60000)});
  if(missing&&r.status===404)return null;
  if(!r.ok)throw Error('Remote verification HTTP '+r.status);
  const reader=r.body.getReader(),chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit)throw Error('Remote file exceeds limit');chunks.push(Buffer.from(value))}}finally{await reader.cancel()}
  return Buffer.concat(chunks);
 }
 return async ({lesson,expectedDigest,commitSha})=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(lesson.date)||hash(JSON.stringify(lesson))!==expectedDigest)throw Error('Invalid selection');
  const head=JSON.parse(await get('/git/ref/heads/'+encodeURIComponent(branch),65536)).object.sha;
  if(!/^[a-f0-9]{40}$/.test(head)||commitSha&&commitSha!==head)throw Error('Publication head changed; reconcile');
  const read=(p,max,missing)=>get('/contents/'+p+'?ref='+head,max,missing);
  const raw=await read('releases/'+lesson.date+'.json',5000000,true);
  if(!raw)return null;
  const payload=verifySignedSync(JSON.parse(raw),publicKey);
  if(payload.schema!==1||payload.lessons?.length!==1||hash(JSON.stringify(payload.lessons[0]))!==expectedDigest||payload.assets?.length!==81)throw Error('Remote selection mismatch');
  const paths=new Set();
  for(const a of payload.assets){
   if(typeof a.path!=='string'||!a.path.startsWith('content/'+lesson.date+'/')||!/^[\w/-]+\.(png|webp|jpg|jpeg|mp3)$/.test(a.path)||paths.has(a.path)||!Number.isInteger(a.bytes)||a.bytes<1||a.bytes>50*1024*1024)throw Error('Invalid remote asset');
   paths.add(a.path);const b=await read(a.path,a.bytes);if(b.length!==a.bytes||hash(b)!==a.sha256)throw Error('Remote asset integrity failure');
  }
  return {lessonDigest:expectedDigest,commitSha:head};
 };
}
module.exports={createRemoteReceiptVerifier};
