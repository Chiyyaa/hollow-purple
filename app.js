const $=id=>document.getElementById(id),canvas=$('fx'),ctx=canvas.getContext('2d',{alpha:false}),video=$('camera'),music=$('music');
const machine=new Technique(),vfx=new TechniqueVFX(),voice=new TechniqueVoice(),handFilter=new HandSmoother();
let handSide="Right",sideCandidate="",sideFrames=0,detectCost=0,orbRadius=0,drawPoints=null,frameAt=0,pendingVideo=null,mixJob=null;
let W=innerWidth,H=innerHeight,dpr=1,stream=null,tracker=null,active=false,demo=false,front=false,busy=false,lastVideo=-1,lastDetect=0,seen=0,points=null,phase='idle',t0=0,quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
let audioURL=null,audioContext=null,audioDest=null,audioSource=null,recorder=null;
music.volume=.65;
let domainPreview=false,requestId=0,toastTimer=0;
const labels={domain:['無量空處','領域展開 · 3 秒後自動解除'],fusing:['蒼赫融合','牽引・交織・壓縮'],charging:['茈・臨界蓄力','保持收攏，張掌放出'],idle:['待機','伸出食指喚醒蒼，或交叉食指與中指展開領域'],blue:['術式順転「蒼」','保持食指，再伸出中指召喚赫'],red:['術式反転「赫」','同時伸出食指，喚醒蒼'],dual:['蒼 ＋ 赫','兩指靠攏或收攏手指，開始融合'],purple:['虚式「茈」','收攏手指蓄力，再張掌放出'],shot:['虚式、解放','咒力放出・餘波消散後重新起式']};
function toast(text){$('toast').textContent=text;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',6500);}
function resize(){if(recorder)return;W=$('stage').clientWidth;H=$('stage').clientHeight;dpr=Math.min(devicePixelRatio||1,2,1920/Math.max(W,H),1080/Math.min(W,H));
 const width=Math.max(2,2*Math.round(W*dpr/2)),height=Math.max(2,2*Math.round(H*dpr/2));
 if(canvas.width!==width)canvas.width=width;
 if(canvas.height!==height)canvas.height=height;}
addEventListener('resize',resize);resize();
function setPhase(value){if(phase===value)return;phase=value;$('stage').classList.toggle('in-domain',value==='domain');
 if(value==='domain'){
  voice.round();vfx.clear();$('chargeMeter').hidden=true;
  const a=points?.[8],b=points?.[12];
  vfx.openDomain(active?machine.domainAt:performance.now(),a&&b?{x:(a.x+b.x)/2/W,y:(a.y+b.y)/2/H}:{x:.5,y:.55});
  setStatus('領域展開',true);
 }
 $('phaseLabel').textContent=value==='domain'?'絕對領域 · DOMAIN EXPANSION':'TECHNIQUE ACTIVATED · V7.2';
 if(demo&&value!=='domain')setStatus('手勢效果示範',true);if(value==='blue')voice.cue('blue');if(value==='red')voice.cue('red');if(value==='dual'){voice.cue('blue');voice.cue('red');}if(value==='purple')voice.cue('purple');if(value==='idle')voice.played.clear();$('technique').textContent=labels[value][0];$('hint').textContent=labels[value][1];document.querySelectorAll('[data-step]').forEach(el=>el.classList.toggle('active',el.dataset.step===value));if(value==='purple'&&!quiet)navigator.vibrate?.(35);}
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
function showLive(){ $('intro').hidden=true;$('liveInfo').hidden=false;['record','restart','stop'].forEach(x=>$(x).hidden=false);$('mode').textContent=demo?'TECHNIQUE PREVIEW':'LIVE · ON DEVICE';}
async function openCamera(){
 if(!isSecureContext){toast('鏡頭需要 HTTPS 網址或 localhost，請使用網站連結開啟。');return;}
 if(!navigator.mediaDevices?.getUserMedia){toast('此瀏覽器不支援鏡頭，請使用手機 Chrome 或 Safari。');return;}
 if(busy)return;voice.unlock().catch(()=>{});voice.round();busy=true;const id=++requestId;$('start').disabled=true;$('start').textContent='鏡頭與模型準備中…';
 try{
  stopStream();demo=false;
  const cameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}});
  if(id!==requestId){cameraStream.getTracks().forEach(t=>t.stop());return;}
  front=cameraStream.getVideoTracks()[0].getSettings?.().facingMode==='user';stream=cameraStream;video.srcObject=stream;await video.play();await loadTracker();
  if(id!==requestId){stopStream();return;}
  active=true;points=null;drawPoints=null;handFilter.reset();orbRadius=0;sideFrames=0;seen=0;lastVideo=-1;machine.reset();setPhase('idle');showLive();setStatus('尋找手掌…');
 }catch(e){stopStream();active=false;setStatus('鏡頭尚未啟動');toast(e.name==='NotAllowedError'?'鏡頭權限尚未開啟。請在網址列允許相機，再試一次。':e.name==='NotFoundError'?'找不到鏡頭，可以先體驗特效。':e.name==='NotReadableError'?'鏡頭正被其他程式使用，關閉後再試。':'啟動失敗：請確認網路可載入手勢模型，再按開啟鏡頭。');$('intro').hidden=false;$('liveInfo').hidden=true;}
 finally{busy=false;$('start').disabled=false;$('start').innerHTML='開啟鏡頭 <span>啟動術式</span>';}
}
function stopStream(){stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;}
function reset(){domainPreview=false;requestId++;voice.stop();if(recorder?.state==='recording')recorder.stop();stopStream();active=false;demo=false;points=null;machine.reset();vfx.clear();drawPoints=null;handFilter.reset();orbRadius=0;sideFrames=0;setPhase('idle');$('mode').textContent='INTERACTIVE CAMERA';$('intro').hidden=false;$('liveInfo').hidden=true;['record','restart','stop'].forEach(x=>$(x).hidden=true);setStatus('等待啟動');music.pause();}
function startDemo(){reset();voice.unlock().then(()=>{if(demo)voice.cue('blue');}).catch(()=>{});voice.round();demo=true;t0=performance.now();showLive();setStatus('手勢效果示範',true);}
function mapped(p){const scale=Math.max(W/video.videoWidth,H/video.videoHeight),vw=video.videoWidth*scale,vh=video.videoHeight*scale;return {x:(front?1-p.x:p.x)*vw+(W-vw)/2,y:p.y*vh+(H-vh)/2};}
function detection(now){
 if(phase==='domain'||!active||video.readyState<2||video.currentTime===lastVideo||now-lastDetect<Math.max(33,Math.min(66,detectCost*1.25)))return;
 lastVideo=video.currentTime;lastDetect=now;
 try{const started=performance.now(),result=tracker.detectForVideo(video,now);detectCost=detectCost*.75+(performance.now()-started)*.25;
  if(result.landmarks.length){const hand=result.landmarks[0];const detectedSide=result.handedness?.[0]?.[0]?.categoryName||handSide;if(detectedSide===sideCandidate)sideFrames++;else{sideCandidate=detectedSide;sideFrames=1;}if(!seen||sideFrames>=3)handSide=detectedSide;points=handFilter.update(hand.map(mapped),now);seen=now;const state=machine.update(analyse(hand,video.videoWidth/video.videoHeight,result.worldLandmarks?.[0]),now);setPhase(state);if(state==='domain')return;setStatus((handSide==='Left'?'左手':'右手')+'追蹤中',true);$('hint').textContent=machine.needRelease?'鬆開交叉手勢，重新起式':machine.crossFrames?'偵測到結印，保持交叉':labels[state][1];}
  else if(now-seen>220){points=null;drawPoints=null;handFilter.reset();machine.since=now;machine.mergeAt=0;machine.crossFrames=0;setStatus('將完整手掌放入鏡頭');$('hint').textContent='找不到手掌，請回到鏡頭中央';if(now-seen>3000&&!['fusing','purple','charging','shot'].includes(machine.state)){machine.reset();setPhase('idle');}}
 }catch{active=false;stopStream();toast('手勢辨識暫停，請重新啟動鏡頭。');reset();}
}
function background(now){ctx.fillStyle='#090811';ctx.fillRect(0,0,W,H);const g=ctx.createRadialGradient(W*.7,H*.45,10,W*.7,H*.45,W*.65);g.addColorStop(0,'#28193e');g.addColorStop(1,'#090811');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.fillStyle='#bca6db';for(let i=0;i<48;i++){let x=(Math.sin(i*73.7)*.5+.5)*W,y=((i*.139+now*.000008)%1)*H;ctx.globalAlpha=.12+Math.sin(i+now*.0003)*.08;ctx.fillRect(x,y,1,1);}ctx.globalAlpha=1;}

