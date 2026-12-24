
(function(){
'use strict';
const base64=typeof STUDY_MUSIC_BASE64==='string'?STUDY_MUSIC_BASE64:null;
const audio=document.getElementById('studyMusicAudio'), vocabulary=document.getElementById('dailyAudioEl'), wordAudio=document.getElementById('cardPronAudio');
const playButtons=[...document.querySelectorAll('[data-music-play]')], muteButtons=[...document.querySelectorAll('[data-music-mute]')], sliders=[...document.querySelectorAll('[data-music-range]')], percentages=[...document.querySelectorAll('[data-music-percent]')], statuses=[...document.querySelectorAll('[data-music-status]')];
const key='hebreo-alef-study-music-v1';
let localTrack=null;
let level=18, muted=false, url=null, errorMessage=base64?'':'Piano original no disponible';
try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&Number.isFinite(saved.level))level=Math.min(100,Math.max(0,Math.round(saved.level)));if(saved&&typeof saved.muted==='boolean')muted=saved.muted;}catch(e){}
function savePrefs(){try{localStorage.setItem(key,JSON.stringify({level,muted}))}catch(e){}}
function voicePlaying(){return [vocabulary,wordAudio].some(el=>el&&!el.paused&&!el.ended)}
function effectiveVolume(){return (muted?0:level/100)*(voicePlaying()?0.22:1)}
function update(){
 let target=effectiveVolume();try{audio.volume=target}catch(e){}
 audio.muted=muted||level===0;
 const playing=!audio.paused&&!audio.ended;
 playButtons.forEach(b=>{b.textContent=playing?'Ⅱ':'▶';b.setAttribute('aria-label',playing?'Pausar música de fondo':'Reproducir música de fondo');b.setAttribute('aria-pressed',String(playing));b.title=playing?'Pausar música':'Reproducir música'});
 muteButtons.forEach(b=>{const silent=muted||level===0;b.textContent=silent?'🔇':'🔊';b.setAttribute('aria-label',silent?'Activar sonido de música':'Silenciar música');b.setAttribute('aria-pressed',String(silent));b.title=silent?'Activar sonido':'Silenciar música'});
 sliders.forEach(s=>{s.value=String(level);s.setAttribute('aria-valuetext',level+' por ciento')});
 percentages.forEach(p=>{p.value=level+'%';p.textContent=level+'%'});
 const status=errorMessage||(playing?(muted||level===0?'Silenciada':voicePlaying()?'Sonando · baja durante vocabulario':'Sonando · repetición continua'):'En pausa');
 statuses.forEach(s=>{if(s.textContent!==status)s.textContent=status})
}
function source(){
 if(url)return;
 if(localTrack){url=URL.createObjectURL(localTrack);audio.src=url;audio.loop=true;return;}
 if(!base64)throw Error('Original piano unavailable');
 const bin=atob(base64);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
 url=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));audio.src=url;audio.loop=true;
}
async function toggle(){
 errorMessage='';
 if(!audio.paused){audio.pause();update();return}
 try{source();update();await audio.play();}catch(e){errorMessage=(base64||localTrack)?'Tocá ▶ para volver a intentar':'Piano original no disponible';}
 update()
}
function changeVolume(e){level=Math.min(100,Math.max(0,Math.round(Number(e.currentTarget.value)||0)));muted=false;savePrefs();update()}
function toggleMute(){if(level===0){level=18;muted=false}else muted=!muted;savePrefs();update()}
playButtons.forEach(b=>b.addEventListener('click',toggle));
muteButtons.forEach(b=>b.addEventListener('click',toggleMute));
sliders.forEach(s=>s.addEventListener('input',changeVolume));
['play','playing','pause','ended','emptied'].forEach(e=>{audio.addEventListener(e,update);if(vocabulary)vocabulary.addEventListener(e,update);if(wordAudio&&wordAudio!==vocabulary)wordAudio.addEventListener(e,update)});
audio.addEventListener('error',()=>{errorMessage='No se pudo iniciar el piano; volvé a intentar';update()});
window.addEventListener('pagehide',e=>{if(!e.persisted&&url){URL.revokeObjectURL(url);url=null}});
// Optional original-track recovery, without replacing the bundled piano.
if(!base64){
 const pianoStore=()=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('hebreo-alef-piano-experimental-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('tracks');
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Piano storage blocked'));
 });
 async function persistedTrack(value){
  const db=await pianoStore();
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction('tracks',value?'readwrite':'readonly'),store=tx.objectStore('tracks');
   const req=value?store.put(value,'original'):store.get('original');
   tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error||Error('Piano storage aborted'));
  });}finally{db.close()}
 }
 let selection=0;
 const picker=document.createElement('input');picker.type='file';picker.accept='audio/*';picker.hidden=true;
 const button=document.createElement('button');button.type='button';button.textContent='Recuperar piano original';
 const anchor=playButtons[0];if(anchor){anchor.insertAdjacentElement('afterend',button);button.insertAdjacentElement('afterend',picker);}
 button.addEventListener('click',()=>picker.click());
 picker.addEventListener('change',async()=>{
  const file=picker.files?.[0];if(!file)return;
  selection++;
  button.disabled=true;
  let ctx;
  try{
   const {loadLocalPiano}=await import('./local-piano.js');
   ctx=new AudioContext();
   const validated=await loadLocalPiano({file,audioContext:ctx});
   audio.pause();if(url)URL.revokeObjectURL(url);url=null;
   await persistedTrack({blob:validated.blob,sha256:validated.sha256});
   localTrack=validated.blob;errorMessage='Piano recuperado y guardado';
  }catch(e){errorMessage='No se pudo validar el piano: '+e.message}
  finally{if(ctx)await ctx.close().catch(()=>{});button.disabled=false;picker.value='';update();}
 });
 (async()=>{
  try{
   const saved=await persistedTrack();
   if(!saved||selection)return;
   if(!(saved.blob instanceof Blob))throw Error('Invalid saved piano');
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await saved.blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
   if(hash!==saved.sha256)throw Error('Piano integrity mismatch');
   if(selection)return;
   localTrack=saved.blob;errorMessage='';update();
  }catch(e){if(!selection){errorMessage='Piano guardado no disponible';update()}}
 })();
}
update();
})();
