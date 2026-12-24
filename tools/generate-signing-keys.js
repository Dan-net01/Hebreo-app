'use strict';
const {generateKeyPairSync,sign,verify}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const dir=process.argv[2];
if(!dir||!path.isAbsolute(dir))throw Error('Provide a new absolute private directory outside the repository');
fs.mkdirSync(dir,{mode:0o700});
for(const role of ['reviewer','publication']){
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 const message=Buffer.from('Hebreo Alef signing self-test');
 if(!verify(null,message,publicKey,sign(null,message,privateKey)))throw Error('Signing self-test failed');
 fs.writeFileSync(path.join(dir,role+'-private.pem'),privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600});
 fs.writeFileSync(path.join(dir,role+'-public.pem'),publicKey.export({type:'spki',format:'pem'}),{flag:'wx',mode:0o644});
}
console.log('Two independent signing pairs created; private keys were not printed.');