function render(now){
 requestAnimationFrame(render);if($('exportDialog').open||document.hidden)return;detection(now);
 if(phase==='domain'&&now-vfx.portal.at>=DOMAIN_MS){
  if(domainPreview){reset();return;}
  if(active){
   machine.update('other',now,false);vfx.clear();points=drawPoints=null;handFilter.reset();
   setPhase('idle');setStatus('領域解除',true);$('hint').textContent='鬆開交叉手勢，重新起式';
  }
 }
 const dt=Math.min(.06,(now-frameAt)/1000||.016);frameAt=now;
 ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);const t=now/1000;
 if(active&&phase==='domain'&&now-vfx.portal.at>=780&&now-vfx.portal.at<DOMAIN_MS-400){vfx.domain(ctx,now,W,H,quiet);return;}
 const impactAge=vfx.shot?(now-vfx.shot.at)/1000:99;const grayscale=impactAge>=1.05&&impactAge<1.32?1:0;ctx.save();if(grayscale)ctx.filter='grayscale('+Math.max(0,Math.min(1,grayscale))+') contrast('+(1+grayscale*(quiet?.4:6))+')';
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
  const cycle=(now-t0)%23000,base=now-cycle,merged=4300+FUSION_MS;
  a={x:W*.39,y:H*.51};b={x:W*.61,y:H*.51};vfx.aim={x:-.38,y:-.92};
  if(domainPreview)setPhase('domain');
  else if(cycle<2000)setPhase('blue');
  else if(cycle<4300)setPhase('dual');
  else if(cycle<merged)setPhase('fusing');
  else if(cycle<merged+1700)setPhase('purple');
  else if(cycle<merged+4700){setPhase('charging');machine.chargeAt=base+merged+1700;a.x=W*.48;b.x=W*.52;a.y=b.y=H*.56;}
  else if(cycle<merged+7100){setPhase('shot');}
  else if(cycle>=15000&&cycle<15000+DOMAIN_MS)setPhase('domain');
  else setPhase('idle');
  
 }else{
  if(['fusing','shot'].includes(machine.state))setPhase(machine.update(machine.candidate,now,false));
  if(points){
   const k=1-Math.exp(-dt*45),target=handFilter.sample(now)||points;
   drawPoints=target.map((p,i)=>drawPoints?{x:drawPoints[i].x+(p.x-drawPoints[i].x)*k,y:drawPoints[i].y+(p.y-drawPoints[i].y)*k}:p);
   if(phase!=='shot'&&machine.candidate!=='open')vfx.aim=shotDirection(drawPoints,handSide,front);a=drawPoints[8];b=drawPoints[12];const desired=Math.max(7,Math.min(18,Math.hypot(drawPoints[0].x-drawPoints[9].x,drawPoints[0].y-drawPoints[9].y)*.10));orbRadius=orbRadius?orbRadius+(desired-orbRadius)*(1-Math.exp(-dt*12)):desired;r=orbRadius;
  }else if(['domain','fusing','purple','charging','shot'].includes(phase)){a=vfx.a||{x:W*.47,y:H*.52};b=vfx.b||{x:W*.53,y:H*.52};r=orbRadius||Math.min(W,H)*.023;}
  else return;
 }
 if(phase==='domain'){vfx.domain(ctx,now,W,H,quiet);$('chargeMeter').hidden=true;return;}
 vfx.draw(ctx,phase,now,a,b,r,W,H,quiet,machine.chargeAt);
 const progress=phase==='fusing'?Math.min(1,(now-vfx.fusion.at)/FUSION_MS):phase==='charging'?Math.min(1,(now-machine.chargeAt)/950):0;
 $('chargeFill').style.width=Math.round(progress*100)+'%';
 $('chargeMeter').hidden=!['fusing','charging'].includes(phase);
}
requestAnimationFrame(render);


