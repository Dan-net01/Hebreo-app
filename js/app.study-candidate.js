
'use strict';
const DAY=86400000,MIN=60000,KEY='hebreo-alef-experimental-v1';
let playingDay=null, playingUrl=null, playingName=null, playingBlob=null, localAudioCache=new Map();
function dailyAudioHint(date){if(signedLesson(date))return 'MP3 verificado · sin conexión';const d=dailyAudioCatalog[date];return d?Math.floor(d.duration/60)+':'+String(d.duration%60).padStart(2,'0')+' · MP3 sin conexión':'Asociar un MP3 descargado'}
function audioDB(){return new Promise((resolve,reject)=>{if(!window.indexedDB){reject(Error('Almacenamiento no disponible'));return}const req=indexedDB.open('hebreo-alef-audio-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('tracks');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function loadLocalTrack(date){if(localAudioCache.has(date))return localAudioCache.get(date);try{const db=await audioDB();return await new Promise((resolve,reject)=>{const tx=db.transaction('tracks','readonly'),req=tx.objectStore('tracks').get(date);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();tx.onabort=()=>db.close()})}catch(e){return undefined}}
async function storeLocalTrack(date,file){localAudioCache.set(date,file);try{const db=await audioDB();await new Promise((resolve,reject)=>{const tx=db.transaction('tracks','readwrite');tx.objectStore('tracks').put(file,date);tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>{db.close();reject(tx.error)}});return true}catch(e){return false}}
function releaseDailyAudio(){const el=document.getElementById('dailyAudioEl');el.pause();el.removeAttribute('src');el.load();if(playingUrl)URL.revokeObjectURL(playingUrl);playingUrl=null;playingName=null;playingBlob=null}
function setDailyTrack(blob,name){releaseDailyAudio();playingBlob=blob;playingUrl=URL.createObjectURL(blob);playingName=name;const el=document.getElementById('dailyAudioEl');el.src=playingUrl;el.hidden=false;document.getElementById('downloadDaily').disabled=false;document.getElementById('audioStatus').textContent='Listo para escuchar. Usá Guardar MP3 para enviarlo a Files o a tu reproductor.'}
// MP3s bundled in gzip containers, lossless and offline. Future raw base64 tracks remain supported.
function decodeBase64Bytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
function gunzipFallback(g,expected){
 if(g[0]!==31||g[1]!==139||g[2]!==8||g[3]!==0)throw Error('Contenedor no compatible');
 const out=new Uint8Array(expected);let pos=10,bitbuf=0,count=0,op=0;
 function read(n){while(count<n){if(pos>=g.length-8)throw Error('Audio incompleto');bitbuf|=g[pos++]<<count;count+=8}let v=bitbuf&((1<<n)-1);bitbuf>>>=n;count-=n;return v}
 function tree(a){const freq=new Uint16Array(16),next=new Uint16Array(16),tables=Array.from({length:16},()=>new Map());for(const n of a){if(n)freq[n]++}let c=0;for(let n=1;n<=15;n++){c=(c+freq[n-1])<<1;next[n]=c}for(let i=0;i<a.length;i++){const n=a[i];if(n)tables[n].set(next[n]++,i)}return tables}
 function sym(t){let v=0;for(let n=1;n<=15;n++){v=(v<<1)|read(1);if(t[n].has(v))return t[n].get(v)}throw Error('Código inválido')}
 const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
 const db=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],de=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
 let last=0;do{
 last=read(1);let type=read(2),lt,dt;
 if(type===0){bitbuf=0;count=0;let n=read(16),check=read(16);if((n^65535)!==check||op+n>out.length)throw Error('Bloque inválido');while(n--)out[op++]=read(8);continue}
 if(type===1){lt=tree(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8));dt=tree(Array(32).fill(5))}
 else if(type===2){let h=read(5)+257,d=read(5)+1,k=read(4)+4;const order=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15],cl=Array(19).fill(0);for(let i=0;i<k;i++)cl[order[i]]=read(3);const ct=tree(cl),ls=[];while(ls.length<h+d){let v=sym(ct),n=1;if(v===16){if(!ls.length)throw Error('Código inválido');n=read(2)+3;v=ls[ls.length-1]}else if(v===17){n=read(3)+3;v=0}else if(v===18){n=read(7)+11;v=0}if(ls.length+n>h+d)throw Error('Longitud inválida');while(n--)ls.push(v)}lt=tree(ls.slice(0,h));dt=tree(ls.slice(h))}
 else throw Error('Tipo de bloque inválido');
 for(;;){let x=sym(lt);if(x<256){if(op>=out.length)throw Error('Tamaño inválido');out[op++]=x;continue}if(x===256)break;let j=x-257;if(j<0||j>=lb.length)throw Error('Longitud inválida');let n=lb[j]+read(le[j]),z=sym(dt);if(z>=db.length)throw Error('Distancia inválida');let dist=db[z]+read(de[z]);if(dist>op||op+n>out.length)throw Error('Audio inválido');while(n--){out[op]=out[op-dist];op++}}
 }while(!last);
 if(op!==expected)throw Error('Audio incompleto');return out
}
async function decodeDailyTrack(t){
 if(t.base64)return new Blob([decodeBase64Bytes(t.base64)],{type:'audio/mpeg'});
 const gz=decodeBase64Bytes(t.gzip64);
 let bytes;
 if(typeof DecompressionStream==='function'){
  try{bytes=new Uint8Array(await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}catch(e){bytes=gunzipFallback(gz,t.bytes)}
 }else bytes=gunzipFallback(gz,t.bytes);
 if(bytes.length!==t.bytes)throw Error('Audio incompleto');
 return new Blob([bytes],{type:'audio/mpeg'})
}
let dailyLoadGeneration=0;
async function openDailyAudio(date){const generation=++dailyLoadGeneration;stopCardAudio();const lesson=db.lessons.find(l=>l.date===date);if(!lesson)return;releaseDailyAudio();playingDay=date;const dialog=document.getElementById('dailyAudioDialog'),el=document.getElementById('dailyAudioEl');document.getElementById('dailyAudioTitle').textContent=lesson.title;document.getElementById('dailyAudioDate').textContent=date+' · '+lesson.words.length+' palabras';document.getElementById('dailyAudioFile').value='';document.getElementById('dailyAudioFile').disabled=signedLesson(date);document.getElementById('audioStatus').textContent='Cargando audio…';document.getElementById('downloadDaily').disabled=true;el.hidden=true;if(!dialog.open)dialog.showModal();if(signedLesson(date)){try{const blob=await verifiedMedia(date,null,'daily');if(generation===dailyLoadGeneration&&playingDay===date&&dialog.open)setDailyTrack(blob,'Hebreo_Alef_'+date+'.mp3')}catch(e){if(generation===dailyLoadGeneration)document.getElementById('audioStatus').textContent='Audio diario no disponible o no verificado.'}return}const t=dailyAudioCatalog[date];if(t){try{const blob=await decodeDailyTrack(t);if(generation!==dailyLoadGeneration||playingDay!==date||!dialog.open||playingUrl)return;setDailyTrack(blob,t.file)}catch(e){if(generation===dailyLoadGeneration&&playingDay===date&&dialog.open&&!playingUrl)document.getElementById('audioStatus').textContent='No se pudo preparar el audio. Intentá de nuevo o seleccioná el MP3 de esta lección.'}}else{const file=await loadLocalTrack(date);if(generation!==dailyLoadGeneration||playingDay!==date||!dialog.open)return;if(file)setDailyTrack(file,file.name||('Hebreo_Alef_'+date+'.mp3'));else document.getElementById('audioStatus').textContent='Seleccioná el MP3 de esta lección que descargaste del chat.'}}
async function importDailyAudio(e){const f=e.target.files[0],date=playingDay;if(!f||!date)return;if(!/\.mp3$/i.test(f.name)&&f.type!=='audio/mpeg'){document.getElementById('audioStatus').textContent='Elegí un archivo MP3.';return}if(f.size>50*1024*1024){document.getElementById('audioStatus').textContent='El archivo supera 50 MB.';return}resetImportedWordAudio(date);setDailyTrack(f,f.name);const saved=await storeLocalTrack(date,f);const lesson=db.lessons.find(l=>l.date===date);if(lesson&&!wordAudioCatalog[date])indexImportedWordAudio(lesson,f).catch(()=>{});if(playingDay===date)document.getElementById('audioStatus').textContent=saved?'MP3 asociado a esta lección en este navegador.':'MP3 cargado para esta sesión; este navegador no permitió guardar el audio.'}
async function shareFileSafely(file,title){
 if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title});return true}
 return false
}
async function downloadDailyAudio(){
 if(!playingBlob)return;
 const status=document.getElementById('audioStatus'),file=new File([playingBlob],playingName||'Hebreo_Alef.mp3',{type:'audio/mpeg'});
 try{if(!await shareFileSafely(file,'Guardar audio de Hebreo Alef'))throw Error('Este visor no permite guardar archivos directamente. Abrí la app en Chrome para compartir el MP3.');status.textContent='Elegí Files, Drive o tu reproductor en el menú de Android.'}
 catch(e){if(e.name!=='AbortError')status.textContent=e.message}
}
function closeDailyAudio(){document.getElementById('dailyAudioDialog').close()}
function onDailyAudioClose(){dailyLoadGeneration++;releaseDailyAudio();playingDay=null}
function setDailyMediaSession(){if(!('mediaSession' in navigator))return;const l=db.lessons.find(x=>x.date===playingDay);if(l&&'MediaMetadata' in window){try{navigator.mediaSession.metadata=new MediaMetadata({title:l.title,artist:'Hebreo Alef',album:'Escucha diaria · '+l.date})}catch(e){}}}

