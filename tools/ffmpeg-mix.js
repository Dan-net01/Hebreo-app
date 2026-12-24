import {spawn} from 'node:child_process';
const RATE=24000,MAX=RATE*60*10*4;
function decode(input,ffmpeg){
 return new Promise((resolve,reject)=>{
 if(!Buffer.isBuffer(input)||!input.length||input.length>50*1024*1024)return reject(Error('Invalid audio input'));
 const child=spawn(ffmpeg,['-nostdin','-v','error','-protocol_whitelist','pipe','-i','pipe:0','-vn','-ac','1','-ar',String(RATE),'-f','f32le','pipe:1'],{stdio:['pipe','pipe','pipe']});
 let size=0,chunks=[],failed=false;
 const fail=e=>{if(failed)return;failed=true;clearTimeout(timer);child.kill('SIGKILL');reject(e)};
 const timer=setTimeout(()=>fail(Error('Decode timeout')),60000);
 child.on('error',fail);child.stdin.on('error',fail);child.stderr.resume();
 child.stdout.on('data',b=>{size+=b.length;if(size>MAX)return fail(Error('Decoded audio too large'));if(!failed)chunks.push(b)});
 child.on('close',code=>{clearTimeout(timer);if(failed)return;if(code!==0||!size||size%4)return reject(Error('Decode failed'));const b=Buffer.concat(chunks);const pcm=new Float32Array(size/4);for(let i=0;i<pcm.length;i++)pcm[i]=b.readFloatLE(i*4);resolve(pcm)});
 child.stdin.end(input);
 });
}
export function createFFmpegMix({ffmpeg='ffmpeg'}={}){
 return async ({voice,music,musicGain=.05})=>{
 if(!Number.isFinite(musicGain)||musicGain<0||musicGain>1)throw Error('Invalid music gain');
 const v=await decode(voice,ffmpeg),m=await decode(music,ffmpeg);
 const aligned=new Float32Array(v.length),wav=Buffer.alloc(44+v.length*4);
 wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(3,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(RATE,24);wav.writeUInt32LE(RATE*4,28);wav.writeUInt16LE(4,32);wav.writeUInt16LE(32,34);wav.write('data',36);wav.writeUInt32LE(v.length*4,40);
 for(let i=0;i<v.length;i++){aligned[i]=m[i%m.length];const sample=v[i]+aligned[i]*musicGain;if(!Number.isFinite(sample))throw Error('Invalid decoded sample');wav.writeFloatLE(sample,44+i*4)}
 return {voice:v,music:aligned,mixedAudio:wav};
 };
}
