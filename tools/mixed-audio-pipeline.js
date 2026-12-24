import {createFFmpegMix} from './ffmpeg-mix.js';
import {createMixedAudioReview} from './review-mixed-audio.js';
export function createMixedAudioPipeline({review,ffmpeg='ffmpeg'}={}){
 if(typeof review!=='function')throw Error('Independent perceptual reviewer required');
 return createMixedAudioReview({decodeAndRender:createFFmpegMix({ffmpeg}),review});
}
