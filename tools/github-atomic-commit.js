'use strict';
function createGitHubAtomicCommit({token=process.env.GITHUB_TOKEN,repository,branch='main',fetchImpl=globalThis.fetch}={}){
 if(!token||! /^[\w.-]+\/[\w.-]+$/.test(repository||'')||! /^[\w.-]+$/.test(branch))throw Error('Invalid GitHub configuration');
 const base='https://api.github.com/repos/'+repository;
 async function request(path,method='GET',body){
  const r=await fetchImpl(base+path,{method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'},redirect:'error',signal:AbortSignal.timeout(120000),...(body?{body:JSON.stringify(body)}:{})});
  if(!r.ok)throw Error('GitHub '+method+' failed: '+r.status);
  return r.json();
 }
 const sha=x=>{if(!/^[a-f0-9]{40}$/.test(x||''))throw Error('Invalid Git object ID');return x};
 return async ({expectedHead,files,message})=>{
  sha(expectedHead);
  if(!Array.isArray(files)||!files.length||files.length>82)throw Error('Invalid release files');
  const paths=new Set();
  for(const f of files){
   if(!f.createOnly||!Buffer.isBuffer(f.bytes)||!f.bytes.length||! /^(?:content\/\d{4}-\d{2}-\d{2}\/[a-zA-Z0-9_-]+\.(?:png|jpg|jpeg|webp|mp3)|releases\/\d{4}-\d{2}-\d{2}\.json)$/.test(f.path)||paths.has(f.path))throw Error('Invalid release path');
   paths.add(f.path);
  }
  const ref='/git/ref/heads/'+encodeURIComponent(branch);
  if((await request(ref)).object?.sha!==expectedHead)throw Error('Repository changed; rebuild release');
  const parent=await request('/git/commits/'+expectedHead);
  const treeSha=sha(parent.tree?.sha);
  const existing=await request('/git/trees/'+treeSha+'?recursive=1');
  if(existing.truncated!==false||!Array.isArray(existing.tree))throw Error('Cannot verify complete existing tree');
  for(const item of existing.tree)for(const path of paths)if(item.path===path||item.path.startsWith(path+'/')||(path.startsWith(item.path+'/')&&item.type!=='tree'))throw Error('Existing path conflict: '+path);
  const tree=[];
  for(const f of files){
   const blob=await request('/git/blobs','POST',{content:f.bytes.toString('base64'),encoding:'base64'});
   tree.push({path:f.path,mode:'100644',type:'blob',sha:sha(blob.sha)});
  }
  const nextTree=await request('/git/trees','POST',{base_tree:treeSha,tree});
  const commit=await request('/git/commits','POST',{message,tree:sha(nextTree.sha),parents:[expectedHead]});
  const commitSha=sha(commit.sha);
  if((await request(ref)).object?.sha!==expectedHead)throw Error('Repository changed before publication');
  const updated=await request('/git/refs/heads/'+encodeURIComponent(branch),'PATCH',{sha:commitSha,force:false});
  if(updated.object?.sha!==commitSha)throw Error('Publication unconfirmed');
  return {commitSha};
 };
}
module.exports={createGitHubAtomicCommit};
