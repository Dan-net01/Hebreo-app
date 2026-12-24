'use strict';
const {spawn}=require('node:child_process');
const path=require('node:path');
function createLocalDailyAlignment({executable,args=[],timeoutMs=180000}={}){
 if(typeof executable!=='string'||!path.isAbsolute(executable)||!Array.isArray(args)||args.some(x=>typeof x!=='string')||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>600000)throw Error('Invalid local daily alignment configuration');
 return async ({bytes})=>{
  if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>10*1024*1024)throw Error('Invalid daily audio bytes');
  return new Promise((resolve,reject)=>{
   const child=spawn(executable,args,{shell:false,stdio:['pipe','pipe','ignore']});
   const chunks=[];let size=0,done=false;
   const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);if(err){child.kill('SIGKILL');reject(err)}else resolve(value)};
   const timer=setTimeout(()=>finish(Error('Daily alignment timeout')),timeoutMs);
   child.on('error',finish);child.stdin.on('error',finish);
   child.stdout.on('data',b=>{size+=b.length;if(size>262144)return finish(Error('Daily alignment output too large'));chunks.push(b)});
   child.on('close',code=>{if(code!==0)return finish(Error('Daily alignment process failed'));try{
    const v=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!Number.isFinite(v.duration)||v.duration<=0||v.duration>900||typeof v.complete!=='boolean'||!Array.isArray(v.segments)||v.segments.length>200)throw Error('Invalid daily alignment output');
    finish(null,v);
   }catch(e){finish(e)}});
   child.stdin.end(bytes);
  });
 };
}
module.exports={createLocalDailyAlignment};
