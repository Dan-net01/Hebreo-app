const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {createDailyMediaGenerator}=require('./daily-media-generator');
const words=[...'אבגדהוזחטיכלמנסעפצקר'].map((l,i)=>['זַז'+l+'ז','fixture '+i,i<10?'Sustantivo':i<15?'Adjetivo':'Verbo','fixture','מַשְׁפָּט','fixture']);
const lesson={date:'2099-01-01',title:'Fixture',words};
const png=Buffer.from([137,80,78,71,13,10,26,10]);
test('exact 81 assets, 80 provider calls, ordered reuse and immutable bytes',async()=>{
 let images=0,speeches=0;
 const generate=createDailyMediaGenerator({generateCandidate:async()=>({lesson,historical:[]}),image:async()=>{images++;return png},speech:async({language,text})=>{speeches++;return Buffer.from('ID3'+language+':'+text)},assembleDaily:async({segments,pauseSeconds})=>{
 assert.equal(pauseSeconds,2);assert.equal(segments.length,100);
 for(let i=0;i<20;i++){
 const w=words[i];assert.deepEqual(segments.slice(i*5,i*5+5).map(b=>b.toString()),['ID3he:'+w[0],'ID3es:'+w[1],'ID3he:'+w[0],'ID3es:'+w[1],'ID3he:'+w[4]]);
 }
 return Buffer.from('ID3daily');
 }});
 const {candidate,readAsset}=await generate({});
 assert.equal(images,20);assert.equal(speeches,60);assert.equal(candidate.assets.length,81);
 assert.equal(new Set(candidate.assets.map(a=>a.path)).size,81);
 for(const a of candidate.assets){const b=await readAsset(a.path);assert.equal(b.length,a.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),a.sha256);b.fill(0);assert.notDeepEqual(await readAsset(a.path),b)}
 await assert.rejects(readAsset('unknown'));
});
test('blocked candidate cannot trigger media providers',async()=>{
 const never=async()=>{throw Error('unexpected media call')};
 const generate=createDailyMediaGenerator({generateCandidate:async()=>{throw Error('linguistic block')},image:never,speech:never,assembleDaily:never});
 await assert.rejects(generate({}),/linguistic block/);
});
test('wrong image format stops before speech or assembly',async()=>{
 const never=async()=>{throw Error('unexpected media call')};
 const generate=createDailyMediaGenerator({generateCandidate:async()=>({lesson,historical:[]}),image:async()=>Buffer.from('bad'),speech:never,assembleDaily:never});
 await assert.rejects(generate({}),/Invalid generated media format/);
});
