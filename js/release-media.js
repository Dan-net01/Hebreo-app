// Reads installed media only; never downloads or substitutes missing content.
export function createReleaseMedia(db){
 const urls=new Set();let closed=false;
 const types={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',mp3:'audio/mpeg'};
 return {
 async open(path){
  if(closed)throw Error('Media reader closed');
  if(typeof path!=='string'||!/^content\/\d{4}-\d{2}-\d{2}\/[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|mp3)$/.test(path))throw Error('Invalid media path');
  const bytes=await new Promise((resolve,reject)=>{
   const tx=db.transaction('media','readonly'),req=tx.objectStore('media').get(path);
   tx.oncomplete=()=>resolve(req.result);
   tx.onabort=()=>reject(tx.error||Error('Media read aborted'));
  });
  if(closed)throw Error('Media reader closed');
  if(!(bytes instanceof ArrayBuffer)&&!ArrayBuffer.isView(bytes))throw Error('Installed media unavailable');
  if(!bytes.byteLength||bytes.byteLength>50*1024*1024)throw Error('Invalid stored media size');
  if(urls.size>=16)throw Error('Too many open media resources');
  const url=URL.createObjectURL(new Blob([bytes],{type:types[path.split('.').pop()]}));
  urls.add(url);return url;
 },
 release(url){if(urls.delete(url))URL.revokeObjectURL(url)},
 close(){closed=true;for(const url of urls)URL.revokeObjectURL(url);urls.clear()}
 };
}
