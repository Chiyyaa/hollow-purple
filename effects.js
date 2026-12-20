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
