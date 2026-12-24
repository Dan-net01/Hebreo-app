'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
function createReviewCacheStorage({directory}={}){
 if(typeof directory!=='string'||!path.isAbsolute(directory))throw Error('Absolute private cache directory required');
 const file=id=>{if(!/^[a-f0-9]{64}$/.test(id))throw Error('Invalid cache ID');return path.join(directory,id+'.json')};
 return {
 async read(id){try{const p=file(id),s=await fs.stat(p);if(!s.isFile()||s.size>1048576)return null;return JSON.parse(await fs.readFile(p,'utf8'))}catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return null;throw e}},
 async write(id,value){const p=file(id),data=JSON.stringify(value);if(Buffer.byteLength(data)>1048576)throw Error('Cache entry too large');await fs.mkdir(directory,{recursive:true,mode:0o700});const tmp=p+'.'+randomUUID()+'.tmp';try{await fs.writeFile(tmp,data,{mode:0o600,flag:'wx'});await fs.rename(tmp,p)}finally{await fs.rm(tmp,{force:true})}}
 };
}
module.exports={createReviewCacheStorage};
