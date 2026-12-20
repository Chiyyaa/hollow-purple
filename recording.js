const MP4 = 'video/mp4';
function createRecorder(stream,width,height){
 const audio=stream.getAudioTracks().length>0;
 const types=['avc1.42E028','avc1.42001f','avc1'].map(codec=>MP4+';codecs='+codec+(audio?',mp4a.40.2':''));
 types.push(MP4,'video/webm;codecs=vp8'+(audio?',opus':''),'video/webm');
 const videoBitsPerSecond=Math.round(Math.min(10000000,Math.max(3500000,width*height*7)));
 for(const mimeType of types){
  if(!MediaRecorder.isTypeSupported(mimeType))continue;
  try{return new MediaRecorder(stream,{mimeType,videoBitsPerSecond,...(audio?{audioBitsPerSecond:160000}:{})});}catch{}
 }
 throw new Error('無法錄影');
}
function stopTracks(stream){stream?.getTracks().forEach(track=>track.stop());}
async function isMP4(blob){
 const head=new Uint8Array(await blob.slice(0,12).arrayBuffer());
 return head.length===12&&String.fromCharCode(...head.slice(4,8))==='ftyp';
}
async function prepareMP4(blob){
 if(await isMP4(blob))return blob.slice(0,blob.size,MP4);
 $('exportProgress').textContent='正在此裝置轉成 MP4，首次需要連網載入轉檔工具。';
 const worker=new Worker('mp4-worker.js?v=6.0');
 try{
  const bytes=await new Promise((resolve,reject)=>{
   worker.onerror=reject;
   worker.onmessage=({data})=>data.error?reject(new Error(data.error)):resolve(data);
   worker.postMessage(blob);
  });
  const output=new Blob([bytes],{type:MP4});
  if(!await isMP4(output))throw new Error('無效的 MP4');
  return output;
 }finally{worker.terminate();}
}
function saveBlob(blob){
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download='hollow-purple-'+Date.now()+'.mp4';
 document.body.appendChild(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function record(){
 const button=$('record');
 if(recorder?.state==='recording'){button.disabled=true;recorder.stop();return;}
 if(recorder||button.disabled||mixJob)return;
 if(!window.MediaRecorder||!canvas.captureStream){toast('此瀏覽器不支援錄影。');return;}
 button.disabled=true;
 const id=requestId;
 let capture;
 try{
  const withVoice=voice.enabled&&$('recordVoice').checked;
  if(withVoice)await voice.unlock();
  if(id!==requestId){button.disabled=false;return;}
  capture=canvas.captureStream(30);
  if(withVoice)for(const track of voice.out.stream.getAudioTracks())capture.addTrack(track.clone());
  const local=createRecorder(capture,canvas.width,canvas.height),data=[];
  let failed=false;
  local.ondataavailable=e=>{if(e.data.size)data.push(e.data);};
  local.onerror=()=>{failed=true;};
  local.onstop=()=>{
   stopTracks(capture);recorder=null;resize();
   button.disabled=false;button.classList.remove('recording');button.textContent='錄影';
   if(failed||!data.length){toast('錄影失敗，請重新錄製。');return;}
   pendingVideo=new Blob(data,{type:local.mimeType});
   $('exportProgress').textContent='錄影完成，請選擇是否加入背景音樂。';
   $('exportDialog').showModal();
  };
  local.start(1000);recorder=local;button.disabled=false;button.textContent='停止錄影';button.classList.add('recording');
 }catch{stopTracks(capture);button.disabled=false;toast('無法啟動錄影，請確認瀏覽器支援影音錄製。');}
}
async function downloadVideo(withMusic){
 if(!pendingVideo||mixJob)return;
 const controls=['downloadMusic','downloadSilent','exportMusic','exportMusicFile'];
 const job={cancelled:false};
 mixJob=job;
 for(const id of controls)$(id).disabled=true;
 try{
  const result=withMusic?await mixMusic(pendingVideo,job):pendingVideo;
  if(job.cancelled||!result)return;
  const mp4=await prepareMP4(result);
  if(job.cancelled)return;
  saveBlob(mp4);pendingVideo=null;$('exportDialog').close();toast('已送出 MP4 下載。');
 }catch{
  $('exportProgress').textContent='MP4 匯出失敗，原錄影仍保留。請確認網路連線後重試，或改用無配樂版本。';
 }finally{
  mixJob=null;
  for(const id of controls)$(id).disabled=false;
 }
}
async function mixMusic(original,job){
 const custom=$('exportMusic').value==='custom';
 if(custom&&!audioURL)throw new Error('請先選擇配樂');
 music.pause();music.src=custom?audioURL:'yuki.m4a?v=6.0';music.load();
 const clip=document.createElement('video'),mixCanvas=document.createElement('canvas');
 const url=URL.createObjectURL(original);
 clip.playsInline=true;
 let exportStream,encoder,clipSource,raf;
 try{
  if(!audioContext){
   audioContext=new AudioContext();
   audioSource=audioContext.createMediaElementSource(music);
   audioDest=audioContext.createMediaStreamDestination();
   audioSource.connect(audioDest);
  }
  await audioContext.resume();
  await new Promise((resolve,reject)=>{clip.onloadeddata=resolve;clip.onerror=reject;clip.src=url;clip.load();});
  if(job.cancelled)return;
  clipSource=audioContext.createMediaElementSource(clip);clipSource.connect(audioDest);
  mixCanvas.width=clip.videoWidth;mixCanvas.height=clip.videoHeight;
  const g=mixCanvas.getContext('2d',{alpha:false});
  exportStream=mixCanvas.captureStream(30);
  for(const track of audioDest.stream.getAudioTracks())exportStream.addTrack(track.clone());
  encoder=createRecorder(exportStream,clip.videoWidth,clip.videoHeight);
  const data=[];
  const draw=()=>{
   g.drawImage(clip,0,0);
   const percent=Number.isFinite(clip.duration)&&clip.duration>0?Math.min(99,Math.round(clip.currentTime/clip.duration*100))+'%':'…';
   $('exportProgress').textContent='正在合成 MP4 配樂 '+percent;
   if(clip.requestVideoFrameCallback)clip.requestVideoFrameCallback(draw);
   else raf=requestAnimationFrame(draw);
  };
  music.currentTime=0;music.volume=Number($('volume').value);
  return await new Promise((resolve,reject)=>{
   job.abort=()=>{job.cancelled=true;reject(new Error('已中止'));};
   encoder.ondataavailable=e=>{if(e.data.size)data.push(e.data);};
   encoder.onstop=()=>resolve(new Blob(data,{type:encoder.mimeType}));
   encoder.onerror=clip.onerror=music.onerror=reject;
   clip.onended=()=>{if(encoder.state==='recording')encoder.stop();};
   encoder.start(1000);draw();
   Promise.all([music.play(),clip.play()]).catch(reject);
  });
 }finally{
  job.abort=null;cancelAnimationFrame(raf);clip.pause();music.pause();music.onerror=musicError;
  clipSource?.disconnect();
  if(encoder?.state==='recording')encoder.stop();
  stopTracks(exportStream);URL.revokeObjectURL(url);
 }
}
$('record').onclick=record;
$('downloadSilent').onclick=()=>downloadVideo(false);
$('downloadMusic').onclick=()=>downloadVideo(true);
$('exportDialog').addEventListener('cancel',e=>{if(mixJob)e.preventDefault();});
