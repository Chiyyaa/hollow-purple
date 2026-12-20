class TechniqueVFX{
 constructor(){this.phase='idle';this.particles=[];this.last=0;this.center={x:0,y:0};this.radius=20;this.shot=null;this.fusion=null;this.sprites={};}
 clear(){this.particles=[];this.phase='idle';this.shot=null;this.fusion=null;}
 sprite(color){
  if(this.sprites[color])return this.sprites[color];
  const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d'),gr=g.createRadialGradient(96,96,0,96,96,94);
  gr.addColorStop(0,'#fff');gr.addColorStop(.07,'#fff');gr.addColorStop(.17,color);gr.addColorStop(.37,color+'88');gr.addColorStop(1,color+'00');g.fillStyle=gr;g.fillRect(0,0,192,192);return this.sprites[color]=c;
 }
 glow(ctx,x,y,r,color,alpha=1){ctx.save();ctx.globalAlpha=Math.max(0,alpha);ctx.globalCompositeOperation='lighter';ctx.drawImage(this.sprite(color),x-r*4,y-r*4,r*8,r*8);ctx.restore();}
 enter(state,now,a,b,r,W,H){
  if(state===this.phase)return;this.phase=state;
  if(state==='fusing'){this.fusion={at:now,a:this.a||a,b:this.b||b};}
  if(state==='shot'){
   const start={...this.center};this.shot={at:now,start,end:{x:W*.5+(start.x-W*.5)*.18,y:H*.25},r:this.radius||r};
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
  this.glow(ctx,x,y,r,color);
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle=color;ctx.lineWidth=1.4;
  for(let j=0;j<3;j++){ctx.beginPath();for(let k=0;k<=56;k++){const a=k/56*Math.PI*2,rr=r*(1+.12*Math.sin(a*7+t*5+j)+.06*Math.cos(a*11-t*4));let px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;k?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.stroke();}
  for(let j=0;j<3;j++)this.ring(ctx,x,y,r*(1.6+j*.4),color,.6,.3+j*.09,t*(j%2?-.7:.6)+j);
  const count=quiet?8:22;ctx.fillStyle=color;
  for(let k=0;k<count;k++){const a=k*2.399+t*(k%2?1.2:-1),rr=r*(1.3+((k*.13+t*.23)%1)*2);ctx.globalAlpha=.7*(1-(rr/r-1.3)/2);ctx.fillRect(x+Math.cos(a)*rr,y+Math.sin(a)*rr,1.8,1.8);}ctx.restore();
 }
 corona(ctx,x,y,r,t,charge,quiet){
  this.orb(ctx,x,y,r,'#b867ff',t,quiet);ctx.save();ctx.globalCompositeOperation='lighter';
  const count=quiet?5:12;
  for(let k=0;k<count;k++){const a=k/count*Math.PI*2+t*.22,rr=r*(2.5+Math.sin(t*4+k)*.8+charge);this.arc(ctx,{x:x+Math.cos(a)*r*.8,y:y+Math.sin(a)*r*.8},{x:x+Math.cos(a)*rr,y:y+Math.sin(a)*rr},k%2?'#b17dff':'#f2b5ff',t+k,.25+charge*.3);}
  ctx.restore();
 }
 draw(ctx,state,now,a,b,r,W,H,quiet=false,chargeAt=0){
  const dt=Math.min(.05,Math.max(0,(now-this.last)/1000||.016));this.last=now;
  this.enter(state,now,a,b,r,W,H);const t=now/1000,mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2-12};
  if(state==='blue')this.orb(ctx,a.x,a.y-8,r,'#328aff',t,quiet);
  if(state==='red')this.orb(ctx,b.x,b.y-8,r,'#ff284c',t,quiet);
  if(state==='dual'){
   this.orb(ctx,a.x,a.y-8,r,'#328aff',t,quiet);this.orb(ctx,b.x,b.y-8,r,'#ff284c',t,quiet);
   const tension=Math.max(0,1-Math.hypot(a.x-b.x,a.y-b.y)/(r*9));
   if(tension>.1){this.arc(ctx,a,b,'#c98cff',t,tension*.9);this.glow(ctx,mid.x,mid.y,r*tension*.55,'#b35bff',tension);}
  }
  if(state==='fusing'){
   const f=this.fusion,u=Math.min(1,(now-f.at)/1000),ease=u*u*(3-2*u),spin=u*u*Math.PI*4;
   const initialGap=Math.max(r*2.5,Math.hypot(f.a.x-f.b.x,f.a.y-f.b.y)*.5);
   const gap=initialGap*(1-ease),x=mid.x,y=mid.y;
   const pa={x:x+Math.cos(spin+Math.PI)*gap,y:y+Math.sin(spin+Math.PI)*gap*.6};
   const pb={x:x+Math.cos(spin)*gap,y:y+Math.sin(spin)*gap*.6};
   for(let k=6;k>0;k--){const lag=spin-k*.1,fade=(1-k/7)*(1-u)*.25;this.glow(ctx,x-Math.cos(lag)*gap,y-Math.sin(lag)*gap*.6,r*.45,'#328aff',fade);this.glow(ctx,x+Math.cos(lag)*gap,y+Math.sin(lag)*gap*.6,r*.45,'#ff284c',fade);}
   this.orb(ctx,pa.x,pa.y,r*(1-u*.7),'#328aff',t,quiet);this.orb(ctx,pb.x,pb.y,r*(1-u*.7),'#ff284c',-t,quiet);this.arc(ctx,pa,pb,'#f2bdff',t,.8);
   this.glow(ctx,x,y,r*(.25+ease*1.1),'#b45bff',ease);
   this.ring(ctx,x,y,r*(5-3.6*ease),'#dca9ff',Math.sin(u*Math.PI)*.7,.65,t*.8);
   this.center=mid;this.radius=r*1.4;
  }
  if(state==='purple'||state==='charging'){
   const charge=state==='charging'?Math.min(1,(now-chargeAt)/950):0;
   const size=r*(1.45-charge*.45)*(1+Math.sin(t*(5+charge*9))*.045);
   // Hover above the closed fingertips; keep the compressed core visible.
   const x=mid.x,y=mid.y-(state==='charging'?r*1.5:0);this.center={x,y};this.radius=size;
   const g=ctx.createRadialGradient(x,y,1,x,y,H*.65);g.addColorStop(0,'#9b42ff25');g.addColorStop(1,'#9b42ff00');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
   this.corona(ctx,x,y,size,t,charge,quiet);
   for(let k=0;k<(quiet?12:36);k++){const u=(t*.65+k/36)%1,angle=k*2.399-t*.5,rr=r*(2+(1-u)*8);this.glow(ctx,x+Math.cos(angle)*rr,y+Math.sin(angle)*rr,.5+u*.8,'#dca4ff',u*.7);}
   this.ring(ctx,x,y,r*(2.5+charge*1.2),'#c48dff',.5,.35,t);
   if(charge>.1)this.ring(ctx,x,y,r*(4.3-charge*1.6),'#f4d6ff',charge*.6,.55,-t*.8);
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
  const p={x:launch.x+(end.x-launch.x)*ease,y:launch.y+(end.y-launch.y)*ease},radius=s.r*(1.7-ease*1.3);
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
   const blast=(age-.78)/1.5,fade=Math.max(0,1-blast),size=s.r*(1+Math.sin(Math.min(1,blast*2)*Math.PI*.5)*6);
   if(!s.exploded){s.exploded=true;this.burst(end.x,end.y,quiet?25:90,'#c18aff',370,now);}
   this.glow(ctx,end.x,end.y,size,'#a646ff',fade*.75);
   for(let k=0;k<3;k++){const wave=Math.max(0,blast-k*.12);this.ring(ctx,end.x,end.y,8+wave*W*.9,k%2?'#8c7dff':'#dfadff',Math.max(0,fade-k*.15)*.7,.68+k*.12);}
   if(!quiet&&blast<.2){ctx.fillStyle='rgba(201,158,255,'+(.2-blast)*.6+')';ctx.fillRect(0,0,W,H);}
  }
  ctx.restore();
 }
}
