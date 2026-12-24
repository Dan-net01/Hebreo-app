'use strict';
const {payloadDigest}=require('./review-attestation');
const {normalize}=require('./validate-lesson');
function createRevisionMetadata({previousEnvelope,previousLesson,nextLesson,revision}={}){
 if(!previousEnvelope||!previousLesson||!nextLesson||previousLesson.date!==nextLesson.date||!Number.isSafeInteger(revision)||revision<2||previousLesson.words?.length!==20||nextLesson.words?.length!==20)throw Error('Invalid revision inputs');
 const previous=JSON.parse(previousEnvelope.payload);
 if(payloadDigest(previous.lessons?.[0])!==payloadDigest(previousLesson))throw Error('Previous lesson mismatch');
 if((previous.revision?.number??1)!==revision-1)throw Error('Nonconsecutive revision');
 const changed=previousLesson.words.map((w,i)=>payloadDigest(w)!==payloadDigest(nextLesson.words[i])?i:-1).filter(i=>i>=0);
 if(changed.length!==1)throw Error('Exactly one changed word required');
 const index=changed[0],old=previousLesson.words[index],next=nextLesson.words[index];
 if(old[2]!==next[2]||normalize(old[0])===normalize(next[0]))throw Error('Invalid replacement revision');
 if(previousLesson.title!==nextLesson.title)throw Error('Unexpected title change');
 return {number:revision,parent:payloadDigest(previousEnvelope),previousLessonDigest:payloadDigest(previousLesson),nextLessonDigest:payloadDigest(nextLesson),operation:'replace-word',index,removed:normalize(old[0]),added:normalize(next[0])};
}
module.exports={createRevisionMetadata};
