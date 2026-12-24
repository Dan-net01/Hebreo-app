import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,createHash} from 'node:crypto';

const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const key=publicKey.export({type:'spki',format:'der'}).toString('base64');
const date='2026-12-25',sha='a'.repeat(40);
const words=Array.from({length:20},(_,i)=>['בַּד'+i,'Prueba '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','nota','בַּד','Tela']);
const files=new Map(),assets=[];
function asset(role,word){
 const image=role==='image';
 const path='content/'+date+'/'+assets.length+(image?'.png':'.mp3');
 // Opaque audio bytes only test integrity and routing, never playback.
 const body=image?Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'):Buffer.from(path);
 files.set('/Dan-net01/Hebreo-app/'+sha+'/'+path,body);
 assets.push({path,role,word,bytes:body.length,sha256:createHash('sha256').update(body).digest('hex')});
}
for(const [word] of words)for(const role of ['image','hebrew','spanish','example'])asset(role,word);
asset('daily');
const payload=JSON.stringify({schema:1,lessons:[{date,title:'Prueba local',words}],assets});
const signature=sign(null,Buffer.from('HebreoAlef/sync/v1\n'+payload),privateKey).toString('base64');
const browser=await chromium.launch();
try{
 let page=await browser.newPage();
 page.setDefaultTimeout(15000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const url='http://127.0.0.1:8765/integrada.html';
 await page.route('**/publication-config.js',r=>r.fulfill({contentType:'text/javascript',body:'export const PUBLICATION_KEY=null'}));
 await page.goto(url);
 await page.waitForSelector('#syncUpdatesButton:disabled');
 assert.match(await page.innerText('#syncUpdatesStatus'),/clave pública/);
 await page.close();
 page=await browser.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')console.log(m.text())});
 let mode='tampered',downloads=0;
 await page.route('**/publication-config.js',r=>r.fulfill({contentType:'text/javascript',body:'export const PUBLICATION_KEY='+JSON.stringify(key)}));
 await page.exposeFunction('fixture',url=>{
  const path=new URL(url).pathname;
  if(path.endsWith('/heads/main'))return {json:{object:{type:'commit',sha}}};
  if(path.endsWith('/contents/releases'))return {json:[{type:'file',name:date+'.json',path:'releases/'+date+'.json'}]};
  if(path.endsWith(date+'.json'))return {json:{payload:mode==='tampered'?payload+' ':payload,signature}};
  if(!files.has(path))throw Error(path);
  downloads++;
  return {bytes:[...(mode==='broken'&&path.endsWith('/80.mp3')?Buffer.from('bad'):files.get(path))]};
 });
 await page.addInitScript(()=>{
  window.fetch=async(url,options)=>{
   if(options.credentials!=='omit'||options.redirect!=='error')throw Error('Unsafe fetch');
   const result=await window.fixture(url);
   return new Response(result.bytes?new Uint8Array(result.bytes):JSON.stringify(result.json));
  };
 });
 await page.goto(url);
 const status=async pattern=>{
  try{await page.waitForFunction(re=>new RegExp(re).test(document.querySelector('#syncUpdatesStatus')?.textContent),pattern,{timeout:10000})}
  catch(e){console.log('Actual status',await page.locator('#app').innerText().then(t=>t.slice(0,450)),errors);throw e}
 };
 await status('Untrusted release');
 assert.equal(downloads,0);
 const count=()=>page.evaluate(()=>allCards().length);
 const initial=await count();
 mode='broken';
 await page.click('#syncUpdatesButton');
 await status('Asset length mismatch');
 assert.equal(await count(),initial);
 assert.equal(await page.evaluate(()=>new Promise(resolve=>{
  const req=studyStorage.transaction('media').objectStore('media').count();
  req.onsuccess=()=>resolve(req.result);
 })),0);
 mode='ok';
 await page.click('#syncUpdatesButton');
 await status('1 nuevas');
 assert.equal(await count(),initial+40);
 await page.locator('button.deck').first().click();
 await page.click('button[onclick="reveal()"]');
 await page.waitForSelector('.answer img');
 await page.waitForSelector('button[aria-label="Opciones de carta"]');
 await page.evaluate(async()=>{
  for(const role of ['hebrew','spanish','example','daily']){
   const blob=await verifiedMedia(current.l.date,current.w[0],role);
   if(blob.type!=='audio/mpeg'||!blob.size)throw Error(role);
  }
 });
 await page.click('button.good');
 await page.waitForFunction(()=>db.history.length===1&&!studyBusy);
 await page.reload();
 await status('Verificación completa. 0 nuevas');
 assert.equal(await count(),initial+40);
 assert.equal(await page.evaluate(()=>db.history.length),1);
 assert.equal(downloads,162);
 assert.deepEqual(errors,[]);
 console.log('Signed daily sync, rollback, verified media, editor, FSRS and reload passed');
}finally{await browser.close()}
