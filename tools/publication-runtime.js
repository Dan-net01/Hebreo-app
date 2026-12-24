'use strict';
const {createPrivateKey,createPublicKey}=require('node:crypto');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const config=require('./publication-models.json');
const root=path.resolve(__dirname,'..');
function signingContext(env=process.env){
 const source=readFileSync(path.join(root,'js/publication-config.js'),'utf8');
 const pins=Object.fromEntries([...source.matchAll(/^export const (REVIEWER_KEY|PUBLICATION_KEY)="([A-Za-z0-9+/=]+)";$/gm)].map(m=>[m[1],m[2]]));
 function match(role){
  const privatePem=env['HEBREO_'+role+'_PRIVATE_KEY'];
  if(!privatePem)throw Error('Missing signing identity: '+role);
  const key=createPrivateKey(privatePem);
  const pub=createPublicKey(key);
  if(key.asymmetricKeyType!=='ed25519'||pub.export({type:'spki',format:'der'}).toString('base64')!==pins[role+'_KEY'])throw Error('Signing identity mismatch: '+role);
  return {privatePem,publicPem:pub.export({type:'spki',format:'pem'})};
 }
 const review=match('REVIEWER'),publication=match('PUBLICATION');
 if(review.publicPem===publication.publicPem)throw Error('Distinct signing keys required');
 const producer='producer',reviewer='reviewer';
 return {publicKey:publication.publicPem,context:{producer,reviewer,
  reviewerPrivateKey:review.privatePem,publicationPrivateKey:publication.privatePem,
  trust:{producer,trustedReviewer:{id:reviewer,publicKey:review.publicPem}}}};
}
function models(){
 const values={...config.PRODUCER,...config.REVIEWER};
 return Object.fromEntries(['primary','secondary','image','speech','vision','transcription','acoustic'].map(name=>{
  const id=values['HEBREO_'+name.toUpperCase()+'_MODEL'];
  if(!id)throw Error('Missing model: '+name);
  return [name,id];
 }));
}
function createPublicationRuntime({env=process.env,allowPaid=false,requestLimit=0,upperBound,alignment,splitDaily,localTranscribe}={}){
 if(env.GITHUB_REPOSITORY!=='Dan-net01/Hebreo-app'||env.GITHUB_REF!=='refs/heads/main'||!env.GITHUB_TOKEN||!/^[a-f0-9]{40}$/.test(env.GITHUB_SHA||''))throw Error('Expected main checkout and GitHub token');
 const {publicKey,context}=signingContext(env);
 const {readRuntimeConfig}=require('./runtime-preflight');
 const readiness=readRuntimeConfig({...env,...config.PRODUCER,...config.REVIEWER});
 if(!readiness.ready)throw Error([...readiness.missing,...readiness.issues].join(', '));
 const {withBudget}=require('./monthly-budget');
 const fetchImpl=env.GITHUB_ACTIONS==='true'?require('./remote-budget').ledger(env).guard(upperBound,globalThis.fetch):withBudget({file:env.HEBREO_SHARED_BUDGET_DB,upperBound,send:globalThis.fetch});
 const {configureLiveBackend}=require('./live-backend');
 const {loadHistoricalCatalog}=require('./historical-catalog');
 const loadHistory=()=>loadHistoricalCatalog(root);
 const expectedHead=env.GITHUB_SHA;
 return configureLiveBackend({allowPaid,requestLimit,fetchImpl,alignment,splitDaily,localTranscribe,models:models(),
  producerKey:env.HEBREO_PRODUCER_OPENAI_KEY,reviewerKey:env.HEBREO_REVIEWER_OPENAI_KEY,
  directory:env.HEBREO_DRAFT_DIRECTORY,loadHistory,
  github:{repository:env.GITHUB_REPOSITORY,token:env.GITHUB_TOKEN,publicKey},
  loadPublicationContext:async()=>({...context,expectedHead,db:{version:1,lessons:await loadHistory(),cards:{},history:[]}})});
}
module.exports={signingContext,models,createPublicationRuntime};
