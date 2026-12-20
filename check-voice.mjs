import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const Voice=vm.runInNewContext(readFileSync('voice.js','utf8')+';TechniqueVoice',{window:{},document:{}});
const voice=new Voice(),scheduled=[],stopped=[];
voice.context={currentTime:10,createBufferSource:()=>({playbackRate:{},detune:{value:99},connect(){},start(at){scheduled.push(at);},stop(){stopped.push(this.playbackRate.value)}})};
voice.bus={};voice.buffers={blue:{duration:1.8},red:{duration:1.9},purple:{duration:2.4}};
assert.equal(voice.cue('blue'),true);assert.equal(voice.cue('blue'),false);
assert.equal(voice.cue('red'),true);
for(const s of voice.sources){assert.equal(s.playbackRate.value,1);assert.equal(s.detune.value,0);}
assert.notEqual(voice.clipKey('red'),'red');assert.notEqual(voice.clipKey('blue'),'blue');assert.equal(voice.clipKey('purple'),'purple');
assert.equal(voice.cue('purple'),true);
assert.deepEqual(stopped,[1,1]);assert.ok(Math.abs(scheduled[1]-11.86)<1e-8);assert.equal(scheduled[2],10);
assert.equal(voice.sources[0].playbackRate.value,1);assert.equal(voice.cue('purple'),false);assert.equal(voice.cue('red'),false);
voice.enabled=false;assert.equal(voice.cue('red',false),false);
voice.round();voice.enabled=true;assert.equal(voice.cue('blue'),true);
assert.equal(scheduled.at(-1),10);
console.log('PASS: distinct voice cues, once-per-round playback, non-overlapping queue, mute and reset.');

