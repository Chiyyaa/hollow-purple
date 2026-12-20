// Load the single-thread core only for browsers without native MP4 recording.
self.onmessage=async({data})=>{
 try{
  const root='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core';
  importScripts(root+'.js');
  const wasm=await fetch(root+'.wasm');
  if(!wasm.ok)throw new Error('轉檔工具下載失敗');
  const core=await self.createFFmpegCore({mainScriptUrlOrBlob:root+'.js#'+btoa(JSON.stringify({wasmURL:root+'.wasm'})),wasmBinary:await wasm.arrayBuffer()});
  core.FS.writeFile('in.webm',new Uint8Array(await data.arrayBuffer()));
  core.exec('-i','in.webm','-c:v','libx264','-preset','veryfast','-crf','19',
   '-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart','out.mp4');
  if(core.ret!==0)throw new Error('轉檔失敗');
  const bytes=core.FS.readFile('out.mp4');
  self.postMessage(bytes,[bytes.buffer]);
 }catch(error){self.postMessage({error:error.message});}
};
