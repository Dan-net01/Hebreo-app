const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {exportChatBundle}=require('./chat-bundle-export');
const {stageChatBundle}=require('./chat-bundle-import');
const words=[...'אבגדהוזחטיכלמנסעפצקר'].map((l,i)=>['זַז'+l+'ז','fixture '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','fixture','מַשְׁפָּט','fixture']);
const lesson={date:'2099-01-01',title:'Fixture',words};
const uploads=words.flatMap(w=>['image','hebrew','spanish','example'].map(role=>({word:w[0],role,bytes:role==='image'?Buffer.from([137,80,78,71,13,10,26,10]):Buffer.from('ID3'+role+':'+w[0])})));
const criteria=['translation','niqqud','grammar','example','level'];
const reviewWord=async()=>({...Object.fromEntries(criteria.map(k=>[k,'pass'])),evidenceByCriterion:Object.fromEntries(criteria.map(k=>[k,'synthetic fixture']))});
async function fixture(t){
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'hebreo-chat-'));t.after(()=>fs.rm(directory,{recursive:true,force:true}));
 const {files}=exportChatBundle({lesson,historical:[],uploads});
 for(const [name,b] of files)await fs.writeFile(path.join(directory,name),b);
 return {directory,root:path.resolve(__dirname,'..'),reviewWord,assembleDaily:async({segments,pauseSeconds})=>{assert.equal(segments.length,100);assert.equal(pauseSeconds,2);assert.deepEqual(segments.slice(0,5).map(b=>b.toString()),['hebrew','spanish','hebrew','spanish','example'].map(r=>'ID3'+r+':'+words[0][0]));return Buffer.from('ID3daily')}};
}
test('chat bundle roundtrip produces 81 staged assets without generation API',async t=>{
 const result=await stageChatBundle(await fixture(t));
 assert.deepEqual(result.candidate.lesson,lesson);assert.equal(result.candidate.assets.length,81);
});
test('tampered upload is rejected before review',async t=>{
 const input=await fixture(t);await fs.writeFile(path.join(input.directory,'01-image.png'),Buffer.alloc(8));
 await assert.rejects(stageChatBundle({...input,reviewWord:async()=>{throw Error('unexpected review')}}),/checksum mismatch/);
});
test('duplicate uploads and historical words are rejected',()=>{
 assert.throws(()=>exportChatBundle({lesson,historical:[],uploads:[...uploads.slice(0,79),uploads[0]]}),/Duplicate upload/);
 assert.throws(()=>exportChatBundle({lesson,historical:[{date:'2098-01-01',words:[words[0]]}],uploads}),/Duplicate/);
});
