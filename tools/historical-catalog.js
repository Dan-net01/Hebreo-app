'use strict';
const fs=require('node:fs/promises');
const vm=require('node:vm');
const path=require('node:path');
const {normalize}=require('./validate-lesson');
async function loadHistoricalCatalog(root){
 const source=await fs.readFile(path.join(root,'js/lessons.js'),'utf8');
 if(Buffer.byteLength(source)>5000000)throw Error('Bundled catalog too large');
 // Only execute the trusted, checked-out repository's legacy data script.
 const bundled=JSON.parse(vm.runInNewContext(source+'\nJSON.stringify(bundled)',Object.create(null),{timeout:1000,contextCodeGeneration:{strings:false,wasm:false}}));
 const updates=JSON.parse(await fs.readFile(path.join(root,'updates/lessons.json'),'utf8'));
 const remote=Array.isArray(updates)?updates:updates.lessons;
 if(!Array.isArray(bundled)||!Array.isArray(remote))throw Error('Invalid historical catalog');
 const byDate=new Map();
 const add=lesson=>{
  if(!lesson||!/^\d{4}-\d{2}-\d{2}$/.test(lesson.date)||!Array.isArray(lesson.words)||!lesson.words.length)throw Error('Invalid historical lesson');
  const words=byDate.get(lesson.date)||new Map();
  for(const w of lesson.words){
   if(!Array.isArray(w)||typeof w[0]!=='string'||!/[א-ת]/.test(w[0]))throw Error('Invalid historical word');
   const k=normalize(w[0]);if(!words.has(k))words.set(k,w);
  }
  byDate.set(lesson.date,words);
 };
 for(const lesson of [...bundled,...remote])add(lesson);
 // Signed releases are included conservatively even if a later verification rejects them.
 const dir=path.join(root,'releases');
 let entries;try{entries=await fs.readdir(dir)}catch(e){if(e.code!=='ENOENT')throw e;entries=[]}
 for(const name of entries.sort()){
  if(name==='.gitkeep')continue;
  if(!/^\d{4}-\d{2}-\d{2}\.json$/.test(name))throw Error('Unexpected release entry: '+name);
  const envelope=JSON.parse(await fs.readFile(path.join(dir,name),'utf8'));
  const payload=JSON.parse(envelope.payload);
  if(!Array.isArray(payload.lessons)||payload.lessons.length!==1||payload.lessons[0].date!==name.slice(0,10))throw Error('Invalid release history');
  add(payload.lessons[0]);
 }
 return [...byDate].sort(([a],[b])=>a.localeCompare(b)).map(([date,words])=>({date,words:[...words.values()]}));
}
module.exports={loadHistoricalCatalog};
