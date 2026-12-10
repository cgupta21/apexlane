/* ---------------- Audio (synthesised) ---------------- */
var audioCtx=null,engineOsc=null,engineGain=null,muted=false;
function initAudio(){
  if(audioCtx) { if(audioCtx.state==='suspended') audioCtx.resume(); return; }
  try{
    audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    engineOsc=audioCtx.createOscillator(); engineOsc.type='sawtooth'; engineOsc.frequency.value=60;
    var filter=audioCtx.createBiquadFilter(); filter.type='lowpass'; filter.frequency.value=900;
    engineGain=audioCtx.createGain(); engineGain.gain.value=0;
    engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(audioCtx.destination);
    engineOsc.start();
  }catch(e){ audioCtx=null; }
}
function blip(freq,dur,type,vol){
  if(!audioCtx||muted) return;
  try{
    var o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.type=type||'sine'; o.frequency.value=freq;
    g.gain.setValueAtTime(vol||0.12,audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001,audioCtx.currentTime+dur);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime+dur);
  }catch(e){}
}
function thud(){
  if(!audioCtx||muted) return;
  try{
    var len=audioCtx.sampleRate*0.18, buf=audioCtx.createBuffer(1,len,audioCtx.sampleRate);
    var d=buf.getChannelData(0);
    for(var k=0;k<len;k++) d[k]=(Math.random()*2-1)*(1-k/len);
    var src=audioCtx.createBufferSource(); src.buffer=buf;
    var g=audioCtx.createGain(); g.gain.value=0.35;
    var f=audioCtx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=420;
    src.connect(f); f.connect(g); g.connect(audioCtx.destination); src.start();
  }catch(e){}
}

function whoosh(big){
  if(!audioCtx||muted) return;
  try{
    var t=audioCtx.currentTime;
    var o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.type='sawtooth';
    o.frequency.setValueAtTime(big?240:320,t);
    o.frequency.exponentialRampToValueAtTime(big?1250:900,t+0.42);
    g.gain.setValueAtTime(big?0.09:0.05,t);
    g.gain.exponentialRampToValueAtTime(0.001,t+0.5);
    var f=audioCtx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=1100; f.Q.value=1.4;
    o.connect(f); f.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(t+0.55);
  }catch(e){}
}

