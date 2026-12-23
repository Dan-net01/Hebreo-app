'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {validatePackage}=require('./validate-package');
const {normalize}=require('./validate-lesson');
const lesson={date:'2026-12-23',title:'Synthetic test',words:Array.from({length:20},(_,i)=>['זָז'+String.fromCharCode(1488+i),'Test '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','test','test','test'])};
const files=new Map(),assets=[];
function add(role,word,i){
 const path='content/'+lesson.date+'/'+role+'_'+i+(role==='image'?'.png':'.mp3');
 const bytes=role==='image'?Buffer.from([137,80,78,71,13,10,26,10,i]):Buffer.from([73,68,51,i]);
 files.set(path,bytes);assets.push({role,word,path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
lesson.words.forEach((w,i)=>['image','hebrew','spanish','example'].forEach(r=>add(r,w[0],i)));add('daily',null,0);
const base={lesson,assets,review:{linguistic:true,media:true}};
const cases=[['valid synthetic signatures',()=>{},true],['missing asset',p=>p.assets.pop(),false],['duplicate association',p=>p.assets[1].role='image',false],['wrong word',p=>p.assets[0].word='אחר',false],['wrong hash',p=>p.assets[0].sha256='0'.repeat(64),false],['wrong size',p=>p.assets[0].bytes++,false],['unsafe path',p=>p.assets[0].path='../image.png',false],['missing review',p=>p.review.media=false,false],['missing file', (p,f)=>f.delete(p.assets[0].path),false],['corrupt file',(p,f)=>f.set(p.assets[0].path,Buffer.from('bad')),false]];
(async()=>{for(const [name,mut,expected] of cases){const p=structuredClone(base),f=new Map(files);mut(p,f);const r=await validatePackage(p,[],path=>{if(!f.has(path))throw Error('missing');return f.get(path)});assert.equal(r.ok,expected,name);console.log('PASS '+name)}})().catch(e=>{console.error(e);process.exitCode=1});
