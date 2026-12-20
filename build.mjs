import {readFileSync,writeFileSync} from 'node:fs';
const gestures=readFileSync('gesture.js','utf8').replaceAll('export ','');
const app=readFileSync('app.js','utf8');
writeFileSync('runtime.js','(()=>{\n'+gestures+'\n'+app+'\n})();\n');
console.log('Built runtime.js');
