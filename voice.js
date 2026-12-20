class TechniqueVoice{
 constructor(){this.enabled=true;this.volume=.85;this.context=null;this.bus=null;this.out=null;this.buffers={};this.names={blue:'你提供的順轉.mp4',red:'你提供的逆轉.mp4',purple:'五條悟：虛式・茈'};this.played=new Set();this.sources=[];this.nextAt=0;this.db=null;this.loadPromise=this.load();}
 // Keep previous imports intact but start both Captures clips on the original track.
 clipKey(key){return key==='purple'?key:key+'-captures57';}
 async load(){
  if(!window.indexedDB)return;
  try{this.db=await new Promise((resolve,reject)=>{const q=indexedDB.open('limitless-voices',1);q.onupgradeneeded=()=>q.result.createObjectStore('clips');q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
   for(const key of ['blue','red','purple']){const item=await new Promise(resolve=>{const q=this.db.transaction('clips').objectStore('clips').get(this.clipKey(key));q.onsuccess=()=>resolve(q.result);q.onerror=()=>resolve(null);});if(item){this.names[key]=item.name;this.buffers[key]={bytes:item.bytes};document.dispatchEvent(new Event('voices-loaded'));}}
  }catch{}
 }
 async unlock(){
  if(!this.context){this.context=new AudioContext();this.bus=this.context.createGain();this.bus.gain.value=this.volume;this.out=this.context.createMediaStreamDestination();this.bus.connect(this.context.destination);this.bus.connect(this.out);}
  await this.context.resume();
  await this.loadPromise;
  if(!this.decoding)this.decoding=(async()=>{
   for(const key of ['blue','red','purple']){
    try{
     if(!this.buffers[key]){const sources={blue:'gojo-blue.mp4',red:'gojo-red.mp4',purple:'gojo-purple.mp3'};const response=await fetch(sources[key]+'?v=5.7');if(!response.ok)continue;this.buffers[key]={bytes:await response.arrayBuffer()};}
     if(this.buffers[key].bytes)this.buffers[key]=await this.context.decodeAudioData(this.buffers[key].bytes.slice(0));
    }catch{delete this.buffers[key];}
   }
   document.dispatchEvent(new Event('voices-loaded'));
  })().finally(()=>{this.decoding=null;});
  await this.decoding;
 }
 async import(key,file){
  if(file.size>25000000)throw new Error('請選擇 25 MB 以下的短音效檔。');
  await this.unlock();const bytes=await file.arrayBuffer(),buffer=await this.context.decodeAudioData(bytes.slice(0));this.buffers[key]=buffer;this.names[key]=file.name;
  if(this.db)await new Promise((resolve,reject)=>{const tx=this.db.transaction('clips','readwrite');tx.objectStore('clips').put({name:file.name,bytes},this.clipKey(key));tx.oncomplete=resolve;tx.onerror=reject;});
 }
 round(){this.played.clear();this.stop();}
 stop(){for(const source of this.sources){try{source.stop();}catch{}}this.sources=[];this.nextAt=0;}
 cue(key,preview=false){
  if(!this.enabled&&!preview)return false;
  if(!preview){
   if(this.played.has('purple'))return false;
   if(key==='purple'){this.stop();this.played.add('purple');}
  }
  const buffer=this.buffers[key];if(!buffer||buffer.bytes||!this.context||(!preview&&key!=='purple'&&this.played.has(key)))return false;
  if(!preview)this.played.add(key);
  const source=this.context.createBufferSource();source.playbackRate.value=1;if(source.detune)source.detune.value=0;source.buffer=buffer;source.connect(this.bus);
  const at=preview?this.context.currentTime:Math.max(this.context.currentTime,this.nextAt);source.start(at);this.nextAt=at+buffer.duration+.06;this.sources.push(source);source.onended=()=>{this.sources=this.sources.filter(x=>x!==source);};return true;
 }
 setVolume(value){this.volume=value;if(this.bus)this.bus.gain.value=value;}
}
