/* ---------------- Audio (procedural Web Audio synthesis) ---------------- */
var AUDIO_STORAGE_KEY='apexlane.audio.v1';
var AUDIO_DEFAULTS={master:0.85,engine:0.8,sfx:0.85,opponent:0.65,ambience:0.5,ui:0.8,muted:false};
var ENGINE_PROFILES={
  apex:{baseHz:52,maxHz:215,sub:0.50,w1:'sawtooth',w2:'triangle',lpf:1200,gears:6,turbo:0,blower:0},
  vortex:{baseHz:68,maxHz:290,sub:0.35,w1:'sawtooth',w2:'sawtooth',lpf:1650,gears:7,turbo:0.25,blower:0},
  muscle:{baseHz:38,maxHz:155,sub:0.75,w1:'sawtooth',w2:'square',lpf:780,gears:4,turbo:0,blower:0},
  phantom:{baseHz:95,maxHz:420,sub:0.15,w1:'sine',w2:'triangle',lpf:2200,gears:2,turbo:0,blower:0,ev:true},
  rally:{baseHz:56,maxHz:225,sub:0.45,w1:'sawtooth',w2:'triangle',lpf:1150,gears:6,turbo:0.75,blower:0},
  titan:{baseHz:34,maxHz:135,sub:0.80,w1:'sawtooth',w2:'square',lpf:680,gears:5,turbo:0,blower:0},
  valkyrie:{baseHz:64,maxHz:275,sub:0.40,w1:'sawtooth',w2:'sawtooth',lpf:1550,gears:7,turbo:0.85,blower:0},
  kuro:{baseHz:58,maxHz:245,sub:0.40,w1:'sawtooth',w2:'triangle',lpf:1350,gears:6,turbo:0,blower:0},
  stratos:{baseHz:60,maxHz:255,sub:0.45,w1:'sawtooth',w2:'sawtooth',lpf:1480,gears:6,turbo:0,blower:0},
  hellhound:{baseHz:42,maxHz:180,sub:0.70,w1:'sawtooth',w2:'square',lpf:920,gears:6,turbo:0,blower:0.9}
};
function loadAudioSettings(){
  var s=Object.assign({},AUDIO_DEFAULTS);
  try{
    var raw=JSON.parse(localStorage.getItem(AUDIO_STORAGE_KEY));
    if(raw&&typeof raw==='object'){
      ['master','engine','sfx','opponent','ambience','ui'].forEach(function(k){
        if(Number.isFinite(raw[k])) s[k]=clamp(raw[k],0,1);
      });
      if(typeof raw.muted==='boolean') s.muted=raw.muted;
    }
  }catch(e){}
  return s;
}
var audioSettings=loadAudioSettings();
var muted=audioSettings.muted;
var audioCtx=null,masterGain=null,compressor=null;
var engineBus=null,sfxBus=null,oppBus=null,ambBus=null,uiBus=null;
var engineOsc=null,engineOsc2=null,engineSub=null,whineOsc=null,engineFilter=null,engineGain=null,whineGain=null;
var noiseBuf=null,tireSrc=null,tireFilter=null,tireGain=null;
var windSrc=null,windFilter=null,windGain=null;
var ambSrc=null,ambFilter=null,ambGain=null;
var oppVoices=[],OPP_POOL_SIZE=3;
var audioCd={thud:0,scrape:0,gear:0,thunder:0};
var lastEngineGear=1,smoothRpm=0.2;

