const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {loadHistoricalCatalog}=require('./historical-catalog');
const {normalize}=require('./validate-lesson');
test('real checked-out history contains all bundled dates and no duplicate per date',async()=>{
 const history=await loadHistoricalCatalog(path.resolve(__dirname,'..'));
 assert.ok(history.length>=8);
 assert.ok(history.some(l=>l.words.some(w=>normalize(w[0])==='ראש')));
 for(const l of history)assert.equal(new Set(l.words.map(w=>normalize(w[0]))).size,l.words.length);
 console.log('Historical dates:',history.length,'unique lemmas:',new Set(history.flatMap(l=>l.words.map(w=>normalize(w[0])))).size);
});
test('same-date sources preserve both old and replacement words; malformed release blocks',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'history-'));
 try{
 for(const d of ['js','updates','releases'])await fs.mkdir(path.join(root,d));
 const date='2026-12-15';
 await fs.writeFile(path.join(root,'js/lessons.js'),'const bundled='+JSON.stringify([{date,words:[['רֹאשׁ']]}]));
 await fs.writeFile(path.join(root,'updates/lessons.json'),JSON.stringify({lessons:[{date,words:[['ראש'],['יָד']]}]}));
 const next='2026-12-16';
 await fs.writeFile(path.join(root,'releases',next+'.json'),JSON.stringify({payload:JSON.stringify({lessons:[{date:next,words:[['פֶּה']]}]})}));
 const history=await loadHistoricalCatalog(root);
 assert.deepEqual(history.map(l=>l.words.map(w=>normalize(w[0]))),[['ראש','יד'],['פה']]);
 await fs.writeFile(path.join(root,'releases',next+'.json'),'broken');
 await assert.rejects(loadHistoricalCatalog(root));
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