function sameLesson(a,b){return a.title.trim()===b.title.trim()&&a.words.length===b.words.length&&a.words.every((w,i)=>normalizeHebrew(w[0])===normalizeHebrew(b.words[i][0])&&w[1].trim()===b.words[i][1].trim())}
let releaseCoordinator=null,publicationKey=null;
const signedLesson=date=>Object.hasOwn(db.releaseManifests||{},date);
async function verifiedMedia(date,word,role){const {readVerifiedCardMedia}=await import('./verified-card-media.js');return readVerifiedCardMedia({db:studyStorage,trustedPublicKey:publicationKey,date,word,role})}

let syncMessage='Falta configurar la clave pública de publicación. Podés estudiar sin conexión.';
let lastCheck=0,pendingSync=null,lastCommit=null,queuedDeck=null;
async function fetchForStudy(url,options){
 const batch=pendingSync;
 const match=url.match(/\/content\/(\d{4}-\d{2}-\d{2})\//);
 if(match){
  if(batch.date!==match[1]){batch.date=match[1];batch.count=0}
  syncMessage='Descargando '+batch.date+' · archivo '+(++batch.count)+' de 81';
  showSync();
 }
 return fetch(url,{...options,signal:AbortSignal.any([options.signal,batch.signal])});
}
const syncStorageKey='alef-verified-check-v1';
function lastSyncLabel(){
 try{
  const time=Number(localStorage.getItem(syncStorageKey));
  if(time>0)return 'Última verificación en este navegador · '+new Date(time).toLocaleString('es-AR',{timeZone:'Asia/Jerusalem',dateStyle:'short',timeStyle:'short'});
 }catch{}
 return 'Todavía no se verificó el catálogo en este navegador.';
}
function showSync(){
 const status=document.getElementById('syncUpdatesStatus');
 if(status)status.textContent=syncMessage;
 const last=document.getElementById('syncTime');
 if(last)last.textContent=lastSyncLabel();
 const button=document.getElementById('syncUpdatesButton');
 if(button)button.disabled=!releaseCoordinator||!!pendingSync;
}
async function syncUpdates(automatic=false){
 if(!releaseCoordinator||pendingSync||studyBusy||view!=='home'||document.querySelector('dialog[open]'))return;
 lastCheck=Date.now();
 pendingSync=new AbortController();
 syncMessage='Verificando lecciones… Podés seguir estudiando.';
 showSync();
 try{
  const result=await releaseCoordinator.synchronize({skipCommit:automatic?lastCommit:null});
  if(result.status==='complete'&&!pendingSync.signal.aborted){
   lastCommit=result.commit;
   try{localStorage.setItem(syncStorageKey,String(Date.now()))}catch{}
  }else{lastCommit=null;lastCheck=0}
  const {readActiveState}=await import('./verified-state.js');
  const latest=JSON.parse(await readActiveState(studyStorage));
  const summary=result.installed.length+' nuevas · '+result.repaired.length+' reparadas · '+result.revised.length+' revisadas.';
  syncMessage=result.status==='complete'?(result.unchanged?'Catálogo al día.':result.available===0?'El catálogo está conectado. Todavía no hay lecciones firmadas.':'Verificación completa. '+summary):
   pendingSync.signal.aborted?'Verificación pausada. Tocá Buscar para continuar.':
   'Verificación interrumpida. '+summary+' Volvé a intentar. '+result.error;
  if(view==='home'&&!studyBusy){db=latest;home()}
  else if(JSON.stringify(latest)!==JSON.stringify(db))syncMessage='Hay cambios guardados. Tocá Buscar antes de continuar.';
 }catch{syncMessage='No se pudo comprobar el catálogo. Volvé a intentar.'}
 finally{
  pendingSync=null;showSync();
  const deck=queuedDeck;queuedDeck=null;
  if(deck&&view==='home')start(deck);
 }
}
function checkDaily(){
 if(document.hidden||view!=='home')return;
 if(!navigator.onLine){
  syncMessage='Sin conexión. Podés estudiar las lecciones guardadas.';showSync();return;
 }
 if(Date.now()-lastCheck>=30*MIN)syncUpdates(true);
}
function playVerified(card,role,lang,request){
 verifiedMedia(card.l.date,card.w[0],role).then(blob=>{
  if(current===card)playCardBlob(blob,lang,request);
 }).catch(()=>{if(request===cardAudioRequest)cardAudioStatus('Audio no verificado. Usá Buscar para repararlo.')});
}
const initial=()=>({version:1,lessons:structuredClone(bundled),cards:{},history:[]});
function mergeBundled(){
 const issued8=["עֲגָלָה","סַל","קֻפָּה","קַבָּלָה","מְחִיר","מִבְצָע","מוּצָר","מַדָּף","שַׂקִּית","תּוֹר","טָרִי","זוֹל","יָקָר","קָפוּא","בָּרִיא","לִקְנוֹת","לְשַׁלֵּם","לִבְחֹר","לְהַשְׁווֹת","לִבְדֹּק"];
 const normalize8=t=>String(t).normalize('NFC').replace(/[֑-ֽֿ-ׇ]/g,'').trim();
 for(const l of bundled){
  const pos=db.lessons.findIndex(x=>x.date===l.date);
  if(pos<0){db.lessons.push(structuredClone(l));continue}
  const prior=db.lessons[pos];
  if(l.date!=='2026-12-22'||prior.words.length!==20||!prior.words.every((w,i)=>normalize8(w[0])===normalize8(issued8[i])))continue;
  const changed=[0,2,3,8,11,12,14,15,16,17,19];
  const ids=new Set(changed.flatMap(i=>['he','es'].map(d=>l.date+'|'+i+'|'+d)));
  const archived={date:l.date,lesson:structuredClone(prior),cards:Object.fromEntries(Object.entries(db.cards).filter(([id])=>ids.has(id))),history:db.history.filter(r=>ids.has(r.id))};
  db.archivedReplacedLessons=Array.isArray(db.archivedReplacedLessons)?db.archivedReplacedLessons:[];
  db.archivedReplacedLessons.push(archived);
  for(const id of ids)delete db.cards[id];
  db.history=db.history.filter(r=>!ids.has(r.id));
  db.lessons[pos]=structuredClone(l);
 }
}
let storageOK=true,db;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalizeHebrew=t=>String(t).normalize('NFC').replace(/[\u0591-\u05bd\u05bf-\u05c7]/g,'').trim();
const key=(l,i,d)=>`${l.date}|${encodeURIComponent(normalizeHebrew(l.words[i][0]))}|${d}`;
const legacyKey=(l,i,d)=>`${l.date}|${i}|${d}`;
const fresh=()=>({state:'new',due:0,s:0,d:0,last:0,step:0,reps:0,lapses:0});
function migrateStableCardIds(){
 const replacements=new Map();
 for(const l of db.lessons)l.words.forEach((w,i)=>['he','es'].forEach(d=>{
  const oldId=legacyKey(l,i,d),newId=key(l,i,d);
  if(db.cards[oldId]&&!db.cards[newId])db.cards[newId]=db.cards[oldId];
  if(oldId!==newId){delete db.cards[oldId];replacements.set(oldId,newId)}
 }));
 for(const row of db.history)if(replacements.has(row.id))row.id=replacements.get(row.id);
}
function allCards(){return db.lessons.flatMap(l=>l.words.flatMap((w,i)=>['he','es'].map(d=>({id:key(l,i,d),l,w,dir:d,mem:db.cards[key(l,i,d)]||fresh()}))))}
// FSRS-6 memory equations, with custom fixed intra-day steps and deterministic intervals.
const W=[.212,1.2931,2.3065,8.2956,6.4133,.8334,3.0194,.001,1.8722,.1666,.796,1.4835,.0614,.2629,1.6483,.6014,1.8729,.5425,.0912,.0658,.1542];
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));const d0=g=>W[4]-Math.exp(W[5]*(g-1))+1;
function memory(c,g,now){if(!c.s)return {s:W[g-1],d:clamp(d0(g),1,10)};let t=Math.max(0,Math.floor((now-c.last)/DAY)),s=c.s,d=c.d;let nd=clamp(W[7]*d0(4)+(1-W[7])*(d-W[6]*(g-3)*(10-d)/9),1,10);let R=(1+(Math.pow(.9,-1/W[20])-1)*t/s)**(-W[20]);let ns;if(t===0){let inc=Math.exp(W[17]*(g-3+W[18]))*s**(-W[19]);ns=s*(g>=2?Math.max(1,inc):inc)}else if(g===1){ns=Math.min(s,W[11]*d**(-W[12])*((s+1)**W[13]-1)*Math.exp(W[14]*(1-R)))}else{ns=s*(1+Math.exp(W[8])*(11-d)*s**(-W[9])*(Math.exp(W[10]*(1-R))-1)*(g===2?W[15]:1)*(g===4?W[16]:1))}return {s:clamp(ns,.001,36500),d:nd}}
function plans(c,now=Date.now()){let p=[1,2,3,4].map(g=>{let m=memory(c,g,now),days=clamp(Math.round(m.s),1,36500),state='review',step=0,delay=days*DAY;let learning=c.state==='new'||c.state==='learning',relearning=c.state==='relearning';if(g===1){state=c.state==='review'||relearning?'relearning':'learning';delay=MIN;step=0}else if(learning&&g===2){state='learning';step=c.step||0;delay=(step===0?6:10)*MIN}else if(learning&&g===3&&(c.step||0)===0){state='learning';step=1;delay=10*MIN}else if(relearning&&g===2){state='relearning';delay=6*MIN}return {...m,state,step,delay,due:now+delay,last:now,reps:c.reps+1,lapses:c.lapses+(g===1&&c.state==='review'?1:0)}});for(let i=1;i<4;i++)if(p[i].state==='review'&&p[i-1].state==='review'){p[i].delay=Math.min(36500*DAY,Math.max(p[i].delay,p[i-1].delay+DAY));p[i].due=now+p[i].delay}return p}
function interval(ms){if(ms<DAY)return `${Math.max(1,Math.round(ms/MIN))} min`;return `${Math.round(ms/DAY)} d`}
function wait(ms){if(ms<MIN)return 'menos de 1 min';if(ms<60*MIN)return `${Math.ceil(ms/MIN)} min`;if(ms<DAY)return `${Math.ceil(ms/(60*MIN))} h`;return `${Math.ceil(ms/DAY)} d`}
function counters(cs){const t=Date.now();return {n:cs.filter(c=>c.mem.state==='new').length,l:cs.filter(c=>['learning','relearning'].includes(c.mem.state)&&c.mem.due<=t).length,r:cs.filter(c=>c.mem.state==='review'&&c.mem.due<=t).length,total:cs.length,seen:cs.filter(c=>c.mem.reps>0).length}}
let view='home',scope=null,current=null,revealed=false,undo=null,session=0,notice='';
function wordVisual(l,w){let norm=w[0].normalize('NFC').replace(/[֑-ֽֿ-ׇ]/g,'').trim();return visualCatalog[l.date]?.[norm]||null}
function visualMarkup(l,w){if(!revealed)return '';let v=wordVisual(l,w);if(!v)return '';return `<figure class="visual-card"><img src="${esc(v.data)}" alt="${esc(w[1])}" decoding="async"><a class="visual-source" href="${esc(v.source)}" target="_blank" rel="noopener noreferrer">Fuente de la imagen</a></figure>`}
function pronunciationMarkup(l,w){let v=wordVisual(l,w);return v?`<p class="pronunciation">Pronunciación: ${esc(v.pron)}</p>`:''}
const app=document.getElementById('app');
function header(title,sub,back=false){return `<header><div><div class="brand">HEBREO ALEF / מִלִּים</div><h1>${esc(title)}</h1><small>${esc(sub)}</small></div>${back?'<button class="outline" onclick="home()">← Barajas</button>':'<button class="outline" onclick="manage()">Copias</button>'}</header>`}
function stats(c){return `<div class="stats"><div class="stat"><strong class="new">${c.n}</strong><small>Nuevas</small></div><div class="stat"><strong class="learn">${c.l}</strong><small>Aprendiendo · listas</small></div><div class="stat"><strong class="due">${c.r}</strong><small>Repasos pendientes</small></div></div>`}
function countText(c){return `<span class="new">${c.n}</span> · <span class="learn">${c.l}</span> · <span class="due">${c.r}</span>`}
function home(){if(studyBusy)return;discardDownload();stopCardAudio();view='home';scope=null;current=null;revealed=false;const cs=allCards(),c=counters(cs);app.innerHTML=header('Mis barajas','Vocabulario diario · repetición espaciada')+(storageOK?'':'<p class="notice">El navegador no garantiza guardado local. Exportá una copia antes de cerrar.</p>')+stats(c)+`<button class="primary wide" onclick="start('all')">Repasar todas las tarjetas pendientes</button><section class="panel"><div class="row"><div><h3>Actualizaciones</h3><small>Lecciones verificadas desde GitHub</small></div><button id="syncUpdatesButton" onclick="syncUpdates()">↻ Buscar</button></div><p id="syncUpdatesStatus" role="status" class="muted" style="font-size:13px;margin-top:8px">Tu progreso permanece solamente en este teléfono.</p><small id="syncTime" style="display:block;margin-top:6px"></small></section><div class="row section"><h2>Lecciones por fecha</h2><small>${db.lessons.length} día(s) · ${cs.length} tarjetas</small></div>`+db.lessons.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(l=>{let a=cs.filter(c=>c.l.date===l.date),k=counters(a);return `<section class="panel"><div class="row"><div><div class="tag">${esc(l.date)}</div><h2>${esc(l.title)}</h2></div><small>${l.words.length} palabras${l.words.some(w=>wordVisual(l,w))?" · "+l.words.filter(w=>wordVisual(l,w)).length+" imágenes":""}</small></div><div class="bar"><span style="width:${100*k.seen/(k.total||1)}%"></span></div><div class="stack">${['he','es'].map(d=>`<button class="deck" onclick="start('${l.date}|${d}')"><div><b>${d==='he'?'Hebreo → Español':'Español → Hebreo'}</b><small>${l.words.length} tarjetas independientes</small></div><span class="counts">${countText(counters(a.filter(c=>c.dir===d)))}</span></button>`).join('')}<button class="deck audio-deck" onclick="openDailyAudio('${l.date}')"><div><b>♫ Escucha pasiva</b><small>${dailyAudioHint(l.date)}</small></div><span>▶</span></button></div></section>`}).join('')+`<section class="panel"><h3>Datos y progreso</h3><p class="muted">${db.history.length} valoraciones registradas. Guardado en este navegador.</p><div class="actions"><button onclick="exportData()">Exportar JSON</button><button onclick="manage()">Copias y recuperación</button><button onclick="historyView()">Historial</button></div></section><p class="muted" style="font-size:12px">Motor basado en FSRS-6, con pasos de aprendizaje propios y retención objetivo del 90 %. El progreso y tus ediciones quedan en este dispositivo.</p>`;showSync()}
function pool(){return allCards().filter(c=>scope==='all'||scope===`${c.l.date}|${c.dir}`)}
function start(s){
 if(pendingSync){queuedDeck=s;pendingSync.abort();syncMessage='Abriendo el mazo…';showSync();return}
 view='study';scope=s;session=0;undo=null;next()}
