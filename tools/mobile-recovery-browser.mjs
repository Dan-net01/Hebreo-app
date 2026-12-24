import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch();
const errors=[];
async function open(){
 const page=await browser.newPage({viewport:{width:412,height:820},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,240))});
 await page.route('https://**/*',r=>r.abort());
 await page.goto('http://127.0.0.1:8765/movil/Hebreo-Alef.html');
 await page.waitForSelector('#syncUpdatesButton:enabled');
 await page.waitForFunction(()=>!pendingSync);
 assert.equal(await page.evaluate(()=>allCards().length),320);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 return page;
}
try{
 const one=await open();
 await one.evaluate(async()=>{
  const {savePersonalMedia,personalCardKey,savePersonalCorrection}=await import('alef/personal-card-store.js');
  const l=db.lessons[0],w=l.words[0],key=personalCardKey(l.date,w[0]);
  const proposed=w.slice();proposed[1]='Cabeza (personal)';
  await savePersonalCorrection({key,original:w,proposed,expectedVersion:0,meaningConfirmed:true});
  const canvas=document.createElement('canvas');canvas.width=canvas.height=8;
  const blob=await new Promise(resolve=>canvas.toBlob(resolve));
  await savePersonalMedia({key,blob,role:'image',expectedVersion:1});
 });
 await one.getByRole('button',{name:'Repasar todas las tarjetas pendientes'}).click();
 await one.click('button[onclick="reveal()"]');
 await one.waitForSelector('.answer img');
 await one.waitForSelector('[aria-label="Opciones de carta"]');
 await one.click('button.good');
 await one.waitForFunction(()=>db.history.length===1&&!studyBusy);
 await one.evaluate(()=>home());
 await one.getByRole('button',{name:'Copias',exact:true}).click();
 await one.click('button[onclick="preparePersonal(this)"]');
 const download=one.waitForEvent('download');
 await one.click('#personalDownload');
 const file=await download;
 const bytes=await readFile(await file.path());
 assert.match(file.suggestedFilename(),/\.alef$/);
 const two=await open();
 await two.getByRole('button',{name:'Copias',exact:true}).click();
 two.on("console",m=>console.log(m.text().slice(0,180)));
 await two.evaluate(()=>new MutationObserver(()=>console.log(document.querySelector("#backupStatus").textContent)).observe(document.querySelector("#backupStatus"),{childList:true}));
 const upload=buffer=>two.locator('#personalInput').setInputFiles({name:'copy.alef',mimeType:'application/octet-stream',buffer});
 const tampered=Buffer.from(bytes);tampered[tampered.length-1]^=1;
 await upload(tampered);
 await two.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('dañado'));
 assert.equal(await two.evaluate(()=>db.history.length),0);
 two.once('dialog',d=>d.accept());
 await upload(bytes);
 await two.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('Copia recuperada'));
 await upload(bytes);
 await two.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('sin progreso'));
 await two.reload();
 await two.waitForSelector('#syncUpdatesButton:enabled');
 assert.equal(await two.evaluate(()=>db.history.length),1);
 const saved=await two.evaluate(async()=>{
  const {readPersonalCard,personalCardKey}=await import('alef/personal-card-store.js');
  const l=db.lessons[0],row=await readPersonalCard(personalCardKey(l.date,l.words[0][0]));
  return [row.word[1],row.media.image.type,row.history.length];
 });
 assert.deepEqual(saved,['Cabeza (personal)','image/png',2]);
 assert.deepEqual(errors,[]);
 console.log('Mobile offline startup, 320 cards, backup download, corruption rejection, safe restore and reload passed');
}finally{await browser.close()}
