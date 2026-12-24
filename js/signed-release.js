export async function verifyReleaseManifest({envelope,trustedPublicKey,cryptoImpl=globalThis.crypto}){
 if(!cryptoImpl?.subtle)throw Error('Secure verification unavailable');
 if(typeof envelope?.payload!=='string'||envelope.payload.length>5000000||! /^[A-Za-z0-9+/]{86}==$/.test(envelope.signature||''))throw Error('Invalid release envelope');
 const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const signature=decode(envelope.signature);
 if(btoa(String.fromCharCode(...signature))!==envelope.signature)throw Error('Noncanonical signature');
 const key=await cryptoImpl.subtle.importKey('spki',decode(trustedPublicKey),{name:'Ed25519'},false,['verify']);
 if(!await cryptoImpl.subtle.verify('Ed25519',key,signature,new TextEncoder().encode('HebreoAlef/sync/v1\n'+envelope.payload)))throw Error('Untrusted release');
 const payload=JSON.parse(envelope.payload);
 if(payload.schema!==1||payload.lessons?.length!==1||payload.assets?.length!==81)throw Error('Invalid release structure');
 const lesson=payload.lessons[0];
 if(!/^\d{4}-\d{2}-\d{2}$/.test(lesson.date)||lesson.words?.length!==20)throw Error('Invalid lesson');
 const paths=new Set();
 let total=0;
 for(const a of payload.assets){
  if(typeof a.path!=='string'||!a.path.startsWith('content/'+lesson.date+'/')||! /^content\/\d{4}-\d{2}-\d{2}\/[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|mp3)$/.test(a.path)||paths.has(a.path)||! /^[a-f0-9]{64}$/.test(a.sha256)||!Number.isSafeInteger(a.bytes)||a.bytes<=0||a.bytes>50*1024*1024)throw Error('Invalid asset metadata');
  paths.add(a.path);total+=a.bytes;
  if(total>150*1024*1024)throw Error('Release exceeds staging budget');
 }
 return payload;
}
export async function stageSignedRelease({envelope,trustedPublicKey,fetchAsset,cryptoImpl=globalThis.crypto}){
 if(typeof fetchAsset!=='function')throw Error('Secure transport unavailable');
 const payload=await verifyReleaseManifest({envelope,trustedPublicKey,cryptoImpl});
 const media=new Array(payload.assets.length);
 // Limit Android memory and outstanding network reads. Settle every worker before retry.
 let cursor=0,failure=null;
 async function worker(){
  while(!failure&&cursor<payload.assets.length){
   const i=cursor++,a=payload.assets[i];
   try{
    const bytes=await fetchAsset(a.path,a.bytes);
    if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==a.bytes)throw Error('Asset length mismatch');
    const digest=Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    if(digest!==a.sha256)throw Error('Asset integrity mismatch');
    media[i]={path:a.path,bytes};
   }catch(error){failure??=error||Error('Asset download failed')}
  }
 }
 await Promise.all([worker(),worker(),worker()]);
 if(failure)throw failure;
 return {payload,media};
}
