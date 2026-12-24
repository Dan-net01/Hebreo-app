'use strict';
const {createHash}=require('node:crypto');
const {validateLesson}=require('./validate-lesson');
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function deadline(date){
 // Israel local 10:00, independent of host timezone and DST.
 const target=Date.parse(date+'T10:00:00Z');
 const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 for(const offset of [2,3]){const t=target-offset*3600000;if(fmt.format(t)==='10:00')return t;}
 throw Error('Invalid deadline');
}
function validate(lesson,historical){const v=validateLesson(lesson,historical);if(!v.ok)throw Error(v.errors.join('; '));}
function propose({lesson,historical,now=Date.now()}){
 validate(lesson,historical);const closesAt=deadline(lesson.date);
 if(!Number.isFinite(now)||now>=closesAt)throw Error('Review window closed');
 return {schema:1,status:'draft',lesson:structuredClone(lesson),digest:digest(lesson),version:1,closesAt};
}
function check(state,expected){if(state?.schema!==1||state.digest!==digest(state.lesson)||expected!==state.digest)throw Error('Draft conflict');}
function replace({state,expected,lesson,historical,now=Date.now()}){
 check(state,expected);
 if(state.status!=='draft'||!Number.isFinite(now)||now>=state.closesAt)throw Error('Review window closed');
 if(lesson.date!==state.lesson.date)throw Error('Date change forbidden');
 validate(lesson,historical);
 return {...state,lesson:structuredClone(lesson),digest:digest(lesson),version:state.version+1};
}
function close({state,expected,approved=false,now=Date.now()}){
 check(state,expected);
 if(state.status!=='draft'||!Number.isFinite(now)||(!approved&&now<state.closesAt))throw Error('Selection cannot close');
 return {...structuredClone(state),status:'locked',closedAt:now,selection:approved?'explicit':'timeout'};
}
function markPublished({state,expected,receipt}){
 check(state,expected);
 if(state.status!=='locked'||receipt?.lessonDigest!==state.digest||!/^[a-f0-9]{40}$/.test(receipt?.commitSha||''))throw Error('Verified publication receipt required');
 return {...structuredClone(state),status:'published',commitSha:receipt.commitSha};
}
module.exports={propose,replace,close,markPublished,deadline};
