(()=>{
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0));
function extended(p,tip,pip,mcp){
 const a={x:p[mcp].x-p[pip].x,y:p[mcp].y-p[pip].y,z:(p[mcp].z||0)-(p[pip].z||0)};
 const b={x:p[tip].x-p[pip].x,y:p[tip].y-p[pip].y,z:(p[tip].z||0)-(p[pip].z||0)};
 const cos=(a.x*b.x+a.y*b.y+a.z*b.z)/(Math.hypot(a.x,a.y,a.z)*Math.hypot(b.x,b.y,b.z)||1);
 return cos<-.45 && distance(p[tip],p[0])>distance(p[pip],p[0])*1.02;
}
function analyse(p){
 const flags=[[8,6,5],[12,10,9],[16,14,13],[20,18,17]].map(v=>extended(p,...v));
 const [index,middle]=flags,palm=Math.max(distance(p[5],p[17]),distance(p[0],p[9])*.65,.035);
 const planar=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const screenPalm=Math.max(planar(p[5],p[17]),planar(p[0],p[9])*.65,.035);
 const gap=planar(p[8],p[12])/screenPalm,closure=flags.filter(Boolean).length;
 let kind='other';
 if(closure>=3)kind='open';
 else if(index&&middle)kind=gap<.72?'merge':'dual';
 else if(index)kind='blue';
 else if(middle)kind='red';
 else if(closure===0)kind='fist';
 return {kind,gap,closure,flags};
}
function classify(p){return analyse(p).kind;}
function shotDirection(p,handedness='Right',mirrored=false){
 const wrist=p[0],tip=p[8],dx=tip.x-wrist.x,dy=tip.y-wrist.y,length=Math.hypot(dx,dy)||1;
 const side=(handedness==='Left'?-1:1)*(mirrored?-1:1);
 const x=dx/length+side*.5,y=Math.abs(dy/length)>.15?dy/length:-.75,n=Math.hypot(x,y)||1;
 return {x:x/n,y:y/n};
}
class Technique{
 constructor(){this.reset();}
 reset(){this.state='idle';this.since=0;this.candidate='';this.blue=false;this.red=false;this.mergeAt=0;this.lastCloseAt=0;this.shotAt=0;this.fusionAt=0;this.chargeAt=0;this.progress=0;this.readyAt=0;}
 update(input,now){
  const gesture=typeof input==='string'?input:input.kind;
  if(gesture!==this.candidate){this.candidate=gesture;this.since=now;}
  const held=now-this.since;
  if(this.state==='shot'){if(now-this.shotAt>2400)this.reset();return this.state;}
  if(this.state==='fusing'){
   this.progress=Math.min(1,(now-this.fusionAt)/1000);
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
  if((gesture==='dual'||gesture==='merge')&&held>70){this.blue=true;this.red=true;this.state='dual';}
  // Closing a hand after summoning both colors compresses them, rather than resetting.
  const near=gesture==='merge'||gesture==='fist'||(this.mergeAt&&gesture==='dual'&&typeof input==='object'&&input.gap<.86);
  if(near&&this.blue&&this.red){
   this.lastCloseAt=now;
   if(!this.mergeAt)this.mergeAt=now;
   if(now-this.mergeAt>180){this.state='fusing';this.fusionAt=now;this.progress=0;}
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

class TechniqueVFX{
 constructor(){this.phase='idle';this.particles=[];this.last=0;this.center={x:0,y:0};this.radius=20;this.shot=null;this.fusion=null;this.sprites={};this.aftermath=[];}
 clear(){this.particles=[];this.phase='idle';this.shot=null;this.fusion=null;this.aftermath=[];}
 sprite(color){
  if(this.sprites[color])return this.sprites[color];
  const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d'),gr=g.createRadialGradient(96,96,0,96,96,94);
  if(color==='#328aff'){
   gr.addColorStop(0,'#9eeeff');gr.addColorStop(.035,'#71d9ff');gr.addColorStop(.12,'#087beb');gr.addColorStop(.26,'#126eff65');gr.addColorStop(.52,'#126eff18');gr.addColorStop(1,'#126eff00');
  }else{gr.addColorStop(0,'#fff');gr.addColorStop(.07,'#fff');gr.addColorStop(.17,color);gr.addColorStop(.37,color+'88');gr.addColorStop(1,color+'00');}
  g.fillStyle=gr;g.fillRect(0,0,192,192);return this.sprites[color]=c;
 }
 glow(ctx,x,y,r,color,alpha=1){ctx.save();ctx.globalAlpha=Math.max(0,alpha);ctx.globalCompositeOperation='lighter';ctx.drawImage(this.sprite(color),x-r*4,y-r*4,r*8,r*8);ctx.restore();}
 enter(state,now,a,b,r,W,H){
  if(state===this.phase)return;this.phase=state;
  if(state==='fusing'){this.fusion={at:now,a:this.a||a,b:this.b||b};}
  if(state==='shot'){
   const start={...this.center},aim=this.aim||{x:0,y:-1},distance=Math.min(W,H)*1.1;
   this.shot={at:now,start,end:{x:Math.max(W*.08,Math.min(W*.92,start.x+aim.x*distance)),y:Math.max(H*.1,Math.min(H*.88,start.y+aim.y*distance))},r:Math.max(this.radius||r,r*1.1)};
   this.aftermath.push({at:now,start:{...start},end:{...this.shot.end},r:Math.max(this.shot.r,Math.min(W,H)*.04),W,H,seed:now*.001});
   if(this.aftermath.length>3)this.aftermath.shift();
   this.burst(start.x,start.y,60,'#bd68ff',300,now);
  }
 }
 burst(x,y,count,color,speed,now){for(let i=0;i<count;i++){const a=i*2.39996;const v=speed*(.25+(i%9)/12);this.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,color,born:now,life:600+(i%7)*140,size:1+(i%3)});}if(this.particles.length>220)this.particles.splice(0,this.particles.length-220);}
 ring(ctx,x,y,r,c,alpha,squash=1,rotate=0){
  ctx.save();ctx.translate(x,y);ctx.rotate(rotate);ctx.scale(1,squash);ctx.strokeStyle=c;ctx.globalAlpha=Math.max(0,alpha);ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,Math.max(.1,r),0,Math.PI*2);ctx.stroke();ctx.lineWidth=.5;ctx.beginPath();ctx.arc(0,0,Math.max(.1,r*1.04),0,Math.PI*2);ctx.stroke();ctx.restore();
 }
 arc(ctx,a,b,c,t,alpha=1){
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle=c;ctx.globalAlpha=alpha;ctx.lineWidth=1.7;ctx.beginPath();
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
  for(let k=0;k<=16;k++){const u=k/16,n=Math.sin(u*Math.PI)*Math.sin(k*2.7+t*13)*10;const x=a.x+dx*u-dy/len*n,y=a.y+dy*u+dx/len*n;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();ctx.restore();
 }
 orb(ctx,x,y,r,color,t,quiet=false){
  const blue=color==='#328aff',red=color==='#ff284c',pulse=1+Math.sin(t*3.1)*.025,rr=r*pulse;
  ctx.save();
  const aura=ctx.createRadialGradient(x,y,rr*.35,x,y,rr*3.6);
  aura.addColorStop(0,blue?'#096dff88':red?'#ff123da0':'#9739ff95');aura.addColorStop(.3,color+'65');aura.addColorStop(.62,color+'1c');aura.addColorStop(1,color+'00');ctx.fillStyle=aura;ctx.fillRect(x-rr*3.6,y-rr*3.6,rr*7.2,rr*7.2);
  const body=ctx.createRadialGradient(x-rr*.12,y-rr*.14,0,x,y,rr*1.16);
  body.addColorStop(0,blue?'#c8f9ff':red?'#fff1e9':'#fff3ff');body.addColorStop(.12,blue?'#a0e6ff':red?'#ffe5e6':'#f6d6ff');body.addColorStop(.38,blue?'#3f9dff':red?'#ff6880':'#d36cff');body.addColorStop(.7,blue?'#0759e9':red?'#ec1236':'#8919dc');body.addColorStop(.92,blue?'#002c97cc':red?'#950925cc':'#45098dcc');body.addColorStop(1,color+'00');
  ctx.fillStyle=body;ctx.beginPath();ctx.arc(x,y,rr*1.18,0,Math.PI*2);ctx.fill();
  ctx.globalCompositeOperation='screen';
  // Clouds and inward wisps give the sphere volume without a drawn outline.
  for(let k=0;k<(quiet?6:13);k++){
   const a=k*2.399+t*(k%2?.21:-.27),rad=rr*(.25+(((k*.137+t*.09)%1+1)%1)*1.05),px=x+Math.cos(a)*rad,py=y+Math.sin(a)*rad;
   const cloud=ctx.createRadialGradient(px,py,0,px,py,rr*.65);cloud.addColorStop(0,color+'48');cloud.addColorStop(.5,color+'16');cloud.addColorStop(1,color+'00');ctx.fillStyle=cloud;ctx.fillRect(px-rr*.65,py-rr*.65,rr*1.3,rr*1.3);
  }
  const count=quiet?8:24;ctx.fillStyle=blue?'#58baff':red?'#ff4e65':'#d880ff';
  for(let k=0;k<count;k++){const u=((k*.137+t*.15)%1+1)%1,a=k*2.399+t*.1,rad=rr*(1.3+(1-u)*1.5);ctx.globalAlpha=u*.45;ctx.beginPath();ctx.arc(x+Math.cos(a)*rad,y+Math.sin(a)*rad,.5+u*.9,0,7);ctx.fill();}
  ctx.restore();
 }
 corona(ctx,x,y,r,t,charge,quiet){
  this.orb(ctx,x,y,r,'#b867ff',t,quiet);ctx.save();ctx.globalCompositeOperation='lighter';
  const count=quiet?5:12;
  for(let k=0;k<count;k++){const a=k/count*Math.PI*2+t*.22,rr=r*(2.5+Math.sin(t*4+k)*.8+charge);this.arc(ctx,{x:x+Math.cos(a)*r*.8,y:y+Math.sin(a)*r*.8},{x:x+Math.cos(a)*rr,y:y+Math.sin(a)*rr},k%2?'#b17dff':'#f2b5ff',t+k,.25+charge*.3);}
  ctx.restore();
 }
 distortScene(ctx,now,x,y,r,W,H,power,quiet){
  if(!ctx.canvas||power<=0)return;
  // Sample the actual camera composite, not a painted aura; reuse the small buffers.
  const R=Math.min(Math.min(W,H)*.48,Math.max(r*11,Math.min(W,H)*.36)),pad=24,N=Math.ceil((R+pad)*2),center=N/2;
  if(!this.lens){this.lens=document.createElement('canvas');this.warp=document.createElement('canvas');}
  if(this.lens.width!==N){this.lens.width=this.lens.height=this.warp.width=this.warp.height=N;}
  const original=this.lens.getContext('2d'),warped=this.warp.getContext('2d'),sx=ctx.canvas.width/W,sy=ctx.canvas.height/H;
  original.clearRect(0,0,N,N);original.drawImage(ctx.canvas,(x-center)*sx,(y-center)*sy,N*sx,N*sy,0,0,N,N);
  warped.clearRect(0,0,N,N);warped.globalCompositeOperation='source-over';
  const step=quiet?4:3,t=now/1000,amount=quiet?.4:1;
  for(let row=Math.floor(pad);row<N-pad;row+=step){
   const dy=row-center,u=dy/R;if(Math.abs(u)>=1)continue;
   const chord=Math.sqrt(Math.max(0,R*R-dy*dy)),envelope=(1-u*u)**2;
   const pull=(.14+Math.sin(t*2.1-u*6)*.035)*envelope*power*amount;
   const shift=Math.sin(u*7-t*1.8)*5*envelope*power*amount;
   const sourceY=center+dy*(1-pull*.65),sourceX=center-chord*(1-pull)+shift;
   warped.drawImage(this.lens,sourceX,sourceY,Math.max(1,chord*2*(1-pull)),step,center-chord,row,chord*2,step+.6);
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
  const dt=Math.min(.05,Math.max(0,(now-this.last)/1000||.016));this.last=now;
  if(state==='shot'&&this.phase!=='shot'&&ctx.canvas){
   const scene=document.createElement('canvas');scene.width=ctx.canvas.width;scene.height=ctx.canvas.height;scene.getContext('2d').drawImage(ctx.canvas,0,0);this.scene=scene;
  }
  this.enter(state,now,a,b,r,W,H);const t=now/1000,mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2-12};
  const fusionPower=state==='fusing'?Math.min(1,(now-this.fusion.at)/1000):1;
  if(['fusing','purple','charging'].includes(state))this.distortScene(ctx,now,mid.x,mid.y-(state==='charging'?r*1.5:0),r,W,H,fusionPower,quiet);
  if(state==='shot'&&this.aftermath.length&&!this.aftermath.at(-1).scene)this.aftermath.at(-1).scene=this.scene;
  if(state==='blue')this.orb(ctx,a.x,a.y-8,r,'#328aff',t,quiet);
  if(state==='red')this.orb(ctx,b.x,b.y-8,r,'#ff284c',t,quiet);
  if(state==='dual'){
   this.orb(ctx,a.x,a.y-8,r,'#328aff',t,quiet);this.orb(ctx,b.x,b.y-8,r,'#ff284c',t,quiet);
   const tension=Math.max(0,1-Math.hypot(a.x-b.x,a.y-b.y)/(r*9));
   if(tension>.1){this.glow(ctx,mid.x,mid.y,r*tension*.55,'#b35bff',tension);}
  }
  if(state==='fusing'){
   const f=this.fusion,u=Math.min(1,(now-f.at)/1000),ease=u*u*(3-2*u),spin=u*u*Math.PI*4;
   const initialGap=Math.max(r*2.5,Math.hypot(f.a.x-f.b.x,f.a.y-f.b.y)*.5);
   const gap=initialGap*(1-ease),x=mid.x,y=mid.y,angle=Math.atan2(f.a.y-f.b.y,f.a.x-f.b.x);
   const pa={x:x+Math.cos(spin+angle)*gap,y:y+Math.sin(spin+angle)*gap*.6};
   const pb={x:x-Math.cos(spin+angle)*gap,y:y-Math.sin(spin+angle)*gap*.6};
   for(let k=6;k>0;k--){const lag=spin+angle-k*.1,fade=(1-k/7)*(1-u)*.25;this.glow(ctx,x+Math.cos(lag)*gap,y+Math.sin(lag)*gap*.6,r*.45,'#328aff',fade);this.glow(ctx,x-Math.cos(lag)*gap,y-Math.sin(lag)*gap*.6,r*.45,'#ff284c',fade);}
   this.orb(ctx,pa.x,pa.y,r*(1-u*.7),'#328aff',t,quiet);this.orb(ctx,pb.x,pb.y,r*(1-u*.7),'#ff284c',-t,quiet);
   this.glow(ctx,x,y,r*(.25+ease*.4),'#b45bff',ease);
   this.ring(ctx,x,y,r*(5-3.6*ease),'#dca9ff',Math.sin(u*Math.PI)*.7,.65,t*.8);
   this.center=mid;this.radius=r*.65;
  }
  if(state==='purple'||state==='charging'){
   const charge=state==='charging'?Math.min(1,(now-chargeAt)/950):0;
   const size=r*(.65-charge*.12)*(1+Math.sin(t*(5+charge*9))*.035);
   // Hover above the closed fingertips; keep the compressed core visible.
   const x=mid.x,y=mid.y-(state==='charging'?r*1.5:0);this.center={x,y};this.radius=size;
   if(state==='charging')this.castingHalo(ctx,x,y,size,t,charge,W,H,quiet);
   this.orb(ctx,x,y,size,'#b867ff',t,quiet);
   this.glow(ctx,x,y,size*.65,'#e3a5ff',.9);
   for(let k=0;k<(quiet?4:12);k++){const u=(t*.65+k/12)%1,angle=k*2.399-t*.5,rr=r*(1+(1-u)*5);this.glow(ctx,x+Math.cos(angle)*rr,y+Math.sin(angle)*rr,.4+u*.5,'#dca4ff',u*.4);}
  }
  if(state==='shot'&&this.shot)this.projectile(ctx,now,W,H,quiet);
  ctx.save();ctx.globalCompositeOperation='lighter';
  this.particles=this.particles.filter(p=>now-p.born<p.life);
  for(const p of this.particles){const u=(now-p.born)/p.life,ox=p.x,oy=p.y;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.exp(-dt*1.3);p.vy*=Math.exp(-dt*1.3);ctx.strokeStyle=p.color;ctx.globalAlpha=(1-u)*.8;ctx.lineWidth=p.size;ctx.beginPath();ctx.moveTo(ox,oy);ctx.lineTo(p.x,p.y);ctx.stroke();}
  ctx.restore();this.a={...a};this.b={...b};
 }
 projectile(ctx,now,W,H,quiet){
  const s=this.shot,age=(now-s.at)/1000,t=now/1000,launch=s.start,end=s.end;
  const u=Math.min(1,Math.max(0,(age-.1)/.72)),ease=u*u;
  const p={x:launch.x+(end.x-launch.x)*ease,y:launch.y+(end.y-launch.y)*ease},radius=s.r*(3.2-ease*1.2);
  ctx.save();ctx.globalCompositeOperation='lighter';
  if(age<1.2){
   const shock=Math.min(1,age/1.1);this.ring(ctx,launch.x,launch.y,12+shock*W*.85,'#c491ff',(1-shock)*.8,.55);
   this.ring(ctx,launch.x,launch.y,4+shock*W*.55,'#efc8ff',(1-shock)*.5,.65,.4);
  }
  if(u<1){
   for(let k=16;k>0;k--){const tail=Math.max(0,u-k*.018),v=tail*tail,x=launch.x+(end.x-launch.x)*v,y=launch.y+(end.y-launch.y)*v;this.glow(ctx,x,y,radius*(1-k/22),'#8d32ff',(1-k/17)*.28);}
   for(let side=-1;side<=1;side+=2){ctx.beginPath();for(let k=0;k<=28;k++){const v=k/28,xx=launch.x+(p.x-launch.x)*v+Math.sin(v*20-age*22)*radius*.65*side,yy=launch.y+(p.y-launch.y)*v;k?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.strokeStyle=side<0?'#8588ff':'#ff8bff';ctx.globalAlpha=.65;ctx.lineWidth=2;ctx.stroke();}
   ctx.globalAlpha=1;this.corona(ctx,p.x,p.y,radius,t,1,quiet);
  }
  if(age>.78){
   const blast=(age-.78)/1.5,fade=Math.max(0,1-blast),size=s.r*(1+Math.sin(Math.min(1,blast*2)*Math.PI*.5)*8);
   if(!s.exploded){s.exploded=true;this.burst(end.x,end.y,quiet?25:90,'#c18aff',370,now);}
   this.glow(ctx,end.x,end.y,size,'#a646ff',fade*.95);
   for(let k=0;k<3;k++){const wave=Math.max(0,blast-k*.12);this.ring(ctx,end.x,end.y,8+wave*W*.9,k%2?'#8c7dff':'#dfadff',Math.max(0,fade-k*.15)*.7,.68+k*.12);}
   if(!quiet&&blast<.2){ctx.fillStyle='rgba(201,158,255,'+(.2-blast)*.6+')';ctx.fillRect(0,0,W,H);}
  }
  ctx.restore();
 }
 castingHalo(ctx,x,y,r,t,charge,W,H,quiet){
  const R=Math.min(W*.55,H*.32)*(1+charge*.06);
  ctx.save();ctx.globalCompositeOperation='screen';
  const field=ctx.createRadialGradient(x,y,R*.25,x,y,R*1.16);
  field.addColorStop(0,'#28104700');field.addColorStop(.3,'#58179d10');field.addColorStop(.58,'#7c22ca38');field.addColorStop(.81,'#8a36d965');field.addColorStop(.9,'#c17cff85');field.addColorStop(.95,'#7627d747');field.addColorStop(1,'#2c0c5c00');ctx.fillStyle=field;ctx.fillRect(x-R*1.16,y-R*1.16,R*2.32,R*2.32);
  for(let j=0;j<3;j++){
   ctx.beginPath();for(let k=0;k<=128;k++){const a=k/128*Math.PI*2,rad=R*(.95+j*.018+.005*Math.sin(a*13+t*.9+j));const px=x+Math.cos(a)*rad,py=y+Math.sin(a)*rad;k?ctx.lineTo(px,py):ctx.moveTo(px,py);}
   ctx.strokeStyle=j===1?'rgba(218,175,255,.65)':'rgba(147,88,230,.3)';ctx.lineWidth=j===1?1.3:4;ctx.stroke();
  }
  const stars=quiet?8:24;
  for(let k=0;k<stars;k++){
   const a=k/stars*Math.PI*2+t*.025,px=x+Math.cos(a)*R*.97,py=y+Math.sin(a)*R*.97,intensity=.5+.35*Math.sin(t*1.5+k*4.3);
   this.glow(ctx,px,py,1.1+intensity*1.2,'#c795ff',intensity);
   ctx.strokeStyle='rgba(239,215,255,'+intensity*.7+')';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(px-3,py);ctx.lineTo(px+3,py);ctx.moveTo(px,py-4);ctx.lineTo(px,py+4);ctx.stroke();
  }
  const beam=ctx.createLinearGradient(x-R*1.3,y,x+R*1.3,y);
  beam.addColorStop(0,'#be65ff00');beam.addColorStop(.25,'#b85fff55');beam.addColorStop(.48,'#f7d8ffcc');beam.addColorStop(.5,'#fff4ff');beam.addColorStop(.52,'#f7d8ffcc');beam.addColorStop(.75,'#b85fff55');beam.addColorStop(1,'#be65ff00');ctx.fillStyle=beam;ctx.globalAlpha=quiet?.4:.65;ctx.fillRect(x-R*1.3,y-.8,R*2.6,1.6);ctx.globalAlpha=.14;ctx.fillRect(x-R*1.3,y-5,R*2.6,10);
  ctx.globalAlpha=quiet?.25:.65;ctx.strokeStyle='#f4d4ff';ctx.lineWidth=.85;ctx.beginPath();ctx.moveTo(x,y-r*4.5);ctx.lineTo(x,y+r*4.5);ctx.stroke();
  ctx.restore();
 }
 drawAftermath(ctx,now,W,H,quiet=false){
  this.aftermath=this.aftermath.filter(z=>now-z.at<12000);
  for(const z of this.aftermath){
   const age=(now-z.at)/1000;if(age<.15)continue;
   const fade=Math.min(1,(12-age)/3),travel=Math.min(1,Math.max(0,(age-.1)/.72))**2;
   const dx=z.end.x-z.start.x,dy=z.end.y-z.start.y,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
   const rand=k=>{const v=Math.sin(k*127.1+z.seed*17.7)*43758.5453;return v-Math.floor(v);};
   const point=(u,side=0)=>({x:z.start.x+dx*u+nx*side,y:z.start.y+dy*u+ny*side});
   ctx.save();ctx.scale(W/z.W,H/z.H);ctx.globalAlpha=fade;
   // A receding, torn channel remains after the projectile has left.
   ctx.beginPath();
   for(let side=-1;side<=1;side+=2){for(let k=0;k<=24;k++){const u=(side<0?k/24:1-k/24)*travel;
    const width=z.r*(2.7-u*1.7)*(1+rand(k+31*(side+1))*.45);
    const p=point(u,side*width);if(side<0&&k===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
   }}
   ctx.closePath();ctx.fillStyle='rgba(8,4,18,.63)';ctx.fill();ctx.strokeStyle='rgba(189,38,255,.95)';ctx.lineWidth=4;ctx.stroke();
   ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle='rgba(238,83,255,'+Math.max(.22,.85-age*.045)+')';ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
   ctx.save();ctx.globalCompositeOperation='lighter';
   const heat=Math.max(0,1-age/10);
   for(let side=-1;side<=1;side+=2){
    ctx.beginPath();for(let k=0;k<=38;k++){const u=k/38*travel,w=z.r*(2.5-u*1.6)*(1+Math.sin(k*2.8)*.13),p=point(u,side*w);k?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);}
    ctx.strokeStyle='rgba(127,20,255,'+(heat*.5+.15)+')';ctx.lineWidth=10;ctx.stroke();
    ctx.strokeStyle='rgba(239,77,255,'+(heat*.7+.16)+')';ctx.lineWidth=3;ctx.stroke();
    ctx.strokeStyle='rgba(255,193,255,'+heat*.7+')';ctx.lineWidth=.8;ctx.stroke();
   }
   for(let k=0;k<(quiet?8:20);k++){
    const u=.06+k/22;if(u>travel)continue;const p=point(u,Math.sin(k*11+age*3)*z.r*1.4);
    this.glow(ctx,p.x,p.y,1.5+(1-u)*1.7,'#e735ff',heat*.65);
   }
   if(age<2.6){const u=Math.min(1,(age-.15)/1.2),p=point(travel);this.ring(ctx,p.x,p.y,z.r*(2+u*12),'#dc4aff',(1-u)*.8,.55);this.ring(ctx,p.x,p.y,z.r*(2+u*8),'#ad6bff',(1-u)*.7,.75);}
   ctx.restore();
   // Branching fractures reveal progressively along both edges.
   for(let k=0;k<32;k++){
    const u=.04+k/34;if(u>travel)break;const side=k%2?-1:1,width=z.r*(2.7-u*1.7);
    const p=point(u,side*width),growth=Math.min(1,Math.max(0,(age-(.15+Math.sqrt(u)*.72))*2.8));
    const reach=(22+rand(k+97)*75)*(1-u*.6)*growth;
    const end={x:p.x+nx*side*reach+dx/len*reach*.25,y:p.y+ny*side*reach+dy/len*reach*.25};
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+(end.x-p.x)*.42+5,p.y+(end.y-p.y)*.42-3);ctx.lineTo(end.x,end.y);
    ctx.strokeStyle='rgba(10,5,22,.9)';ctx.lineWidth=2.5;ctx.stroke();
    ctx.strokeStyle='rgba(223,65,255,'+Math.max(.22,.95-age*.05)+')';ctx.lineWidth=1.7;ctx.stroke();
    if(k%3===0){ctx.beginPath();ctx.moveTo(end.x,end.y);ctx.lineTo(end.x+nx*side*reach*.2+9,end.y+ny*side*reach*.2-7);ctx.stroke();}
   }
   // Heavy shards travel outward and settle as rubble, independent of frame rate.
   const count=quiet?28:78;
   for(let k=0;k<count;k++){
    const u=.05+rand(k+15)*.95,delay=.12+Math.sqrt(u)*.72,elapsed=age-delay;if(elapsed<0)continue;
    const side=k%2?-1:1,flight=.65+rand(k+42)*.7,t=Math.min(elapsed,flight),origin=point(u,side*z.r*(2.6-u*1.6));
    const speed=(55+rand(k+98)*140)*(1-u*.5),vx=nx*side*speed,vy=ny*side*speed-90-rand(k+67)*100;
    const x=origin.x+vx*t,y=origin.y+vy*t+135*t*t,size=(3+rand(k+74)*10)*(1-u*.4);
    ctx.save();ctx.translate(x,y);ctx.rotate(rand(k)*6+t*side*3);ctx.beginPath();ctx.moveTo(-size,-size*.45);ctx.lineTo(size*.25,-size);ctx.lineTo(size,size*.2);ctx.lineTo(size*.3,size*.6);ctx.lineTo(-size*.6,size*.8);ctx.closePath();
    ctx.fillStyle=k%3?'#473054':'#9c55c9';ctx.fill();
    if(z.scene&&k%3!==0){
     ctx.save();ctx.clip();const scaleX=z.scene.width/z.W,scaleY=z.scene.height/z.H;
     const sx=Math.max(0,Math.min(z.scene.width-size*2*scaleX,origin.x*scaleX-size*scaleX)),sy=Math.max(0,Math.min(z.scene.height-size*2*scaleY,origin.y*scaleY-size*scaleY));
     ctx.drawImage(z.scene,sx,sy,size*2*scaleX,size*2*scaleY,-size,-size,size*2,size*2);ctx.fillStyle='rgba(157,37,225,.25)';ctx.fillRect(-size,-size,size*2,size*2);ctx.restore();
    }
    ctx.strokeStyle='rgba(234,108,255,.9)';ctx.lineWidth=1;ctx.stroke();ctx.restore();
   }
   // Two moving walls of pulverized scenery chase the destructive front.
   if(age<5){
    for(let k=0;k<(quiet?8:18);k++){
     const u=.04+k/20;if(u>travel)continue;
     const delay=.12+Math.sqrt(u)*.72,elapsed=age-delay;if(elapsed<0)continue;
     const opacity=Math.min(1,elapsed*3)*Math.max(0,1-elapsed/4.2);
     for(let side=-1;side<=1;side+=2){
      const offset=z.r*(2.4-u*1.4)+elapsed*(18+rand(k+400)*20),p=point(u,side*offset),rise=elapsed*(25+rand(k+410)*35);
      const radius=z.r*(1.3-u*.5)*(1+elapsed*.5),x=p.x,y=p.y-rise;
      const g=ctx.createRadialGradient(x,y,0,x,y,radius);g.addColorStop(0,'rgba(179,100,203,'+opacity*.42+')');g.addColorStop(.45,'rgba(111,68,139,'+opacity*.3+')');g.addColorStop(1,'rgba(68,39,85,0)');ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
     }
    }
   }
   // Dust continues rising while the fissure cools.
   const dustFade=Math.max(0,Math.min(1,(age-.35)*1.4))*Math.max(0,1-(age-2)/6);
   for(let k=0;k<(quiet?8:19);k++){
    const u=.1+rand(k+220)*.9;if(u>travel)continue;
    const p=point(u,(rand(k+140)-.5)*z.r*5),rise=Math.max(0,age-.2-Math.sqrt(u)*.65);
    const x=p.x+Math.sin(k+age*.35)*rise*9,y=p.y-rise*(13+rand(k+192)*13);
    const radius=(10+rand(k+181)*22)*(1+rise*.25);
    const g=ctx.createRadialGradient(x,y,0,x,y,radius);g.addColorStop(0,'rgba(133,36,203,'+dustFade*.4+')');g.addColorStop(1,'rgba(78,15,137,0)');ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
   }
   if(age>.78){
    const impact=Math.min(1,(age-.78)*2),radius=z.r*(3+impact*3);
    ctx.save();ctx.translate(z.end.x,z.end.y);ctx.scale(1,.46);ctx.beginPath();for(let k=0;k<=48;k++){const a=k/48*Math.PI*2,r=radius*(.8+rand(k+320)*.3);k?ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r):ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);}ctx.closePath();ctx.fillStyle='rgba(6,3,14,.68)';ctx.fill();ctx.strokeStyle='rgba(213,58,255,'+Math.max(.25,.95-age*.045)+')';ctx.lineWidth=2;ctx.stroke();ctx.restore();
    if(age<6)this.ring(ctx,z.end.x,z.end.y,z.r*(5+(age-.78)*7),'#d55cff',Math.max(0,(6-age)*.14),.43);
    const burn=Math.max(0,1-(age-.8)/8);this.glow(ctx,z.end.x,z.end.y,z.r*2.4,'#9a10ff',burn*.46);
   }
   ctx.restore();
  }
 }
}

