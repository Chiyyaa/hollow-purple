import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
let fills=0,stops=[];
const ctx=new Proxy({createRadialGradient:()=>({addColorStop:(at,color)=>stops.push(color)}),fill:()=>fills++},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
const VFX=vm.runInNewContext(readFileSync('effects.js','utf8')+';TechniqueVFX',{document:{createElement:()=>({getContext:()=>ctx})}});
const fx=new VFX(),a={x:180,y:450},b={x:210,y:450};
fx.sprite('#328aff');assert.ok(!stops.includes('#fff'),'Blue should retain color instead of a white core');
fx.draw(ctx,'purple',100,a,b,20,390,844);
fx.draw(ctx,'shot',200,a,b,20,390,844);
assert.equal(fx.aftermath.length,1);
fx.draw(ctx,'idle',2700,a,b,20,390,844);
const before=fills;fx.drawAftermath(ctx,8200,390,844);assert.ok(fills>before,'Crater and rubble persist after shot state ends');
assert.equal(fx.aftermath.length,1);fx.drawAftermath(ctx,10201,390,844);assert.equal(fx.aftermath.length,0);
for(let i=0;i<5;i++){fx.draw(ctx,'idle',11000+i*100,a,b,20,390,844);fx.draw(ctx,'shot',11010+i*100,a,b,20,390,844);}
assert.equal(fx.aftermath.length,3,'Repeated releases have bounded geometry');
fx.clear();assert.equal(fx.aftermath.length,0);
console.log('PASS: colored blue core, persistent destruction after release, 10-second cleanup, repeated-shot cap and reset.');
