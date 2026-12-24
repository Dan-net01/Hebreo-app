import {validatePersonalMedia} from './personal-card-store.js';
export async function decodePersonalMedia(role,blob){
 validatePersonalMedia(role,blob);
 if(role==='image'){
  if(typeof createImageBitmap!=='function')throw Error('Decodificador de imagen no disponible');
  const bitmap=await createImageBitmap(blob);
  try{return bitmap.width>0&&bitmap.height>0&&bitmap.width<=4096&&bitmap.height<=4096&&bitmap.width*bitmap.height<=16000000}
  finally{bitmap.close()}
 }
 const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;
 if(!Audio)throw Error('Decodificador de audio no disponible');
 const context=new Audio();
 try{
  const decoded=await context.decodeAudioData(await blob.arrayBuffer());
  if(!Number.isFinite(decoded.duration)||decoded.duration<0.1||decoded.duration>60||decoded.numberOfChannels<1||decoded.numberOfChannels>2)return false;
  let peak=0;
  for(let channel=0;channel<decoded.numberOfChannels;channel++){
   const samples=decoded.getChannelData(channel);
   for(let i=0;i<samples.length;i++){
    if(!Number.isFinite(samples[i]))return false;
    peak=Math.max(peak,Math.abs(samples[i]));
   }
  }
  return peak>=0.001;
 }finally{await context.close()}
}
