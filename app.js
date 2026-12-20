const $=id=>document.getElementById(id),canvas=$('fx'),ctx=canvas.getContext('2d',{alpha:false}),video=$('camera'),music=$('music');
const machine=new Technique(),vfx=new TechniqueVFX(),voice=new TechniqueVoice(),handFilter=new HandSmoother();
let handSide="Right",sideCandidate="",sideFrames=0,detectCost=0,orbRadius=0,drawPoints=null,frameAt=0,pendingVideo=null,mixJob=null;
let W=innerWidth,H=innerHeight,dpr=1,stream=null,tracker=null,active=false,demo=false,front=false,busy=false,lastVideo=-1,lastDetect=0,seen=0,points=null,phase='idle',t0=0,quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
let audioURL=null,musicOn=false,audioContext=null,audioDest=null,audioSource=null,recorder=null,chunks=[],capture=null;
music.volume=.65;
let requestId=0,toastTimer=0;
const colors={blue:[38,117,255],red:[255,35,68],purple:[174,63,255]};
const labels={fusing:['蒼赫融合','牽引・交織・壓縮'],charging:['茈・臨界蓄力','保持收攏，張掌放出'],idle:['待機','伸出食指，喚醒蒼'],blue:['術式順転「蒼」','保持食指，再伸出中指召喚赫'],red:['術式反転「赫」','同時伸出食指，喚醒蒼'],dual:['蒼 ＋ 赫','兩指靠攏或收攏手指，開始融合'],purple:['虚式「茈」','收攏手指蓄力，再張掌放出'],shot:['虚式、解放','咒力放出・餘波消散後重新起式']};
function toast(text){$('toast').textContent=text;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',6500);}
function resize(){W=$('stage').clientWidth;H=$('stage').clientHeight;dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);}
addEventListener('resize',resize);resize();
function setPhase(value){if(phase===value)return;phase=value;if(value==='blue')voice.cue('blue');if(value==='red')voice.cue('red');if(value==='dual'){voice.cue('blue');voice.cue('red');}if(value==='purple')voice.cue('purple');if(value==='idle')voice.played.clear();$('technique').textContent=labels[value][0];$('hint').textContent=labels[value][1];document.querySelectorAll('[data-step]').forEach(el=>el.classList.toggle('active',el.dataset.step===value));if(value==='purple'&&!quiet)navigator.vibrate?.(35);}
function setStatus(text,ready=false){$('status').textContent=text;$('statusDot').classList.toggle('on',ready);}
async function loadTracker(){
 if(tracker)return;
 setStatus('載入手勢模型…');
 const {HandLandmarker,FilesetResolver}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
 const files=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
 const baseOptions={modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'};
 const options={baseOptions,runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.55};
 try{tracker=await HandLandmarker.createFromOptions(files,{...options,baseOptions:{...baseOptions,delegate:'GPU'}});}
 catch{tracker=await HandLandmarker.createFromOptions(files,{...options,baseOptions:{...baseOptions,delegate:'CPU'}});}
}
function showLive(){ $('intro').hidden=true;$('liveInfo').hidden=false;['flip','record','restart','stop'].forEach(x=>$(x).hidden=false);$('mode').textContent=demo?'TECHNIQUE PREVIEW':'LIVE · ON DEVICE';}
async function openCamera(){
 if(!isSecureContext){toast('鏡頭需要 HTTPS 網址或 localhost，請使用網站連結開啟。');return;}
 if(!navigator.mediaDevices?.getUserMedia){toast('此瀏覽器不支援鏡頭，請使用手機 Chrome 或 Safari。');return;}
 if(busy)return;voice.unlock().catch(()=>{});voice.round();busy=true;const id=++requestId;$('start').disabled=true;$('start').textContent='鏡頭與模型準備中…';
 try{
  stopStream();demo=false;
  const cameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:front?'user':'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}});
  if(id!==requestId){cameraStream.getTracks().forEach(t=>t.stop());return;}
  stream=cameraStream;video.srcObject=stream;await video.play();await loadTracker();
  if(id!==requestId){stopStream();return;}
  active=true;points=null;drawPoints=null;handFilter.reset();orbRadius=0;sideFrames=0;seen=0;lastVideo=-1;machine.reset();setPhase('idle');showLive();setStatus('尋找手掌…');
 }catch(e){stopStream();active=false;setStatus('鏡頭尚未啟動');toast(e.name==='NotAllowedError'?'鏡頭權限尚未開啟。請在網址列允許相機，再試一次。':e.name==='NotFoundError'?'找不到鏡頭，可以先體驗特效。':e.name==='NotReadableError'?'鏡頭正被其他程式使用，關閉後再試。':'啟動失敗：請確認網路可載入手勢模型，再按開啟鏡頭。');$('intro').hidden=false;$('liveInfo').hidden=true;}
 finally{busy=false;$('start').disabled=false;$('start').innerHTML='開啟鏡頭 <span>啟動術式</span>';}
}
function stopStream(){stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;}
function reset(){requestId++;voice.stop();if(recorder?.state==='recording')recorder.stop();stopStream();active=false;demo=false;points=null;machine.reset();vfx.clear();drawPoints=null;handFilter.reset();orbRadius=0;sideFrames=0;setPhase('idle');$('mode').textContent='INTERACTIVE CAMERA';$('intro').hidden=false;$('liveInfo').hidden=true;['flip','record','restart','stop'].forEach(x=>$(x).hidden=true);setStatus('等待啟動');music.pause();}
function startDemo(){reset();voice.unlock().then(()=>{if(demo)voice.cue('blue');}).catch(()=>{});voice.round();demo=true;t0=performance.now();showLive();$('flip').hidden=true;setStatus('手勢效果示範',true);}
function mapped(p){const scale=Math.max(W/video.videoWidth,H/video.videoHeight),vw=video.videoWidth*scale,vh=video.videoHeight*scale;return {x:(front?1-p.x:p.x)*vw+(W-vw)/2,y:p.y*vh+(H-vh)/2};}
function detection(now){
 if(!active||video.readyState<2||video.currentTime===lastVideo||now-lastDetect<Math.max(33,Math.min(66,detectCost*1.25)))return;
 lastVideo=video.currentTime;lastDetect=now;
 try{const started=performance.now(),result=tracker.detectForVideo(video,now);detectCost=detectCost*.75+(performance.now()-started)*.25;
  if(result.landmarks.length){const hand=result.landmarks[0];const detectedSide=result.handedness?.[0]?.[0]?.categoryName||handSide;if(detectedSide===sideCandidate)sideFrames++;else{sideCandidate=detectedSide;sideFrames=1;}if(!seen||sideFrames>=3)handSide=detectedSide;points=handFilter.update(hand.map(mapped),now);seen=now;const state=machine.update(analyse(hand),now);setPhase(state);setStatus((handSide==='Left'?'左手':'右手')+'追蹤中',true);$('hint').textContent=labels[state][1];}
  else if(now-seen>220){points=null;drawPoints=null;handFilter.reset();machine.since=now;machine.mergeAt=0;setStatus('將完整手掌放入鏡頭');$('hint').textContent='找不到手掌，請回到鏡頭中央';if(now-seen>3000&&!['fusing','purple','charging','shot'].includes(machine.state)){machine.reset();setPhase('idle');}}
 }catch{active=false;stopStream();toast('手勢辨識暫停，請重新啟動鏡頭。');reset();}
}
function rgba(c,a){return 'rgba('+c.join(',')+','+Math.max(0,Math.min(1,a))+')';}
function orb(x,y,r,c,time,power=1){
 ctx.save();ctx.globalCompositeOperation='lighter';
 let glow=ctx.createRadialGradient(x,y,0,x,y,r*4.8);glow.addColorStop(0,rgba(c,.4*power));glow.addColorStop(.2,rgba(c,.2*power));glow.addColorStop(1,rgba(c,0));ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,r*4.8,0,Math.PI*2);ctx.fill();
 for(let k=0;k<3;k++){
  ctx.beginPath();for(let j=0;j<=96;j++){const a=j/96*Math.PI*2;const rr=r*(1.03+Math.sin(a*7+time*3+k)*.12+Math.sin(a*13-time*4)*.05);const px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;if(!j)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.strokeStyle=rgba(c,.65*power);ctx.lineWidth=1.3+k;ctx.shadowBlur=16;ctx.shadowColor=rgba(c,.9);ctx.stroke();
 }
 const core=ctx.createRadialGradient(x-r*.18,y-r*.2,0,x,y,r*1.2);core.addColorStop(0,'#fff');core.addColorStop(.2,'#f8f0ff');core.addColorStop(.4,rgba(c,.98));core.addColorStop(.75,rgba(c,.9));core.addColorStop(1,rgba(c,0));ctx.fillStyle=core;ctx.beginPath();ctx.arc(x,y,r*1.3,0,Math.PI*2);ctx.fill();
 for(let k=0;k<32;k++){const a=k*2.399+time*(k%2?-.7:.8),rr=r*(1.2+((k*.137+time*.13)%1)*2.1);const px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;ctx.fillStyle=rgba(c,(1-(rr/r-1.2)/2.1)*.7);ctx.beginPath();ctx.arc(px,py,k%3===0?1.5:.7,0,7);ctx.fill();}
 for(let k=0;k<4;k++){ctx.save();ctx.translate(x,y);ctx.rotate(time*.5+k*1.3);ctx.strokeStyle=rgba(c,.5);ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,0,r*(1.8+k*.2),r*.5,0,0,Math.PI*1.6);ctx.stroke();ctx.restore();}
 ctx.restore();
}
function purple(x,y,r,time,charge=1){
 orb(x,y,r,colors.purple,time,charge);ctx.save();ctx.globalCompositeOperation='lighter';
 const count=quiet?5:12;
 for(let k=0;k<count;k++){const a=k/count*Math.PI*2+time*.18;let length=r*(3+Math.sin(time*2+k*9)*2);ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r*.6,y+Math.sin(a)*r*.6);ctx.lineTo(x+Math.cos(a)*length,y+Math.sin(a)*length);ctx.strokeStyle=rgba(colors.purple,.1+Math.sin(time*4+k)*.07);ctx.lineWidth=k%3?1:3;ctx.shadowBlur=14;ctx.shadowColor='#a460ff';ctx.stroke();}ctx.restore();
}
function background(now){ctx.fillStyle='#090811';ctx.fillRect(0,0,W,H);const g=ctx.createRadialGradient(W*.7,H*.45,10,W*.7,H*.45,W*.65);g.addColorStop(0,'#28193e');g.addColorStop(1,'#090811');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.fillStyle='#bca6db';for(let i=0;i<48;i++){let x=(Math.sin(i*73.7)*.5+.5)*W,y=((i*.139+now*.000008)%1)*H;ctx.globalAlpha=.12+Math.sin(i+now*.0003)*.08;ctx.fillRect(x,y,1,1);}ctx.globalAlpha=1;}

