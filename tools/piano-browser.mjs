import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const profile=await mkdtemp(join(tmpdir(),'piano-'));
let context;
const wav=Buffer.alloc(44+8000*190*2);
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
for(let i=0;i<8000*190;i++)wav.writeInt16LE(Math.round(1000*Math.sin(i*2*Math.PI*440/8000)),44+i*2);
try{
 context=await chromium.launchPersistentContext(profile,{headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 let page=context.pages()[0];
 await page.goto('http://127.0.0.1:8765/piano-test.html');
 await page.locator('input[accept="audio/*"]').setInputFiles({name:'fixture.wav',mimeType:'audio/wav',buffer:wav});
 await page.waitForFunction(()=>document.querySelector('[data-music-status]').textContent.includes('guardado'));
 await page.locator('[data-music-play]').click();
 await page.waitForFunction(()=>!document.querySelector('#studyMusicAudio').paused);
 await page.locator('[data-music-range]').fill('42');
 await context.close();
 context=await chromium.launchPersistentContext(profile,{headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 page=context.pages()[0];await page.goto('http://127.0.0.1:8765/piano-test.html');
 await page.waitForFunction(()=>document.querySelector('[data-music-status]').textContent==='En pausa');
 assert.equal(await page.locator('[data-music-range]').inputValue(),'42');
 await page.locator('[data-music-play]').click();
 await page.waitForFunction(()=>!document.querySelector('#studyMusicAudio').paused);
 assert.equal(await page.evaluate(()=>document.querySelector('#studyMusicAudio').loop),true);
 console.log('Piano persistence, volume and loop passed');
}finally{await context?.close();await rm(profile,{recursive:true,force:true})}
