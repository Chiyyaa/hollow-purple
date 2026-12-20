import assert from 'node:assert/strict';
import {HandSmoother} from './tracking.js';
const hand=(x,y=200)=>Array.from({length:21},(_,i)=>({x:x+i,y}));
const f=new HandSmoother();
let rawEnergy=0,filteredEnergy=0;
for(let i=0;i<120;i++){
 const noise=i%2?3:-3,raw=hand(100+noise),q=f.update(raw,1000+i*33)[0];
 if(i>20){rawEnergy+=noise**2;filteredEnergy+=(q.x-100)**2;}
}
assert.ok(filteredEnergy<rawEnergy*.3,'Stationary fingertip jitter is substantially reduced');
let q;
for(let i=0;i<25;i++)q=f.update(hand(100+i*16),5000+i*33)[0];
assert.ok(Math.abs(q.x-484)<22,'Fast motion catches up within about one detection frame');
const predicted=f.sample(5000+24*33+35)[0];
assert.ok(predicted.x>q.x&&predicted.x-q.x<=16,'Prediction leads motion within a bounded displacement');
assert.deepEqual(f.sample(5000+24*33+500),f.sample(5000+24*33+35),'A missing hand cannot keep extrapolating indefinitely');
q=f.update(hand(900),7000)[0];assert.equal(q.x,900,'Reacquisition after a gap snaps to the new hand');
f.reset();assert.equal(f.sample(8000),null);
console.log('PASS: stationary jitter, fast-motion latency, bounded prediction, reacquisition and reset.');
