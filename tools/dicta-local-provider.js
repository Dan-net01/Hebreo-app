'use strict';
const {spawn}=require('node:child_process');
const path=require('node:path');
function createDictaLocalProvider({python,modelDir,runner,timeoutMs=120000}){
  if(![python,modelDir,runner].every(x=>typeof x==='string'&&path.isAbsolute(x))||!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>300000)throw Error('Invalid local inference configuration');
  return async function predict(sentence){
    if(typeof sentence!=='string'||!sentence.trim()||sentence.length>256)throw Error('Invalid sentence');
    return new Promise((resolve,reject)=>{
      const child=spawn(python,[runner,modelDir],{cwd:path.dirname(runner),shell:false,env:{PATH:'/usr/bin:/bin',HOME:'/tmp',HF_HUB_OFFLINE:'1',TRANSFORMERS_OFFLINE:'1',PYTHONDONTWRITEBYTECODE:'1'},stdio:['pipe','pipe','pipe']});
      let out='',err='',done=false;
      const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);error?reject(error):resolve(value)};
      const abort=error=>{child.kill('SIGKILL');finish(error)};
      const timer=setTimeout(()=>abort(Error('Dicta inference timeout')),timeoutMs);
      child.on('error',finish);
      child.stdin.on('error',abort);
      child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
      child.stdout.on('data',s=>{out+=s;if(out.length>65536)abort(Error('Dicta output limit exceeded'))});
      child.stderr.on('data',s=>{err+=s;if(err.length>65536)abort(Error('Dicta diagnostic limit exceeded'))});
      child.on('close',code=>{
        if(code!==0)return finish(Error('Dicta inference failed: '+code));
        try{const result=JSON.parse(out);if(!result||Object.keys(result).length!==1||typeof result.sentence!=='string')throw Error('Invalid inference response');finish(null,result.sentence)}catch(e){finish(e)}
      });
      child.stdin.end(JSON.stringify({sentence}));
    });
  };
}
module.exports={createDictaLocalProvider};