$('sound').onclick=()=>$('options').showModal();
function loadMusicFile(event){const file=event.target.files[0];if(!file)return;music.pause();if(audioURL)URL.revokeObjectURL(audioURL);audioURL=URL.createObjectURL(file);music.src=audioURL;music.volume=Number($('volume').value);$('audioName').textContent='其他配樂：'+file.name+'；yuki 仍可在匯出時選用。';$('exportCustom').disabled=false;$('exportCustom').textContent=file.name;$('exportMusic').value='custom';}
$('musicFile').onchange=loadMusicFile;$('exportMusicFile').onchange=loadMusicFile;
const musicError=music.onerror=()=>toast('音軌無法讀取，請選擇 MP4、MP3 或 M4A；仍可下載無音樂影片。');
$('volume').oninput=e=>music.volume=Number(e.target.value);$('lowFlash').checked=quiet;$('lowFlash').onchange=e=>quiet=e.target.checked;
$('help').onclick=()=>$('guide').showModal();$('settings').onclick=()=>$('options').showModal();document.querySelectorAll('dialog .close').forEach(el=>el.onclick=()=>el.closest('dialog').close());
$('guide').querySelector('.close-guide').onclick=()=>$('guide').close();
$('restart').onclick=()=>{if(domainPreview){reset();return;}if(demo)t0=performance.now();points=drawPoints=null;handFilter.reset();setStatus(demo?'手勢效果示範':'尋找手掌…',true);machine.reset();vfx.clear();voice.round();setPhase('idle');};
$('domainDemo').onclick=()=>{reset();domainPreview=true;demo=true;t0=performance.now();showLive();};
$('start').onclick=openCamera;$('demo').onclick=startDemo;$('stop').onclick=reset;
document.addEventListener('visibilitychange',()=>{if(document.hidden){mixJob?.abort?.();music.pause();if(active||busy)reset();if(demo)reset();}});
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
