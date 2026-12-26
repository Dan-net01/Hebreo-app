'use strict';
// USD micro-units. Only bounded, text-only requests are supported.
// Pricing reference: https://developers.openai.com/api/docs/pricing
// Review rates and model availability before enabling paid production.
const rates=Object.freeze({'gpt-4.1': [2,8], 'gpt-4.1-mini':[0.4,1.6]});
function upperBound(url,body){
 const deny=()=>{throw Error('Unverified request cost');};
 if(url!=='https://api.openai.com/v1/responses'||typeof body!=='string')return deny();
 let p;try{p=JSON.parse(body);}catch{return deny();}
 if(!p||typeof p!=='object'||Array.isArray(p)||!Object.hasOwn(rates,p.model))return deny();
 if(Object.keys(p).some(k=>!['model','input','instructions','max_output_tokens','store'].includes(k)))return deny();
 if(typeof p.input!=='string'||(p.instructions!==undefined&&typeof p.instructions!=='string')||(p.store!==undefined&&typeof p.store!=='boolean'))return deny();
 if(!Number.isSafeInteger(p.max_output_tokens)||p.max_output_tokens<1||p.max_output_tokens>32768)return deny();
 // Reserve against the full documented context window, not an estimated tokenizer count.
 // This intentionally over-reserves; narrower verified bounds can be added later.
 const [input,output]=rates[p.model];
 return Math.ceil(1047576*input+p.max_output_tokens*output);
}
module.exports={upperBound};
