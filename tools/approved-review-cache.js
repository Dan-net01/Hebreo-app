'use strict';
const {createHmac,timingSafeEqual,createHash}=require('node:crypto');
const {canonical}=require('./review-attestation');
function createApprovedReviewCache({read,write,key,version,scope,criteria,maxAgeMs=7*86400000,now=Date.now}={}){
 if(typeof read!=='function'||typeof write!=='function'||!Buffer.isBuffer(key)||key.length<32||typeof version!=='string'||!version.trim()||typeof scope!=='string'||!scope.trim()||!Array.isArray(criteria)||!criteria.length||new Set(criteria).size!==criteria.length||criteria.some(k=>typeof k!=='string'||!k)||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<1)throw Error('Invalid authenticated cache configuration');
 const secret=Buffer.from(key),fields=[...criteria];
 const digest=b=>createHash('sha256').update(b).digest('hex');
 const mac=x=>createHmac('sha256',secret).update(canonical(x)).digest('hex');
 const approved=v=>fields.every(k=>v?.[k]==='pass'&&typeof v.evidenceByCriterion?.[k]==='string'&&v.evidenceByCriterion[k].trim());
 return evaluate=>{
  if(typeof evaluate!=='function')throw Error('Evaluator required');
  return async ({word,assets=[]})=>{
   if(!Array.isArray(word)||word.some(x=>typeof x!=='string')||!Array.isArray(assets)||assets.some(a=>!Buffer.isBuffer(a.bytes)||typeof a.role!=='string'))throw Error('Invalid review cache input');
   const input={word:[...word],assets:assets.map(a=>({...a,bytes:Buffer.from(a.bytes)}))};
   const id=digest(canonical({version,scope,criteria:fields,word:input.word,assets:input.assets.map(a=>({role:a.role,sha256:digest(a.bytes)}))}));
   const cached=await read(id);
   if(cached){
    try{
     const {payload,signature}=cached;
     const age=now()-payload.created;
     if(payload.id===id&&Number.isSafeInteger(age)&&age>=0&&age<=maxAgeMs&&/^[a-f0-9]{64}$/.test(signature)&&timingSafeEqual(Buffer.from(signature,'hex'),Buffer.from(mac(payload),'hex'))&&approved(payload.verdict))return structuredClone(payload.verdict);
    }catch{}
   }
   const verdict=await evaluate(input);
   if(approved(verdict)){
    const payload={id,created:now(),verdict:structuredClone(verdict)};
    await write(id,{payload,signature:mac(payload)});
   }
   return verdict;
  };
 };
}
module.exports={createApprovedReviewCache};
