(()=>{
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0));
function extended(p,tip,pip,mcp){
 const a={x:p[mcp].x-p[pip].x,y:p[mcp].y-p[pip].y,z:(p[mcp].z||0)-(p[pip].z||0)};
 const b={x:p[tip].x-p[pip].x,y:p[tip].y-p[pip].y,z:(p[tip].z||0)-(p[pip].z||0)};
 const cos=(a.x*b.x+a.y*b.y+a.z*b.z)/(Math.hypot(a.x,a.y,a.z)*Math.hypot(b.x,b.y,b.z)||1);
 return cos<-.45 && distance(p[tip],p[0])>distance(p[pip],p[0])*1.02;
}
// Signed separation across the two fingers, independent of rotation and mirroring.
function crossedSeal(p,aspect=1){
 const dx=(p[8].x+p[12].x-p[5].x-p[9].x)*aspect;
 const dy=p[8].y+p[12].y-p[5].y-p[9].y;
 const length=Math.hypot(dx,dy);
 const width=Math.hypot((p[5].x-p[17].x)*aspect,p[5].y-p[17].y);
 if(width<.03||length<width*.95)return false;
 const across=(i,j)=>((p[j].x-p[i].x)*aspect*dy-(p[j].y-p[i].y)*dx)/length/width;
 const base=across(5,9),sign=Math.sign(base);
 if(Math.abs(base)<.13)return false;
 const tips=sign*across(8,12),distal=sign*across(7,11);
 // A parallel pinch or a single jittering landmark cannot form a seal.
 return tips<-.075 && tips>-.75 && distal<.15 && tips<sign*across(6,10)-.04;
}
// Project into a palm-local frame so a tilted hand can hide the crossing in 2D.
function palmSeal(p){
 const vec=(i,j)=>[p[j].x-p[i].x,p[j].y-p[i].y,(p[j].z||0)-(p[i].z||0)];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const unit=v=>v.map(n=>n/(Math.hypot(...v)||1));
 const up=unit(vec(0,9)),span=vec(5,17);
 const axis=span.map((n,i)=>n-up[i]*dot(span,up));
 const width=Math.hypot(...axis);
 if(width<1e-5||width<Math.hypot(...span)*.45)return false;
 const side=unit(axis),across=(i,j)=>dot(vec(i,j),side)/width;
 const base=across(5,9),mid=across(6,10),dip=across(7,11),tip=across(8,12);
 if(base<.12||mid<-.16||tip<-.70||dip>.23||mid-tip<.12)return false;
 const straight=[5,9].every(i=>dot(vec(i,i+3),up)>.39*width);
 if(!straight)return false;
 const offset=Math.abs(dot(vec(8,12),up))/width;
 const depth=Math.abs(dot(vec(8,12),[up[1]*side[2]-up[2]*side[1],up[2]*side[0]-up[0]*side[2],up[0]*side[1]-up[1]*side[0]]))/width;
 // Slight overlap needs corroborating depth and an inward bend near the fingertips.
 return offset<.47&&depth<.55&&(tip<-.066||
   (tip<-.018&&dip<.11&&dip-tip>.055&&depth>.075&&offset<.32));
}
// In profile, the two fingertips may overlap or be assigned to the wrong finger.
// Check the projected bend, thumb and foreshortening separately from the 3D model.
function profileSeal(p,aspect){
 const dx=(p[8].x+p[12].x-p[5].x-p[9].x)*aspect;
 const dy=p[8].y+p[12].y-p[5].y-p[9].y;
 const length=Math.hypot(dx,dy);
 const span=(i,j)=>Math.hypot((p[j].x-p[i].x)*aspect,p[j].y-p[i].y);
 const scale=Math.max(span(0,9),span(5,17),.035);
 if(length<scale*.95||span(8,12)>scale*.39)return false;
 const lateral=(i,j)=>((p[j].x-p[i].x)*aspect*dy-(p[j].y-p[i].y)*dx)/length/scale;
 const tip=lateral(8,12),mid=lateral(6,10);
 const thumbOut=span(4,5)>.38*scale&&span(4,2)>.32*scale&&span(4,9)>.4*scale;
 const tilted=Math.abs(lateral(5,17))<.76;
 const bent=Math.abs(mid-tip)>.115&&Math.abs(lateral(7,11)-tip)>.04;
 const overlapping=Math.abs(tip)<.13&&Math.abs(mid)>.085;
 return tilted&&thumbOut&&(bent||overlapping);
}
function analyse(p,aspect=1,world=null){
 const flags=[[8,6,5],[12,10,9],[16,14,13],[20,18,17]].map(v=>extended(p,...v));
 const [index,middle]=flags,palm=Math.max(distance(p[5],p[17]),distance(p[0],p[9])*.65,.035);
 const planar=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const screenPalm=Math.max(planar(p[5],p[17]),planar(p[0],p[9])*.65,.035);
 const gap=planar(p[8],p[12])/screenPalm,closure=flags.filter(Boolean).length;
 const metric=world?.length===21?world:null;
 const local=metric||p.map(q=>({x:q.x*aspect,y:q.y,z:(q.z||0)*aspect}));
 const posture=extended(local,8,6,5)&&extended(local,12,10,9)&&
  !extended(local,16,14,13)&&!extended(local,20,18,17);
 const pair=index&&middle&&closure===2;
 const projected=pair&&crossedSeal(p,aspect);
 const profile=pair&&profileSeal(p,aspect);
 const seal=(posture&&palmSeal(local))||projected||profile;
 let kind='other';
 if(seal)kind='cross';
 else if(closure>=3)kind='open';
 else if(index&&middle)kind=gap<.72?'merge':'dual';
 else if(index)kind='blue';
 else if(middle)kind='red';
 else if(closure===0)kind='fist';
 return {kind,gap,closure,flags,profile};
}
function classify(p){return analyse(p).kind;}
function shotDirection(p,handedness='Right',mirrored=false){
 // Points are already mapped to the visible camera, including its mirror.
 // Use the palm axis: curled tips and opening fingers cannot steer the shot.
 const wrist=p[0],knuckle=p[9],dx=knuckle.x-wrist.x,dy=knuckle.y-wrist.y;
 const length=Math.hypot(dx,dy);
 if(length<1e-6)return {x:0,y:-1};
 return {x:dx/length,y:dy/length};
}
const DOMAIN_MS=3000;
const FUSION_MS=1800;
class Technique{
 constructor(){this.reset();}
 reset(){this.spreadSeen=false;this.domainAt=0;this.needRelease=false;this.releaseAt=null;this.crossFrames=0;this.crossLast=0;this.state='idle';this.since=0;this.candidate='';this.blue=false;this.red=false;this.mergeAt=0;this.lastCloseAt=0;this.shotAt=0;this.fusionAt=0;this.chargeAt=0;this.progress=0;this.readyAt=0;}
 update(input,now,sample=true){
  const gesture=typeof input==='string'?input:input.kind;
  if(this.state==='domain'){
   if(now-this.domainAt<DOMAIN_MS)return this.state;
   this.reset();this.needRelease=true;
   return this.state;
  }
  if(this.needRelease){
   if(!sample)return this.state;
   if(gesture==='cross'){this.releaseAt=null;return this.state;}
   this.releaseAt??=now;
   if(now-this.releaseAt<140)return this.state;
   this.needRelease=false;
  }
  if(sample){
   if(gesture==='cross'&&(['idle','blue','red','dual'].includes(this.state)||
      this.state==='fusing')){
    if(!this.crossFrames||now-this.crossLast>175){this.crossStart=now;this.crossFrames=0;}
    this.crossLast=now;this.crossFrames++;this.mergeAt=0;
    if(this.crossFrames>=4&&now-this.crossStart>=240){this.state='domain';this.domainAt=now;}
    return this.state;
   }
   if(this.crossFrames&&now-this.crossLast<115&&['merge','dual','other'].includes(gesture))return this.state;
   this.crossFrames=0;
  }
  if(gesture!==this.candidate){this.candidate=gesture;this.since=now;}
  const held=now-this.since;
  if(this.state==='shot'){if(now-this.shotAt>2400)this.reset();return this.state;}
  if(this.state==='fusing'){
   this.progress=Math.min(1,(now-this.fusionAt)/FUSION_MS);
   if(this.progress>=1){this.state='purple';this.readyAt=now;}
   return this.state;
  }
  if(this.state==='purple'||this.state==='charging'){
   if(gesture==='fist'&&held>90){if(this.state!=='charging')this.chargeAt=now;this.state='charging';}
   if(gesture==='open'&&held>100&&now-this.readyAt>180){this.state='shot';this.shotAt=now;}
   return this.state;
  }
  if(gesture==='blue'&&held>70){this.blue=true;this.state='blue';}
  if(gesture==='red'&&held>70){this.red=true;this.state='red';}
  if(gesture==='dual'&&held>70)this.spreadSeen=true;
  // Let an already joined pair settle before playing either voice.
  if(gesture==='merge'&&!this.spreadSeen&&held<320)return this.state;
  if((gesture==='dual'||gesture==='merge')&&held>70){this.blue=true;this.red=true;this.state='dual';}
  // Closing a hand after summoning both colors compresses them, rather than resetting.
  const near=gesture==='merge'||gesture==='fist'||(this.mergeAt&&gesture==='dual'&&typeof input==='object'&&input.gap<.86);
  if(near&&this.blue&&this.red){
   this.lastCloseAt=now;
   if(!this.mergeAt)this.mergeAt=now;
   if(now-this.mergeAt>(gesture==='merge'&&typeof input==='object'&&input.gap<.5?340:180)){this.state='fusing';this.fusionAt=now;this.progress=0;}
  }else if(now-this.lastCloseAt>120)this.mergeAt=0;
  return this.state;
 }
}

