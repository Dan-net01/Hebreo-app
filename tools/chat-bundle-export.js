'use strict';
const {createHash}=require('node:crypto');
const {validateLesson,normalize}=require('./validate-lesson');
function exportChatBundle({lesson,historical,uploads}){
 const check=validateLesson(lesson,historical);
 if(!check.ok)throw Error(check.errors.join('; '));
 if(!Array.isArray(uploads)||uploads.length!==80)throw Error('Exactly 80 assets required');
 const map=new Map(),files=new Map(),assets=[];
 let total=0;
 for(const a of uploads){
  if(!a||typeof a.word!=='string'||!['image','hebrew','spanish','example'].includes(a.role)||!Buffer.isBuffer(a.bytes)||!a.bytes.length||a.bytes.length>10*1024*1024)throw Error('Invalid upload');
  const k=JSON.stringify([normalize(a.word),a.role]);
  if(map.has(k))throw Error('Duplicate upload');
  total+=a.bytes.length;if(total>130*1024*1024)throw Error('Bundle too large');
  map.set(k,Buffer.from(a.bytes));
 }
 for(const [i,w] of lesson.words.entries())for(const role of ['image','hebrew','spanish','example']){
  const k=JSON.stringify([normalize(w[0]),role]),b=map.get(k);
  if(!b)throw Error('Missing '+role+' for '+w[0]);
  if(role==='image'?!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):!(b.toString('ascii',0,3)==='ID3'||(b[0]===255&&(b[1]&224)===224)))throw Error('Invalid media header');
  const file=String(i+1).padStart(2,'0')+'-'+role+(role==='image'?'.png':'.mp3');
  assets.push({word:w[0],role,file,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')});
  files.set(file,b);map.delete(k);
 }
 if(map.size)throw Error('Unexpected assets');
 files.set('manifest.json',Buffer.from(JSON.stringify({schema:1,lesson,assets},null,2)));
 return {files,assetCount:assets.length};
}
module.exports={exportChatBundle};
