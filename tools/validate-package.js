'use strict';
const {createHash}=require('node:crypto');
const {validateLesson,normalize}=require('./validate-lesson.js');
const roles=['image','hebrew','spanish','example'];
async function validatePackage(pkg,historical,readAsset){
 const result=validateLesson(pkg.lesson,historical);
 const errors=[...result.errors],warnings=result.warnings;
 if(!result.ok)return {ok:false,errors,warnings};
 const assets=pkg.assets;
 if(!Array.isArray(assets)||assets.length!==81)return {ok:false,errors:['Expected 81 assets'],warnings};
 const expected=new Set(pkg.lesson.words.flatMap(w=>roles.map(role=>normalize(w[0])+':'+role)));
 expected.add('daily');
 const paths=new Set();
 for(const a of assets){
 if(!a||typeof a!=='object'){errors.push('Invalid asset');continue;}
 const key=a.role==='daily'?'daily':typeof a.word==='string'?normalize(a.word)+':'+a.role:'invalid';
 if(!expected.delete(key))errors.push('Unexpected or duplicate asset: '+key);
 const ext=a.role==='image'?'(?:png|jpg|jpeg|webp)':'mp3';
 if(typeof a.path!=='string'||!new RegExp('^content/'+pkg.lesson.date+'/[a-zA-Z0-9_-]+\\.'+ext+'$','i').test(a.path)||paths.has(a.path)){errors.push('Invalid or duplicate path: '+a.path);continue;}
 paths.add(a.path);
 if(!/^[a-f0-9]{64}$/.test(a.sha256)||!Number.isSafeInteger(a.bytes)||a.bytes<=0){errors.push('Invalid integrity metadata: '+a.path);continue;}
 try{
 const b=Buffer.from(await readAsset(a.path));
 if(b.length!==a.bytes||createHash('sha256').update(b).digest('hex')!==a.sha256)errors.push('Integrity mismatch: '+a.path);
 const image=b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||(b[0]===255&&b[1]===216&&b[2]===255)||(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP');
 const audio=b.toString('ascii',0,3)==='ID3'||(b[0]===255&&(b[1]&224)===224);
 if(!(a.role==='image'?image:audio))errors.push('Invalid media signature: '+a.path);
 }catch(e){errors.push('Unreadable asset: '+a.path);}
 }
 for(const key of expected)errors.push('Missing asset: '+key);
 if(pkg.review?.linguistic!==true||pkg.review?.media!==true)errors.push('Missing linguistic or media review');
 return {ok:errors.length===0,errors,warnings};
}
module.exports={validatePackage};