// Speed-adaptive filtering: steady fingertips suppress jitter; fast motion follows quickly.
class HandSmoother{
 constructor(){this.reset();}
 reset(){this.last=0;this.raw=null;this.points=null;this.velocity=null;}
 update(raw,now){
  if(!this.points||now-this.last>220){this.last=now;this.raw=raw.map(p=>({...p}));this.points=raw.map(p=>({...p}));this.velocity=raw.map(()=>({x:0,y:0}));return this.points;}
  const dt=Math.max(.008,Math.min(.1,(now-this.last)/1000)),alpha=cutoff=>1/(1+1/(2*Math.PI*cutoff*dt));
  const da=alpha(4);
  this.points=raw.map((p,i)=>{
   const v=this.velocity[i],previous=this.raw[i],q=this.points[i];
   v.x+=((p.x-previous.x)/dt-v.x)*da;v.y+=((p.y-previous.y)/dt-v.y)*da;
   const a=alpha(3+.018*Math.hypot(v.x,v.y));
   return {x:q.x+(p.x-q.x)*a,y:q.y+(p.y-q.y)*a};
  });
  this.raw=raw.map(p=>({...p}));this.last=now;return this.points;
 }
 sample(now){
  if(!this.points)return null;
  const horizon=Math.max(0,Math.min(.035,(now-this.last)/1000))*.65;
  return this.points.map((p,i)=>{
   const v=this.velocity[i],speed=Math.hypot(v.x,v.y),limit=speed?Math.min(1,16/(speed*horizon||1)):1;
   return {x:p.x+v.x*horizon*limit,y:p.y+v.y*horizon*limit};
  });
 }
}

