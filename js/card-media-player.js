import {createCardMediaSession} from './card-media-session.js';
export function createCardMediaPlayer({db,trustedPublicKey,audio,image,music,session=createCardMediaSession({db,trustedPublicKey})}={}){
 if(!audio||!image)throw Error('Media elements required');
 let generation=0,request=0,closed=false;
 let releaseSpeech=null;
 function endSpeech(){releaseSpeech?.();releaseSpeech=null}
 function stopAudio(){endSpeech();audio.pause();audio.removeAttribute('src');audio.load()}
 const onEnded=()=>{if(audio.ended)endSpeech()};
 const onError=()=>{if(audio.error)endSpeech()};
 audio.addEventListener?.('ended',onEnded);audio.addEventListener?.('error',onError);
 function clear(){generation++;request++;stopAudio();image.removeAttribute('src');session.clear()}
 return {
 select(card){if(closed)throw Error('Player closed');clear();session.select(card)},
 async revealImage(){
  if(closed)throw Error('Player closed');
  const ticket=generation,url=await session.load('image');
  if(ticket!==generation||closed)return false;
  image.src=url;return true;
 },
 async play(role){
  if(closed||!['hebrew','spanish','example','daily'].includes(role))throw Error('Invalid playback request');
  const ticket=generation,id=++request;stopAudio();
  const url=await session.load(role);
  if(ticket!==generation||id!==request||closed)return false;
  audio.src=url;
  releaseSpeech=music?.beginSpeech()??null;
  try{await audio.play()}catch(e){if(ticket!==generation||id!==request||closed)return false;stopAudio();throw e}
  return ticket===generation&&id===request&&!closed;
 },
 clear,
 close(){clear();session.close();audio.removeEventListener?.('ended',onEnded);audio.removeEventListener?.('error',onError);closed=true}
 };
}
