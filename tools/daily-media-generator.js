'use strict';
const {createHash}=require('node:crypto');
const {validateLesson}=require('./validate-lesson');
function createDailyMediaGenerator({generateCandidate,image,speech,assembleDaily}={}){
 if([generateCandidate,image,speech,assembleDaily].some(f=>typeof f!=='function'))throw Error('All generation providers required');
 return async request=>{
  const {lesson,historical}=await generateCandidate(request);
  const validation=validateLesson(lesson,historical);
  if(!validation.ok)throw Error('Invalid candidate: '+validation.errors.join('; '));
  const files=new Map(),assets=[],segments=[];
  function add(role,word,name,bytes){
   if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>50*1024*1024)throw Error('Invalid generated '+role);
   const valid=role==='image'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.toString('ascii',0,3)==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224);
   if(!valid)throw Error('Invalid generated media format: '+role);
   const path='content/'+lesson.date+'/'+name;
   const copy=Buffer.from(bytes);
   files.set(path,copy);
   assets.push({role,...(word?{word}:{}),path,bytes:copy.length,sha256:createHash('sha256').update(copy).digest('hex')});
   return copy;
  }
  for(const [i,w] of lesson.words.entries()){
   const id=String(i+1).padStart(2,'0');
   add('image',w[0],id+'-image.png',await image({word:w.slice(),topic:lesson.title}));
   const he=add('hebrew',w[0],id+'-he.mp3',await speech({language:'he',text:w[0],kind:'word'}));
   const es=add('spanish',w[0],id+'-es.mp3',await speech({language:'es',text:w[1],kind:'word'}));
   const example=add('example',w[0],id+'-example.mp3',await speech({language:'he',text:w[4],kind:'example'}));
   for(const b of [he,es,he,es,example])segments.push(Buffer.from(b));
  }
  add('daily',null,'daily.mp3',await assembleDaily({segments,pauseSeconds:2}));
  return {candidate:{lesson,assets},historical,readAsset:async path=>{
   if(!files.has(path))throw Error('Unknown asset');
   return Buffer.from(files.get(path));
  }};
 };
}
module.exports={createDailyMediaGenerator};
