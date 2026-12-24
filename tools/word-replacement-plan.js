'use strict';
const {normalize,validateLesson}=require('./validate-lesson');
const {payloadDigest}=require('./review-attestation');
function planWordReplacement({lesson,historical,target,replacement,expectedDigest}={}){
 if(!lesson||!Array.isArray(lesson.words)||!Array.isArray(historical)||typeof target!=='string'||!Array.isArray(replacement)||replacement.length!==6||replacement.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid replacement request');
 if(payloadDigest(lesson)!==expectedDigest)throw Error('Lesson changed; refresh before editing');
 const matches=lesson.words.map((w,i)=>normalize(w[0])===normalize(target)?i:-1).filter(i=>i>=0);
 if(matches.length!==1)throw Error('Target must identify exactly one word');
 const index=matches[0],old=lesson.words[index],key=normalize(replacement[0]);
 if(replacement[2]!==old[2])throw Error('Replacement must preserve category');
 if(lesson.words.some(w=>normalize(w[0])===key)||historical.some(l=>l.words.some(w=>normalize(w[0])===key)))throw Error('Replacement already exists in historical catalog');
 const next=structuredClone(lesson);next.words[index]=[...replacement];
 const check=validateLesson(next,historical.filter(l=>l.date!==lesson.date));
 if(!check.ok)throw Error('Invalid revised lesson: '+check.errors.join('; '));
 return {operation:'replace-word',date:lesson.date,expectedDigest,nextDigest:payloadDigest(next),index,removed:[...old],replacement:[...replacement],lesson:next,regenerate:['image','hebrewAudio','spanishAudio','exampleAudio','dailyAudio'],preserveOtherProgress:true,warnings:check.warnings};
}
module.exports={planWordReplacement};