// Matched to the supplied yuki clip: compact light sources, optical warps,
// receding release, a brief monochrome impact, then a fading scene ripple.
const FUSION_BLUE='#624aff';
class TechniqueVFX{
 constructor(){this.phase='idle';this.last=0;this.center={x:0,y:0};this.radius=8;this.shot=null;this.fusion=null;this.aftermath=[];this.a=null;this.b=null;}
 clear(){this.phase='idle';this.shot=null;this.fusion=null;this.aftermath=[];this.a=this.b=null;}
 glow(ctx,x,y,r,color,alpha=1){
  if(r<=0||alpha<=0)return;ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=Math.min(1,alpha);
  const g=ctx.createRadialGradient(x,y,0,x,y,r*4);g.addColorStop(0,color+'bb');g.addColorStop(.2,color+'88');g.addColorStop(.5,color+'26');g.addColorStop(1,color+'00');ctx.fillStyle=g;ctx.fillRect(x-r*4,y-r*4,r*8,r*8);ctx.restore();
 }
 orb(ctx,x,y,r,color,t,quiet=false){
  const rr=Math.max(.1,r*(1+Math.sin(t*4.1)*.025)),blue=color==='#328aff',red=color==='#ff284c';
  const hue=blue?'#184aff':red?'#ff1025':FUSION_BLUE;
  ctx.save();ctx.globalCompositeOperation='screen';
  const g=ctx.createRadialGradient(x,y,0,x,y,rr*3.4);
  g.addColorStop(0,blue?'#d5e7ff':'#fff2ff');g.addColorStop(.15,blue?'#c3d9ff':'#fff2ff');g.addColorStop(.24,blue?'#90b2ff':red?'#ffb1ab':'#bfceff');g.addColorStop(.38,hue+'ee');g.addColorStop(.55,hue+'a0');g.addColorStop(.76,hue+'32');g.addColorStop(1,hue+'00');ctx.fillStyle=g;ctx.fillRect(x-rr*3.4,y-rr*3.4,rr*6.8,rr*6.8);
  // Uneven, diffuse bloom; no hard sphere shell, orbit or line on red.
  for(let k=0;k<(quiet?2:5);k++){const a=k*2.399+t*.35,dist=rr*(.7+.18*Math.sin(t*3+k));this.glow(ctx,x+Math.cos(a)*dist,y+Math.sin(a)*dist,rr*.3,hue,.18);}
  ctx.restore();
 }
 tint(ctx,W,H,power){ctx.save();ctx.globalCompositeOperation='soft-light';ctx.fillStyle='rgba(111,81,255,'+Math.max(0,power)*.48+')';ctx.fillRect(0,0,W,H);ctx.restore();}
 ring(ctx,x,y,r,color,alpha){ctx.save();ctx.globalAlpha=Math.max(0,alpha);ctx.strokeStyle=color;ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,Math.max(.1,r),0,Math.PI*2);ctx.stroke();ctx.restore();}
 enter(state,now,a,b,r,W,H){
  if(state===this.phase)return;this.phase=state;
  if(state==='purple')this.pulseAt=now;
  if(state==='fusing')this.fusion={at:now,a:{...(this.a||a)},b:{...(this.b||b)}};
  if(state==='shot'){
   const start={...this.center},aim=this.aim||{x:0,y:-1};
   // One ray, shortened at the first boundary. Independent x/y clamping bends it.
   const vx=aim.x*Math.min(W,H)*.92,vy=aim.y*Math.min(W,H)*.92;
   let reach=1;for(const [v,s,lo,hi]of [[vx,start.x,W*.06,W*.94],[vy,start.y,H*.06,H*.94]]){if(v>0)reach=Math.min(reach,Math.max(0,(hi-s)/v));else if(v<0)reach=Math.min(reach,Math.max(0,(lo-s)/v));}
   this.shot={at:now,white:this.chargeWhite||0,start,end:{x:start.x+vx*reach,y:start.y+vy*reach},r:Math.max(2,this.radius||r*.58),W,H};
   this.aftermath.push(this.shot);if(this.aftermath.length>3)this.aftermath.shift();
  }
 }
 distortScene(ctx,now,x,y,r,W,H,power,quiet,charge=0){
  if(!ctx.canvas||power<=0)return;
  // Sample the actual camera composite, not a painted aura; reuse the small buffers.
  const R=Math.min(Math.min(W,H)*.48,Math.max(r*11,Math.min(W,H)*.36)),pad=24,N=Math.ceil((R+pad)*2),center=N/2;
  if(!this.lens){this.lens=document.createElement('canvas');this.warp=document.createElement('canvas');}
  if(this.lens.width!==N){this.lens.width=this.lens.height=this.warp.width=this.warp.height=N;}
  const original=this.lens.getContext('2d'),warped=this.warp.getContext('2d'),sx=ctx.canvas.width/W,sy=ctx.canvas.height/H;
  original.clearRect(0,0,N,N);original.drawImage(ctx.canvas,(x-center)*sx,(y-center)*sy,N*sx,N*sy,0,0,N,N);
  warped.clearRect(0,0,N,N);warped.globalCompositeOperation='source-over';
  const step=quiet?4:3,t=now/1000,amount=quiet?.4:1+charge*(.45+.12*Math.sin(t*12));
  for(let row=Math.floor(pad);row<N-pad;row+=step){
   const dy=row-center,u=dy/R;if(Math.abs(u)>=1)continue;
   const chord=Math.sqrt(Math.max(0,R*R-dy*dy)),envelope=(1-u*u)**2;
   const pull=(.27+Math.sin(t*2.1-u*6)*.045)*envelope*power*amount;
   const shift=Math.sin(u*7-t*1.8)*5*envelope*power*amount;
   const sourceY=center+dy*(1+pull*.65),sourceX=center-chord*(1+pull)+shift;
   warped.drawImage(this.lens,sourceX,sourceY,Math.max(1,chord*2*(1+pull)),step,center-chord,row,chord*2,step+.6);
  }
  warped.globalCompositeOperation='destination-in';
  const feather=warped.createRadialGradient(center,center,0,center,center,R);
  feather.addColorStop(0,'#ffffffff');feather.addColorStop(.65,'#ffffffff');feather.addColorStop(1,'#ffffff00');
  warped.fillStyle=feather;warped.fillRect(0,0,N,N);warped.globalCompositeOperation='source-over';
  ctx.save();ctx.globalAlpha=power;ctx.drawImage(this.warp,x-center,y-center,N,N);ctx.globalAlpha=1;
  // Tint the visible scene while retaining its texture and lighting.
  ctx.globalCompositeOperation='color';
  const tint=ctx.createRadialGradient(x,y,0,x,y,R*1.8);
  tint.addColorStop(0,'rgba(87,64,255,'+power*.74+')');
  tint.addColorStop(.48,'rgba(129,65,247,'+power*.55+')');tint.addColorStop(1,'rgba(156,40,218,0)');
  ctx.fillStyle=tint;ctx.fillRect(x-R*1.8,y-R*1.8,R*3.6,R*3.6);
  ctx.globalCompositeOperation='soft-light';
  const light=ctx.createRadialGradient(x,y,0,x,y,R*1.3);
  light.addColorStop(0,'rgba(156,165,255,'+power*.4+')');light.addColorStop(1,'rgba(91,65,255,0)');ctx.fillStyle=light;ctx.fillRect(x-R*1.3,y-R*1.3,R*2.6,R*2.6);ctx.restore();
 }
 draw(ctx,state,now,a,b,r,W,H,quiet=false,chargeAt=0){
  this.enter(state,now,a,b,r,W,H);const t=now/1000,mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2-r*.65};
  if(state==='blue')this.orb(ctx,a.x,a.y-r*.55,r,'#328aff',t,quiet);
  if(state==='red')this.orb(ctx,b.x,b.y-r*.55,r,'#ff284c',t,quiet);
  if(state==='dual'){this.orb(ctx,a.x,a.y-r*.55,r,'#328aff',t,quiet);this.orb(ctx,b.x,b.y-r*.55,r,'#ff284c',t,quiet);}
  if(state==='fusing'){
   const f=this.fusion,u=Math.min(1,Math.max(0,(now-f.at)/FUSION_MS));
   const smooth=v=>v*v*(3-2*v);
   const orbit=smooth(u),collapse=smooth(Math.max(0,(u-.42)/.58));
   const start=Math.hypot(f.a.x-f.b.x,f.a.y-f.b.y)*.5;
   const spacing=start+(Math.max(2.15*r,start*.74)-start)*smooth(Math.min(1,u/.26));
   const gap=spacing*(1-collapse);
   const angle=Math.atan2(f.a.y-f.b.y,f.a.x-f.b.x)+orbit*Math.PI*.92;
   const pa={x:mid.x+Math.cos(angle)*gap,y:mid.y+Math.sin(angle)*gap},pb={x:mid.x-Math.cos(angle)*gap,y:mid.y-Math.sin(angle)*gap};
   if(u>.46){const power=smooth((u-.46)/.54);this.tint(ctx,W,H,power);this.distortScene(ctx,now,mid.x,mid.y,r,W,H,power,quiet);}
   ctx.save();ctx.globalAlpha=1-collapse;this.orb(ctx,pa.x,pa.y,r*(1-collapse*.56-orbit*.10),'#328aff',t,quiet);this.orb(ctx,pb.x,pb.y,r*(1-collapse*.56-orbit*.10),'#ff284c',t,quiet);ctx.restore();
   if(u>.60)this.fusedLight(ctx,mid.x,mid.y,r*.58,t,quiet,(u-.60)/.40,0);
   this.center=mid;this.radius=r*.58;
  }
  if(state==='purple'||state==='charging'){
   const elapsed=Math.max(0,now-chargeAt);
   const charge=state==='charging'?Math.min(1,elapsed/950):0;
   const white=charge*charge*(3-2*charge);
   this.chargeWhite=white;
   const phase=Math.max(0,now-(this.pulseAt??now))/760;
   const pulse=Math.sin(phase*2*Math.PI)*(quiet?.22:1);
   const x=mid.x,y=mid.y-r*.8*Math.min(1,charge*5);
   const size=r*(.58-charge*.04);
   // Keep the tracked point and launch radius independent of the light pulse.
   this.center={x,y};this.radius=size;
   this.tint(ctx,W,H,1-white*.42);
   this.distortScene(ctx,now,x,y,r,W,H,.94+.06*pulse-white*.24,quiet,charge);
   this.energyWave(ctx,x,y,size,phase,white,quiet);
   if(state==='charging')this.castingHalo(ctx,x,y,size,t,white,W,H,quiet);
   this.fusedLight(ctx,x,y,size*(1+.085*pulse),t,quiet,1,white);
   if(white>0){
    const light=white*(quiet?.65:1);
    this.glow(ctx,x,y,size*(2.1+.15*pulse),'#604bff',light*.72);
    this.glow(ctx,x,y,size*.93,'#c2bbff',light*.65);
   }
  }
  if(state==='shot'&&this.shot)this.projectile(ctx,now,W,H,quiet);
  this.a={...a};this.b={...b};
 }
 // Reference frames 7.55–8.60 s. Interpolate horizontal and vertical
 // progress independently, always retaining the signed palm direction.
 flight(age){
  const frames=[[0,0,0,.018],[.12,0,0,.028],[.18,.15,.005,.035],
   [.25,.42,.117,.04],[.35,.554,.36,.037],[.45,.676,.54,.034],
   [.55,.77,.712,.03],[.65,.878,.829,.025],[.75,.946,.91,.021],
   [.85,.973,.964,.017],[.95,1,1,.012],[1.05,1,1,.002]];
  const i=frames.findIndex(f=>f[0]>=age);
  if(i<=0)return frames[i===0?0:frames.length-1];
  const a=frames[i-1],b=frames[i],t=(age-a[0])/(b[0]-a[0]);
  return a.map((v,k)=>v+(b[k]-v)*t);
 }
 // Replay the curved path against the current frame, without leaving painted trails.
 wake(ctx,s,age,quiet){
  if(age<.18||!ctx.canvas)return;
  const frame=this.wakeFrame??=document.createElement('canvas');
  const w=Math.ceil(s.W),h=Math.ceil(s.H);
  if(frame.width!==w||frame.height!==h){frame.width=w;frame.height=h;}
  frame.getContext('2d').drawImage(ctx.canvas,0,0,w,h);
  for(const delay of (quiet?[.12]:[.30,.20,.10])){
   if(age-delay<.10)continue;
   const [,tx,ty,k]=this.flight(age-delay);
   const x=s.start.x+(s.end.x-s.start.x)*tx,y=s.start.y+(s.end.y-s.start.y)*ty;
   const radius=Math.min(w,h)*k*5.7;
   const force=(1-delay/.40)*(quiet?.12:.38)*Math.min(1,(age-delay-.10)*8)*Math.min(1,(1.05-age)*6);
   for(let i=5;i>=1;i--){
    const r=radius*i/5,source=r*(1+force*(1-(i-1)/5)**2);
    ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.clip();
    ctx.globalAlpha=.64;
    ctx.drawImage(frame,x-source,y-source,source*2,source*2,x-r,y-r,r*2,r*2);
    ctx.restore();
   }
  }
 }
 projectile(ctx,now,W,H,quiet){
  const s=this.shot,age=(now-s.at)/1000,u=Math.max(0,Math.min(1,age/1.05)),[,tx,ty,scale]=this.flight(age);
  const p={x:s.start.x+(s.end.x-s.start.x)*tx,y:s.start.y+(s.end.y-s.start.y)*ty},size=Math.min(s.W,s.H)*scale*(1.38-.28*u);
  ctx.save();ctx.scale(W/s.W,H/s.H);
  if(age<1.05){
   const residual=(s.white||0)*Math.max(0,1-age/.24)**2;
   this.tint(ctx,s.W,s.H,1-u*.45-residual*.42);
   this.wake(ctx,s,age,quiet);
   this.distortScene(ctx,now,p.x,p.y,size,s.W,s.H,1-u*.60-residual*.30,quiet,1);
   const dx=s.end.x-s.start.x,dy=s.end.y-s.start.y;
   // A soft teardrop along the locked flight axis, fading back to the hand.
   const trail=Math.min(Math.hypot(dx*tx,dy*ty),size*(6+10*u));
   ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(dy,dx));
   for(let k=14;k>=0;k--){
    const q=k/14,rad=size*(1-q*.68),cx=-q*trail;
    const haze=ctx.createRadialGradient(cx,0,0,cx,0,rad*4);
    haze.addColorStop(0,'#e5ebff');haze.addColorStop(.23,FUSION_BLUE);haze.addColorStop(.52,'#3423dc99');haze.addColorStop(1,'#4324ef00');
    ctx.globalAlpha=(1-q)*.49;ctx.fillStyle=haze;ctx.fillRect(cx-rad*4,-rad*4,rad*8,rad*8);
   }
   ctx.globalAlpha=1;ctx.globalCompositeOperation='screen';
   ctx.scale(1+Math.min(1.1,trail/size*.18),1);
   this.glow(ctx,-size*.44,0,size*.92,'#f0f5ff',1);ctx.restore();
   const flash=Math.max(0,1-Math.abs(age-.18)/.16)*(quiet?.2:1);
   this.glow(ctx,s.start.x,s.start.y,s.r*6,'#93a5ff',flash);
   this.ring(ctx,s.start.x,s.start.y,s.W*(.02+.52*(1-flash)),'#dce6ff',flash*.85);
   this.glow(ctx,p.x,p.y,size*1.55,'#594aff',.48);
   this.orb(ctx,p.x,p.y,size,FUSION_BLUE,now/1000,quiet);
   if(residual>0)this.glow(ctx,p.x,p.y,size*2.1,'#9383ff',residual*(quiet?.36:.60));
  }
  if(age>=1.05&&age<1.32)this.impact(ctx,s,age,quiet);
  ctx.restore();
 }
 impact(ctx,s,age,quiet){
  const x=s.end.x,y=s.end.y,R=Math.max(3,s.r*1.45),invert=Math.floor((age-1.05)*30)%5<2;
  ctx.save();if(!quiet){ctx.fillStyle=invert?'#fff':'#000';ctx.globalAlpha=.10;ctx.fillRect(0,0,s.W,s.H);ctx.globalAlpha=1;
   // Brief tapered manga impact rays converge on the distant core.
   ctx.fillStyle=invert?'#fff':'#000';for(let k=0;k<42;k++){const a=k/42*Math.PI*2+.04*Math.sin(k*9),far=Math.hypot(s.W,s.H)*1.6,near=R*(3+(k%7)*2),spread=.004+(k%4)*.003;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*near,y+Math.sin(a)*near);ctx.lineTo(x+Math.cos(a-spread)*far,y+Math.sin(a-spread)*far);ctx.lineTo(x+Math.cos(a+spread)*far,y+Math.sin(a+spread)*far);ctx.closePath();ctx.fill();}}
  this.glow(ctx,x,y,R*1.1,'#ffffff',1);ctx.fillStyle='#090909';ctx.beginPath();ctx.arc(x,y,R,0,7);ctx.fill();this.ring(ctx,x,y,R*1.08,'#ffffff',1);ctx.restore();
 }
 fusedLight(ctx,x,y,r,t,quiet,progress,white){
  const fade=progress*progress*(3-2*progress);
  const strength=fade*(1-.74*white)*(quiet?.58:1);
  ctx.save();ctx.translate(x,y);
  // Mix saturated indigo into bright camera pixels before adding soft light.
  const fog=ctx.createRadialGradient(0,0,0,0,0,r*8);
  fog.addColorStop(0,'#351cff');fog.addColorStop(.34,'#4934ffbb');
  fog.addColorStop(.65,'#813dff56');fog.addColorStop(1,'#803dff00');
  ctx.globalAlpha=strength*.82;ctx.fillStyle=fog;ctx.fillRect(-8*r,-8*r,16*r,16*r);
  ctx.globalCompositeOperation='screen';
  // Soft tapered lobes, with a longer diagonal plume and no hard outline.
  const speed=quiet?.45:1;
  for(let i=0;i<(quiet?6:10);i++){
   const theta=1.12+i*2.4+.09*Math.sin(t*2*speed+i);
   const length=r*(i===0?12:5.5+2.4*Math.cos(i*7.3))*(.58+.42*fade)*(1+.11*Math.sin(t*4*speed+i));
   ctx.save();ctx.rotate(theta);ctx.scale(length,r*(i===0?2.7:1.2+.6*Math.sin(i*3.8)));
   const beam=ctx.createRadialGradient(.32,0,0,.32,0,.68);
   beam.addColorStop(0,i%3?'#536aff':'#a075ff');beam.addColorStop(.46,'#624aff88');beam.addColorStop(1,'#592eff00');
   ctx.globalAlpha=strength*(i===0?.85:.58);ctx.fillStyle=beam;ctx.fillRect(-.37,-.7,1.38,1.4);ctx.restore();
  }
  ctx.globalAlpha=fade;ctx.rotate(1.12);ctx.scale(1.52,1);
  this.orb(ctx,0,0,r,FUSION_BLUE,t,quiet);ctx.restore();
 }
 energyWave(ctx,x,y,r,phase,white,quiet){
  ctx.save();ctx.globalCompositeOperation='screen';
  for(const offset of [0,.5]){
   const u=(phase+offset)%1,R=r*(2+6*u);
   const wave=ctx.createRadialGradient(x,y,R*.53,x,y,R);
   wave.addColorStop(0,'#a45bff00');
   wave.addColorStop(.62,white>.45?'#c2bbff':'#b9c4ff');
   wave.addColorStop(1,'#b66aff00');
   ctx.globalAlpha=Math.sin(u*Math.PI)*(1-u)*(quiet?.065:.27);
   ctx.fillStyle=wave;ctx.fillRect(x-R,y-R,R*2,R*2);
  }
  ctx.restore();
 }
 castingHalo(ctx,x,y,r,t,charge,W,H,quiet){
  // The reference is an optical pressure field, not an outlined magic circle.
  const R=Math.min(W,H)*.42,strength=charge*(quiet?.32:1);
  ctx.save();
  const shade=ctx.createRadialGradient(x,y,0,x,y,R*1.7);
  shade.addColorStop(0,'#19043000');shade.addColorStop(1,'#13032299');
  ctx.globalAlpha=strength;ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
  ctx.globalCompositeOperation='screen';
  for(let i=0;i<36;i++){
   const u=(i*.618+t*(.65+i%5*.07))%1,a=i*2.4+t*.2,d=R*(1-u)**2;
   ctx.globalAlpha=strength*Math.sin(u*Math.PI)*.72;
   ctx.strokeStyle=i%5?'#c9c5ff':'#8675ff';ctx.lineWidth=.7+i%3*.45;
   ctx.beginPath();ctx.moveTo(x+d*Math.cos(a),y+d*Math.sin(a));
   ctx.lineTo(x+d*1.14*Math.cos(a+.024),y+d*1.14*Math.sin(a+.024));ctx.stroke();
  }
  ctx.restore();
  this.glow(ctx,x,y,r*(3+charge),'#563aff',.12-charge*.05);
  ctx.save();ctx.globalCompositeOperation='screen';const reach=r*9+R*strength,g=ctx.createLinearGradient(x-reach,y,x+reach,y);g.addColorStop(0,'#e7aaff00');g.addColorStop(.5,'#ddd6ffbc');g.addColorStop(1,'#e7aaff00');ctx.globalAlpha=strength;ctx.fillStyle=g;ctx.fillRect(x-reach,y-.5-strength*.5,reach*2,1+strength);ctx.restore();
 }
 drawAftermath(ctx,now,W,H,quiet=false){
  this.aftermath=this.aftermath.filter(s=>now-s.at<3400);
  for(const s of this.aftermath){const age=(now-s.at)/1000;if(age<1.32)continue;

   const x=s.end.x*W/s.W,y=s.end.y*H/s.H;

   const elapsed=age-1.32,far=Math.hypot(Math.max(x,W-x),Math.max(y,H-y));
   const strength=quiet?.24:1;

   if(elapsed<1.4){
    const snap=this.blastFrame??=document.createElement('canvas');
    if(snap.width!==Math.ceil(W)||snap.height!==Math.ceil(H)){snap.width=Math.ceil(W);snap.height=Math.ceil(H);}
    snap.getContext('2d').drawImage(ctx.canvas,0,0,W,H);
    for(const delay of [0,.26,.52]){
     const t=(elapsed-delay)/.86;if(t<0||t>1)continue;
     const radius=far*(.025+1.23*(1-(1-t)**1.6)),width=far*.1;
     const amp=strength*(1-delay*1.25)*(1-t*.66);
     // Displace a moving annulus of camera pixels through the farthest corner.
     {
      ctx.save();ctx.beginPath();ctx.arc(x,y,radius+width,0,Math.PI*2);
      ctx.moveTo(x+Math.max(0,radius-width),y);ctx.arc(x,y,Math.max(0,radius-width),0,Math.PI*2,true);ctx.clip('evenodd');
      for(let n=1;n<=3;n++){
       const z=amp*n*.045;ctx.globalAlpha=quiet?.19:.40;
       ctx.drawImage(snap,-x*z,-y*z,W*(1+z),H*(1+z));
      }
      ctx.restore();
     }
     // The wave is entirely refracted scene pixels, with no coloured overlay.
    }
   }
  }
 }
 openDomain(at,origin){
  this.portal={at,x:Math.max(0,Math.min(1,origin.x)),y:Math.max(0,Math.min(1,origin.y))};
  if(this.stars)return;
  let seed=3721;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  this.stars=Array.from({length:840},()=>({angle:rand()*6.283,depth:rand(),speed:.04+rand()*.14,size:.32+rand()**4*1.45}));
 }
 domain(ctx,now,W,H,quiet){
  const {at,x,y}=this.portal,t=Math.max(0,(now-at)/1000);
  const u=Math.min(1,t/.78),ease=u*u*(3-2*u),m=Math.min(W,H);
  const exit=Math.min(1,Math.max(0,(now-at-DOMAIN_MS+400)/400));
  const reach=Math.hypot(W,H),edge=reach*(.015+ease)*(1-exit*exit*(3-2*exit));
  const cx=W*(x+(.5-x)*ease),cy=H*(y+(.54-y)*ease);
  const drift=quiet?.28:1,burst=quiet?0:Math.exp(-t*2.9);
  const clock=t*drift+(quiet?0:1.35*(1-burst));
  const R=m*(.137+burst*.095+.004*Math.sin(clock*2));
  ctx.save();
  if(u<1||exit>0){ctx.beginPath();ctx.arc(exit>0?W*.5:W*x,exit>0?H*.54:H*y,edge,0,Math.PI*2);ctx.clip();}
  ctx.fillStyle='#01020a';ctx.fillRect(0,0,W,H);
  ctx.translate(cx,cy);
  this.glow(ctx,0,0,m*.37,'#102d82',.84);
  // Diffuse nebula sheets crossing the star field.
  ctx.save();ctx.rotate(-.31+.05*Math.sin(clock*.32));
  ctx.scale(1,.37);
  for(let i=-5;i<=5;i++){
   const a=i*1.72+clock*.17;
   this.glow(ctx,i*m*.17,m*.28*Math.sin(a),m*(.14+.05*Math.cos(a)),i%2?'#008bcc':'#5d30bc',.42);
  }
  ctx.restore();
  ctx.save();ctx.globalCompositeOperation='screen';
  for(let i=0;i<(quiet?380:this.stars.length);i++){
   const star=this.stars[i],z=(star.depth+clock*star.speed)%1;
   const d=R*.86+reach*.10*z/(1.09-z);
   const theta=star.angle+clock*.026+R/d*.36;
   const dx=Math.cos(theta),dy=Math.sin(theta);
   const tail=d*(.005+burst*.39)*drift+1;
   ctx.strokeStyle=i%9===0?'#78eaff':i%7===0?'#b899ff':'#f5fbff';
   ctx.globalAlpha=Math.min(1,z*3,(1-z)*13)*(.62+.34*Math.sin(i+clock*2));
   ctx.lineWidth=star.size*(.45+z);
   ctx.beginPath();ctx.moveTo(dx*d,dy*d);ctx.lineTo(dx*(d+tail),dy*(d+tail));ctx.stroke();
  }
  ctx.restore();
  this.glow(ctx,0,0,R*.86,'#1465ff',1);
  this.glow(ctx,0,0,R*.49,'#93faff',1);
  ctx.rotate(-.26);
  const disk=front=>{
   ctx.save();ctx.globalCompositeOperation='screen';
   for(let i=0;i<62;i++){
    const f=i/62,a=i*2.4+clock*(.28+.7*(1-f));
    ctx.globalAlpha=(1-f)*(.34+.19*Math.cos(a));
    ctx.strokeStyle=i%4?'#78ceff':'#f6fdff';
    ctx.lineWidth=.45+R*.012;
    ctx.beginPath();ctx.ellipse(0,0,R*(1.18+f*3.5),R*(.09+f*.35),0,front?0:Math.PI,front?Math.PI:Math.PI*2);ctx.stroke();
   }
   ctx.restore();
  };
  disk(false);
  ctx.fillStyle='#01020a';ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.fill();
  for(let i=0;i<18;i++){
   const a=i*2.4+clock*(i%2?.42:-.26);
   ctx.strokeStyle=i%3?'#70cfff':'#ffffff';ctx.lineWidth=R*(.01+.018*Math.sin(i)**2);
   ctx.globalAlpha=1-i/19;ctx.beginPath();ctx.arc(0,0,R*(1+i*.009),a,a+2.45);ctx.stroke();
  }
  ctx.globalAlpha=1;disk(true);
  this.glow(ctx,R,0,R*.23,'#d3ffff',.95);
  this.glow(ctx,-R,0,R*.17,'#75beff',.9);
  ctx.restore();
  if(u<1&&!quiet)this.glow(ctx,W*x,H*y,m*.28,'#b3efff',1-u);
 }
}

