import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createFFmpegMix} from './ffmpeg-mix.js';
import {assessMix} from './mix-quality.js';
const tone=(frequency,duration)=>execFileSync('ffmpeg',['-v','error','-f','lavfi','-i',`sine=frequency=${frequency}:duration=${duration}`,'-c:a','libmp3lame','-f','mp3','pipe:1']);
test('real MP3 files decode, align and render exact float WAV',async()=>{
 const mix=await createFFmpegMix()({voice:tone(440,2),music:tone(220,.5)});
 assert.ok(mix.voice.length>40000);
 assert.equal(mix.voice.length,mix.music.length);
 assert.equal(mix.mixedAudio.toString('ascii',0,4),'RIFF');
 assert.equal(mix.mixedAudio.length,44+mix.voice.length*4);
 for(let i=0;i<mix.voice.length;i++)assert.ok(Math.abs(mix.mixedAudio.readFloatLE(44+i*4)-(mix.voice[i]+.05*mix.music[i]))<1e-7);
 assert.equal(assessMix(mix).status,'pass');
});
test('corrupt audio is rejected',async()=>{
 await assert.rejects(createFFmpegMix()({voice:Buffer.from('not audio'),music:tone(220,.5)}));
});
