'use strict';
const {createHash}=require('node:crypto');
const {planWordReplacement}=require('./word-replacement-plan');
const {createDailyMediaGenerator}=require('./daily-media-generator');
function createReplacementMedia({image,speech,assembleDaily,verifyOriginal,reviewReplacement}={}){
 if([image,speech,assembleDaily,verifyOriginal,reviewReplacement].some(f=>typeof f!=='function'))throw Error('Replacement providers required');
 return async ({original,historical,target,replacement,expectedDigest,readAsset})=>{
  if(typeof readAsset!=='function'||!original||!Array.isArray(original.assets)||original.assets.length!==81)throw Error('Complete original release required');
  const plan=planWordReplacement({lesson:original.lesson,historical,target,replacement,expectedDigest});
  if(await verifyOriginal(original)!==true)throw Error('Original release not verified');
  const old=new Map();
  for(const a of original.assets){
   const b=await readAsset(a.path);
   if(!Buffer.isBuffer(b)||b.length!==a.bytes||createHash('sha256').update(b).digest('hex')!==a.sha256)throw Error('Original asset integrity failure');
   const k=JSON.stringify([a.role,a.word||null]);
   if(old.has(k))throw Error('Duplicate original asset');
   old.set(k,Buffer.from(b));
  }
  const verdict=await reviewReplacement({word:[...plan.replacement]});
  if(!['translation','niqqud','grammar','example','level'].every(k=>verdict?.[k]==='pass'&&typeof verdict.evidenceByCriterion?.[k]==='string'&&verdict.evidenceByCriterion[k].trim()))throw Error('Replacement linguistic review not approved');
  const get=(role,w)=>{const b=old.get(JSON.stringify([role,w[0]]));if(!b)throw Error('Missing original asset');return Buffer.from(b)};
  // The generator visits each word in order, calling image then its three speech roles.
  let index=-1,roleIndex=0;
  const generate=createDailyMediaGenerator({
   generateCandidate:async()=>({lesson:plan.lesson,historical:historical.filter(l=>l.date!==plan.date)}),
   image:async request=>{index++;roleIndex=0;return index===plan.index?image(request):get('image',plan.lesson.words[index])},
   speech:async request=>{const role=['hebrew','spanish','example'][roleIndex++];if(!role)throw Error('Unexpected speech order');return index===plan.index?speech(request):get(role,plan.lesson.words[index])},
   assembleDaily
  });
  const staged=await generate({});
  return {...staged,plan};
 };
}
module.exports={createReplacementMedia};
