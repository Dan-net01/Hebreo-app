'use strict';
const {createHash}=require('node:crypto');
const {validateLesson,normalize}=require('./validate-lesson');
function createChatContentIntake({reviewWord,assembleDaily}={}){
 if(typeof reviewWord!=='function'||typeof assembleDaily!=='function')throw Error('Review and local assembly required');
 return async ({lesson,historical,uploads})=>{
  const check=validateLesson(lesson,historical);
  if(!check.ok)throw Error(check.errors.join('; '));
  if(!Array.isArray(uploads)||uploads.length!==80)throw Error('Exactly 80 uploaded assets required');
  const files=new Map(),assets=[],segments=[],byRole=new Map();
  let total=0;
  for(const a of uploads){
   if(!['image','hebrew','spanish','example'].includes(a.role)||typeof a.word!=='string'||!Buffer.isBuffer(a.bytes)||!a.bytes.length||a.bytes.length>10*1024*1024)throw Error('Invalid uploaded asset');
   const k=JSON.stringify([normalize(a.word),a.role]);
   if(byRole.has(k))throw Error('Duplicate uploaded asset');
   total+=a.bytes.length;if(total>130*1024*1024)throw Error('Upload budget exceeded');
   byRole.set(k,Buffer.from(a.bytes));
  }
  function add(role,word,name,b){
   if(!Buffer.isBuffer(b)||!b.length||b.length>10*1024*1024)throw Error('Invalid media');
   if(role==='image'?!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):!(b.toString('ascii',0,3)==='ID3'||(b[0]===255&&(b[1]&224)===224)))throw Error('Unsupported media format');
   const path='content/'+lesson.date+'/'+name;
   files.set(path,Buffer.from(b));assets.push({role,...(word?{word}:{}),path,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')});return Buffer.from(b);
  }
  for(const w of lesson.words){
   const v=await reviewWord({word:[...w]});
   if(!['translation','niqqud','grammar','example','level'].every(k=>v?.[k]==='pass'&&typeof v.evidenceByCriterion?.[k]==='string'&&v.evidenceByCriterion[k].trim()))throw Error('Linguistic approval required');
  }
  for(const [i,w] of lesson.words.entries()){
   const id=String(i+1).padStart(2,'0');
   const take=(role,suffix)=>{const k=JSON.stringify([normalize(w[0]),role]);const b=byRole.get(k);byRole.delete(k);return add(role,w[0],id+suffix,b)};
   take('image','-image.png');const he=take('hebrew','-he.mp3'),es=take('spanish','-es.mp3'),ex=take('example','-example.mp3');
   segments.push(he,es,Buffer.from(he),Buffer.from(es),ex);
  }
  if(byRole.size)throw Error('Unexpected uploaded media');
  add('daily',null,'daily.mp3',await assembleDaily({segments,pauseSeconds:2}));
  return {candidate:{lesson:structuredClone(lesson),assets},historical:structuredClone(historical),readAsset:async p=>{if(!files.has(p))throw Error('Unknown asset');return Buffer.from(files.get(p))}};
 };
}
module.exports={createChatContentIntake};
