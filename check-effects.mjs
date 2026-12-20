import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {FUSION_MS} from './gesture.js';
let samples=0;
const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),drawImage:()=>samples++},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
ctx.canvas={width:585,height:1266};
ctx.arc=(x,y,r)=>assert.ok([x,y,r].every(Number.isFinite)&&r>=0,'Finite positive circle geometry');
const VFX=vm.runInNewContext(readFileSync('effects.js','utf8')+';TechniqueVFX',{FUSION_MS,document:{createElement:()=>({getContext:()=>ctx})}});
const a={x:180,y:450},b={x:210,y:450},fx=new VFX(),calls=[];
fx.orb=(ctx,x,y,r,color)=>calls.push({x,y,r,color});
fx.draw(ctx,'blue',10,a,b,10,390,844);assert.equal(calls.at(-1).x,a.x);assert.equal(calls.at(-1).color,'#328aff');
fx.draw(ctx,'red',20,a,b,10,390,844);assert.equal(calls.at(-1).x,b.x);assert.equal(calls.at(-1).color,'#ff284c');
fx.draw(ctx,'fusing',100,a,b,10,390,844);fx.draw(ctx,'fusing',600,a,b,10,390,844);fx.draw(ctx,'purple',1100,a,b,10,390,844);
assert.ok(calls.at(-1).r<6,'Fused core is smaller than each summoned light');
assert.ok(samples>50,'Real scene pixels are warped');
fx.aim={x:-.3,y:-.954};fx.draw(ctx,'shot',1200,a,b,10,390,844);
const s=fx.shot;assert.equal(s.start.x,fx.center.x);
assert.ok(s.end.x<s.start.x&&s.end.y<s.start.y);
assert.ok(Math.abs((s.end.x-s.start.x)/(s.end.y-s.start.y)-fx.aim.x/fx.aim.y)<1e-9,'Edge shortening preserves the launch ray');
fx.projectile(ctx,1300,390,844,false);const near=calls.at(-1);
fx.projectile(ctx,2000,390,844,false);const far=calls.at(-1);
assert.ok(far.r<near.r&&far.y<near.y,'Projectile shrinks while receding');
for(const sign of [-1,1]){
 const shot=fx.shot;
 fx.shot={...shot,end:{x:shot.start.x+sign*100,y:shot.start.y-180}};
 let previous=Infinity;
 for(let frame=0;frame<=24;frame++){
  const [,x,y,r]=fx.flight(.25+frame/30);
  assert.ok(r<previous && x<=1 && y<=1);
  previous=r;
  fx.projectile(ctx,shot.at+250+frame*33,390,844,false);
  const pos=calls.at(-1);
  assert.equal(Math.sign(pos.x-shot.start.x),sign);
  assert.ok(pos.y<shot.start.y);
 }
 fx.shot=shot;
}
assert.ok(fx.flight(.25)[3]>=.039 && fx.flight(.95)[3]<=.013);
let impacts=0;fx.impact=()=>impacts++;
fx.projectile(ctx,2200,390,844,false);assert.equal(impacts,0);
fx.projectile(ctx,2300,390,844,false);assert.equal(impacts,1);
fx.projectile(ctx,2600,390,844,false);assert.equal(impacts,1,'Impact lasts only 270 ms');
fx.drawAftermath(ctx,3000,390,844);assert.equal(fx.aftermath.length,1);
fx.drawAftermath(ctx,4601,390,844);assert.equal(fx.aftermath.length,0,'Reference ripple fades instead of leaving a drawn trench');
for(let i=0;i<5;i++){fx.draw(ctx,'idle',5000+i*100,a,b,10,390,844);fx.draw(ctx,'shot',5010+i*100,a,b,10,390,844);}
assert.equal(fx.aftermath.length,3);fx.clear();assert.equal(fx.aftermath.length,0);
const real=new VFX();for(const time of [-20,0,4.8])real.orb(ctx,100,100,10,'#ff284c',time);
for(const x of [0,390])for(const y of [0,844])real.distortScene(ctx,14000,x,y,18,390,844,1,false);
for(const aim of [{x:0,y:-1},{x:1,y:0},{x:-1,y:0},{x:0,y:1}]){real.phase='purple';real.center={x:195,y:422};real.aim=aim;real.enter('shot',15000,a,b,10,390,844);assert.ok(Number.isFinite(real.shot.end.x)&&Number.isFinite(real.shot.end.y));}
console.log('PASS: summoned colors, compact fusion, pixel warping, straight launch ray, receding scale, 270ms impact, ripple cleanup and shot cap.');

const energy=new VFX(),lights=[];
energy.glow=(ctx,x,y,r,color,alpha)=>lights.push({r,color,alpha});
energy.orb=(ctx,x,y,r,color)=>calls.push({...energy.center,r,color});
energy.draw(ctx,'purple',1000,a,b,10,390,844);
energy.draw(ctx,'purple',1190,a,b,10,390,844);
const peak=calls.at(-1);assert.equal(peak.color,'#624aff');
energy.draw(ctx,'purple',1570,a,b,10,390,844);
assert.ok(peak.r>calls.at(-1).r && peak.x===calls.at(-1).x && peak.y===calls.at(-1).y);
energy.draw(ctx,'charging',2600,a,b,10,390,844,false,1600);
assert.ok(lights.at(-1).color==='#c2bbff');
assert.ok(lights.at(-1).alpha>lights.find(l=>l.color==='#563aff').alpha);
energy.draw(ctx,'charging',2600,a,b,10,390,844,true,1600);
assert.ok(lights.at(-1).alpha<1);
console.log('PASS: anchored pulse, indigo charge and gentle mode.');

energy.draw(ctx,'shot',2700,a,b,10,390,844);
assert.equal(energy.shot.white,1);
for(const ms of [0,100,250,500,800,1000]){
 energy.projectile(ctx,2700+ms,390,844,false);
 assert.equal(calls.at(-1).color,peak.color,'Flight matches fused hue at '+ms+'ms');
}
console.log('PASS: blue-violet continuity from charge to impact.');

assert.ok(near.r>390*.024);
const before=samples;
energy.wake(ctx,energy.shot,.55,false);
assert.ok(samples-before>=16);
const after=samples,nLights=lights.length;
energy.tint=()=>assert.fail('Unexpected colour on shockwave');
energy.drawAftermath(ctx,4300,390,844);
assert.ok(samples>after);
assert.equal(lights.length,nLights);
console.log('PASS: enlarged launch, displaced wake and untinted shockwave.');

const merge=new VFX(),spots=[];
merge.orb=(ctx,x,y,r,color)=>spots.push({x,y,color});
merge.draw(ctx,'fusing',0,a,b,10,390,844);
merge.draw(ctx,'fusing',FUSION_MS/2,a,b,10,390,844);
const [blue,red]=spots.slice(-2);
assert.equal(blue.color,'#328aff');assert.equal(red.color,'#ff284c');
assert.ok(Math.hypot(red.x-blue.x,red.y-blue.y)>35);
merge.draw(ctx,'fusing',FUSION_MS*.9,a,b,10,390,844);
assert.equal(spots.at(-1).color,peak.color);
console.log('PASS: distinct colors at midpoint and indigo at final compression.');
