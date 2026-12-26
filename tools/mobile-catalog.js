'use strict';
const {sign,verify,createPublicKey}=require('node:crypto');
const fs=require('node:fs/promises');
const {verifySignedSync}=require('./signed-sync');
const {execFileSync}=require('node:child_process');
const prefix='HebreoAlef/mobile-catalog/v1\n';
async function build(env){
 const key=env.HEBREO_PUBLICATION_PRIVATE_KEY,publicKey=createPublicKey(key).export({type:'spki',format:'pem'});
 if(!/^[a-f0-9]{40}$/.test(env.GITHUB_SHA)||env.GITHUB_REF!=='refs/heads/main'||env.GITHUB_REPOSITORY!=='Dan-net01/Hebreo-app')throw Error('Main only');
 const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const entries=[];
 for(const name of (await fs.readdir('releases')).sort()){
  if(name==='.gitkeep')continue;
  if(!/^\d{4}-\d{2}-\d{2}\.json$/.test(name))throw Error('Invalid filename');
  const path='releases/'+name;
  const p=verifySignedSync(JSON.parse(await fs.readFile(path)),publicKey);
  if(p.lessons[0].date+'.json'!==name||p.assets.length!==81)throw Error('Invalid release');
  const sha=execFileSync('git',['rev-parse','HEAD:'+path],{encoding:'utf8'}).trim();
  entries.push({name,path,sha,type:'file'});
 }
 const url='https://api.github.com/repos/Dan-net01/Hebreo-app/contents/mobile-catalog.json';
 const headers={Authorization:'Bearer '+env.GITHUB_TOKEN,'Content-Type':'application/json'};
 const response=await fetch(url+'?ref=main',{headers,redirect:'error'});
 let sha;
 if(response.ok){
  const f=await response.json();sha=f.sha;
  const old=JSON.parse(Buffer.from(f.content,'base64'));
  if(!verify(null,Buffer.from(prefix+old.payload),publicKey,Buffer.from(old.signature,'base64')))throw Error('Previous catalog not trusted');
  const prior=JSON.parse(old.payload).entries;
  if(!prior.every(a=>entries.some(b=>a.sha===b.sha&&a.name===b.name)))throw Error('Release removal or mutation');
  if(prior.length===entries.length){console.log('Signed mobile catalog current');return;}
 }else if(response.status!==404)throw Error('Cannot read catalog');
 const payload=JSON.stringify({commit,entries});
 const signature=sign(null,Buffer.from(prefix+payload),key).toString('base64');
 const content=Buffer.from(JSON.stringify({payload,signature})).toString('base64');
 const result=await fetch(url,{method:'PUT',headers,redirect:'error',body:JSON.stringify({branch:'main',sha,content,message:'Refresh signed mobile release catalog'})});
 if(!result.ok)throw Error('Catalog update failed '+result.status);
 await require('./fcm').signal(env,entries,result);
 console.log('Catalog published',entries.length);
}
build(process.env);
