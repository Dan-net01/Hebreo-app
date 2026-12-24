import {assessMix} from './mix-quality.js';
// Decoder must return aligned mono PCM and the actual rendered mix.
// Independent reviewer must inspect the original rendered recording.
export function createMixedAudioReview({decodeAndRender,review}={}){
 if(typeof decodeAndRender!=='function'||typeof review!=='function')throw Error('Both providers required');
 return async function({voice,music,expectedText,language='he',musicGain=.05}){
 if(!Buffer.isBuffer(voice)||!voice.length||!Buffer.isBuffer(music)||!music.length||typeof expectedText!=='string'||!expectedText.trim()||!['he','es'].includes(language))throw Error('Invalid review inputs');
 const rendered=await decodeAndRender({voice:Buffer.from(voice),music:Buffer.from(music),musicGain});
 if(!Buffer.isBuffer(rendered?.mixedAudio)||!rendered.mixedAudio.length)throw Error('Rendered audio required');
 const objective=assessMix({voice:rendered.voice,music:rendered.music,musicGain});
 if(objective.status!=='pass')return {status:'fail',objective};
 const perceptual=await review({audio:Buffer.from(rendered.mixedAudio),expectedText,language});
 const criteria=['intelligibility','pronunciation','musicBalance','distortion','comfort'];
 const pass=criteria.every(k=>perceptual?.[k]?.status==='pass'&&typeof perceptual[k].evidence==='string'&&perceptual[k].evidence.trim());
 return {status:pass?'pass':'uncertain',objective,perceptual};
 };
}
