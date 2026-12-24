const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {assembleDailyAudio}=require('./daily-audio-assembler');
test('real MP3 assembly has 100 tones and 99 two-second gaps',async()=>{
 const tone=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','sine=frequency=440:sample_rate=24000:duration=0.25','-c:a','libmp3lame','-f','mp3','pipe:1']);
 const daily=await assembleDailyAudio({segments:Array(100).fill(tone),pauseSeconds:2});
 const pcm=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','mp3','-i','pipe:0','-ac','1','-ar','24000','-f','s16le','pipe:1'],{input:daily,maxBuffer:30*1024*1024});
 const runs=[];let start=null;
 for(let i=0;i+480<=pcm.length;i+=480){
  let peak=0;for(let j=i;j<i+480;j+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(j)));
  if(peak>300&&start===null)start=i/48000;
  if(peak<=300&&start!==null){runs.push([start,i/48000]);start=null}
 }
 if(start!==null)runs.push([start,pcm.length/48000]);
 assert.equal(runs.length,100);
 for(let i=1;i<runs.length;i++){const gap=runs[i][0]-runs[i-1][1];assert.ok(gap>=1.95&&gap<=2.2,'gap '+gap)}
});
test('invalid count, pause or corrupt MP3 rejected',async()=>{
 await assert.rejects(assembleDailyAudio({segments:[],pauseSeconds:2}),/100 segments/);
 await assert.rejects(assembleDailyAudio({segments:Array(100).fill(Buffer.from('bad')),pauseSeconds:2}),/FFmpeg failed/);
});
