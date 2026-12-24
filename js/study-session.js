import {readActiveState,saveStudyState} from './verified-state.js';
export function createStudySession(db){
 let busy=false;
 return {
 get busy(){return busy;},
 async mutate(change){
 if(busy)throw Error('Study save already in progress');
 if(typeof change!=='function')throw TypeError('Invalid study mutation');
 busy=true;
 try{
 const raw=await readActiveState(db);
 const next=JSON.parse(raw);
 const result=change(next);
 if(result&&typeof result.then==='function')throw Error('Study mutation must be synchronous');
 const serialized=JSON.stringify(next);
 await saveStudyState(db,raw,serialized);
 return {state:JSON.parse(serialized),result};
 }finally{busy=false;}
 }
 };
}
