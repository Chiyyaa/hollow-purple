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
