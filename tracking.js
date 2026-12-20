// Speed-adaptive filtering: steady fingertips suppress jitter; fast motion follows quickly.
export class HandSmoother{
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
