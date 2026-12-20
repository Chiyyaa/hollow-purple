(()=>{
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function extended(p,tip,pip,mcp){
 const a={x:p[mcp].x-p[pip].x,y:p[mcp].y-p[pip].y};
 const b={x:p[tip].x-p[pip].x,y:p[tip].y-p[pip].y};
 const cos=(a.x*b.x+a.y*b.y)/(Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y)||1);
 return cos<-.65 && distance(p[tip],p[0])>distance(p[pip],p[0])*1.08;
}
function classify(p){
 const index=extended(p,8,6,5),middle=extended(p,12,10,9),ring=extended(p,16,14,13),little=extended(p,20,18,17);
 const palm=Math.max(distance(p[5],p[17]),distance(p[0],p[9])*.65,.035);
 if(index&&middle&&ring&&little)return 'open';
 if(index&&middle&&!ring&&!little)return distance(p[8],p[12])/palm<.39?'merge':'dual';
 if(index&&!middle&&!ring&&!little)return 'blue';
 if(!index&&middle&&!ring&&!little)return 'red';
 if(!index&&!middle&&!ring&&!little)return 'fist';
 return 'other';
}
class Technique{
 constructor(){this.reset();}
 reset(){this.state='idle';this.since=0;this.candidate='';this.blue=false;this.red=false;this.mergeAt=0;this.shotAt=0;}
 update(gesture,now){
  if(gesture!==this.candidate){this.candidate=gesture;this.since=now;}
  const held=now-this.since;
  if(this.state==='shot'){if(now-this.shotAt>1800)this.reset();return this.state;}
  if(gesture==='fist'&&held>400){this.reset();return this.state;}
  if(this.state==='purple'){if(gesture==='open'&&held>140){this.state='shot';this.shotAt=now;}return this.state;}
  if(gesture==='blue'&&held>100){this.blue=true;this.state='blue';this.mergeAt=0;}
  if((gesture==='dual'||gesture==='merge')&&held>100){this.blue=true;this.red=true;this.state='dual';}
  if(gesture==='red'&&held>100){this.red=true;this.state='red';this.mergeAt=0;}
  if(gesture==='merge'&&this.blue&&this.red){
   if(!this.mergeAt)this.mergeAt=now;
   if(now-this.mergeAt>550)this.state='purple';
  }else this.mergeAt=0;
  return this.state;
 }
}

const $=id=>document.getElementById(id),canvas=$('fx'),ctx=canvas.getContext('2d',{alpha:false}),video=$('camera'),music=$('music');
const machine=new Technique();
let W=innerWidth,H=innerHeight,dpr=1,stream=null,tracker=null,active=false,demo=false,front=false,busy=false,lastVideo=-1,lastDetect=0,seen=0,points=null,phase='idle',t0=0,quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
let audioURL=null,musicOn=true,audioContext=null,audioDest=null,audioSource=null,recorder=null,chunks=[],capture=null;
music.volume=.65;
let requestId=0,toastTimer=0;
const colors={blue:[38,117,255],red:[255,35,68],purple:[174,63,255]};
const labels={idle:['待機','伸出食指，喚醒蒼'],blue:['術式順転「蒼」','保持食指，再伸出中指'],red:['術式反転「赫」','同時伸出食指，喚醒蒼'],dual:['蒼 ＋ 赫','兩指慢慢靠攏，維持半秒'],purple:['虚式「茈」','張開手掌，釋放虚式'],shot:['虚式、解放','握拳，重新凝聚咒力']};
function toast(text){$('toast').textContent=text;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',6500);}
function resize(){W=$('stage').clientWidth;H=$('stage').clientHeight;dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);}
addEventListener('resize',resize);resize();
function setPhase(value){if(phase===value)return;phase=value;$('technique').textContent=labels[value][0];$('hint').textContent=labels[value][1];document.querySelectorAll('[data-step]').forEach(el=>el.classList.toggle('active',el.dataset.step===value));if(value==='purple'&&!quiet)navigator.vibrate?.(35);}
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
function showLive(){ $('intro').hidden=true;$('liveInfo').hidden=false;['flip','record','stop'].forEach(x=>$(x).hidden=false);$('mode').textContent=demo?'TECHNIQUE PREVIEW':'LIVE · ON DEVICE';}
async function openCamera(){
 if(!isSecureContext){toast('鏡頭需要 HTTPS 網址或 localhost，請使用網站連結開啟。');return;}
 if(!navigator.mediaDevices?.getUserMedia){toast('此瀏覽器不支援鏡頭，請使用手機 Chrome 或 Safari。');return;}
 if(busy)return;busy=true;const id=++requestId;if(musicOn)playMusic();$('start').disabled=true;$('start').textContent='鏡頭與模型準備中…';
 try{
  stopStream();demo=false;
  const cameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:front?'user':'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}});
  if(id!==requestId){cameraStream.getTracks().forEach(t=>t.stop());return;}
  stream=cameraStream;video.srcObject=stream;await video.play();await loadTracker();
  if(id!==requestId){stopStream();return;}
  active=true;points=null;seen=0;lastVideo=-1;machine.reset();setPhase('idle');showLive();setStatus('尋找手掌…');if(musicOn)playMusic();
 }catch(e){stopStream();active=false;setStatus('鏡頭尚未啟動');toast(e.name==='NotAllowedError'?'鏡頭權限尚未開啟。請在網址列允許相機，再試一次。':e.name==='NotFoundError'?'找不到鏡頭，可以先體驗特效。':e.name==='NotReadableError'?'鏡頭正被其他程式使用，關閉後再試。':'啟動失敗：請確認網路可載入手勢模型，再按開啟鏡頭。');$('intro').hidden=false;$('liveInfo').hidden=true;}
 finally{busy=false;$('start').disabled=false;$('start').innerHTML='開啟鏡頭 <span>啟動術式</span>';}
}
function stopStream(){stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;}
function reset(){requestId++;if(recorder?.state==='recording')recorder.stop();stopStream();active=false;demo=false;points=null;machine.reset();setPhase('idle');$('intro').hidden=false;$('liveInfo').hidden=true;['flip','record','stop'].forEach(x=>$(x).hidden=true);setStatus('等待啟動');music.pause();}
function startDemo(){reset();demo=true;t0=performance.now();showLive();$('flip').hidden=true;setStatus('手勢效果示範',true);if(musicOn)playMusic();}
function mapped(p){const scale=Math.max(W/video.videoWidth,H/video.videoHeight),vw=video.videoWidth*scale,vh=video.videoHeight*scale;return {x:(front?1-p.x:p.x)*vw+(W-vw)/2,y:p.y*vh+(H-vh)/2};}
function smooth(p){return p.map((v,i)=>points?{x:points[i].x+(v.x-points[i].x)*.62,y:points[i].y+(v.y-points[i].y)*.62}:v);}
function detection(now){
 if(!active||video.readyState<2||video.currentTime===lastVideo||now-lastDetect<55)return;
 lastVideo=video.currentTime;lastDetect=now;
 try{const result=tracker.detectForVideo(video,now);
  if(result.landmarks.length){const hand=result.landmarks[0];points=smooth(hand.map(mapped));seen=now;const state=machine.update(classify(hand),now);setPhase(state);setStatus('手勢追蹤中',true);$('hint').textContent=labels[state][1];}
  else if(now-seen>450){points=null;machine.since=now;machine.mergeAt=0;setStatus('將完整手掌放入鏡頭');$('hint').textContent='找不到手掌，請回到鏡頭中央';if(now-seen>1800){machine.reset();setPhase('idle');}}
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
 requestAnimationFrame(render);detection(now);ctx.setTransform(dpr,0,0,dpr,0,0);const t=now/1000;
 if(active&&video.readyState>=2){ctx.save();const s=Math.max(W/video.videoWidth,H/video.videoHeight),w=video.videoWidth*s,h=video.videoHeight*s;if(front){ctx.translate(W,0);ctx.scale(-1,1);}ctx.drawImage(video,(W-w)/2,(H-h)/2,w,h);ctx.restore();ctx.fillStyle='rgba(11,4,25,.12)';ctx.fillRect(0,0,W,H);}else background(now);
 if(!active&&!demo){const x=W*(W<650?.76:.7),y=H*.4,r=W<650?23:42;orb(x-Math.sin(t*.6)*r*.85,y-44,r*.7,colors.blue,t);orb(x+Math.sin(t*.6)*r*.85,y+44,r*.7,colors.red,-t);purple(x,y,r*.66,t,.5);return;}
 let a,b,r=Math.min(W,H)*.034;
 if(demo){const cycle=((now-t0)%13000)/1000;a={x:W*.46,y:H*.49};b={x:W*.59,y:H*.49};if(cycle<2)setPhase('blue');else if(cycle<4.8)setPhase('dual');else if(cycle<8)setPhase('purple');else if(cycle<10){setPhase('shot');machine.shotAt=t0+Math.floor((now-t0)/13000)*13000+8000;}else setPhase('idle');if(cycle>4&&cycle<4.8){let m=(cycle-4)/.8;a.x+=W*.045*m;b.x-=W*.045*m;}}
 else if(points){a=points[8];b=points[12];r=Math.max(13,Math.min(34,Math.hypot(points[0].x-points[9].x,points[0].y-points[9].y)*.17));}
 else return;
 if(phase==='blue'||phase==='dual')orb(a.x,a.y-8,r,colors.blue,t);
 if(phase==='red'||phase==='dual')orb(b.x,b.y-8,r,colors.red,t);
 const x=(a.x+b.x)/2,y=(a.y+b.y)/2-10;
 if(phase==='purple'){const glow=ctx.createRadialGradient(x,y,0,x,y,H*.7);glow.addColorStop(0,'#9b50ff35');glow.addColorStop(1,'#9b50ff00');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);purple(x,y,r*1.45,t);}
 if(phase==='shot'){const u=Math.min(1,(now-machine.shotAt)/1600);const sx=x+(W*.6-x)*u,sy=y-H*.7*u;ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle='rgba(174,82,255,'+(1-u)*.7+')';ctx.shadowColor='#ad63ff';ctx.shadowBlur=35;ctx.lineWidth=r*(1-u)*1.5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(sx,sy);ctx.stroke();ctx.restore();purple(sx,sy,r*(2.7-u*2),t);ctx.fillStyle='rgba(169,87,255,'+Math.max(0,(1-u)*(quiet?.12:.36))+')';ctx.fillRect(0,0,W,H);}
}
requestAnimationFrame(render);
async function playMusic(){if(!music.src){toast('請先在設定中選擇 yuki 影片，使用它的原音軌。');$('options').showModal();musicOn=false;updateSound();return;}try{await audioContext?.resume();await music.play();}catch{musicOn=false;updateSound();toast('音樂尚未播放，請再點一下音樂按鈕。');}}
function updateSound(){$('sound').textContent='音樂 '+(musicOn?'開':'關');$('sound').setAttribute('aria-pressed',String(musicOn));}
$('sound').onclick=()=>{musicOn=!musicOn;updateSound();if(musicOn)playMusic();else music.pause();};
$('musicFile').onchange=async event=>{const file=event.target.files[0];if(!file)return;music.pause();if(audioURL)URL.revokeObjectURL(audioURL);audioURL=URL.createObjectURL(file);music.src=audioURL;music.volume=Number($('volume').value);$('audioName').textContent='目前音軌：'+file.name;musicOn=true;updateSound();await playMusic();};
music.onerror=()=>{toast('這個檔案的音訊格式無法播放，請選擇 MP4、MP3 或 M4A。');musicOn=false;updateSound();};
$('volume').oninput=e=>music.volume=Number(e.target.value);$('lowFlash').checked=quiet;$('lowFlash').onchange=e=>quiet=e.target.checked;
$('help').onclick=()=>$('guide').showModal();$('settings').onclick=()=>$('options').showModal();document.querySelectorAll('dialog .close').forEach(el=>el.onclick=()=>el.closest('dialog').close());
$('guide').querySelector('.close-guide').onclick=()=>$('guide').close();
$('start').onclick=openCamera;$('demo').onclick=startDemo;$('stop').onclick=reset;
$('flip').onclick=async()=>{if(busy)return;front=!front;if(recorder?.state==='recording')recorder.stop();await openCamera();};
async function record(){
 if(recorder?.state==='recording'){recorder.stop();return;}
 if(!window.MediaRecorder||!canvas.captureStream){toast('此瀏覽器不支援錄影，可使用手機內建螢幕錄影。');return;}
 try{
  capture=canvas.captureStream(30);
  if(musicOn&&music.src){if(!audioContext){audioContext=new AudioContext();audioSource=audioContext.createMediaElementSource(music);audioDest=audioContext.createMediaStreamDestination();audioSource.connect(audioContext.destination);audioSource.connect(audioDest);}await audioContext.resume();for(const track of audioDest.stream.getAudioTracks())capture.addTrack(track.clone());}
  const type=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
  recorder=new MediaRecorder(capture,type?{mimeType:type,videoBitsPerSecond:6000000}:{});chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType});const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='hollow-purple-'+Date.now()+(blob.type.includes('mp4')?'.mp4':'.webm');link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);capture.getTracks().forEach(t=>t.stop());$('record').classList.remove('recording');$('record').textContent='錄影';toast('錄影完成，已產生下載檔案。');};recorder.onerror=()=>toast('錄影失敗，請使用手機內建螢幕錄影。');recorder.start(1000);$('record').textContent='停止錄影';$('record').classList.add('recording');toast('開始錄影：完成後點「停止錄影」。');
 }catch{capture?.getTracks().forEach(t=>t.stop());toast('無法開始錄影，可改用手機內建螢幕錄影。');}
}
$('record').onclick=record;
document.addEventListener('visibilitychange',()=>{if(document.hidden){music.pause();if(active||busy)reset();if(demo)reset();}});
addEventListener('pagehide',()=>{stopStream();music.pause();});


})();
