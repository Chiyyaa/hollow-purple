export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0));
export function extended(p,tip,pip,mcp){
 const a={x:p[mcp].x-p[pip].x,y:p[mcp].y-p[pip].y,z:(p[mcp].z||0)-(p[pip].z||0)};
 const b={x:p[tip].x-p[pip].x,y:p[tip].y-p[pip].y,z:(p[tip].z||0)-(p[pip].z||0)};
 const cos=(a.x*b.x+a.y*b.y+a.z*b.z)/(Math.hypot(a.x,a.y,a.z)*Math.hypot(b.x,b.y,b.z)||1);
 return cos<-.45 && distance(p[tip],p[0])>distance(p[pip],p[0])*1.02;
}
export function analyse(p){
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
export function classify(p){return analyse(p).kind;}
export function shotDirection(p,handedness='Right',mirrored=false){
 // Points are already mapped to the visible camera, including its mirror.
 // Use the palm axis: curled tips and opening fingers cannot steer the shot.
 const wrist=p[0],knuckle=p[9],dx=knuckle.x-wrist.x,dy=knuckle.y-wrist.y;
 const length=Math.hypot(dx,dy);
 if(length<1e-6)return {x:0,y:-1};
 return {x:dx/length,y:dy/length};
}
export const FUSION_MS=1800;
export class Technique{
 constructor(){this.reset();}
 reset(){this.state='idle';this.since=0;this.candidate='';this.blue=false;this.red=false;this.mergeAt=0;this.lastCloseAt=0;this.shotAt=0;this.fusionAt=0;this.chargeAt=0;this.progress=0;this.readyAt=0;}
 update(input,now){
  const gesture=typeof input==='string'?input:input.kind;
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