function render(now){
 requestAnimationFrame(render);detection(now);
 const dt=Math.min(.06,(now-frameAt)/1000||.016);frameAt=now;
 ctx.setTransform(dpr,0,0,dpr,0,0);const t=now/1000;
 const impactAge=vfx.shot?(now-vfx.shot.at)/1000:99;const grayscale=impactAge>=1.05&&impactAge<1.32?1:0;ctx.save();ctx.filter='grayscale('+Math.max(0,Math.min(1,grayscale))+') contrast('+(1+grayscale*(quiet?.4:6))+')';
 if(!quiet&&phase==='shot'&&impactAge<1.9){
  const hit=Math.max(0,impactAge-1.05),kick=Math.exp(-impactAge*11)+(impactAge>=1.05?1.55*Math.exp(-hit*4)+1.25*Math.exp(-Math.abs(hit-.27)*10):0);
  const zoom=1+.075*kick;
  ctx.translate(W*.5+Math.sin(impactAge*94)*kick*7,H*.5+Math.sin(impactAge*123)*kick*9);
  ctx.scale(zoom,zoom);ctx.translate(-W*.5,-H*.5);
 }
 if(active&&video.readyState>=2){ctx.save();const s=Math.max(W/video.videoWidth,H/video.videoHeight),w=video.videoWidth*s,h=video.videoHeight*s;if(front){ctx.translate(W,0);ctx.scale(-1,1);}ctx.drawImage(video,(W-w)/2,(H-h)/2,w,h);ctx.restore();ctx.fillStyle='rgba(11,4,25,.10)';ctx.fillRect(0,0,W,H);}else background(now);
 ctx.restore();
 vfx.drawAftermath(ctx,now,W,H,quiet);
 if(!active&&!demo){const x=W*(W<650?.76:.7),y=H*.4,r=W<650?13:24;vfx.orb(ctx,x-25,y-32,r*.7,'#328aff',t,quiet);vfx.orb(ctx,x+25,y+32,r*.7,'#ff284c',-t,quiet);return;}
 let a,b,r=Math.min(W,H)*.023;
 if(demo){
  const cycle=(now-t0)%23000,base=now-cycle;
  a={x:W*.39,y:H*.51};b={x:W*.61,y:H*.51};vfx.aim={x:-.38,y:-.92};
  if(cycle<2000)setPhase('blue');
  else if(cycle<4300)setPhase('dual');
  else if(cycle<5300)setPhase('fusing');
  else if(cycle<7000)setPhase('purple');
  else if(cycle<10000){setPhase('charging');machine.chargeAt=base+7000;a.x=W*.48;b.x=W*.52;a.y=b.y=H*.56;}
  else if(cycle<12400){setPhase('shot');}
  else setPhase('idle');
  
 }else{
  if(['fusing','shot'].includes(machine.state))setPhase(machine.update(machine.candidate,now));
  if(points){
   const k=1-Math.exp(-dt*45),target=handFilter.sample(now)||points;
   drawPoints=target.map((p,i)=>drawPoints?{x:drawPoints[i].x+(p.x-drawPoints[i].x)*k,y:drawPoints[i].y+(p.y-drawPoints[i].y)*k}:p);
   if(phase!=='shot'&&machine.candidate!=='open')vfx.aim=shotDirection(drawPoints,handSide,front);a=drawPoints[8];b=drawPoints[12];const desired=Math.max(7,Math.min(18,Math.hypot(drawPoints[0].x-drawPoints[9].x,drawPoints[0].y-drawPoints[9].y)*.10));orbRadius=orbRadius?orbRadius+(desired-orbRadius)*(1-Math.exp(-dt*12)):desired;r=orbRadius;
  }else if(['fusing','purple','charging','shot'].includes(phase)){a=vfx.a||{x:W*.47,y:H*.52};b=vfx.b||{x:W*.53,y:H*.52};r=orbRadius||Math.min(W,H)*.023;}
  else return;
 }
 vfx.draw(ctx,phase,now,a,b,r,W,H,quiet,machine.chargeAt);
 const progress=phase==='fusing'?Math.min(1,(now-vfx.fusion.at)/1000):phase==='charging'?Math.min(1,(now-machine.chargeAt)/950):0;
 $('chargeFill').style.width=Math.round(progress*100)+'%';
 $('chargeMeter').hidden=!['fusing','charging'].includes(phase);
}
requestAnimationFrame(render);


