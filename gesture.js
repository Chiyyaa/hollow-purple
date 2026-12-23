export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0));
export function extended(p,tip,pip,mcp){
 const a={x:p[mcp].x-p[pip].x,y:p[mcp].y-p[pip].y,z:(p[mcp].z||0)-(p[pip].z||0)};
 const b={x:p[tip].x-p[pip].x,y:p[tip].y-p[pip].y,z:(p[tip].z||0)-(p[pip].z||0)};
 const cos=(a.x*b.x+a.y*b.y+a.z*b.z)/(Math.hypot(a.x,a.y,a.z)*Math.hypot(b.x,b.y,b.z)||1);
 return cos<-.45 && distance(p[tip],p[0])>distance(p[pip],p[0])*1.02;
}
// Signed separation across the two fingers, independent of rotation and mirroring.
export function crossedSeal(p,aspect=1){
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
export function palmSeal(p){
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
export function analyse(p,aspect=1,world=null){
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
export function classify(p){return analyse(p).kind;}
export function shotDirection(p,handedness='Right',mirrored=false){
 // Points are already mapped to the visible camera, including its mirror.
 // Use the palm axis: curled tips and opening fingers cannot steer the shot.
 const wrist=p[0],knuckle=p[9],dx=knuckle.x-wrist.x,dy=knuckle.y-wrist.y;
 const length=Math.hypot(dx,dy);
 if(length<1e-6)return {x:0,y:-1};
 return {x:dx/length,y:dy/length};
}
export const DOMAIN_MS=3000;
export const FUSION_MS=1800;
export class Technique{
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