function next(){let p=pool(),t=Date.now();let ready=p.filter(c=>c.mem.due<=t&&c.mem.state!=='new').sort((a,b)=>a.mem.due-b.mem.due);let freshCards=p.filter(c=>c.mem.state==='new');current=ready[0]||freshCards[0]||null;revealed=false;renderStudy()}
let personalMenuCleanup=null,personalMenuEpoch=0,personalActive=null,personalImageUrl=null,personalCardValidationFailed=false;
async function attachPersonalMenu(card,section){
 const epoch=++personalMenuEpoch;
 try{
 const {mountPersonalCardController}=await import('./personal-card-controller.js');
 const {personalCardKey,readPersonalCard}=await import('./personal-card-store.js');
 const row=await readPersonalCard(personalCardKey(card.l.date,card.w[0]));
 if(epoch!==personalMenuEpoch||current!==card||!section.isConnected)return;
 personalActive={card,row};
 if(row?.word){
 const words=section.querySelectorAll('.word'),he=card.dir==='he';
 if(words[0])words[0].textContent=row.word[he?0:1];
 if(words[1])words[1].textContent=row.word[he?1:0];
 const details=section.querySelector('.details');if(details)details.textContent=row.word[3];
 const example=section.querySelector('.example');if(example?.children.length===2){example.children[0].textContent=row.word[4];example.children[1].textContent=row.word[5]}
 }
 if(revealed){
 const figure=section.querySelector('.visual-card');
 if(row?.media?.image||row?.invalidated?.includes('image')){
  figure?.remove();
  if(row.media?.image){
   const img=document.createElement('img');personalImageUrl=URL.createObjectURL(row.media.image);img.src=personalImageUrl;img.alt=(row.word??card.w)[1];img.style.maxWidth='100%';section.querySelector('.answer')?.append(img);
  }
 }
 if(signedLesson(card.l.date)&&!row?.media?.image&&!row?.invalidated?.includes('image')){
  figure?.remove();
  verifiedMedia(card.l.date,card.w[0],'image').then(blob=>{
   if(epoch!==personalMenuEpoch||!section.isConnected||!revealed)return;
   const img=document.createElement('img');
   personalImageUrl=URL.createObjectURL(blob);img.src=personalImageUrl;
   img.alt=(row?.word??card.w)[1];img.style.maxWidth='100%';
   section.querySelector('.answer')?.append(img);
  }).catch(()=>{if(section.isConnected)section.querySelector('.answer')?.append('Imagen no verificada. Usá Buscar para repararla.')});
 }
 if(row?.word)section.querySelector('.pronunciation')?.remove();
 section.querySelector('.answer')?.removeAttribute('hidden');
 }
 if(revealed&&row?.invalidated?.length){
 const notice=document.createElement('p');notice.textContent='Contenido personal: hay recursos multimedia pendientes de reemplazo.';section.append(notice);
 }
 const cleanup=await mountPersonalCardController({section,date:card.l.date,index:card.l.words.indexOf(card.w),original:card.w,otherWords:db.lessons.flatMap(l=>l.words.filter(w=>w!==card.w)),onSaved:async()=>{if(current===card&&view==='study'){if(!studyStorage)throw Error('Progreso no disponible');const {readActiveState}=await import('./verified-state.js');db=JSON.parse(await readActiveState(studyStorage));undo=null;current=pool().find(c=>c.id===card.id)||null;revealed=false;renderStudy()}}});
 if(epoch!==personalMenuEpoch||!section.isConnected)cleanup();else{personalMenuCleanup=cleanup;personalCardValidationFailed=false;}
 }catch(e){console.error('Editor personal:',e.message);if(epoch===personalMenuEpoch&&section.isConnected){section.querySelector('.answer')?.removeAttribute('hidden');const warning=document.createElement('p');warning.className='notice error';warning.textContent='No se pudieron comprobar tus correcciones personales. Esta carta no puede valorarse hasta recuperar la edición.';section.append(warning);personalCardValidationFailed=true}}
}
function renderStudy(){if(view!=='study')return;personalMenuEpoch++;personalMenuCleanup?.();personalMenuCleanup=null;personalActive=null;personalCardValidationFailed=false;if(personalImageUrl){URL.revokeObjectURL(personalImageUrl);personalImageUrl=null}stopCardAudio();let p=pool(),c=counters(p),title=scope==='all'?'Repaso acumulativo':`${p[0]?.l.date||''} · ${scope.endsWith('|he')?'HE → ES':'ES → HE'}`;app.innerHTML=header(title,`${session} valoraciones en esta sesión`,true)+stats(c);if(!current){let upcoming=p.filter(c=>c.mem.state!=='new'&&c.mem.due>Date.now()).sort((a,b)=>a.mem.due-b.mem.due)[0];app.innerHTML+=`<section class="panel study"><div class="brand">Sesión al día</div><h2 style="font-size:28px;margin:12px 0">¡Buen trabajo!</h2><p class="muted">${upcoming?'Próxima tarjeta en '+wait(upcoming.mem.due-Date.now())+'.':'No hay tarjetas pendientes.'}</p><div class="actions"><button onclick="next()">Comprobar ahora</button><button onclick="home()">Volver a barajas</button></div></section>${undo?'<button class="wide outline" onclick="undoLast()">↶ Deshacer última valoración</button>':''}`;return}personalCardValidationFailed=true;let w=current.w,he=current.dir==='he';app.innerHTML+=`${(revealed||undo)?`<div class="row">${revealed?`<span class="tag">${esc(w[2]||'Vocabulario')} · ${esc(current.l.title)}</span>`:'<span></span>'}${undo?'<button class="outline" onclick="undoLast()">↶ Deshacer</button>':''}</div>`:''}<section class="study"><div class="word ${he?'he':''}" dir="${he?'rtl':'auto'}">${esc(w[he?0:1])}</div>${revealed?`<div class="answer" hidden><div class="word ${he?'':'he'}" dir="${he?'auto':'rtl'}">${esc(w[he?1:0])}</div>${visualMarkup(current.l,w)}${pronunciationMarkup(current.l,w)}${pronunciationActions()}<div class="details" dir="auto">${esc(w[3])}</div>${w[4]?`<div class="example"><div class="he" dir="rtl">${esc(w[4])}</div><div>${esc(w[5])}</div></div>`:''}</div>`:''}</section><div class="bottom">${revealed?`<div class="ratings">${plans(current.mem).map((x,i)=>`<button class="${['again','hard','good','easy'][i]}" onclick="rate(${i+1})"><span>${interval(x.delay)}</span><strong>${['Again','Hard','Good','Easy'][i]}</strong>${['Otra vez','Difícil','Bien','Fácil'][i]}</button>`).join('')}</div><small style="text-align:center">Valorá lo que realmente recordaste.</small>`:'<button class="primary wide" onclick="reveal()">Mostrar respuesta</button>'}</div>`;const section=app.querySelector('section.study');if(section)attachPersonalMenu(current,section)}
function reveal(){if(current&&!revealed){revealed=true;renderStudy()}}
let studyController=null,studyBusy=false,studyStorage=null;
async function commitStudyLocally(candidate){
 if(!studyController)throw Error('Controlador de prueba no disponible');
 const expected=JSON.stringify(db);
 const result=await studyController.mutate(state=>{
 if(JSON.stringify(state)!==expected)throw Error('Estado de estudio cambiado');
 state.cards=candidate.cards;state.history=candidate.history;
 });
 db=result.state;
}
async function rate(g){
 if(studyBusy||personalCardValidationFailed||!current||!revealed||!Number.isInteger(g)||g<1||g>4)return;
 const now=Date.now(),id=current.id,candidate=structuredClone(db);
 const previous={id,old:candidate.cards[id]?structuredClone(candidate.cards[id]):null};
 const p=plans(current.mem,now)[g-1];delete p.delay;
 candidate.cards[id]=p;candidate.history.push({id,at:now,rating:g,due:p.due});
 studyBusy=true;app.inert=true;
 try{await commitStudyLocally(candidate);undo=previous;session++;next()}
 catch(e){alert('Repaso no confirmado: '+e.message)}
 finally{studyBusy=false;app.inert=false}
}
async function undoLast(){
 if(studyBusy||!undo)return;
 const u=undo,candidate=structuredClone(db);
 if(candidate.history.at(-1)?.id!==u.id){alert('No se puede confirmar la última valoración.');return}
 if(u.old)candidate.cards[u.id]=u.old;else delete candidate.cards[u.id];
 candidate.history.pop();
 studyBusy=true;app.inert=true;
 try{await commitStudyLocally(candidate);session=Math.max(0,session-1);undo=null;current=pool().find(c=>c.id===u.id)||null;revealed=!!current;renderStudy()}
 catch(e){alert('No se pudo deshacer: '+e.message)}
 finally{studyBusy=false;app.inert=false}
}
// Recorded pronunciation per word (no dependency on installed text-to-speech voices).
let cardAudioUrl=null,cardAudioRequest=0;
const importedWordAudio=new Map(), importedWordAudioPending=new Map();
function cardAudioRecord(lesson,w){
 const rows=wordAudioCatalog[lesson.date]||[];
 return rows.find(r=>r.he.normalize('NFC')===w[0].normalize('NFC')&&r.es===w[1])||null
}
function cardAudioStatus(msg){const el=document.getElementById('cardPronStatus');if(el)el.textContent=msg||''}
function stopCardAudio(){
 cardAudioRequest++;
 const el=document.getElementById('cardPronAudio');
 if(el&&typeof el.pause==='function'){el.pause();el.removeAttribute('src');el.load()}
 if(cardAudioUrl){URL.revokeObjectURL(cardAudioUrl);cardAudioUrl=null}
 cardAudioStatus('')
}
function playCardBlob(blob,lang,request){
 if(request!==cardAudioRequest||!current||!revealed)return;
 const el=document.getElementById('cardPronAudio');
 if(!el||typeof el.play!=='function'){cardAudioStatus('El navegador no permite reproducir audio. Abrí la app en Chrome.');return}
 try{
  cardAudioUrl=URL.createObjectURL(blob);el.src=cardAudioUrl;
  cardAudioStatus('Reproduciendo '+(lang==='es'?'español':'hebreo')+'…');
  Promise.resolve(el.play()).catch(()=>{if(request===cardAudioRequest)cardAudioStatus('Tocá de nuevo para escuchar la palabra.')});
 }catch(e){cardAudioStatus('No se pudo reproducir el audio. Volvé a intentar.')}
}
function pronunciationActions(){
 return `<div class="card-audio-actions"><button type="button" class="outline" onclick="speak('he')" aria-label="Escuchar palabra en hebreo">🔊 Escuchar hebreo</button><button type="button" class="outline" onclick="speak('es')" aria-label="Escuchar palabra en español">🔊 Escuchar español</button><button type="button" class="outline" onclick="speakPersonalExample()" aria-label="Escuchar ejemplo personal">🔊 Escuchar ejemplo</button></div><p id="cardPronStatus" class="card-audio-status" role="status" aria-live="polite"></p>`
}
function speakPersonalExample(){
 if(!current||!revealed)return;
 stopCardAudio();const req=cardAudioRequest;
 if(personalActive?.card!==current){cardAudioStatus('Esperá la comprobación de la carta');return}
 const row=personalActive.row;
 if(row?.media?.example){playCardBlob(row.media.example,'he',req);return}
 if(!row?.invalidated?.includes('example')&&signedLesson(current.l.date)){playVerified(current,'example','he',req);return}
 cardAudioStatus(row?.invalidated?.includes('example')?'Ejemplo modificado: audio anterior bloqueado.':'Todavía no hay una grabación individual del ejemplo. Usá ⋮ para grabarla.');
}

