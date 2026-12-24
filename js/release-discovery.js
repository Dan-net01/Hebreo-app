// Discovery is untrusted metadata. Only signed releases can be installed.
export async function discoverReleases({fetchImpl=globalThis.fetch}={}){
 async function json(url,max){
  const response=await fetchImpl(url,{credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
  if(!response.ok||!response.body)throw Error('Release discovery unavailable');
  const reader=response.body.getReader();let total=0;const decoder=new TextDecoder('utf-8',{fatal:true});let text='';
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max)throw Error('Discovery response too large');text+=decoder.decode(value,{stream:true})}text+=decoder.decode();return JSON.parse(text)}
  catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
 }
 const ref=await json('https://api.github.com/repos/Dan-net01/Hebreo-app/git/ref/heads/main',65536);
 const commit=ref?.object?.sha;
 if(ref?.object?.type!=='commit'||typeof commit!=='string'||!/^[a-f0-9]{40}$/.test(commit))throw Error('Invalid repository revision');
 const entries=await json('https://api.github.com/repos/Dan-net01/Hebreo-app/contents/releases?ref='+commit,2000000);
 if(!Array.isArray(entries)||entries.length>=1000)throw Error('Incomplete release directory');
 const dates=new Set();
 for(const entry of entries){
  if(entry?.type!=='file'||typeof entry.name!=='string'||!/^\d{4}-\d{2}-\d{2}\.json$/.test(entry.name)||entry.path!=='releases/'+entry.name)continue;
  const date=entry.name.slice(0,-5);
  if(dates.has(date))throw Error('Duplicate release date');
  dates.add(date);
 }
 return {commit,dates:[...dates].sort()};
}
