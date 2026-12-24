// Music sources must be supplied by the caller from an approved local catalog.
export function createBackgroundMusic({audio,volume=0.2,duckFactor=0.25}={}){
 if(!audio)throw Error('Music audio element required');
 const level=v=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1)throw RangeError('Invalid volume');return v};
 let source=null;
 let base=level(volume),factor=level(duckFactor),closed=false,generation=0;
 const speech=new Set();
 function check(){if(closed)throw Error('Music controller closed')}
 function apply(){audio.volume=base*(speech.size?factor:1)}
 function stop(){generation++;audio.pause();audio.removeAttribute('src');audio.load()}
 audio.loop=true;apply();
 return {
 get volume(){return base},
 setVolume(v){check();base=level(v);apply()},
 setDuckFactor(v){check();factor=level(v);apply()},
 beginSpeech(){check();const token=Symbol();speech.add(token);apply();let released=false;return ()=>{if(released)return;released=true;speech.delete(token);if(!closed)apply()}},
 async play(blob){
  check();if(!(blob instanceof Blob)||!blob.type.startsWith('audio/')||!blob.size)throw Error('Invalid local music');
  this.stop();const ticket=generation,url=URL.createObjectURL(blob);source=url;audio.src=url;
  try{await audio.play();return !closed&&ticket===generation}
  catch(e){if(closed||ticket!==generation)return false;this.stop();throw e}
 },
 pause(){check();generation++;audio.pause()},
 async resume(){check();if(!source)throw Error('No music selected');const ticket=++generation;try{await audio.play();return !closed&&ticket===generation}catch(e){if(closed||ticket!==generation)return false;throw e}},
 stop(){stop();if(source){URL.revokeObjectURL(source);source=null}},
 close(){if(closed)return;this.stop();speech.clear();closed=true}
 };
}