class TechniqueVoice{
 constructor(){this.enabled=true;this.volume=.85;this.context=null;this.bus=null;this.out=null;this.buffers={};this.names={blue:'你提供的順轉.mp4',red:'你提供的逆轉.mp4',purple:'五條悟：虛式・茈'};this.played=new Set();this.sources=[];this.nextAt=0;this.db=null;this.loadPromise=this.load();}
 // Keep previous imports intact but start both Captures clips on the original track.
 clipKey(key){return key==='purple'?key:key+'-captures57';}
 async load(){
  if(!window.indexedDB)return;
  try{this.db=await new Promise((resolve,reject)=>{const q=indexedDB.open('limitless-voices',1);q.onupgradeneeded=()=>q.result.createObjectStore('clips');q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
   for(const key of ['blue','red','purple']){const item=await new Promise(resolve=>{const q=this.db.transaction('clips').objectStore('clips').get(this.clipKey(key));q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});if(item){this.names[key]=item.name;this.buffers[key]={bytes:item.bytes};document.dispatchEvent(new Event('voices-loaded'));}}
  }catch{}
 }
 async unlock(){
  if(!this.context){this.context=new AudioContext();this.bus=this.context.createGain();this.bus.gain.value=this.volume;this.out=this.context.createMediaStreamDestination();this.bus.connect(this.context.destination);this.bus.connect(this.out);}
  await this.context.resume();
  await this.loadPromise;
  if(!this.decoding)this.decoding=(async()=>{
   for(const key of ['blue','red','purple']){
    try{
     if(!this.buffers[key]){const sources={blue:'gojo-blue.mp4',red:'gojo-red.mp4',purple:'gojo-purple.mp3'};const response=await fetch(sources[key]+'?v=5.7');if(!response.ok)continue;this.buffers[key]={bytes:await response.arrayBuffer()};}
     if(this.buffers[key].bytes)this.buffers[key]=await this.context.decodeAudioData(this.buffers[key].bytes.slice(0));
    }catch{delete this.buffers[key];}
   }
   document.dispatchEvent(new Event('voices-loaded'));
  })().finally(()=>{this.decoding=null;});
  await this.decoding;
 }
 async import(key,file){
  if(file.size>25000000)throw new Error('請選擇 25 MB 以下的短音效檔。');
  await this.unlock();const bytes=await file.arrayBuffer(),buffer=await this.context.decodeAudioData(bytes.slice(0));this.buffers[key]=buffer;this.names[key]=file.name;
  if(this.db)await new Promise((resolve,reject)=>{const tx=this.db.transaction('clips','readwrite');tx.objectStore('clips').put({name:file.name,bytes},this.clipKey(key));tx.oncomplete=resolve;tx.onerror=reject;});
 }
 round(){this.played.clear();this.stop();}
 stop(){for(const source of this.sources){try{source.stop();}catch{}}this.sources=[];this.nextAt=0;}
 cue(key,preview=false){
  if(!this.enabled&&!preview)return false;
  if(!preview){
   if(this.played.has('purple'))return false;
   if(key==='purple'){this.stop();this.played.add('purple');}
  }
  const buffer=this.buffers[key];if(!buffer||buffer.bytes||!this.context||(!preview&&key!=='purple'&&this.played.has(key)))return false;
  if(!preview)this.played.add(key);
  const source=this.context.createBufferSource();source.playbackRate.value=1;if(source.detune)source.detune.value=0;source.buffer=buffer;source.connect(this.bus);
  const at=preview?this.context.currentTime:Math.max(this.context.currentTime,this.nextAt);source.start(at);this.nextAt=at+buffer.duration+.06;this.sources.push(source);source.onended=()=>{this.sources=this.sources.filter(x=>x!==source);};return true;
 }
 setVolume(value){this.volume=value;if(this.bus)this.bus.gain.value=value;}
}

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

})();
