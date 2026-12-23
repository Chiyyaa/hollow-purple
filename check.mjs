import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyse,classify,Technique,shotDirection} from './gesture.js';
function hand(open,separation=.34){
 const p=Array.from({length:21},()=>({x:.5,y:.7,z:0}));p[0]={x:.5,y:.92,z:0};
 [5,9,13,17].forEach((m,i)=>{const x=.32+i*.12;p[m]={x,y:.65,z:0};p[m+1]={x,y:.49,z:0};p[m+2]={x,y:.4,z:0};p[m+3]=open.includes(i)?{x,y:.27,z:0}:{x:x+.025,y:.64,z:0};});
 if(open.includes(0)&&open.includes(1)){p[8].x=.4;p[12].x=.4+separation;}return p;
}
assert.equal(classify(hand([0])),'blue');assert.equal(classify(hand([1])),'red');
assert.equal(classify(hand([0,1])),'dual');assert.equal(classify(hand([0,1],.05)),'merge');
assert.equal(classify(hand([0,1,2,3])),'open');assert.equal(classify(hand([0,1,2])),'open');
assert.equal(classify(hand([])),'fist');
const l=shotDirection(hand([0]),'Left'),r=shotDirection(hand([0]),'Right');
assert.deepEqual(l,r,'Hand labels must not force a fixed left/right shooting bias');
const mirror=hand([0]).map(p=>({...p,x:1-p.x}));
assert.ok(Math.abs(shotDirection(mirror,'Left',true).x+l.x)<1e-9,'Front camera mirrors aim without swapping physical handedness');
const curled=hand([]),opened=hand([0,1,2,3]);
assert.deepEqual(shotDirection(curled,'Left'),shotDirection(opened,'Left'),'Curled or spread fingertips must not change the palm aim');
const rightward=hand([]).map(p=>({x:1-p.y,y:p.x,z:p.z}));
assert.ok(shotDirection(rightward,'Left').x>.9,'A left hand pointing right must shoot right');
assert.ok(shotDirection(hand([]),'Left').y<-.9,'An upright left hand must shoot forward/up, without forced side bias');
// Rotating the hand in 3D must preserve extension classification.
const tilted=hand([0]).map(p=>({x:p.x,y:p.y*.5,z:p.y*Math.sqrt(.75)}));assert.equal(classify(tilted),'blue');
const s=new Technique();
s.update('blue',10);assert.equal(s.update('blue',100),'blue');
s.update('dual',150);assert.equal(s.update('dual',250),'dual');
s.update('fist',300);assert.equal(s.update('fist',510),'fusing');
assert.equal(s.update('fist',1000),'fusing');assert.ok(s.progress>0&&s.progress<1);
assert.equal(s.update('fist',2310),'purple');assert.equal(s.update('fist',2500),'charging');
s.update('open',2600);assert.equal(s.update('open',2720),'shot');
assert.equal(s.update('fist',4800),'shot');assert.equal(s.update('fist',5150),'idle');
// A brief close jitter must not trigger fusion.
const j=new Technique();j.update('dual',10);j.update('dual',100);j.update('merge',150);j.update('dual',200);assert.equal(j.state,'dual');
// Fusion itself advances while holding the same two-finger gesture.
j.update('merge',250);j.update('merge',500);assert.equal(j.state,'fusing');j.update('merge',1600);assert.equal(j.state,'fusing');j.update('merge',2300);assert.equal(j.state,'purple');
const html=readFileSync('index.html','utf8'),app=readFileSync('app.js','utf8')+readFileSync('recording.js','utf8');
for(const [,path]of html.matchAll(/(?:src|href)="([^"]+\.(?:css|js|mp4))(?:\?[^"]*)?"/g))assert.ok(readFileSync(path).length);
assert.ok(html.includes('downloadSilent')&&html.includes('downloadMusic')&&html.includes('chargeMeter'));
assert.ok(!app.includes('audioSource.connect(audioContext.destination)'));
assert.ok(!app.includes('if(musicOn)playMusic()'));
assert.ok(app.includes("ctx.filter='grayscale("));
assert.ok(html.includes('voice-blue')&&html.includes('voice-red')&&html.includes('voice-purple'));
console.log('PASS: 3D hand classification, fist fusion/charging/release, jitter, timeline, audio routing and deployed asset checks.');

// Touching fingers must merge even when inferred fingertip depth differs.
const close=hand([0,1],.20);close[8].z=-.22;close[12].z=.12;
assert.equal(analyse(close).kind,'merge');
const stable=new Technique();stable.update('dual',10);stable.update('dual',100);
stable.update({kind:'merge',gap:.68},200);
stable.update({kind:'dual',gap:.76},260);
stable.update({kind:'merge',gap:.69},330);
assert.equal(stable.update({kind:'dual',gap:.8},410),'fusing');
assert.equal(stable.update('merge',2210),'purple');
const separate=new Technique();separate.update('dual',10);separate.update('dual',100);
separate.update({kind:'merge',gap:.6},200);separate.update({kind:'dual',gap:1.1},350);
assert.equal(separate.update({kind:'dual',gap:1.1},600),'dual');
console.log('PASS: close fingers with depth mismatch and threshold jitter fuse; separated fingers stay dual.');


