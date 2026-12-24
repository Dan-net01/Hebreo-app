'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
function createDraftStore(directory){
 if(!path.isAbsolute(directory))throw Error('Absolute draft directory required');
 function filename(date){if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid date');return path.join(directory,date+'.json')}
 async function read(date){
  try{const p=filename(date),s=await fs.lstat(p);if(!s.isFile()||s.size>262144)throw Error('Invalid draft file');return JSON.parse(await fs.readFile(p,'utf8'))}
  catch(e){if(e.code==='ENOENT')return null;throw e}
 }
 async function transact(date,expected,transition){
  await fs.mkdir(directory,{recursive:true,mode:0o700});
  const p=filename(date),lock=p+'.lock',handle=await fs.open(lock,'wx',0o600);
  let tmp;
  try{
   const current=await read(date);
   if(JSON.stringify(current)!==JSON.stringify(expected))throw Error('Draft state conflict');
   const next=await transition(structuredClone(current));
   if(next?.lesson?.date!==date||next.schema!==1)throw Error('Invalid next state');
   const bytes=Buffer.from(JSON.stringify(next));if(bytes.length>262144)throw Error('Draft exceeds limit');
   tmp=p+'.'+randomUUID()+'.tmp';
   const out=await fs.open(tmp,'wx',0o600);
   try{await out.writeFile(bytes);await out.sync()}finally{await out.close()}
   await fs.rename(tmp,p);tmp=null;
   const dir=await fs.open(directory,'r');try{await dir.sync()}finally{await dir.close()}
   return structuredClone(next);
  }finally{if(tmp)await fs.rm(tmp,{force:true});await handle.close();await fs.unlink(lock)}
 }
 return {read,transact};
}
module.exports={createDraftStore};