function saveAudioSettings(){
  try{ localStorage.setItem(AUDIO_STORAGE_KEY,JSON.stringify(audioSettings)); }catch(e){}
}
function applyAudioVolumes(){
  muted=!!audioSettings.muted;
  if(!audioCtx) return;
  var t=audioCtx.currentTime;
  if(masterGain) masterGain.gain.setTargetAtTime(muted?0:audioSettings.master,t,0.02);
  if(engineBus) engineBus.gain.setTargetAtTime(audioSettings.engine,t,0.02);
  if(sfxBus) sfxBus.gain.setTargetAtTime(audioSettings.sfx,t,0.02);
  if(oppBus) oppBus.gain.setTargetAtTime(audioSettings.opponent,t,0.02);
  if(ambBus) ambBus.gain.setTargetAtTime(audioSettings.ambience,t,0.02);
  if(uiBus) uiBus.gain.setTargetAtTime(audioSettings.ui,t,0.02);
}
function resetAudioSettings(){
  audioSettings=Object.assign({},AUDIO_DEFAULTS);
  saveAudioSettings();
  applyAudioVolumes();
}
function computeEngineRpm(speed,topSpeed,gears){
  var norm=clamp(speed/Math.max(20,topSpeed*1.12),0,1.15);
  var gCount=Math.max(2,gears||6);
  var scaled=norm*gCount;
  var gear=clamp(Math.floor(scaled)+1,1,gCount);
  var gearFrac=scaled-(gear-1);
  var rpm=clamp(0.22+gearFrac*0.72+(gear===gCount&&norm>0.95?(norm-0.95)*0.4:0),0.18,1.0);
  return {rpm:rpm,gear:gear};
}
function createNoiseBuffer(ctx){
  var len=Math.floor(ctx.sampleRate*2.0), buf=ctx.createBuffer(1,len,ctx.sampleRate);
  var d=buf.getChannelData(0);
  for(var k=0;k<len;k++) d[k]=Math.random()*2-1;
  return buf;
}
function initAudio(){
  if(audioCtx){
    if(audioCtx.state==='suspended'){ try{ audioCtx.resume(); }catch(e){} }
    applyAudioVolumes();
    return;
  }
  try{
    var AC=window.AudioContext||window.webkitAudioContext;
    if(!AC) return;
    audioCtx=new AC();
    compressor=audioCtx.createDynamicsCompressor();
    compressor.threshold.value=-14; compressor.knee.value=18; compressor.ratio.value=6;
    compressor.attack.value=0.005; compressor.release.value=0.15;
    masterGain=audioCtx.createGain();
    masterGain.connect(compressor); compressor.connect(audioCtx.destination);

    engineBus=audioCtx.createGain(); engineBus.connect(masterGain);
    sfxBus=audioCtx.createGain(); sfxBus.connect(masterGain);
    oppBus=audioCtx.createGain(); oppBus.connect(masterGain);
    ambBus=audioCtx.createGain(); ambBus.connect(masterGain);
    uiBus=audioCtx.createGain(); uiBus.connect(masterGain);

    noiseBuf=createNoiseBuffer(audioCtx);

    /* Layered player engine synthesizer */
    engineFilter=audioCtx.createBiquadFilter(); engineFilter.type='lowpass'; engineFilter.frequency.value=1100;
    engineGain=audioCtx.createGain(); engineGain.gain.value=0;
    engineOsc=audioCtx.createOscillator(); engineOsc.type='sawtooth'; engineOsc.frequency.value=55;
    engineOsc2=audioCtx.createOscillator(); engineOsc2.type='triangle'; engineOsc2.frequency.value=110;
    engineSub=audioCtx.createOscillator(); engineSub.type='sine'; engineSub.frequency.value=27.5;
    var g2=audioCtx.createGain(); g2.gain.value=0.45;
    var gSub=audioCtx.createGain(); gSub.gain.value=0.5;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(g2); g2.connect(engineFilter);
    engineSub.connect(gSub); gSub.connect(engineFilter);
    engineFilter.connect(engineGain); engineGain.connect(engineBus);

    /* Turbo / supercharger whine */
    whineOsc=audioCtx.createOscillator(); whineOsc.type='sine'; whineOsc.frequency.value=1200;
    whineGain=audioCtx.createGain(); whineGain.gain.value=0;
    whineOsc.connect(whineGain); whineGain.connect(engineBus);

    engineOsc.start(); engineOsc2.start(); engineSub.start(); whineOsc.start();

    /* Tire screech / drift noise loop */
    tireSrc=audioCtx.createBufferSource(); tireSrc.buffer=noiseBuf; tireSrc.loop=true;
    tireFilter=audioCtx.createBiquadFilter(); tireFilter.type='bandpass'; tireFilter.frequency.value=1450; tireFilter.Q.value=3.2;
    tireGain=audioCtx.createGain(); tireGain.gain.value=0;
    tireSrc.connect(tireFilter); tireFilter.connect(tireGain); tireGain.connect(sfxBus);
    tireSrc.start();

    /* Speed-based wind noise loop */
    windSrc=audioCtx.createBufferSource(); windSrc.buffer=noiseBuf; windSrc.loop=true;
    windFilter=audioCtx.createBiquadFilter(); windFilter.type='bandpass'; windFilter.frequency.value=520; windFilter.Q.value=0.9;
    windGain=audioCtx.createGain(); windGain.gain.value=0;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(sfxBus);
    windSrc.start();

    /* Track environmental ambience loop */
    ambSrc=audioCtx.createBufferSource(); ambSrc.buffer=noiseBuf; ambSrc.loop=true;
    ambFilter=audioCtx.createBiquadFilter(); ambFilter.type='lowpass'; ambFilter.frequency.value=340;
    ambGain=audioCtx.createGain(); ambGain.gain.value=0;
    ambSrc.connect(ambFilter); ambFilter.connect(ambGain); ambGain.connect(ambBus);
    ambSrc.start();

    /* Pooled spatial opponent voices (max 3 simultaneous) */
    oppVoices=[];
    for(var i=0;i<OPP_POOL_SIZE;i++){
      var vo=audioCtx.createOscillator(); vo.type='sawtooth'; vo.frequency.value=65;
      var vf=audioCtx.createBiquadFilter(); vf.type='lowpass'; vf.frequency.value=850;
      var vg=audioCtx.createGain(); vg.gain.value=0;
      var vp=audioCtx.createStereoPanner?audioCtx.createStereoPanner():null;
      vo.connect(vf); vf.connect(vg);
      if(vp){ vg.connect(vp); vp.connect(oppBus); }else{ vg.connect(oppBus); }
      vo.start();
      oppVoices.push({osc:vo,filter:vf,gain:vg,pan:vp});
    }
    applyAudioVolumes();
  }catch(e){ audioCtx=null; }
}
function silenceLoops(){
  if(!audioCtx) return;
  var t=audioCtx.currentTime;
  if(engineGain) engineGain.gain.setTargetAtTime(0,t,0.03);
  if(whineGain) whineGain.gain.setTargetAtTime(0,t,0.03);
  if(tireGain) tireGain.gain.setTargetAtTime(0,t,0.03);
  if(windGain) windGain.gain.setTargetAtTime(0,t,0.03);
  if(ambGain) ambGain.gain.setTargetAtTime(0,t,0.03);
  oppVoices.forEach(function(v){ v.gain.gain.setTargetAtTime(0,t,0.03); });
}
function updateAudio(dt){
  if(!audioCtx) return;
  if(audioCd.thud>0) audioCd.thud=Math.max(0,audioCd.thud-dt);
  if(audioCd.scrape>0) audioCd.scrape=Math.max(0,audioCd.scrape-dt);
  if(audioCd.gear>0) audioCd.gear=Math.max(0,audioCd.gear-dt);
  if(audioCd.thunder>0) audioCd.thunder=Math.max(0,audioCd.thunder-dt);
  if(muted||state!=='racing'||document.hidden){
    silenceLoops();
    return;
  }
  var t=audioCtx.currentTime;
  var spec=CARS[selCar]||CARS[0];
  var prof=ENGINE_PROFILES[spec.id]||ENGINE_PROFILES.apex;
  var res=computeEngineRpm(P.speed,spec.top,prof.gears);
  if(res.gear!==lastEngineGear){
    if(res.gear>lastEngineGear&&audioCd.gear<=0){
      audioCd.gear=0.18;
      if(engineFilter) engineFilter.frequency.setTargetAtTime(prof.lpf*0.72,t,0.02);
    }
    lastEngineGear=res.gear;
  }
  smoothRpm=lerp(smoothRpm,res.rpm,1-Math.exp(-12*dt));
  var freq=prof.baseHz+(prof.maxHz-prof.baseHz)*smoothRpm+(P.boosting?18:0);
  if(engineOsc.type!==prof.w1) engineOsc.type=prof.w1;
  if(engineOsc2&&engineOsc2.type!==prof.w2) engineOsc2.type=prof.w2;
  engineOsc.frequency.setTargetAtTime(freq,t,0.02);
  if(engineOsc2) engineOsc2.frequency.setTargetAtTime(freq*(prof.ev?1.5:2.0),t,0.02);
  if(engineSub) engineSub.frequency.setTargetAtTime(freq*0.5,t,0.02);
  var throttle=(keys.gas||P.boosting)?1:0.35;
  var targetEng=(0.045+smoothRpm*0.075)*throttle;
  engineGain.gain.setTargetAtTime(targetEng,t,0.03);
  engineFilter.frequency.setTargetAtTime(prof.lpf*(0.55+smoothRpm*0.65),t,0.04);

  /* Turbo whistle / supercharger whine */
  var boostAmt=prof.turbo>0?(smoothRpm*prof.turbo*(keys.gas||P.boosting?1:0.2)):(prof.blower>0?smoothRpm*prof.blower:0);
  if(whineOsc&&whineGain){
    whineOsc.frequency.setTargetAtTime(prof.blower>0?(750+smoothRpm*1900):(1400+smoothRpm*2600),t,0.03);
    whineGain.gain.setTargetAtTime(boostAmt*0.024,t,0.04);
  }

  /* Tire screech / drift & braking */
  var slipAmt=(!P.airborne&&P.speed>14)?clamp((P.drifting?0.85:0)+(keys.brake?0.4:0)+(Math.abs(P.heading+P.slip)>0.16?0.45:0),0,1):0;
  if(tireGain) tireGain.gain.setTargetAtTime(slipAmt*0.055,t,0.03);

  /* Wind noise by speed */
  var windAmt=clamp((P.speed-15)/75,0,1);
  if(windGain) windGain.gain.setTargetAtTime(windAmt*0.045,t,0.05);
  if(windFilter) windFilter.frequency.setTargetAtTime(380+windAmt*720,t,0.05);

  /* Track & weather environmental ambience (routed through ambBus) */
  var ambFreq=trackId==='alpine'?620:trackId==='canyon'?420:trackId==='metro'?280:340;
  var ambLevel=0.022;
  if(typeof weatherState!=='undefined'){
    if(weatherState.rainAmt>0.05){
      ambFreq=lerp(ambFreq,1350,weatherState.rainAmt);
      ambLevel+=weatherState.rainAmt*0.055;
    }
    if(weatherState.snowAmt>0.05){
      ambFreq=lerp(ambFreq,760,weatherState.snowAmt);
      ambLevel+=weatherState.snowAmt*0.036;
    }
    if(weatherState.sandAmt>0.05){
      ambFreq=lerp(ambFreq,520,weatherState.sandAmt);
      ambLevel+=weatherState.sandAmt*0.048;
    }
  }
  if(ambFilter) ambFilter.frequency.setTargetAtTime(ambFreq,t,0.12);
  if(ambGain) ambGain.gain.setTargetAtTime(ambLevel,t,0.12);

  /* Spatial opponent audio (closest 3 active opponents) */
  if(oppVoices.length){
    var near=[];
    for(var i=0;i<bots.length;i++){
      var b=bots[i];
      if(!b.eliminated&&b.mesh&&b.mesh.visible){
        var dz=b.dist-P.dist, dx=b.x-P.x, d2=dz*dz+dx*dx;
        if(d2<3600) near.push({a:b,d2:d2,dx:dx});
      }
    }
    if(mode==='online'&&remote.connected&&remote.mesh&&remote.mesh.visible){
      var rdz=remote.dist-P.dist, rdx=remote.x-P.x, rd2=rdz*rdz+rdx*rdx;
      if(rd2<3600) near.push({a:remote,d2:rd2,dx:rdx});
    }
    near.sort(function(x,y){ return x.d2-y.d2; });
    for(var vi=0;vi<OPP_POOL_SIZE;vi++){
      var v=oppVoices[vi], item=near[vi];
      if(item){
        var dist=Math.sqrt(item.d2);
        var att=1/(1+dist*0.08);
        var doppler=1+clamp((item.a.speed-P.speed)*0.0035,-0.16,0.16);
        var oSpec=item.a.spec||CARS[item.a.carIdx||0]||CARS[0];
        var oProf=ENGINE_PROFILES[oSpec.id]||ENGINE_PROFILES.apex;
        var oRpm=computeEngineRpm(item.a.speed,oSpec.top,oProf.gears).rpm;
        v.osc.frequency.setTargetAtTime((oProf.baseHz+(oProf.maxHz-oProf.baseHz)*oRpm)*doppler,t,0.03);
        v.gain.gain.setTargetAtTime(att*0.05,t,0.04);
        if(v.pan) v.pan.pan.setTargetAtTime(clamp(item.dx/10,-0.9,0.9),t,0.04);
      }else{
        v.gain.gain.setTargetAtTime(0,t,0.04);
      }
    }
  }
}
function blip(freq,dur,type,vol){
  if(!audioCtx||muted) return;
  try{
    var o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.type=type||'sine'; o.frequency.value=freq;
    g.gain.setValueAtTime(vol||0.12,audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001,audioCtx.currentTime+(dur||0.1));
    o.connect(g); g.connect(uiBus||audioCtx.destination); o.start(); o.stop(audioCtx.currentTime+(dur||0.1));
  }catch(e){}
}
function thud(intensity){
  if(!audioCtx||muted||audioCd.thud>0||!noiseBuf) return;
  audioCd.thud=0.14;
  try{
    var t=audioCtx.currentTime, sc=clamp(intensity||0.8,0.2,1.5);
    var src=audioCtx.createBufferSource(); src.buffer=noiseBuf;
    var g=audioCtx.createGain();
    g.gain.setValueAtTime(0.28*sc,t);
    g.gain.exponentialRampToValueAtTime(0.001,t+0.18);
    var f=audioCtx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=360+sc*140;
    src.connect(f); f.connect(g); g.connect(sfxBus||audioCtx.destination);
    src.start(t); src.stop(t+0.19);
  }catch(e){}
}
function scrapeSfx(){
  if(!audioCtx||muted||audioCd.scrape>0||!noiseBuf) return;
  audioCd.scrape=0.18;
  try{
    var t=audioCtx.currentTime;
    var src=audioCtx.createBufferSource(); src.buffer=noiseBuf;
    var f=audioCtx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=1900; f.Q.value=2.0;
    var g=audioCtx.createGain();
    g.gain.setValueAtTime(0.08,t);
    g.gain.exponentialRampToValueAtTime(0.001,t+0.15);
    src.connect(f); f.connect(g); g.connect(sfxBus||audioCtx.destination);
    src.start(t); src.stop(t+0.16);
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
    o.connect(f); f.connect(g); g.connect(sfxBus||audioCtx.destination);
    o.start(); o.stop(t+0.55);
  }catch(e){}
}
function thunderSfx(){
  if(!audioCtx||muted||audioCd.thunder>0||!noiseBuf) return;
  audioCd.thunder=4.5;
  try{
    var t=audioCtx.currentTime;
    var src=audioCtx.createBufferSource(); src.buffer=noiseBuf;
    var f=audioCtx.createBiquadFilter(); f.type='lowpass'; f.frequency.setValueAtTime(160,t); f.frequency.exponentialRampToValueAtTime(55,t+1.6);
    var g=audioCtx.createGain();
    g.gain.setValueAtTime(0.001,t);
    g.gain.linearRampToValueAtTime(0.26,t+0.12);
    g.gain.exponentialRampToValueAtTime(0.001,t+1.8);
    src.connect(f); f.connect(g); g.connect(ambBus||audioCtx.destination);
    src.start(t); src.stop(t+1.85);
  }catch(e){}
}
