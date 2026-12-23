'use strict';
const {createHash}=require('node:crypto');
const {normalize}=require('./validate-lesson');
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function validateReview(pkg){
 const errors=[],review=pkg.semanticReview;
 if(!review||!Array.isArray(review.words)||review.words.length!==20)return {ok:false,errors:['Missing 20 individual reviews']};
 if(!review.producer||!review.reviewer||review.producer===review.reviewer)errors.push('Independent reviewer required');
 const seen=new Set();
 for(const w of pkg.lesson.words){
 const k=normalize(w[0]),matches=review.words.filter(x=>x.word===k);
 if(matches.length!==1){errors.push('Missing or duplicate review: '+k);continue;}
 const r=matches[0];seen.add(k);
 if(r.wordDigest!==digest(w))errors.push('Stale linguistic review: '+k);
 for(const field of ['translation','niqqud','grammar','example','level','image','hebrewAudio','spanishAudio','exampleAudio'])if(r[field]!=='pass')errors.push('Unapproved '+field+': '+k);
 for(const field of ['translation','niqqud','grammar','example','level','image','hebrewAudio','spanishAudio','exampleAudio'])if(typeof r.evidenceByCriterion?.[field]!=='string'||!r.evidenceByCriterion[field].trim())errors.push('Missing evidence '+field+': '+k);
 if(typeof r.evidence!=='string'||!r.evidence.trim())errors.push('Missing review evidence: '+k);
 for(const a of pkg.assets.filter(a=>a.word&&normalize(a.word)===k))if(r.assetHashes?.[a.role]!==a.sha256)errors.push('Stale media review: '+k+' '+a.role);
 }
 const daily=pkg.assets.find(a=>a.role==='daily');
 if(!daily||review.daily?.decision!=='pass'||review.daily?.sha256!==daily.sha256||typeof review.daily?.evidence!=='string'||!review.daily.evidence.trim())errors.push('Missing daily audio review');
 return {ok:errors.length===0,errors};
}
module.exports={validateReview,digest};
