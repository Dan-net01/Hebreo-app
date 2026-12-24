'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {normalize,glosses}=require('./validate-lesson');
const {verifySignedSync}=require('./signed-sync');
const {digest}=require('./validate-review');
function matches(request,lesson){
 if(request.date!==lesson.date||request.title!==lesson.title||lesson.words.length!==20||
 request.words.some(([he,es,category],i)=>{
  const w=lesson.words[i];
  return he.normalize('NFC')!==w[0].normalize('NFC')||es!==w[1]||category!==w[2];
 }))throw Error('Requested vocabulary mismatch '+request.date);
}
function validate(request,previous){
 const {date,title,words}=request;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(date).toISOString().slice(0,10)!==date||
 typeof title!=='string'||!title.trim()||!Array.isArray(words)||words.length!==20)throw Error('Invalid daily request');
 const known=new Set(previous.flatMap(l=>l.words.map(w=>normalize(w[0]))));
 const meanings=new Set(previous.flatMap(l=>l.words.flatMap(w=>glosses(w[1]))));
 for(const [i,w] of words.entries()){
  if(!Array.isArray(w)||w.length!==3||w.some(a=>typeof a!=='string'||!a.trim())||
    w[2]!== (i<10?'Sustantivo':i<15?'Adjetivo':'Verbo')||!/[א-ת]/.test(w[0])||!/[\u05b0-\u05bb\u05c7]/.test(w[0]))throw Error('Invalid request row '+(i+1));
  const he=normalize(w[0]),es=glosses(w[1]);
  if(known.has(he)||!es.length||es.some(g=>meanings.has(g)))throw Error('Duplicate request row '+date+' '+(i+1));
  known.add(he);es.forEach(g=>meanings.add(g));
 }
}
async function requests(root,history,publicKey){
 const dir=path.join(root,'requests'),pending=[],known=[...history];
 const files=await fs.readdir(dir).catch(e=>{if(e.code==='ENOENT')return [];throw e});
 for(const name of files.sort()){
  if(!/^\d{4}-\d{2}-\d{2}\.json$/.test(name))throw Error('Invalid request path');
  const file=path.join(dir,name);
  if(await fs.realpath(file)!==file||(await fs.stat(file)).size>65536)throw Error('Invalid request file');
  const req=JSON.parse(await fs.readFile(file));
  if(req.date+'.json'!==name)throw Error('Date mismatch');
  if(history.some(l=>l.date===req.date)){
   const published=verifySignedSync(JSON.parse(await fs.readFile(path.join(root,'releases',name))),publicKey);
   matches(req,published.lessons[0]);continue;
  }
  validate(req,known);known.push(req);pending.push(req);
 }
 return pending;
}
async function report(root,history,publicKey){
 const pending=await requests(root,history,publicKey);
 for(const req of pending){
  const file=path.join(root,'ready',req.date,'package.json');
  const raw=await fs.readFile(file).catch(e=>{if(e.code==='ENOENT')return null;throw e});
  if(!raw){console.log(req.date,'pending complete independently reviewed package');continue;}
  const {selection,pkg}=JSON.parse(raw);
  matches(req,pkg.lesson);
  if(selection!==digest(pkg.lesson))throw Error('Changed selection');
  console.log(req.date,'package present, pending verification');
 }
 return pending;
}
module.exports={matches,validate,requests,report};
