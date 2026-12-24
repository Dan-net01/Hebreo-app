// Explicitly supplied original recording; never fetch a replacement.
export async function loadLocalPiano({file,audioContext,minSeconds=180,maxSeconds=240}={}){
 if(!(file instanceof Blob)||!file.size||file.size>30*1024*1024)throw Error('Invalid piano file');
 if(!audioContext||typeof audioContext.decodeAudioData!=='function')throw Error('Audio decoder required');
 const bytes=await file.arrayBuffer();
 const decoded=await audioContext.decodeAudioData(bytes.slice(0));
 if(!Number.isFinite(decoded.duration)||decoded.duration<minSeconds||decoded.duration>maxSeconds)throw Error('Piano duration outside 3–4 minute target');
 if(!decoded.numberOfChannels||!decoded.length)throw Error('Empty piano recording');
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return {blob:file,seconds:decoded.duration,sha256:Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')};
}
