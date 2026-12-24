'use strict';
const {propose,replace,close,markPublished}=require('./prepublication-state');
function createPrepublicationController({store,loadHistory,reviewSelection,publish,verifyReceipt,clock=Date.now}){
 for(const f of [loadHistory,reviewSelection,publish,verifyReceipt,clock])if(typeof f!=='function')throw Error('Missing controller dependency');
 if(!store?.read||!store?.transact)throw Error('Persistent store required');
 async function validate(lesson){
  const result=await reviewSelection(structuredClone(lesson));
  if(result?.decision!=='pass'||result?.wordCount!==20)throw Error('Selection review failed');
 }
 return {
  async propose(lesson){
   const date=lesson.date;
   return store.transact(date,null,async()=>{await validate(lesson);return propose({lesson,historical:await loadHistory(),now:clock()})});
  },
  async replace(date,expected,lesson){
   const current=await store.read(date);
   return store.transact(date,current,async state=>{const next=replace({state,expected,lesson,historical:await loadHistory(),now:clock()});await validate(next.lesson);if(clock()>=next.closesAt)throw Error('Review window closed during validation');return next});
  },
  async close(date,expected,approved=false){
   const current=await store.read(date);
   return store.transact(date,current,state=>close({state,expected,approved,now:clock()}));
  },
  async publish(date){
   const current=await store.read(date);
   if(current?.status==='published')return current;
   if(current?.status!=='locked')throw Error('Selection not locked');
   return store.transact(date,current,async state=>{
    const receipt=await publish({lesson:structuredClone(state.lesson),expectedDigest:state.digest,idempotencyKey:date+':'+state.digest});
    if(await verifyReceipt({receipt,lesson:structuredClone(state.lesson),expectedDigest:state.digest})!==true)throw Error('Publication not independently verified');
    return markPublished({state,expected:state.digest,receipt});
   });
  }
 };
}
module.exports={createPrepublicationController};