$('sound').onclick=()=>$('options').showModal();
function loadMusicFile(event){const file=event.target.files[0];if(!file)return;music.pause();if(audioURL)URL.revokeObjectURL(audioURL);audioURL=URL.createObjectURL(file);music.src=audioURL;music.volume=Number($('volume').value);$('audioName').textContent='其他配樂：'+file.name+'；yuki 仍可在匯出時選用。';$('exportCustom').disabled=false;$('exportCustom').textContent=file.name;$('exportMusic').value='custom';}
$('musicFile').onchange=loadMusicFile;$('exportMusicFile').onchange=loadMusicFile;
music.onerror=()=>toast('音軌無法讀取，請選擇 MP4、MP3 或 M4A；仍可下載無音樂影片。');
$('volume').oninput=e=>music.volume=Number(e.target.value);$('lowFlash').checked=quiet;$('lowFlash').onchange=e=>quiet=e.target.checked;
$('help').onclick=()=>$('guide').showModal();$('settings').onclick=()=>$('options').showModal();document.querySelectorAll('dialog .close').forEach(el=>el.onclick=()=>el.closest('dialog').close());
$('guide').querySelector('.close-guide').onclick=()=>$('guide').close();
$('restart').onclick=()=>{machine.reset();vfx.clear();voice.round();setPhase('idle');};
$('start').onclick=openCamera;$('demo').onclick=startDemo;$('stop').onclick=reset;
$('flip').onclick=async()=>{if(busy)return;front=!front;if(recorder?.state==='recording')recorder.stop();await openCamera();};

