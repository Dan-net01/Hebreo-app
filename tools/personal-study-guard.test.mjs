import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../js/app.study-candidate.js',import.meta.url),'utf8');
test('personal example audio is handled without trusting stale recordings',()=>{
 assert.match(source,/function speakPersonalExample\(\)/);
 assert.match(source,/row\?\.media\?\.example/);
 assert.match(source,/audio anterior bloqueado/);
});
test('a failed personal correction read blocks FSRS rating',()=>{
 assert.match(source,/personalCardValidationFailed=true/);
 assert.match(source,/if\(studyBusy\|\|personalCardValidationFailed\|\|!current/);
});
test('replacement is still unavailable in card menu until transactional persistence exists',()=>{
 const menu=readFileSync(new URL('../js/personal-card-controller.js',import.meta.url),'utf8');
 assert.doesNotMatch(menu,/replace:\s*(async\s*)?\(?/);
});
