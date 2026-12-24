import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/study-test.html');
 await page.locator('button[onclick="start(\'all\')"]').waitFor();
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
 await page.locator('button[onclick="rate(4)"]').click();
 await page.waitForFunction(()=>!document.getElementById('app').inert);
 const saved=await state();
 assert.equal(saved.history.length,before.history.length+1);
 await page.reload();
 await page.locator('button[onclick="start(\'all\')"]').waitFor();
 assert.deepEqual(await state(),saved);
 assert.deepEqual(errors,[]);
 console.log('Chromium: rating, undo, reload persistence passed');
}finally{await browser.close()}