function saveBlob(blob){
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='hollow-purple-'+Date.now()+(blob.type.includes('mp4')?'.mp4':'.webm');link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function record(){
 if(recorder?.state==='recording'){recorder.stop();return;}
 if(!window.MediaRecorder||!canvas.captureStream){toast('此瀏覽器不支援錄影，可使用手機內建螢幕錄影。');return;}
 try{
  capture=canvas.captureStream(30);
  if(voice.enabled&&Object.keys(voice.buffers).length&&$('recordVoice').checked){await voice.unlock();for(const track of voice.out.stream.getAudioTracks())capture.addTrack(track.clone());}
  const type=['video/webm;codecs=vp8','video/mp4','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
  const local=new MediaRecorder(capture,type?{mimeType:type,videoBitsPerSecond:6000000}:{});recorder=local;const data=[];
  local.ondataavailable=e=>{if(e.data.size)data.push(e.data);};
  local.onstop=()=>{pendingVideo=new Blob(data,{type:local.mimeType});capture.getTracks().forEach(t=>t.stop());$('record').classList.remove('recording');$('record').textContent='錄影';$('exportProgress').textContent='錄影完成。現在決定是否加入背景音樂。';$('downloadMusic').disabled=false;$('exportDialog').showModal();};
  local.onerror=()=>toast('錄影失敗，請使用手機內建螢幕錄影。');local.start(1000);$('record').textContent='停止錄影';$('record').classList.add('recording');toast('開始錄影。停止後可選擇是否加入 yuki 音樂。');
 }catch{capture?.getTracks().forEach(t=>t.stop());toast('無法開始錄影，可改用手機內建螢幕錄影。');}
}
async function mixMusic(){
 if(!pendingVideo||mixJob)return;
 const original=pendingVideo,job={cancelled:false},custom=$('exportMusic').value==='custom',trackName=custom?'所選配樂':'yuki 配樂';if(custom&&!audioURL){toast('請先選擇配樂檔案。');return;}music.pause();music.src=custom?audioURL:'yuki.m4a?v=5.4';music.load();mixJob=job;$('downloadMusic').disabled=true;$('exportMusic').disabled=true;$('exportMusicFile').disabled=true;
 const clip=document.createElement('video'),mixCanvas=document.createElement('canvas');clip.muted=false;clip.volume=1;clip.playsInline=true;const url=URL.createObjectURL(original);clip.src=url;
 let exportStream=null,encoder=null,raf=0;
 try{
  if(!audioContext){audioContext=new AudioContext();audioSource=audioContext.createMediaElementSource(music);audioDest=audioContext.createMediaStreamDestination();audioSource.connect(audioDest);}
  await audioContext.resume();
  await new Promise((resolve,reject)=>{clip.onloadedmetadata=resolve;clip.onerror=reject;clip.load();});
  if(job.cancelled)return;
  const clipSource=audioContext.createMediaElementSource(clip);clipSource.connect(audioDest);
  mixCanvas.width=clip.videoWidth;mixCanvas.height=clip.videoHeight;const g=mixCanvas.getContext('2d',{alpha:false});
  exportStream=mixCanvas.captureStream(30);for(const track of audioDest.stream.getAudioTracks())exportStream.addTrack(track.clone());
  const type=['video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
  encoder=new MediaRecorder(exportStream,type?{mimeType:type,videoBitsPerSecond:6000000}:{});const data=[];
  const complete=new Promise((resolve,reject)=>{encoder.ondataavailable=e=>{if(e.data.size)data.push(e.data);};encoder.onstop=()=>resolve(new Blob(data,{type:encoder.mimeType}));encoder.onerror=reject;});
  const draw=()=>{if(job.cancelled){if(encoder.state==='recording')encoder.stop();return;}g.drawImage(clip,0,0);const duration=Number.isFinite(clip.duration)?clip.duration:0;$('exportProgress').textContent='正在加入配樂 '+(duration?Math.min(99,Math.round(clip.currentTime/duration*100))+'%':'…')+'（需與影片約等長時間）';raf=requestAnimationFrame(draw);};
  clip.onended=()=>{cancelAnimationFrame(raf);if(encoder.state==='recording')encoder.stop();};
  music.currentTime=0;music.volume=Number($('volume').value);await music.play();encoder.start(500);await clip.play();draw();const mixed=await complete;
  if(!job.cancelled){saveBlob(mixed);$('exportDialog').close();pendingVideo=null;toast('已下載加入'+trackName+'的影片。');}
 }catch{if(!job.cancelled){$('exportProgress').textContent='此瀏覽器無法合成音樂，請下載無音樂影片，或更換音訊再試。';toast('配樂合成失敗，原錄影仍保留。');}}
 finally{cancelAnimationFrame(raf);clip.pause();music.pause();if(encoder?.state==='recording')encoder.stop();exportStream?.getTracks().forEach(t=>t.stop());URL.revokeObjectURL(url);mixJob=null;$('downloadMusic').disabled=false;$('exportMusic').disabled=false;$('exportMusicFile').disabled=false;}
}
$('record').onclick=record;
$('downloadSilent').onclick=()=>{if(mixJob)mixJob.cancelled=true;if(pendingVideo)saveBlob(pendingVideo);pendingVideo=null;$('exportDialog').close();};
$('downloadMusic').onclick=mixMusic;
$('exportDialog').addEventListener('cancel',e=>{if(mixJob)e.preventDefault();});

document.addEventListener('visibilitychange',()=>{if(document.hidden){music.pause();if(active||busy)reset();if(demo)reset();}});
addEventListener('pagehide',()=>{stopStream();music.pause();});


function refreshVoices(){for(const key of ['blue','red','purple']){$('voiceName-'+key).textContent=(voice.names[key]||'尚未載入五條悟原聲')+(voice.buffers[key]?.duration?' · '+voice.buffers[key].duration.toFixed(1)+'秒':'');$('test-'+key).disabled=!voice.names[key];}}
document.addEventListener('voices-loaded',refreshVoices);
for(const key of ['blue','red','purple']){
 $('voice-'+key).onchange=async e=>{const file=e.target.files[0];if(!file)return;try{await voice.import(key,file);refreshVoices();toast('已載入原聲：'+file.name);}catch(err){toast(err.message||'無法解碼音效，請選擇 MP3、WAV 或 M4A。');}};
 $('test-'+key).onclick=async()=>{await voice.unlock();voice.stop();voice.cue(key,true);};
}
$('voiceEnabled').onchange=e=>{voice.enabled=e.target.checked;if(!voice.enabled)voice.stop();};
$('voiceVolume').oninput=e=>voice.setVolume(Number(e.target.value));
refreshVoices();