// Index standard daily MP3s for future lessons imported through the app.
function pronunciationSignature(l){return JSON.stringify(l.words.map(w=>[w[0],w[1]]))}
function findPronunciationGaps(samples,rate,count){
 const expected=[1.3];for(let i=0;i<count;i++)expected.push(2,1,2,1,2,1.4);
 for(const threshold of [.00447,.003,.006,.008,.0025]){
  for(const minSec of [.75,.70,.82]){
   let start=-1;const gaps=[],min=Math.round(rate*minSec);
   for(let i=0;i<=samples.length;i++){
    const quiet=i<samples.length&&Math.abs(samples[i])<=threshold;
    if(quiet){if(start<0)start=i}
    else if(start>=0){if(i-start>=min)gaps.push([start,i]);start=-1}
   }
   if(gaps.length===expected.length&&gaps.every((g,i)=>Math.abs((g[1]-g[0])/rate-expected[i])<.75))return gaps
  }
 }
 return null
}
function wavPronunciationClip(samples,rate,start,end){
 const count=end-start,buffer=new ArrayBuffer(44+2*count),v=new DataView(buffer);
 const str=(off,s)=>{for(let i=0;i<s.length;i++)v.setUint8(off+i,s.charCodeAt(i))};
 str(0,'RIFF');v.setUint32(4,36+2*count,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,2*count,true);
 for(let i=0;i<count;i++)v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,samples[start+i]))*32767),true);
 return new Blob([buffer],{type:'audio/wav'})
}
function makeImportedClips(lesson,samples,rate){
 const gaps=findPronunciationGaps(samples,rate,lesson.words.length);if(!gaps)throw Error('El MP3 no tiene la estructura de repeticiones esperada.');
 const pad=Math.round(rate*.26);
 return lesson.words.map((w,j)=>{
  const clip=(n)=>{const i=6*j+n;return wavPronunciationClip(samples,rate,Math.max(0,gaps[i-1][1]-pad),Math.min(samples.length,gaps[i][0]+pad))};
  return {he:w[0],es:w[1],h:clip(1),s:clip(2)}
 })
}
async function indexImportedWordAudio(lesson,file){
 const signature=pronunciationSignature(lesson),existing=importedWordAudio.get(lesson.date);
 if(existing?.signature===signature)return existing.rows;
 const oldPending=importedWordAudioPending.get(lesson.date);
 if(oldPending?.signature===signature)return oldPending.promise;
 const entry={signature,promise:null};
 entry.promise=(async()=>{
  let ctx;
  try{
   if(typeof OfflineAudioContext==='function')ctx=new OfflineAudioContext(1,1,22050);
   else{const AudioCtor=window.AudioContext||window.webkitAudioContext;if(!AudioCtor)throw Error('El navegador no puede leer el MP3.');ctx=new AudioCtor()}
   const decoded=await ctx.decodeAudioData(await file.arrayBuffer());
   const rows=makeImportedClips(lesson,decoded.getChannelData(0),decoded.sampleRate);
   if(importedWordAudioPending.get(lesson.date)===entry)importedWordAudio.set(lesson.date,{signature,rows});
   return rows;
  }finally{if(ctx&&typeof ctx.close==='function')try{await ctx.close()}catch(e){}}
 })();
 importedWordAudioPending.set(lesson.date,entry);
 try{return await entry.promise}finally{if(importedWordAudioPending.get(lesson.date)===entry)importedWordAudioPending.delete(lesson.date)}
}
function resetImportedWordAudio(date){importedWordAudio.delete(date);importedWordAudioPending.delete(date)}
function cardAudioBlob(b64){return new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:'audio/mpeg'})}
function speak(lang='he'){
 if(!current||!revealed)return;
 lang=lang==='es'?'es':'he';stopCardAudio();const request=cardAudioRequest,lesson=current.l,w=current.w;
 if(personalActive?.card!==current){cardAudioStatus('Esperá la comprobación de la carta');return}
 const role=lang==='es'?'spanish':'hebrew',local=personalActive.row;
 if(local?.media?.[role]){playCardBlob(local.media[role],lang,request);return}
 if(local?.invalidated?.includes(role)){cardAudioStatus('Audio pendiente de reemplazo');return}
 if(signedLesson(lesson.date)){playVerified(current,role,lang,request);return}
 const record=cardAudioRecord(lesson,w),field=lang==='es'?'s':'h';
 if(record){playCardBlob(cardAudioBlob(record[field]),lang,request);return}
 const cached=importedWordAudio.get(lesson.date);
 if(cached?.signature===pronunciationSignature(lesson)){const r=cached.rows.find(x=>x.he===w[0]&&x.es===w[1]);if(r){playCardBlob(r[field],lang,request);return}}
 cardAudioStatus('Preparando la pronunciación…');
 (async()=>{
  try{
   const file=await loadLocalTrack(lesson.date);if(request!==cardAudioRequest)return;
   if(!file){cardAudioStatus('Asociá el MP3 de esta lección desde Escucha pasiva para activar su pronunciación.');return}
   const rows=await indexImportedWordAudio(lesson,file);if(request!==cardAudioRequest)return;
   const r=rows.find(x=>x.he===w[0]&&x.es===w[1]);if(!r)throw Error();
   playCardBlob(r[field],lang,request)
  }catch(e){if(request===cardAudioRequest)cardAudioStatus('No se pudo identificar la palabra. Asociá el MP3 diario correspondiente.')}
 })()
}
const cardPronPlayer=document.getElementById('cardPronAudio');
if(cardPronPlayer&&typeof cardPronPlayer.addEventListener==='function'){
 cardPronPlayer.addEventListener('ended',()=>{cardAudioStatus('')});
 cardPronPlayer.addEventListener('error',()=>{if(cardAudioUrl)cardAudioStatus('No se pudo reproducir el audio. Volvé a intentar.')})
}

