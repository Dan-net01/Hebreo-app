// Analyze aligned decoded PCM stems, not compressed file bytes.
// Objective screening only; cannot establish pronunciation or perceptual quality.
export function assessMix({voice,music,voiceGain=1,musicGain=.05,minSnrDb=15,maxPeak=.95}={}){
 if(!(voice instanceof Float32Array)||!(music instanceof Float32Array)||!voice.length||voice.length!==music.length)throw Error('Aligned PCM required');
 if(![voiceGain,musicGain,minSnrDb,maxPeak].every(Number.isFinite)||voiceGain<=0||musicGain<0||maxPeak<=0||maxPeak>1)throw Error('Invalid thresholds');
 let peak=0,clipped=0,signal=0,noise=0,active=0;
 for(let i=0;i<voice.length;i++){
 const v=voice[i]*voiceGain,m=music[i]*musicGain;
 if(!Number.isFinite(v)||!Number.isFinite(m))throw Error('Invalid PCM');
 const mixed=Math.abs(v+m);peak=Math.max(peak,mixed);if(mixed>=1)clipped++;
 if(Math.abs(v)>=.01){signal+=v*v;noise+=m*m;active++}
 }
 const snrDb=active?(noise?10*Math.log10(signal/noise):Infinity):null;
 return {status:active&&peak<=maxPeak&&!clipped&&snrDb>=minSnrDb?'pass':'fail',peak,clipped,active,snrDb};
}
