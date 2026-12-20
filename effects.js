// Matched to the supplied yuki clip: compact light sources, optical warps,
// receding release, a brief monochrome impact, then a fading scene ripple.
class TechniqueVFX{
 constructor(){this.phase='idle';this.last=0;this.center={x:0,y:0};this.radius=8;this.shot=null;this.fusion=null;this.aftermath=[];this.a=null;this.b=null;}
 clear(){this.phase='idle';this.shot=null;this.fusion=null;this.aftermath=[];this.a=this.b=null;}
 glow(ctx,x,y,r,color,alpha=1){
  if(r<=0||alpha<=0)return;ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=Math.min(1,alpha);
  const g=ctx.createRadialGradient(x,y,0,x,y,r*4);g.addColorStop(0,color+'bb');g.addColorStop(.2,color+'88');g.addColorStop(.5,color+'26');g.addColorStop(1,color+'00');ctx.fillStyle=g;ctx.fillRect(x-r*4,y-r*4,r*8,r*8);ctx.restore();
 }
 orb(ctx,x,y,r,color,t,quiet=false){
  const rr=Math.max(.1,r*(1+Math.sin(t*4.1)*.025)),blue=color==='#328aff',red=color==='#ff284c';
  const hue=blue?'#184aff':red?'#ff1025':'#c02aff';
  ctx.save();ctx.globalCompositeOperation='screen';
  const g=ctx.createRadialGradient(x,y,0,x,y,rr*3.4);
  g.addColorStop(0,blue?'#d5e7ff':'#fff2ff');g.addColorStop(.15,blue?'#c3d9ff':'#fff2ff');g.addColorStop(.24,blue?'#90b2ff':red?'#ffb1ab':'#efb4ff');g.addColorStop(.38,hue+'ee');g.addColorStop(.55,hue+'a0');g.addColorStop(.76,hue+'32');g.addColorStop(1,hue+'00');ctx.fillStyle=g;ctx.fillRect(x-rr*3.4,y-rr*3.4,rr*6.8,rr*6.8);
  // Uneven, diffuse bloom; no hard sphere shell, orbit or line on red.
  for(let k=0;k<(quiet?2:5);k++){const a=k*2.399+t*.35,dist=rr*(.7+.18*Math.sin(t*3+k));this.glow(ctx,x+Math.cos(a)*dist,y+Math.sin(a)*dist,rr*.3,hue,.18);}
  ctx.restore();
 }
 tint(ctx,W,H,power){ctx.save();ctx.globalCompositeOperation='soft-light';ctx.fillStyle='rgba(192,69,242,'+Math.max(0,power)*.48+')';ctx.fillRect(0,0,W,H);ctx.restore();}
 ring(ctx,x,y,r,color,alpha){ctx.save();ctx.globalAlpha=Math.max(0,alpha);ctx.strokeStyle=color;ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,Math.max(.1,r),0,Math.PI*2);ctx.stroke();ctx.restore();}
 enter(state,now,a,b,r,W,H){
  if(state===this.phase)return;this.phase=state;
  if(state==='fusing')this.fusion={at:now,a:{...(this.a||a)},b:{...(this.b||b)}};
  if(state==='shot'){
   const start={...this.center},aim=this.aim||{x:0,y:-1};
   // One ray, shortened at the first boundary. Independent x/y clamping bends it.
   const vx=aim.x*Math.min(W,H)*.92,vy=aim.y*Math.min(W,H)*.92;
   let reach=1;for(const [v,s,lo,hi]of [[vx,start.x,W*.06,W*.94],[vy,start.y,H*.06,H*.94]]){if(v>0)reach=Math.min(reach,Math.max(0,(hi-s)/v));else if(v<0)reach=Math.min(reach,Math.max(0,(lo-s)/v));}
   this.shot={at:now,start,end:{x:start.x+vx*reach,y:start.y+vy*reach},r:Math.max(2,this.radius||r*.58),W,H};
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
  tint.addColorStop(0,'rgba(184,51,238,'+power*.74+')');tint.addColorStop(.48,'rgba(174,46,227,'+power*.55+')');tint.addColorStop(1,'rgba(156,40,218,0)');
  ctx.fillStyle=tint;ctx.fillRect(x-R*1.8,y-R*1.8,R*3.6,R*3.6);
  ctx.globalCompositeOperation='soft-light';
  const light=ctx.createRadialGradient(x,y,0,x,y,R*1.3);
  light.addColorStop(0,'rgba(218,127,255,'+power*.4+')');light.addColorStop(1,'rgba(148,49,216,0)');ctx.fillStyle=light;ctx.fillRect(x-R*1.3,y-R*1.3,R*2.6,R*2.6);ctx.restore();
 }
 draw(ctx,state,now,a,b,r,W,H,quiet=false,chargeAt=0){
  this.enter(state,now,a,b,r,W,H);const t=now/1000,mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2-r*.65};
  if(state==='blue')this.orb(ctx,a.x,a.y-r*.55,r,'#328aff',t,quiet);
  if(state==='red')this.orb(ctx,b.x,b.y-r*.55,r,'#ff284c',t,quiet);
  if(state==='dual'){this.orb(ctx,a.x,a.y-r*.55,r,'#328aff',t,quiet);this.orb(ctx,b.x,b.y-r*.55,r,'#ff284c',t,quiet);}
  if(state==='fusing'){
   const f=this.fusion,u=Math.min(1,Math.max(0,(now-f.at)/1000)),ease=u*u*(3-2*u),gap=Math.max(r*1.7,Math.hypot(f.a.x-f.b.x,f.a.y-f.b.y)*.5)*(1-ease);
   const angle=Math.atan2(f.a.y-f.b.y,f.a.x-f.b.x)+ease*Math.PI*.8;
   const pa={x:mid.x+Math.cos(angle)*gap,y:mid.y+Math.sin(angle)*gap},pb={x:mid.x-Math.cos(angle)*gap,y:mid.y-Math.sin(angle)*gap};
   if(u>.4){const power=(u-.4)/.6;this.tint(ctx,W,H,power);this.distortScene(ctx,now,mid.x,mid.y,r,W,H,power,quiet);}
   ctx.save();ctx.globalAlpha=1-ease*.9;this.orb(ctx,pa.x,pa.y,r*(1-ease*.52),'#328aff',t,quiet);this.orb(ctx,pb.x,pb.y,r*(1-ease*.52),'#ff284c',t,quiet);ctx.restore();
   if(u>.45){ctx.save();ctx.globalAlpha=(u-.45)/.55;this.orb(ctx,mid.x,mid.y,r*.58,'#b867ff',t,quiet);ctx.restore();}
   this.center=mid;this.radius=r*.58;
  }
  if(state==='purple'||state==='charging'){
   const charge=state==='charging'?Math.min(1,(now-chargeAt)/950):0;
   const x=mid.x,y=mid.y-(state==='charging'?r*.8:0),size=r*(.58-charge*.04);this.center={x,y};this.radius=size;
   this.tint(ctx,W,H,1+charge*.38);this.distortScene(ctx,now,x,y,r,W,H,1,quiet,charge);
   if(state==='charging')this.castingHalo(ctx,x,y,size,t,charge,W,H,quiet);
   this.orb(ctx,x,y,size,'#b867ff',t,quiet);
  }
  if(state==='shot'&&this.shot)this.projectile(ctx,now,W,H,quiet);
  this.a={...a};this.b={...b};
 }
 flight(age){return Math.min(1,Math.max(0,age/1.05));}
 projectile(ctx,now,W,H,quiet){
  const s=this.shot,age=(now-s.at)/1000,u=this.flight(age),ease=1-(1-u)**2;
  const p={x:s.start.x+(s.end.x-s.start.x)*ease,y:s.start.y+(s.end.y-s.start.y)*ease},size=s.r*(1-.75*u);
  ctx.save();ctx.scale(W/s.W,H/s.H);
  if(age<1.05){
   this.tint(ctx,s.W,s.H,1-u*.45);this.distortScene(ctx,now,p.x,p.y,size,s.W,s.H,(1-u)*.85,quiet);
   const dx=s.end.x-s.start.x,dy=s.end.y-s.start.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,tail=Math.min(.18,ease),back=Math.max(0,ease-tail),base={x:s.start.x+dx*back,y:s.start.y+dy*back};
   ctx.save();ctx.globalCompositeOperation='screen';
   const g=ctx.createLinearGradient(base.x,base.y,p.x,p.y);g.addColorStop(0,'#9c18ff00');g.addColorStop(.6,'#c24bff88');g.addColorStop(1,'#f9caff');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(base.x+nx*size*1.5,base.y+ny*size*1.5);ctx.quadraticCurveTo(base.x-dx*.03,base.y-dy*.03,base.x-nx*size*1.5,base.y-ny*size*1.5);ctx.closePath();ctx.fill();ctx.restore();
   const flash=Math.max(0,1-age/.28)*(quiet?.2:1);
   this.glow(ctx,s.start.x,s.start.y,s.r*6,'#e293ff',flash);
   this.ring(ctx,s.start.x,s.start.y,s.W*(.02+.52*(1-flash)),'#f3bcff',flash*.85);
   this.glow(ctx,p.x,p.y,size*2.5,'#ad38ff',.68);
   this.orb(ctx,p.x,p.y,size,'#b867ff',now/1000,quiet);
  }
  if(age>=1.05&&age<1.32)this.impact(ctx,s,age,quiet);
  ctx.restore();
 }
 impact(ctx,s,age,quiet){
  const x=s.end.x,y=s.end.y,R=Math.max(3,s.r*1.45),invert=Math.floor((age-1.05)*30)%5<2;
  ctx.save();if(!quiet){ctx.fillStyle=invert?'#fff':'#000';ctx.globalAlpha=.10;ctx.fillRect(0,0,s.W,s.H);ctx.globalAlpha=1;
   // Brief tapered manga impact rays converge on the distant core.
   ctx.fillStyle=invert?'#fff':'#000';for(let k=0;k<42;k++){const a=k/42*Math.PI*2+.04*Math.sin(k*9),far=Math.hypot(s.W,s.H)*1.6,near=R*(3+(k%7)*2),spread=.004+(k%4)*.003;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*near,y+Math.sin(a)*near);ctx.lineTo(x+Math.cos(a-spread)*far,y+Math.sin(a-spread)*far);ctx.lineTo(x+Math.cos(a+spread)*far,y+Math.sin(a+spread)*far);ctx.closePath();ctx.fill();}}
  this.glow(ctx,x,y,R*1.1,'#c868ff',1);ctx.fillStyle='#09020f';ctx.beginPath();ctx.arc(x,y,R,0,7);ctx.fill();this.ring(ctx,x,y,R*1.08,'#f2c9ff',1);ctx.restore();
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
   ctx.strokeStyle=i%3?'#cf72ff':'#fff0ff';ctx.lineWidth=.7+i%3*.45;
   ctx.beginPath();ctx.moveTo(x+d*Math.cos(a),y+d*Math.sin(a));
   ctx.lineTo(x+d*1.14*Math.cos(a+.024),y+d*1.14*Math.sin(a+.024));ctx.stroke();
  }
  ctx.restore();
  this.glow(ctx,x,y,r*(3+charge),'#b736ff',.12+charge*.08);
  ctx.save();ctx.globalCompositeOperation='screen';const reach=r*9+R*strength,g=ctx.createLinearGradient(x-reach,y,x+reach,y);g.addColorStop(0,'#e7aaff00');g.addColorStop(.5,'#ffe2ff88');g.addColorStop(1,'#e7aaff00');ctx.fillStyle=g;ctx.fillRect(x-reach,y-.5,reach*2,1);ctx.restore();
 }
 drawAftermath(ctx,now,W,H,quiet=false){
  this.aftermath=this.aftermath.filter(s=>now-s.at<3400);
  for(const s of this.aftermath){const age=(now-s.at)/1000;if(age<1.32)continue;
   const u=Math.min(1,(age-1.32)/1.8),power=(1-u)**2;
   const x=s.end.x*W/s.W,y=s.end.y*H/s.H;
   const waveAge=(age-1.32),burst=Math.max(0,1-waveAge/.56)*(quiet?.2:1);
   this.glow(ctx,x,y,Math.min(W,H)*(.065+waveAge*.24),'#da83ff',burst);
   this.ring(ctx,x,y,Math.min(W,H)*(.04+waveAge*1.4),'#f8caff',burst);
   this.tint(ctx,W,H,power);this.distortScene(ctx,now,x,y,Math.min(W,H)*(.035+u*.18),W,H,power*.95,quiet);
   ctx.save();ctx.globalCompositeOperation='screen';for(let k=0;k<3;k++){const wave=u-k*.09;if(wave<0)continue;this.ring(ctx,x,y,Math.min(W,H)*(.03+wave*.95),'#d791ff',power*(1-wave)*.3);}
   this.glow(ctx,x,y,Math.min(W,H)*(.02+u*.1),'#b742ff',power*.3);ctx.restore();
  }
 }
}
