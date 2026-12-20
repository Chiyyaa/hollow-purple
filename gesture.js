export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function extended(p,tip,pip,mcp){
 const a={x:p[mcp].x-p[pip].x,y:p[mcp].y-p[pip].y};
 const b={x:p[tip].x-p[pip].x,y:p[tip].y-p[pip].y};
 const cos=(a.x*b.x+a.y*b.y)/(Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y)||1);
 return cos<-.65 && distance(p[tip],p[0])>distance(p[pip],p[0])*1.08;
}
export function classify(p){
 const index=extended(p,8,6,5),middle=extended(p,12,10,9),ring=extended(p,16,14,13),little=extended(p,20,18,17);
 const palm=Math.max(distance(p[5],p[17]),distance(p[0],p[9])*.65,.035);
 if(index&&middle&&ring&&little)return 'open';
 if(index&&middle&&!ring&&!little)return distance(p[8],p[12])/palm<.39?'merge':'dual';
 if(index&&!middle&&!ring&&!little)return 'blue';
 if(!index&&middle&&!ring&&!little)return 'red';
 if(!index&&!middle&&!ring&&!little)return 'fist';
 return 'other';
}
export class Technique{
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
