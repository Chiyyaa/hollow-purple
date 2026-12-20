import {readFileSync,writeFileSync} from 'node:fs';
const gestures=readFileSync('gesture.js','utf8').replaceAll('export ','');
const tracking=readFileSync('tracking.js','utf8').replaceAll('export ','');
const effects=readFileSync('effects.js','utf8'),voice=readFileSync('voice.js','utf8'),app=readFileSync('app.js','utf8')+'\n'+readFileSync('recording.js','utf8');
writeFileSync('runtime.js','(()=>{\n'+gestures+'\n'+tracking+'\n'+effects+'\n'+voice+'\n'+app+'\n})();\n');
console.log('Built runtime.js');
