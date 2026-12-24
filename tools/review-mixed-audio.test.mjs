import test from 'node:test';
import assert from 'node:assert/strict';
import {createMixedAudioReview} from './review-mixed-audio.js';
const input={voice:Buffer.from('voice'),music:Buffer.from('music'),expectedText:'שָׁלוֹם'};
const criteria=['intelligibility','pronunciation','musicBalance','distortion','comfort'];
const good=()=>Object.fromEntries(criteria.map(k=>[k,{status:'pass',evidence:'fixture evidence'}]));
const render=async()=>({voice:new Float32Array([.5,-.5]),music:new Float32Array([.2,-.2]),mixedAudio:Buffer.from('rendered fixture')});
test('review receives rendered bytes and requires all criteria',async()=>{
 const run=createMixedAudioReview({decodeAndRender:render,review:async({audio,expectedText})=>{assert.equal(audio.toString(),'rendered fixture');assert.equal(expectedText,input.expectedText);return good()}});
 assert.equal((await run(input)).status,'pass');
});
test('missing evidence blocks approval',async()=>{
 const run=createMixedAudioReview({decodeAndRender:render,review:async()=>({...good(),comfort:{status:'pass',evidence:''}})});
 assert.equal((await run(input)).status,'uncertain');
});
test('objective failure skips perceptual provider',async()=>{
 const run=createMixedAudioReview({decodeAndRender:async()=>({...await render(),voice:new Float32Array([0,0])}),review:async()=>{throw Error('must not call')}});
 assert.equal((await run(input)).status,'fail');
});
test('missing rendered audio rejects',async()=>{
 const run=createMixedAudioReview({decodeAndRender:async()=>({...await render(),mixedAudio:null}),review:async()=>good()});
 await assert.rejects(run(input),/Rendered audio required/);
});
