'use strict';
const {isAbsolute}=require('node:path');
const LIMIT=4_000_000; // USD micros, shared across both API credentials.
const monthOf=()=>new Date().toISOString().slice(0,7);
function amount(value,min=0){
 if(!Number.isSafeInteger(value)||value<min||value>LIMIT)throw Error('Invalid or excessive USD reservation');
}
function openLedger(file){
 if(!file||!isAbsolute(file))throw Error('Shared persistent budget ledger required');
 const {DatabaseSync}=require('node:sqlite');
 const db=new DatabaseSync(file);
 db.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS spend(month TEXT PRIMARY KEY, reserved INTEGER NOT NULL CHECK(reserved BETWEEN 0 AND 4000000)) STRICT');
 return db;
}
// Only initialize after reconciling prior spend for BOTH identities. No automatic monthly reset.
function initializeMonth(file,month,priorMicros){
 amount(priorMicros);
 if(month!==monthOf())throw Error('Expected current UTC billing month');
 const db=openLedger(file);
 try{db.prepare('INSERT INTO spend VALUES(?,?)').run(month,priorMicros)}finally{db.close()}
}
function withBudget({file,upperBound,send}={}){
 if(typeof upperBound!=='function'||typeof send!=='function'||!isAbsolute(file||''))throw Error('Verified maximum pricing and shared persistent budget ledger required');
 return async(url,init)=>{
  // Never give pricing logic access to authorization headers.
  const cost=await upperBound(url,init.body);
  amount(cost,1);
  const db=openLedger(file);
  try{
   const result=db.prepare('UPDATE spend SET reserved=reserved+? WHERE month=? AND reserved<=?').run(cost,monthOf(),LIMIT-cost);
   if(result.changes!==1)throw Error('Monthly USD 4 budget exhausted or prior spend unverified');
  }finally{db.close()}
  // Keep the reservation even on network errors. A retry needs its own reservation.
  return send(url,init);
 };
}
module.exports={initializeMonth,withBudget,LIMIT};
