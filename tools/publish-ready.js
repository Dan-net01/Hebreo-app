'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {sign,createPublicKey}=require('node:crypto');
const {publicationGate}=require('./publication-gate');
const {prepareSignedSync}=require('./signed-sync');
const {digest}=require('./validate-review');
const {loadHistoricalCatalog}=require('./historical-catalog');
const {createGitHubAtomicCommit}=require('./github-atomic-commit');
const {createRemoteReceiptVerifier}=require('./prepublication-receipt');
function eligible(date,now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(now).map(x=>[x.type,x.value]));
 const today=[parts.year,parts.month,parts.day].join('-');
 return date<today||date===today&&Number(parts.hour)>=10;
}
async function publish({pkg,trust,historical,readAsset,publicationPrivateKey,expectedHead,commit,verify,selection}){
 const {lesson,assets,attestation}=pkg;
 if(!eligible(lesson.date)||selection!==digest(lesson))throw Error('Selection not closed or changed');
 const files=[],seen=new Set();let total=0;
 if(assets.length!==81)throw Error('Incomplete package');
 for(const a of assets){
  if(!/^content\/\d{4}-\d{2}-\d{2}\/[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|mp3)$/.test(a.path)||!Number.isSafeInteger(a.bytes)||a.bytes<1||a.bytes>52428800||(total+=a.bytes)>157286400||seen.has(a.sha256))throw Error('Invalid or reused media');
  seen.add(a.sha256);
  files.push({path:a.path,bytes:Buffer.from(await readAsset(a.path,a.bytes)),createOnly:true});
 }
 const gate=await publicationGate(pkg,historical,async p=>files.find(f=>f.path===p).bytes,trust);
 if(!gate.ok)throw Error('Publication blocked at '+gate.stage);
 const pub=createPublicKey(publicationPrivateKey).export({type:'spki',format:'pem'});
 if(pub===trust.trustedReviewer.publicKey)throw Error('Separate signing identities required');
 const payload=JSON.stringify({schema:1,lessons:[lesson],assets,attestation});
 const signature=sign(null,Buffer.from('HebreoAlef/sync/v1\n'+payload),publicationPrivateKey).toString('base64');
 const envelope={payload,signature};
 const state={version:1,lessons:historical.map(l=>({...l,title:l.title||l.date})),cards:{},history:[]};
 if(prepareSignedSync(state,envelope,pub).added!==1)throw Error('Sync rejected');
 files.push({path:'releases/'+lesson.date+'.json',bytes:Buffer.from(JSON.stringify(envelope)),createOnly:true});
 const {commitSha}=await commit({expectedHead,files,message:'Publish approved Alef lesson '+lesson.date});
 const receipt=await verify({lesson,expectedDigest:selection,commitSha});
 if(receipt?.commitSha!==commitSha||receipt?.lessonDigest!==selection)throw Error('Missing receipt');
 return receipt;
}
async function run(env){
 if(env.GITHUB_REPOSITORY!=='Dan-net01/Hebreo-app'||env.GITHUB_REF!=='refs/heads/main')throw Error('Main only');
 const root=path.resolve(__dirname,'..'),ready=path.join(root,'ready');
 const days=await fs.readdir(ready).catch(e=>{if(e.code==='ENOENT')return [];throw e});
 const historical=await loadHistoricalCatalog(root);
 const {publicKey,context}=require('./publication-runtime').signingContext(env);
 const {report,matches,validate}=require('./lesson-requests');
 const pending=await report(root,historical,publicKey);
 let head=env.GITHUB_SHA;
 const remote={publicKey,repository:env.GITHUB_REPOSITORY,token:env.GITHUB_TOKEN};
 const verify=createRemoteReceiptVerifier(remote);
 for(const date of days.sort()){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!eligible(date))continue;
  const dir=path.join(ready,date);
  async function file(name,max){
   const f=path.join(dir,name);
   if(await fs.realpath(f)!==f||(await fs.stat(f)).size>max)throw Error('Invalid input file');
   return fs.readFile(f);
  }
  const {pkg,selection}=JSON.parse(await file('package.json',2000000));
  if(pkg.lesson.date!==date||selection!==digest(pkg.lesson))throw Error('Selection mismatch');
  if(historical.some(l=>l.date===date)){
   const old=JSON.parse(await fs.readFile(path.join(root,'releases',date+'.json')));
   const payload=require('./signed-sync').verifySignedSync(old,publicKey);
   if(digest(payload.lessons[0])!==selection||digest(payload.assets)!==digest(pkg.assets))throw Error('Published date conflict');
   continue;
  }
  const requested=pending.find(r=>r.date===date);
  if(requested)matches(requested,pkg.lesson);
  for(const other of pending)if(other.date!==date)validate(other,[pkg.lesson]);
  const result=await publish({...context,pkg,historical,selection,expectedHead:head,
   readAsset:(p,size)=>file(path.basename(p),size),commit:createGitHubAtomicCommit(remote),verify});
  console.log('Verified publication',date,result.commitSha);
  historical.push(pkg.lesson);head=result.commitSha;
 }
 if(head===env.GITHUB_SHA)console.log('No eligible new reviewed package. Nothing published.');
}
module.exports={publish,eligible};
if(require.main===module)run(process.env);
