import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const profile=await mkdtemp(join(tmpdir(),'hebreo-study-'));
let browser;

try{
 browser=await chromium.launchPersistentContext(profile,{headless:true});
 let page=browser.pages()[0]||await browser.newPage();
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR:',e.stack)});page.on('requestfailed',r=>console.error('REQUEST FAILED:',r.url(),r.failure()));page.on('response',r=>{if(r.status()>=400)console.error('HTTP ERROR:',r.status(),r.url())});
 await page.goto('http://127.0.0.1:8765/study-test.html');
 try{await page.locator('button[onclick="start(\'all\')"]').waitFor({timeout:15000})}catch(e){console.error('APP CONTENT:',await page.locator('#app').textContent());console.error('PAGE ERRORS:',errors);throw e}
 const state=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
 const req=indexedDB.open('hebreo-alef-study-sandbox-v1');
 req.onerror=()=>reject(req.error);
 req.onsuccess=()=>{const db=req.result,tx=db.transaction('state'),r=tx.objectStore('state').get('active');tx.oncomplete=()=>{db.close();resolve(JSON.parse(r.result))};tx.onabort=()=>{db.close();reject(tx.error)}};
 }));
 const before=await state();
 await page.locator('button[onclick="start(\'all\')"]').click();
 await page.locator('button[onclick="reveal()"]').click();
 await page.locator('button[onclick="rate(3)"]').click();
 await page.waitForFunction(()=>!document.getElementById('app').inert);
 const after=await state();
 assert.equal(after.history.length,before.history.length+1);
 assert.deepEqual(after.lessons,before.lessons);
 await page.locator('button[onclick="undoLast()"]').click();
 await page.waitForFunction(()=>!document.getElementById('app').inert);
 assert.deepEqual(await state(),before);
 for(const grade of [1,2]){
 await page.locator('button[onclick="rate('+grade+')"]').click();
 await page.waitForFunction(()=>!document.getElementById('app').inert);
 const rated=await state();
 assert.equal(rated.history.length,before.history.length+1);
 assert.equal(rated.history.at(-1).rating,grade);
 await page.locator('button[onclick="undoLast()"]').click();
 await page.waitForFunction(()=>!document.getElementById('app').inert);
 assert.deepEqual(await state(),before);
 }
 // Inject a real IndexedDB transaction abort before the write can commit.
 await page.evaluate(()=>{
 const original=IDBObjectStore.prototype.put;
 IDBObjectStore.prototype.put=function(...args){
 if(this.name==='state'){IDBObjectStore.prototype.put=original;this.transaction.abort();throw new DOMException('Injected failure','AbortError')}
 return original.apply(this,args);
 };
 });
 const dialog=page.waitForEvent('dialog');
 const failedClick=page.locator('button[onclick="rate(3)"]').click();
 const alert=await dialog;assert.match(alert.message(),/Repaso no confirmado/);await alert.accept();await failedClick;
 await page.waitForFunction(()=>!document.getElementById('app').inert);
 assert.deepEqual(await state(),before);
 await page.locator('button[onclick="rate(3)"]').waitFor();
 // Two synchronous clicks must result in exactly one rating.
 await page.evaluate(()=>{const button=document.querySelector('button[onclick="rate(3)"]');button.click();button.click()});
 await page.waitForFunction(()=>!document.getElementById('app').inert);
 assert.equal((await state()).history.length,before.history.length+1);
 await page.locator('button[onclick="undoLast()"]').click();
 await page.waitForFunction(()=>!document.getElementById('app').inert);
 assert.deepEqual(await state(),before);
 await page.locator('button[onclick="rate(4)"]').click();
 await page.waitForFunction(()=>!document.getElementById('app').inert);
 const saved=await state();
 assert.equal(saved.history.length,before.history.length+1);
 await page.reload();
 await page.locator('button[onclick="start(\'all\')"]').waitFor();
 assert.deepEqual(await state(),saved);
 assert.deepEqual(errors,[]);
 await browser.close();browser=await chromium.launchPersistentContext(profile,{headless:true});
 page=browser.pages()[0]||await browser.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/study-test.html');
 await page.locator('button[onclick="start(\'all\')"]').waitFor();
 assert.deepEqual(await state(),saved);
 assert.deepEqual(errors,[]);
 // Download the actual committed backup and compare its contents.
 const downloadEvent=page.waitForEvent('download');
 await page.evaluate(()=>{exportData()});
 const downloaded=await downloadEvent;
 assert.match(downloaded.suggestedFilename(),/^Copia de seguridad Hebreo Alef \d{2}-\d{2}-\d{4}\.json$/);
 const {readFile}=await import('node:fs/promises');
 assert.deepEqual(JSON.parse(await readFile(await downloaded.path(),'utf8')),saved);
 // Exercise the actual backup UI with a committed state.
 await page.evaluate(()=>manage());
 const input=page.locator('#app input[onchange="restoreData(event)"]');
 const restored={...saved,cards:before.cards,history:before.history};
 const confirmation=page.waitForEvent('dialog');
 const upload=input.setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(restored))});
 const prompt=await confirmation;assert.match(prompt.message(),/Restaurar solamente/);await prompt.accept();await upload;
 await page.locator('button[onclick="start(\'all\')"]').waitFor();
 assert.deepEqual(await state(),{...saved,cards:before.cards,history:before.history});
 await page.evaluate(()=>manage());
 const bad={...restored,cards:{...restored.cards,unknown:structuredClone(Object.values(saved.cards)[0])}};
 const rejection=page.waitForEvent('dialog');
 const badUpload=page.locator('#app input[onchange="restoreData(event)"]').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});
 const warning=await rejection;assert.match(warning.message(),/Restauración rechazada/);await warning.accept();await badUpload;
 await page.locator('button[onclick="start(\'all\')"]').waitFor();
 assert.deepEqual(await state(),{...saved,cards:before.cards,history:before.history});
 console.log('Chromium: progress restoration and invalid backup rejection passed');
 const migration=await page.evaluate(async()=>{
 const {openMigratedStudy}=await import('/js/migration-cutover.js');
 const {saveStudyState}=await import('/js/verified-state.js');
 const key='hebreo-alef-local-v1';
 const raw=JSON.stringify({version:1,lessons:[],cards:{a:{reps:7}},history:[]});
 localStorage.setItem(key,raw);
 let opened=await openMigratedStudy({confirmMigration:true});
 try{opened.state.cards.a.reps++;await saveStudyState(opened.db,raw,JSON.stringify(opened.state))}finally{opened.db.close()}
 opened=await openMigratedStudy();
 try{return {reps:opened.state.cards.a.reps,original:localStorage.getItem(key)===raw}}finally{opened.db.close()}
 });
 assert.deepEqual(migration,{reps:8,original:true});
 assert.deepEqual(errors,[]);
 const playback=await page.evaluate(async()=>{
 const {createCardMediaSession}=await import('/js/card-media-session.js');
 const {createCardMediaPlayer}=await import('/js/card-media-player.js');
 const audio=document.createElement('audio'),image=document.createElement('img');
 audio.muted=true;document.body.append(audio,image);
 // Real decodable PCM WAV fixture, not a linguistic recording.
 const buffer=new ArrayBuffer(44+16000*2),v=new DataView(buffer);
 const tag=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
 tag(0,'RIFF');v.setUint32(4,buffer.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');
 v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,buffer.byteLength-44,true);
 const {createBackgroundMusic}=await import('/js/background-music.js');
 const background=document.createElement('audio');background.muted=true;document.body.append(background);
 const music=createBackgroundMusic({audio:background});
 for(let i=0;i<16000;i++)v.setInt16(44+i*2,Math.round(3000*Math.sin(2*Math.PI*440*i/8000)),true);
 const fixture=new Blob([buffer],{type:'audio/wav'});
 await music.play(fixture);
 const session=createCardMediaSession({read:async()=>fixture});
 const player=createCardMediaPlayer({audio,image,session,music});
 try{
 player.select({date:'2026-12-25',word:'a'});
 const started=await player.play('hebrew');
 const playing=!audio.paused&&audio.readyState>=2;
 const simultaneous=!background.paused&&background.volume===.05;
 player.select({date:'2026-12-25',word:'b'});
 return {started,playing,simultaneous,restored:background.volume===.2&&!background.paused,stopped:audio.paused&&!audio.hasAttribute('src')};
 }finally{player.close();music.close();background.remove();audio.remove();image.remove()}
 });
 assert.deepEqual(playback,{started:true,playing:true,simultaneous:true,restored:true,stopped:true});
 assert.deepEqual(errors,[]);
 console.log('Chromium: real audio decoding and navigation stop passed');
 console.log('Chromium: rating, undo, reload persistence passed');
}finally{try{await browser?.close()}finally{await rm(profile,{recursive:true,force:true})}}