assert.ok(html.includes('exportMusic')&&html.includes('exportCustom')&&html.includes('yuki.m4a'));assert.ok(app.includes("music.src=custom?audioURL:'yuki.m4a?v=6.0'"));
const seal=hand([0,1]);
seal[8].x=.46;seal[12].x=.34;
seal[7].x=.40;seal[11].x=.39;
for(const h of [seal,seal.map(v=>({...v,x:1-v.x})),seal.map(v=>({...v,x:1-v.y,y:v.x}))]){
 for(const ratio of [.56,1,1.78])assert.equal(analyse(h,ratio).kind,'cross');
}
assert.equal(classify(hand([0,1],-.01)),'merge');
assert.equal(classify(hand([0,1],0)),'merge');
const sealMachine=new Technique();
for(const t of [0,60,120,180])assert.equal(sealMachine.update(analyse(seal),t),'idle');
assert.equal(sealMachine.update(analyse(seal),240),'domain');
assert.equal(sealMachine.update('fist',3239),'domain');
assert.equal(sealMachine.update('cross',3240,false),'idle');
for(const t of [3300,3400,3500,3600])assert.equal(sealMachine.update('cross',t),'idle');
sealMachine.update('fist',3700);sealMachine.update('fist',3860);
for(const t of [3900,3960,4020,4080,4140])sealMachine.update('cross',t);
assert.equal(sealMachine.state,'domain');
sealMachine.reset();
for(const t of [0,65,125,350,410])assert.equal(sealMachine.update('cross',t),'idle');
sealMachine.update('dual',500);sealMachine.update('dual',620);
sealMachine.update('merge',690);sealMachine.update('merge',900);
for(const t of [940,1000,1060,1120,1180])sealMachine.update('cross',t);
assert.equal(sealMachine.state,'domain');
for(const state of ['purple','charging','shot']){
 const locked=new Technique();locked.state=state;
 for(const t of [5,70,140,210,280])assert.equal(locked.update('cross',t),state);
}
console.log('PASS: crossed fingers, rotation, mirror, aspect ratio, interrupted seal and locked phases.');
const overlap=hand([0,1]);
overlap[8]={x:.33,y:.27,z:0};overlap[12]={x:.314,y:.25,z:.058};
overlap[7].x=.33;overlap[11].x=.36;
for(const degrees of [-78,-55,0,55,78]){
 const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 const turn=pts=>pts.map(({x,y,z})=>({x:x*c+z*s,y,z:z*c-x*s}));
 const real=turn(overlap);
 const image=real.map(v=>({...v,z:0}));
 assert.equal(analyse(image,1,real).kind,'cross');
 const near=hand([0,1],.04);near[12].z=.095;
 const side=turn(near);
 assert.notEqual(analyse(side,1,side).kind,'cross');
}
console.log('PASS: tilted crossover versus parallel fingers in depth, 3s exit and rearm.');
// Approximate profile from the left-hand report. Test when the depth model
// reports a parallel pair, including brief misses while one tip is hidden.
const profile=hand([0,1],.04);
for(const [i,x,y] of [[0,325,1550],[2,537,1380],[4,758,1160],[5,456,1190],[6,557,965],[7,600,848],[8,606,782],[9,376,1200],[10,471,973],[11,558,844],[12,666,755],[13,335,1220],[14,390,1130],[15,395,1200],[16,389,1270],[17,276,1250],[18,341,1190],[19,343,1210],[20,325,1300]]){
 profile[i]={x:x/866,y:y/1680,z:0};
}
const parallel=hand([0,1],.05);
for(const h of [profile,profile.map(q=>({...q,x:1-q.x}))]){
 const reading=analyse(h,866/1680,parallel);
 assert.equal(reading.kind,'cross');
 const m=new Technique();
 for(const t of [0,60,120,180,240,300])m.update(t===120?analyse(parallel):reading,t);
 assert.equal(m.state,'domain');
}
assert.equal(analyse(seal,1,parallel).kind,'cross');
const slow=new Technique();
slow.update('dual',10);slow.update('dual',100);
for(const t of [200,260,320,380,440,500])assert.equal(slow.update(analyse(parallel),t),'dual');
assert.equal(slow.update(analyse(parallel),560),'fusing');
for(const t of [1200,1260,1320,1380,1440])slow.update('cross',t);
assert.equal(slow.state,'domain');
console.log('PASS: side profile, mirrored hand, short occlusion, parallel merge and correction during fusion.');
