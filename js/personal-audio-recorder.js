// Recording is local; callers explicitly preview and save the returned Blob.
export async function startPersonalRecording({maxSeconds=30,mediaDevices=globalThis.navigator?.mediaDevices,Recorder=globalThis.MediaRecorder}={}){
 if(!Number.isInteger(maxSeconds)||maxSeconds<1||maxSeconds>60)throw Error('Duración inválida');
 if(!mediaDevices?.getUserMedia||!Recorder)throw Error('Micrófono no disponible en este entorno');
 const stream=await mediaDevices.getUserMedia({audio:true,video:false});
 let recorder,timer,settled=false,cancelled=false,bytes=0;
 const chunks=[];
 const cleanup=()=>{clearTimeout(timer);for(const track of stream.getTracks())track.stop()};
 try{
  const type=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>Recorder.isTypeSupported(t));
  recorder=new Recorder(stream,type?{mimeType:type}:undefined);
  let resolve,reject;
  const result=new Promise((a,b)=>{resolve=a;reject=b});
  // Prevent unhandled rejection while the UI is still recording.
  result.catch(()=>{});
  const finish=(error,blob)=>{if(settled)return;settled=true;cleanup();error?reject(error):resolve(blob)};
  const stop=()=>{if(recorder.state!=='inactive')recorder.stop();return result};
  recorder.ondataavailable=e=>{
   if(settled||!e.data.size)return;
   bytes+=e.data.size;
   if(bytes>10*1024*1024){finish(Error('Grabación demasiado grande'));if(recorder.state!=='inactive')recorder.stop();return}
   chunks.push(e.data);
  };
  recorder.onerror=()=>finish(Error('Error de grabación'));
  recorder.onstop=()=>{
   if(cancelled)return finish(Error('Grabación cancelada'));
   const blob=new Blob(chunks,{type:recorder.mimeType||chunks[0]?.type||''});
   if(!blob.size||!/^audio\//.test(blob.type))return finish(Error('Grabación vacía o incompatible'));
   finish(null,blob);
  };
  recorder.start(250);
  timer=setTimeout(stop,maxSeconds*1000);
  return {result,stop,cancel(){cancelled=true;if(recorder.state!=='inactive')recorder.stop();finish(Error('Grabación cancelada'))}};
 }catch(e){cleanup();throw e}
}
