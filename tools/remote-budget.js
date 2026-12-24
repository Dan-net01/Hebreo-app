'use strict';
const {randomBytes,hkdfSync,createCipheriv,createDecipheriv,createPrivateKey}=require('node:crypto');
const {generateKeyPairSync,createPublicKey,privateDecrypt}=require('node:crypto');
const {LIMIT}=require('./monthly-budget');
const ROUNDING_BUFFER=10000; // One cent for dashboard rounding, never billed.
const month=()=>new Date().toISOString().slice(0,7);
function ledger(env=process.env,request=fetch){
 if(env.GITHUB_REPOSITORY!=='Dan-net01/Hebreo-app'||env.GITHUB_REF!=='refs/heads/main'||!env.GITHUB_TOKEN)throw Error('Trusted main required');
 const key=hkdfSync('sha256',createPrivateKey(env.HEBREO_PUBLICATION_PRIVATE_KEY).export({format:'der',type:'pkcs8'}),'HebreoAlef','budget-v1',32);
 const url='https://api.github.com/repos/Dan-net01/Hebreo-app/contents/ledger/v2.enc';
 async function api(method,body){
  const r=await request(url+(body?'':'?ref=alef-ledger'),{method,headers:{Authorization:'Bearer '+env.GITHUB_TOKEN,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(20000),body:JSON.stringify(body)});
  if(!r.ok)throw Error('Ledger '+method+' HTTP '+r.status);
  return r.json();
 }
 async function read(){
  const {sha,content}=await api('GET');
  if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Invalid revision');
  const b=Buffer.from(Buffer.from(content,'base64').toString().trim(),'base64'),d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));
  d.setAuthTag(b.subarray(12,28));
  const data=JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]));
  if(data.version!==1||data.limit!==LIMIT)throw Error('Unknown ledger');
  return {sha,data};
 }
 async function save(data,sha){
  const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);
  const bytes=Buffer.concat([c.update(JSON.stringify(data)),c.final()]);
  const content=Buffer.concat([iv,c.getAuthTag(),bytes]).toString('base64');
  const result=await api('PUT',{sha,branch:'alef-ledger',message:'Persist encrypted monthly API ledger',content:Buffer.from(content).toString('base64')});
  if(!result.content?.sha||(await read()).sha!==result.content.sha)throw Error('Unconfirmed ledger write');
 }
 function openingKey(row){
  if(!row.inbox)throw Error('Missing reconciliation key');
  return createPrivateKey(row.inbox);
 }
 function decode(row,m,sealed){
  const bytes=privateDecrypt({key:openingKey(row),oaepHash:'sha256',oaepLabel:Buffer.from('alef-opening/'+m)},Buffer.from(sealed,'base64'));
  const input=JSON.parse(bytes);
  if(input.month!==m||!Number.isSafeInteger(input.micros)||input.micros<0||input.micros>LIMIT)throw Error('Incorrect billing record');
  return input.micros;
 }
 async function open(bootstrap=false,sealed=null){

  const {sha,data}=bootstrap?{data:{version:1,limit:LIMIT,months:{}}}:await read();
  const m=month(),row=data.months[m]??={opening:null,reserved:0};
  const value=env.HEBREO_BUDGET_OPENING||'';
  if(value.startsWith(m+'=')){
   const amt=value.slice(8);
   if(!/^[0-4](\.\d{1,6})?$/.test(amt))throw Error('Invalid reconciliation');
   const micros=Math.round(Number(amt)*1e6);
   if(row.opening!==null&&row.opening!==micros)throw Error('Opening already reconciled');
   row.opening=micros;
  }
  if(row.opening!==null&&row.opening>LIMIT)throw Error('Above monthly limit');
  if(!row.inbox&&row.opening===null){
   row.inbox=generateKeyPairSync('rsa',{modulusLength:3072}).privateKey.export({format:'pem',type:'pkcs8'});
  }
  if(sealed){
   const amount=decode(row,m,sealed);
   if(row.opening!==null&&row.opening!==amount)throw Error('Conflicting opening');
   row.opening=amount;
  }
  await save(data,sha);
 }
 async function check(sealed=null){
  const m=month(),row=(await read()).data.months[m];
  if(!row)throw Error('Missing current month');
  if(sealed&&row.opening!==decode(row,m,sealed))throw Error('Reconciliation failed');
  if(row.opening===null)return createPublicKey(openingKey(row)).export({format:'der',type:'spki'}).toString('base64');
  if(!Number.isSafeInteger(row.opening)||row.opening<0||!Number.isSafeInteger(row.reserved)||row.reserved<0||row.opening+row.reserved>LIMIT)throw Error('Invalid ledger');
  return null;
 }
 function guard(upperBound,send){
  if(typeof upperBound!=='function'||typeof send!=='function')throw Error('Verified pricing required');
  return async(url,init)=>{
   const cost=await upperBound(url,init.body);
   const {sha,data}=await read(),m=month(),row=data.months[m];
   if(!Number.isSafeInteger(cost)||cost<1||!Number.isSafeInteger(row?.opening)||row.opening<0||!Number.isSafeInteger(row.reserved)||row.reserved<0||row.opening+row.reserved+cost>LIMIT-ROUNDING_BUFFER)throw Error('Unverified or exhausted monthly budget');
   row.reserved+=cost;
   await save(data,sha);
   if(month()!==m)throw Error('Month changed');
   return send(url,init);
  };
 }
 return {read,open,guard,check};
}
module.exports={ledger};
if(require.main===module)(async()=>{
 const db=ledger();
 const file=require('node:path').join(__dirname,'budget-openings',month()+'.enc');
 const fs=require('node:fs');
 const sealed=fs.existsSync(file)?fs.readFileSync(file,'utf8').trim():null;
 if(process.argv[2]!=='check')await db.open(false,sealed);
 const key=await db.check(sealed);
 if(key)console.log('Public reconciliation key '+key);
 else console.log('Reconciled shared opening verified from encrypted storage');
})();
