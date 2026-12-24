'use strict';
const {spawn}=require('node:child_process');
const path=require('node:path');
const normalize=s=>s.normalize('NFC').toLowerCase().replace(/[\u0591-\u05bd\u05bf-\u05c7]/gu,'').replace(/[\p{P}\s]+/gu,' ').trim();
function createLocalTranscription({executable,args=[],timeoutMs=90000}={}){
 if(typeof executable!=='string'||!path.isAbsolute(executable)||!Array.isArray(args)||args.some(x=>typeof x!=='string')||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>180000)throw Error('Invalid local transcription configuration');
 return async ({bytes,expected,criterion})=>{
  if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>25*1024*1024||!['he','es'].includes(expected?.language)||typeof expected.text!=='string'||!normalize(expected.text)||criterion==='daily')throw Error('Invalid local transcription input');
  const transcript=await new Promise((resolve,reject)=>{
   const child=spawn(executable,[...args,expected.language],{stdio:['pipe','pipe','ignore'],shell:false});
   let out='',done=false;
   const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);if(err){child.kill('SIGKILL');reject(err)}else resolve(value)};
   const timer=setTimeout(()=>finish(Error('Local transcription timeout')),timeoutMs);
   child.on('error',finish);child.stdin.on('error',finish);
   child.stdout.on('data',b=>{out+=b.toString('utf8');if(Buffer.byteLength(out)>65536)finish(Error('Local transcription output too large'))});
   child.on('close',code=>{if(code!==0)return finish(Error('Local transcription failed'));try{const v=JSON.parse(out);if(typeof v.text!=='string'||!normalize(v.text))throw Error('Missing local transcript');finish(null,v.text)}catch(e){finish(e)}});
   child.stdin.end(bytes);
  });
  return {decision:normalize(transcript)===normalize(expected.text)?'pass':'uncertain',evidence:JSON.stringify({transcript,expected:expected.text,scope:'lexical agreement only'})};
 };
}
module.exports={createLocalTranscription};