let personalDownload=null;
function discardDownload(){
 if(personalDownload)URL.revokeObjectURL(personalDownload);
 personalDownload=null;
}
function manage(){
 if(studyBusy)return;
 pendingSync?.abort();stopCardAudio();discardDownload();view='manage';
 app.innerHTML=header('Copias de seguridad','Todo se procesa en este dispositivo',true)+`
 <section class="panel">
 <h2>Copia personal</h2>
 <p>Incluye las cartas, el progreso, tus cambios, fotos y grabaciones del editor con su historial. Guardala en un lugar privado.</p>
 <p class="muted">Los recursos oficiales se sincronizan por separado. Conservá también los archivos originales de la app y los MP3 diarios que asociaste a mano.</p>
 <button class="primary wide" onclick="preparePersonal(this)">Preparar copia personal</button>
 <a id="personalDownload" hidden>Descargar copia personal</a>
 <p id="backupStatus" role="status"></p>
 <h3>Recuperar en otro perfil</h3>
 <p>Primero sincronizá las mismas lecciones. Para evitar sobrescribir datos, el perfil de destino debe estar sin valoraciones ni ediciones.</p>
 <label for="personalInput">Seleccioná el archivo .alef</label>
 <input id="personalInput" type="file" accept=".alef,application/octet-stream" onchange="recoverPersonal(this)">
 </section>
 <section class="panel"><h2>Progreso en JSON</h2>
 <p>Recupera las valoraciones y el historial. Las ediciones personales y los archivos multimedia quedan fuera del JSON.</p>
 <button onclick="exportData()">Exportar JSON</button>
 <label for="progressInput">Restaurar progreso desde JSON</label>
 <input id="progressInput" type="file" accept="application/json,.json" onchange="restoreData(event)"></section>`;
}
async function preparePersonal(button){
 const status=document.getElementById('backupStatus'),link=document.getElementById('personalDownload');
 discardDownload();link.hidden=true;button.disabled=true;status.textContent='Preparando la copia…';
 try{
  const {exportPersonal}=await import('./personal-backup.js');
  const blob=await exportPersonal(studyStorage);
  if(!link.isConnected)return;
  const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem'}).format(new Date()).replaceAll('/','-');
  link.href=personalDownload=URL.createObjectURL(blob);
  link.download='Hebreo-Alef-'+date+'.alef';
  link.hidden=false;link.style.color='var(--blue)';
  status.textContent='Lista para descargar · '+Math.ceil(blob.size/1024)+' KB';
 }catch(e){status.textContent='No se pudo preparar la copia. '+e.message}
 finally{button.disabled=false}
}
async function recoverPersonal(input){
 const file=input.files[0];if(!file||studyBusy)return;
 const status=document.getElementById('backupStatus');
 status.textContent='Comprobando la copia…';studyBusy=true;app.inert=true;
 try{
  const {restorePersonal}=await import('./personal-backup.js');
  const applied=await restorePersonal(studyStorage,file,validProgress,({ratings,edits,files})=>
   confirm('¿Recuperar '+ratings+' valoraciones, '+edits+' cartas personalizadas y '+files+' archivos?'));
  if(!applied){status.textContent='Recuperación cancelada.';return}
  const {readActiveState}=await import('./verified-state.js');
  db=JSON.parse(await readActiveState(studyStorage));
  status.textContent='Copia recuperada. Volvé a Barajas para estudiar.';
 }catch(e){status.textContent='No se pudo recuperar la copia. '+e.message}
 finally{input.value='';studyBusy=false;app.inert=false}
}
async function exportData(){
 const now=new Date();
 const dateParts=new Intl.DateTimeFormat('es-AR',{timeZone:'Asia/Jerusalem',day:'2-digit',month:'2-digit',year:'numeric'}).formatToParts(now);
 const date=['day','month','year'].map(type=>dateParts.find(part=>part.type===type).value).join('-');
 const name='Copia de seguridad Hebreo Alef '+date+'.json';
 const backup={...db,exportedAt:now.toISOString()};
 const text=JSON.stringify(backup),file=new File([text],name,{type:'application/json'});
 if(typeof window.showSaveFilePicker==='function'){
  let writer;
  try{
   const handle=await window.showSaveFilePicker({
    suggestedName:name,
    types:[{description:'Respaldo JSON',accept:{'application/json':['.json']}}]
   });
   writer=await handle.createWritable();
   await writer.write(file);
   await writer.close();
   alert('JSON de progreso guardado.');
   return;
  }catch(error){
   if(writer)await writer.abort().catch(()=>{});
   if(error.name==='AbortError')return;
  }
 }
 // Acode's embedded viewer routes blob downloads to Android DownloadManager.
 // Offer this route only in standalone Chrome on Android.
 const browserAgent=navigator.userAgent;
 const standaloneChrome=/Android/.test(browserAgent)&&/Chrome\//.test(browserAgent)&&!/; wv\b|Version\/4\.0/.test(browserAgent);
 if(standaloneChrome||!/Android/.test(browserAgent)){
  const url=URL.createObjectURL(file);
  const link=document.createElement('a');
  link.href=url;
  link.download=name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  return;
 }
 showBackupParts(text,name);
}
function showBackupParts(text,name){
 const parts=Array.from(text.matchAll(/[\s\S]{1,6000}/gu),match=>match[0]);
 const dialog=document.createElement('dialog');
 dialog.className='audio-dialog';
 const heading=document.createElement('h2');
 heading.textContent='Copia completa de las cartas';
 const instructions=document.createElement('p');
 instructions.textContent='En Acode, creá '+name+' y pegá cada parte al final del mismo archivo, en orden. Después guardalo.';
 const status=document.createElement('p');
 status.setAttribute('role','status');
 const actions=document.createElement('div');
 actions.className='actions';
 const copyAll=document.createElement('button');
 copyAll.textContent='Copiar todo';
 copyAll.onclick=async()=>{
  try{
   await navigator.clipboard.writeText(text);
   status.textContent='Copia completa enviada al portapapeles. Si al pegar se corta, usá las partes.';
  }catch{
   status.textContent='El visor no pudo copiar el respaldo completo.';
  }
 };
 actions.append(copyAll);
 parts.forEach((part,index)=>{
  const button=document.createElement('button');
  button.textContent='Copiar parte '+(index+1)+' de '+parts.length;
  button.onclick=async()=>{
   try{
    await navigator.clipboard.writeText(part);
    status.textContent='Parte '+(index+1)+' copiada.';
   }catch{
    status.textContent='El visor no pudo copiar esta parte.';
   }
  };
  actions.append(button);
 });
 const close=document.createElement('button');
 close.textContent='Cerrar';
 close.onclick=()=>dialog.close();
 dialog.append(heading,instructions,actions,status,close);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 dialog.showModal();
}
function validProgress(cards,history){if(!cards||typeof cards!=='object'||Array.isArray(cards)||!Array.isArray(history))throw Error('No es una copia válida.');for(let m of Object.values(cards)){if(!m||!['new','learning','relearning','review'].includes(m.state)||['due','s','d','last','step','reps','lapses'].some(k=>!Number.isFinite(m[k])||m[k]<0))throw Error('Progreso inválido.')}for(const h of history){if(!h||typeof h.id!=='string'||!Number.isFinite(h.at)||!Number.isFinite(h.rating)||h.rating<1||h.rating>4||!Number.isFinite(h.due))throw Error('Historial inválido.')}}
async function restoreData(e){
 const file=e.target.files[0];if(!file||studyBusy)return;
 try{
 if(file.size>20*1024*1024)throw Error('Respaldo demasiado grande');
 const x=JSON.parse(await file.text());
 if(![1,2].includes(x.version))throw Error('Versión de respaldo incompatible');
 validProgress(x.cards,x.history);
 const ids=new Set(allCards().map(c=>c.id));
 if(Object.keys(x.cards).some(id=>!ids.has(id))||x.history.some(h=>!ids.has(h.id)))throw Error('El respaldo contiene tarjetas desconocidas');
 if(!confirm('¿Restaurar solamente el progreso y el historial? Las lecciones verificadas no cambiarán.'))return;
 studyBusy=true;app.inert=true;
 const expected=JSON.stringify(db);
 const result=await studyController.mutate(state=>{
 if(JSON.stringify(state)!==expected)throw Error('El estado cambió durante la restauración');
 state.cards=structuredClone(x.cards);state.history=structuredClone(x.history);
 });
 db=result.state;
 }catch(error){alert('Restauración rechazada: '+error.message)}
 finally{studyBusy=false;app.inert=false;home()}
}
function historyView(){pendingSync?.abort();stopCardAudio();view='history';const lookup=new Map(allCards().map(c=>[c.id,c]));app.innerHTML=header('Historial','Últimas 100 valoraciones',true)+`<section class="panel history">${db.history.slice(-100).reverse().map(h=>{let c=lookup.get(h.id);return `<div style="padding:8px 0;border-bottom:1px solid var(--line)">${esc(c?.w[0]||'Tarjeta')} · ${esc(['','Again','Hard','Good','Easy'][h.rating])}<br>${esc(new Date(h.at).toLocaleString('es'))} → ${esc(new Date(h.due).toLocaleString('es'))}</div>`}).join('')||'Todavía no hay valoraciones.'}</section>`}
document.addEventListener('keydown',e=>{if(studyBusy||view!=='study'||e.repeat||document.querySelector('dialog[open]')||e.target.matches('input,textarea,button,select'))return;if(e.code==='Space'&&!revealed){e.preventDefault();reveal()}else if(revealed&&['1','2','3','4'].includes(e.key))rate(Number(e.key))});
setInterval(()=>{if(!studyBusy&&view==='study'&&!current&&pool().some(c=>c.mem.due<=Date.now()))next();},5000);app.textContent='Abriendo tus barajas…';
(async()=>{
 try{

 const {openReleaseStorage}=await import('./release-storage.js');
 const {readActiveState}=await import('./verified-state.js');
 const {createStudySession}=await import('./study-session.js');
 const isolated={open:(_name,version)=>indexedDB.open('hebreo-alef-study-sandbox-v1',version)};
 let storage=await openReleaseStorage(isolated);
 try{db=JSON.parse(await readActiveState(storage))}
 catch(e){
  storage.close();
  if(e.message!=='Active state unavailable')throw e;
  const {openMigratedStudy}=await import('./migration-cutover.js');
  const migrated=await openMigratedStudy({indexedDBImpl:isolated,initialState:JSON.stringify(initial()),
   confirmMigration:()=>confirm('¿Copiar tu progreso a la versión integrada? El original se conserva y las dos versiones avanzan por separado.')});
  storage=migrated.db;db=migrated.state;
 }
 studyStorage=storage;studyController=createStudySession(storage);
 const before=JSON.stringify(db);
 migrateStableCardIds();
 if(before!==JSON.stringify(db)){
  const result=await studyController.mutate(state=>{
   if(JSON.stringify(state)!==before)throw Error('El progreso cambió durante la migración');
   state.cards=db.cards;state.history=db.history;
  });
  db=result.state;
 }
 const {migrateLegacyPersonalCards}=await import('./personal-card-store.js');
 await migrateLegacyPersonalCards();
 home();
 try{
  const {PUBLICATION_KEY}=await import('./publication-config.js');
  if(!PUBLICATION_KEY)return;
  try{
   await crypto.subtle.importKey('spki',Uint8Array.from(atob(PUBLICATION_KEY),c=>c.charCodeAt(0)),{name:'Ed25519'},false,['verify']);
  }catch(e){
   syncMessage=!window.isSecureContext||!globalThis.crypto?.subtle||e.name==='NotSupportedError'
    ?'Este visor no permite verificar firmas Ed25519. Usá Chrome actualizado en localhost.'
    :'La clave pública configurada no es válida. No se descargarán lecciones.';
   showSync();return;
  }
  publicationKey=PUBLICATION_KEY;
  const {createReleaseCoordinator}=await import('./release-coordinator.js');
  releaseCoordinator=createReleaseCoordinator({db:storage,trustedPublicKey:publicationKey,
   fetchImpl:fetchForStudy});
  syncMessage='Buscá nuevas lecciones cuando tengas conexión.';
  showSync();
  document.addEventListener('visibilitychange',checkDaily);
  window.addEventListener('online',()=>{lastCheck=0;checkDaily()});
  window.addEventListener('offline',checkDaily);
  setInterval(checkDaily,5*MIN);
  checkDaily();
 }catch{syncMessage='No se pudo iniciar la sincronización.';showSync()}
 }catch(e){app.textContent='No se pudo abrir la versión integrada. El original se conserva. '+e.message}
})();
