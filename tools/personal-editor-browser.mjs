import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const profile=await mkdtemp(join(tmpdir(),'hebreo-editor-'));
let browser;
const wave=()=>{
 const samples=12000,rate=8000,buf=Buffer.alloc(44+samples*2);
 buf.write('RIFF',0);buf.writeUInt32LE(buf.length-8,4);buf.write('WAVE',8);
 buf.write('fmt ',12);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);
 buf.writeUInt16LE(1,22);buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*2,28);
 buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);
 buf.writeUInt32LE(samples*2,40);
 for(let i=0;i<samples;i++)buf.writeInt16LE(Math.round(9000*Math.sin(2*Math.PI*300*i/rate)),44+i*2);
 return buf;
};

try{
 browser=await chromium.launchPersistentContext(profile,{headless:true,args:['--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 const page=browser.pages()[0]||await browser.newPage();
 const failures=[];page.on('pageerror',e=>failures.push(e.stack||e.message));
 await page.goto('http://127.0.0.1:8765/personal-editor-test.html');
 await page.locator('button[onclick="start(\'all\')"]').waitFor({timeout:20000});
 await page.locator('button[onclick="start(\'all\')"]').click();
 await page.getByRole('button',{name:'Opciones de carta'}).waitFor({timeout:20000});
 const firstHebrew=await page.locator('section.study>.word').textContent();
 const menu=async label=>{
  await page.getByRole('button',{name:'Opciones de carta'}).click();
  await page.getByRole('button',{name:label,exact:true}).click();
 };
 await menu('Reemplazar palabra');
 await page.locator('dialog form').waitFor();
 await page.locator('dialog form input').nth(0).fill('מַצְפֵּן');
 await page.locator('dialog form input').nth(1).fill('brújula');
 await page.locator('dialog form textarea').nth(0).fill('Masculino');
 await page.locator('dialog form textarea').nth(1).fill('הַמַּצְפֵּן עַל הַשֻּׁלְחָן.');
 await page.locator('dialog form textarea').nth(2).fill('La brújula está sobre la mesa.');
 await page.locator('dialog form input[type="checkbox"]').check();
 await page.getByRole('button',{name:'Confirmar reemplazo'}).click();
 await page.waitForFunction(()=>document.querySelector('section.study>.word')?.textContent==='מַצְפֵּן',{timeout:15000});
 const active=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('hebreo-alef-study-sandbox-v1');
  req.onsuccess=()=>{const db=req.result,tx=db.transaction('state','readonly'),get=tx.objectStore('state').get('active');
   tx.oncomplete=()=>{db.close();resolve(JSON.parse(get.result))};tx.onabort=()=>{db.close();reject(tx.error)}};
  req.onerror=()=>reject(req.error);
 }));
 assert.notEqual(firstHebrew,'מַצְפֵּן');
 const archived=await active();
 assert.equal(archived.personalArchivedProgress.length,1);
 assert.equal(archived.personalArchivedProgress[0].word[0],firstHebrew);
 assert.equal(archived.lessons.flatMap(x=>x.words).some(w=>w[0]==='מַצְפֵּן'),false);
 console.log('Chromium: word replacement and signed catalog protection passed');
 await page.getByRole('button',{name:'Opciones de carta'}).waitFor();
 await menu('Cambiar imagen');
 await page.locator('dialog[open] input[capture="environment"]').waitFor({state:'attached'});
 assert.equal(await page.locator('dialog[open] input[capture="environment"]').count(),1);
 const png=Buffer.from(await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=4;canvas.height=4;canvas.getContext('2d').fillRect(0,0,4,4);return atob(canvas.toDataURL('image/png').split(',')[1]).split('').map(c=>c.charCodeAt(0))}));
 await page.locator('dialog[open] input[type=file]:not([capture])').setInputFiles({name:'image.png',mimeType:'image/png',buffer:png});
 await page.locator('dialog button').filter({hasText:'Confirmar y guardar'}).waitFor();
 try{await page.waitForFunction(()=>{const button=[...document.querySelectorAll('dialog[open] button')].find(x=>x.textContent.includes('Confirmar y guardar'));return button&&!button.disabled},null,{timeout:9000})}
 catch(e){console.error('IMAGE EDITOR STATUS:',await page.locator('dialog[open] [role=status]').allTextContents());throw e}
 await page.getByRole('button',{name:'Confirmar y guardar'}).click();
 await page.getByRole('button',{name:'Opciones de carta'}).waitFor();
 await page.waitForFunction(()=>personalActive?.row?.media?.image?.size>0,null,{timeout:10000});
 console.log('Chromium: imported image saved');
 await menu('Reemplazar audio');
 await page.getByRole('button',{name:'Palabra hebrea'}).click();
 await page.locator('dialog[open] input[type=file]:not([capture])').setInputFiles({name:'speech.wav',mimeType:'audio/wav',buffer:wave()});
 await page.waitForFunction(()=>[...document.querySelectorAll('dialog button')].some(x=>x.textContent.includes('Confirmar y guardar')&&!x.disabled),{timeout:20000});
 await page.getByRole('button',{name:'Confirmar y guardar'}).click();
 await page.getByRole('button',{name:'Opciones de carta'}).waitFor();
 await page.waitForFunction(()=>personalActive?.row?.media?.hebrew?.size>0,null,{timeout:10000});
 await page.getByRole('button',{name:'Mostrar respuesta'}).click();
 await page.locator('.answer:not([hidden])').waitFor();
 await page.getByRole('button',{name:'Escuchar palabra en hebreo'}).click();
 await page.waitForFunction(()=>!!document.getElementById('cardPronAudio')?.src);
 console.log('Chromium: imported WAV decodes and plays');
 // Test the actual MediaRecorder workflow with Chromium's fake microphone.
 await menu('Grabar audio');
 await page.getByRole('button',{name:'Ejemplo en hebreo'}).click();
 await page.getByRole('button',{name:'Grabar',exact:true}).click();
 await page.getByRole('button',{name:'Finalizar grabación'}).waitFor();
 await page.waitForTimeout(900);
 await page.getByRole('button',{name:'Finalizar grabación'}).click();
 try{await page.waitForFunction(()=>[...document.querySelectorAll('dialog[open] button')].some(x=>x.textContent.includes('Confirmar y guardar')&&!x.disabled),null,{timeout:12000})}
 catch(e){console.error('RECORDER STATUS:',await page.locator('dialog[open] [role=status]').allTextContents());throw e}
 await page.getByRole('button',{name:'Confirmar y guardar'}).click();
 await page.getByRole('button',{name:'Opciones de carta'}).waitFor();
 await page.waitForFunction(()=>personalActive?.row?.media?.example?.size>0,null,{timeout:10000});
 console.log('Chromium: microphone recording decoded and saved');
 // Closing and reopening must preserve the personal word, image and recordings.
 await page.reload();
 await page.locator('button[onclick="start(\'all\')"]').waitFor();
 await page.locator('button[onclick="start(\'all\')"]').click();
 await page.waitForFunction(()=>document.querySelector('section.study>.word')?.textContent==='מַצְפֵּן');
 await page.getByRole('button',{name:'Mostrar respuesta'}).click();
 await page.locator('.answer:not([hidden])').waitFor();
 await page.waitForFunction(()=>!!document.querySelector('.answer img[src^="blob:"]'));
 await page.waitForFunction(()=>personalActive?.row?.media?.example?.size>0,null,{timeout:10000});
 await page.getByRole('button',{name:'Escuchar ejemplo personal'}).click();
 await page.waitForFunction(()=>!!document.getElementById('cardPronAudio')?.src);
 const roundtrip=await page.evaluate(async()=>{
  const {exportPersonal,restorePersonal}=await import('/js/personal-backup.js');
  const {openReleaseStorage,initializeReleaseState}=await import('/js/release-storage.js');
  const target=await openReleaseStorage({open:(_,v)=>indexedDB.open('backup-test-'+Date.now(),v)});
  try{
   await initializeReleaseState(target,JSON.stringify(initial()));
   const file=await exportPersonal(studyStorage);
   await restorePersonal(target,file,validProgress,()=>true);
   const row=await new Promise((resolve,reject)=>{
    const q=target.transaction('media').objectStore('media').getAll();
    q.onsuccess=()=>resolve(q.result[0]);q.onerror=()=>reject(q.error);
   });
   return [row.word[1],...['image','example','hebrew'].map(role=>row.media[role].size===personalActive.row.media[role].size)];
  }finally{target.close()}
 });
 assert.deepEqual(roundtrip,['brújula',true,true,true]);
 console.log('Chromium: microphone, imported audio and photo restored from personal backup');
 console.log('Chromium: personal image, audio and word survive reload');
 await page.evaluate(()=>start('2026-12-15|es'));
 await page.waitForFunction(()=>document.querySelector('section.study>.word')?.textContent==='brújula');
 await page.getByRole('button',{name:'Mostrar respuesta'}).click();
 await page.waitForFunction(()=>document.querySelector('.answer:not([hidden])>.word')?.textContent==='מַצְפֵּן');
 await page.evaluate(()=>start('2026-12-15|he'));
 await page.waitForFunction(()=>document.querySelector('section.study>.word')?.textContent==='מַצְפֵּן');
 console.log('Chromium: personalized word appears in both study directions');
 await menu('Editar palabra');
 await page.locator('dialog form input').nth(1).fill('brújula de orientación');
 await page.locator('dialog form input[type="checkbox"]').check();
 await page.getByRole('button',{name:'Guardar corrección'}).click();
 await page.locator('section.study>.word').waitFor();
 await page.getByRole('button',{name:'Mostrar respuesta'}).click();
 await page.waitForFunction(()=>document.querySelector('.answer:not([hidden])>.word')?.textContent==='brújula de orientación');
 assert.equal(await page.locator('.answer img[src^="blob:"]').count(),0);
 console.log('Chromium: Spanish correction invalidates incompatible image');
 await menu('Historial de cambios');
 const historyDialog=page.locator('dialog[open]');
 page.once('dialog',d=>d.accept());
 await historyDialog.getByRole('button',{name:'Restaurar versión 4'}).click();
 await page.getByRole('button',{name:'Mostrar respuesta'}).click();
 await page.waitForFunction(()=>document.querySelector('.answer:not([hidden])>.word')?.textContent==='brújula');
 await page.waitForFunction(()=>!!document.querySelector('.answer img[src^="blob:"]'));
 console.log('Chromium: history restores the earlier manual media and translation');
 page.once('dialog',d=>d.accept());
 await menu('Restaurar original');
 // The action dispatches asynchronously; acceptance follows its confirmation.
 await page.waitForFunction(expected=>document.querySelector('section.study>.word')?.textContent===expected,firstHebrew,{timeout:15000});
 const restored=await active();
 assert.equal(restored.personalArchivedProgress.length,2);
 assert.deepEqual(failures,[]);
 console.log('Chromium: restore original and FSRS archive passed');
}finally{await browser?.close();await rm(profile,{recursive:true,force:true})}
