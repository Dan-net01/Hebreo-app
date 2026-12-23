'use strict';
const {createHash}=require('node:crypto');
const {normalize}=require('./validate-lesson');
const {digest}=require('./validate-review');
async function reviewPackage(pkg,{readAsset,reviewWord,reviewDaily,producer,reviewer}){
 if(!producer||!reviewer||producer===reviewer||typeof reviewWord!=='function'||typeof reviewDaily!=='function')throw Error('Independent review service required');
 const read=async a=>{const bytes=Buffer.from(await readAsset(a.path));if(createHash('sha256').update(bytes).digest('hex')!==a.sha256)throw Error('Asset changed: '+a.path);return {role:a.role,bytes,sha256:a.sha256}};
 const words=[];
 for(const w of pkg.lesson.words){
 const key=normalize(w[0]);
 const assets=await Promise.all(pkg.assets.filter(a=>a.word&&normalize(a.word)===key).map(read));
 if(assets.length!==4||new Set(assets.map(a=>a.role)).size!==4||!['image','hebrew','spanish','example'].every(r=>assets.some(a=>a.role===r)))throw Error('Incomplete word assets');
 const verdict=await reviewWord({word:w,assets});
 const fields=['translation','niqqud','grammar','example','level','image','hebrewAudio','spanishAudio','exampleAudio'];
 if(!verdict||fields.some(f=>verdict[f]!=='pass'||typeof verdict.evidenceByCriterion?.[f]!=='string'||!verdict.evidenceByCriterion[f].trim())||typeof verdict.evidence!=='string'||!verdict.evidence.trim())throw Error('Word review failed: '+key);
 words.push({...Object.fromEntries(fields.map(f=>[f,verdict[f]])),evidence:verdict.evidence,evidenceByCriterion:Object.fromEntries(fields.map(f=>[f,verdict.evidenceByCriterion[f]])),word:key,wordDigest:digest(w),assetHashes:Object.fromEntries(assets.map(a=>[a.role,a.sha256]))});
 }
 const daily=await read(pkg.assets.find(a=>a.role==='daily'));
 const verdict=await reviewDaily({words:pkg.lesson.words,asset:daily});
 if(verdict?.decision!=='pass'||!verdict.evidence?.trim())throw Error('Daily audio review failed');
 return {producer,reviewer,words,daily:{decision:'pass',sha256:daily.sha256,evidence:verdict.evidence}};
}
module.exports={reviewPackage};