class TechniqueVoice{
 constructor(){this.enabled=true;this.volume=.85;this.context=null;this.bus=null;this.out=null;this.buffers={};this.names={blue:'你提供的順轉.mp4',red:'你提供的逆轉.mp4',purple:'五條悟：虛式・茈'};this.played=new Set();this.sources=[];this.nextAt=0;this.db=null;this.loadPromise=this.load();}
 async load(){
  if(!window.indexedDB)return;
  try{this.db=await new Promise((resolve,reject)=>{const q=indexedDB.open('limitless-voices',1);q.onupgradeneeded=()=>q.result.createObjectStore('clips');q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
   for(const key of ['blue','red','purple']){const item=await new Promise(resolve=>{const q=this.db.transaction('clips').objectStore('clips').get(key);q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});if(item){this.names[key]=item.name;this.buffers[key]={bytes:item.bytes};document.dispatchEvent(new Event('voices-loaded'));}}
  }catch{}
 }
 async unlock(){
  if(!this.context){this.context=new AudioContext();this.bus=this.context.createGain();this.bus.gain.value=this.volume;this.out=this.context.createMediaStreamDestination();this.bus.connect(this.context.destination);this.bus.connect(this.out);}
  await this.context.resume();
  await this.loadPromise;
  if(!this.decoding)this.decoding=(async()=>{
   for(const key of ['blue','red','purple']){
    try{
     if(!this.buffers[key]){const sources={blue:'gojo-blue.mp4',red:'gojo-red.mp4',purple:'gojo-purple.mp3'};const response=await fetch(sources[key]+'?v=5.3');if(!response.ok)continue;this.buffers[key]={bytes:await response.arrayBuffer()};}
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
  if(this.db)await new Promise((resolve,reject)=>{const tx=this.db.transaction('clips','readwrite');tx.objectStore('clips').put({name:file.name,bytes},key);tx.oncomplete=resolve;tx.onerror=reject;});
 }
 round(){this.played.clear();this.stop();}
 stop(){for(const source of this.sources){try{source.stop();}catch{}}this.sources=[];this.nextAt=0;}
 cue(key,preview=false){
  if(!this.enabled&&!preview)return false;
  const buffer=this.buffers[key];if(!buffer||buffer.bytes||!this.context||(!preview&&this.played.has(key)))return false;
  if(!preview)this.played.add(key);
  const source=this.context.createBufferSource();source.buffer=buffer;source.connect(this.bus);
  const at=preview?this.context.currentTime:Math.max(this.context.currentTime,this.nextAt);source.start(at);this.nextAt=at+buffer.duration+.06;this.sources.push(source);source.onended=()=>{this.sources=this.sources.filter(x=>x!==source);};return true;
 }
 setVolume(value){this.volume=value;if(this.bus)this.bus.gain.value=value;}
}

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
 const impactAge=vfx.shot?(now-vfx.shot.at)/1000:99;const grayscale=phase==='shot'?1:Math.max(0,1-(impactAge-2.4)/1.2);ctx.save();ctx.filter='grayscale('+Math.max(0,Math.min(1,grayscale))+') contrast('+(1+grayscale*.1)+')';
 if(active&&video.readyState>=2){ctx.save();const s=Math.max(W/video.videoWidth,H/video.videoHeight),w=video.videoWidth*s,h=video.videoHeight*s;if(front){ctx.translate(W,0);ctx.scale(-1,1);}ctx.drawImage(video,(W-w)/2,(H-h)/2,w,h);ctx.restore();ctx.fillStyle='rgba(11,4,25,.10)';ctx.fillRect(0,0,W,H);}else background(now);
 ctx.restore();
 vfx.drawAftermath(ctx,now,W,H,quiet);
 if(!active&&!demo){const x=W*(W<650?.76:.7),y=H*.4,r=W<650?13:24;vfx.orb(ctx,x-25,y-32,r*.7,'#328aff',t,quiet);vfx.orb(ctx,x+25,y+32,r*.7,'#ff284c',-t,quiet);return;}
 let a,b,r=Math.min(W,H)*.023;
 if(demo){
  const cycle=(now-t0)%23000,base=now-cycle;
  a={x:W*.39,y:H*.51};b={x:W*.61,y:H*.51};vfx.aim={x:.38,y:-.92};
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
   vfx.aim=shotDirection(drawPoints,handSide,front);a=drawPoints[8];b=drawPoints[12];const desired=Math.max(7,Math.min(18,Math.hypot(drawPoints[0].x-drawPoints[9].x,drawPoints[0].y-drawPoints[9].y)*.10));orbRadius=orbRadius?orbRadius+(desired-orbRadius)*(1-Math.exp(-dt*12)):desired;r=orbRadius;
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
 const original=pendingVideo,job={cancelled:false},custom=$('exportMusic').value==='custom',trackName=custom?'所選配樂':'yuki 配樂';if(custom&&!audioURL){toast('請先選擇配樂檔案。');return;}music.pause();music.src=custom?audioURL:'yuki.m4a?v=5.3';music.load();mixJob=job;$('downloadMusic').disabled=true;$('exportMusic').disabled=true;$('exportMusicFile').disabled=true;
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

})();
