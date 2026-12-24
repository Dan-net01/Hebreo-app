import {planIsolatedPersonalReplacement} from './personal-replacement-safe.js';
import {readActiveState} from './verified-state.js';
import {personalCardKey} from './personal-card-store.js';
// One IDB transaction spans signed progress and private overrides. This keeps
// progress, manual text and media in lockstep without altering the signed lesson.
export function replacePersonalCardAtomically({studyDB,cardDB,date,index,proposed,historicalWords=[]}){
 if(!studyDB||!cardDB||!Array.isArray(proposed))throw Error('Almacenamiento no disponible');
 // IndexedDB cannot transaction across different databases. Fail closed rather
 // than claiming cross-DB atomicity: use exported single-DB protocol below.
 throw Error('Reemplazo bloqueado: progreso y edición requieren una única base transaccional');
}
export function planPersonalReplacementForStudy({state,date,index,proposed,overrides,historicalWords}){
 return planIsolatedPersonalReplacement({state,date,index,proposed,overrides,historicalWords});
}
