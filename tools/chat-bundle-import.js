'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {loadHistoricalCatalog}=require('./historical-catalog');
const {createChatContentIntake}=require('./chat-content-intake');
async function stageChatBundle({root,directory,reviewWord,assembleDaily}){
 if(!path.isAbsolute(root)||!path.isAbsolute(directory))throw Error('Absolute paths required');
 const base=await fs.realpath(directory);
 async function read(name,max){
  if(!/^[a-zA-Z0-9_-]+\.(json|png|mp3)$/.test(name))throw Error('Invalid bundle filename');
  const p=path.join(base,name),st=await fs.lstat(p);
  if(!st.isFile()||st.size<1||st.size>max)throw Error('Invalid bundle file');
  const handle=await fs.open(p,require('node:fs').constants.O_RDONLY|require('node:fs').constants.O_NOFOLLOW);
  try{const info=await handle.stat();if(!info.isFile()||info.size!==st.size)throw Error('Bundle changed');const b=Buffer.alloc(info.size);let offset=0;while(offset<b.length){const {bytesRead}=await handle.read(b,offset,b.length-offset,offset);if(!bytesRead)throw Error('Truncated bundle');offset+=bytesRead;}if((await handle.stat()).size!==info.size)throw Error('Bundle changed');return b;}finally{await handle.close();}
 }
 const manifest=JSON.parse((await read('manifest.json',256*1024)).toString('utf8'));
 if(manifest.schema!==1||!Array.isArray(manifest.assets)||manifest.assets.length!==80)throw Error('Invalid chat bundle manifest');
 const names=new Set(['manifest.json']),uploads=[];let total=0;
 for(const a of manifest.assets){
  if(!a||typeof a.file!=='string'||names.has(a.file)||!['image','hebrew','spanish','example'].includes(a.role)||typeof a.word!=='string'||!/^[a-f0-9]{64}$/.test(a.sha256)||!Number.isSafeInteger(a.bytes)||a.bytes<1||a.bytes>10*1024*1024)throw Error('Invalid bundle entry');
  if(!a.file.endsWith(a.role==='image'?'.png':'.mp3'))throw Error('Unexpected extension');
  names.add(a.file);total+=a.bytes;if(total>130*1024*1024)throw Error('Bundle exceeds size limit');
  const bytes=await read(a.file,a.bytes);
  if(bytes.length!==a.bytes||createHash('sha256').update(bytes).digest('hex')!==a.sha256)throw Error('Bundle checksum mismatch');
  uploads.push({word:a.word,role:a.role,bytes});
 }
 const entries=await fs.readdir(base);if(entries.length!==names.size||entries.some(n=>!names.has(n)))throw Error('Unexpected bundle files');
 const historical=await loadHistoricalCatalog(root);
 return createChatContentIntake({reviewWord,assembleDaily})({lesson:manifest.lesson,historical,uploads});
}
module.exports={stageChatBundle};
