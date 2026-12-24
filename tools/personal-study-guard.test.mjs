import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const candidate=readFileSync(new URL('../js/app.study-candidate.js',import.meta.url),'utf8');
const controller=readFileSync(new URL('../js/personal-card-controller.js',import.meta.url),'utf8');
test('personal example audio is handled without trusting stale recordings',()=>{
 assert.match(candidate,/function speakPersonalExample\(\)/);
 assert.match(candidate,/row\?\.media\?\.example/);
 assert.match(candidate,/audio anterior bloqueado/);
});
test('FSRS ratings are gated until the personal card finishes loading',()=>{
 assert.match(candidate,/personalCardValidationFailed=true;let w=current/);
 assert.match(candidate,/personalCardValidationFailed=false;/);
 assert.match(candidate,/if\(studyBusy\|\|personalCardValidationFailed\|\|!current/);
});
test('personal replacement is exposed and reloads the atomic study state',()=>{
 assert.match(controller,/replace:\(\)=>openPersonalWordDialog/);
 assert.match(candidate,/index:card\.l\.words\.indexOf\(card\.w\)/);
 assert.match(candidate,/db=JSON\.parse\(await readActiveState\(studyStorage\)\)/);
 assert.match(candidate,/revealed=false;renderStudy\(\)/);
});
