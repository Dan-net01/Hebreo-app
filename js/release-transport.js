// Public content only. No credentials or personal progress are transmitted.
export function createReleaseTransport({commit,fetchImpl=globalThis.fetch}={}){
 if(typeof commit!=='string'||!/^[a-f0-9]{40}$/.test(commit))throw Error('Immutable commit required');
 const base='https://raw.githubusercontent.com/Dan-net01/Hebreo-app/'+commit+'/';
 async function read(path,max){
  const response=await fetchImpl(base+path,{credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(60000)});
  if(!response.ok||!response.body)throw Error('Release download failed');
  const reader=response.body.getReader(),chunks=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max)throw Error('Release size limit exceeded');chunks.push(value)}}
  catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
  const out=new Uint8Array(total);let offset=0;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength}return out.buffer;
 }
 return {
  async fetchEnvelope(date){
   if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid release date');
   return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await read('releases/'+date+'.json',6000000)));
  },
  async fetchAsset(path){
   if(typeof path!=='string'||!/^content\/\d{4}-\d{2}-\d{2}\/[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|mp3)$/.test(path))throw Error('Invalid asset path');
   return read(path,50*1024*1024);
  }
 };
}
