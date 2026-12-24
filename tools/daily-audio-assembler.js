'use strict';
const {spawn}=require('node:child_process');
function ffmpeg(args,input,maxBytes,timeout=60000){
 return new Promise((resolve,reject)=>{
  const p=spawn('ffmpeg',['-nostdin','-hide_banner','-loglevel','error',...args],{stdio:['pipe','pipe','pipe']});
  let chunks=[],size=0,err='',done=false;
  const finish=(e,b)=>{if(done)return;done=true;clearTimeout(timer);if(e){p.kill('SIGKILL');reject(e)}else resolve(b)};
  const timer=setTimeout(()=>finish(Error('FFmpeg timeout')),timeout);
  p.on('error',finish);p.stdin.on('error',()=>{});
  p.stdout.on('data',b=>{size+=b.length;if(size>maxBytes)finish(Error('FFmpeg output limit'));else chunks.push(b)});
  p.stderr.on('data',b=>{if(err.length<4096)err+=b.toString().slice(0,4096-err.length)});
  p.on('close',code=>code===0?finish(null,Buffer.concat(chunks)):finish(Error('FFmpeg failed: '+err)));
  p.stdin.end(input);
 });
}
async function assembleDailyAudio({segments,pauseSeconds}){
 if(!Array.isArray(segments)||segments.length!==100||pauseSeconds!==2)throw Error('Expected 100 segments and two-second pauses');
 const rate=24000, silence=Buffer.alloc(rate*2*2), parts=[],cache=new Map();
 let total=0;
 const {createHash}=require('node:crypto');
 for(const [i,segment] of segments.entries()){
  if(!Buffer.isBuffer(segment)||!segment.length||segment.length>10000000)throw Error('Invalid speech segment');
  const hash=createHash('sha256').update(segment).digest('hex');
  let pcm=cache.get(hash);
  if(!pcm){
   pcm=await ffmpeg(['-protocol_whitelist','pipe','-f','mp3','-i','pipe:0','-map','0:a:0','-ac','1','-ar',String(rate),'-f','s16le','pipe:1'],segment,rate*2*30);
   if(!pcm.length||pcm.length%2)throw Error('Invalid decoded speech');
   cache.set(hash,pcm);
  }
  if(i)parts.push(silence);
  parts.push(pcm);total+=pcm.length+(i?silence.length:0);
  if(total>rate*2*900)throw Error('Daily audio exceeds 15 minutes');
 }
 return ffmpeg(['-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','64k','-f','mp3','pipe:1'],Buffer.concat(parts),10000000);
}
module.exports={assembleDailyAudio};
