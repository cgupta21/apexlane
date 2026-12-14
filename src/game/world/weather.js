/* ---------------- Dynamic weather system ---------------- */
var WEATHER_STORAGE_KEY='apexlane.weather.v1';
var WEATHER_MODES={
  clear:{id:'clear',label:'Clear'},
  rain:{id:'rain',label:'Rain'},
  storm:{id:'storm',label:'Thunderstorm'},
  fog:{id:'fog',label:'Fog'},
  snow:{id:'snow',label:'Snowfall'},
  sand:{id:'sand',label:'Sandstorm'},
  dynamic:{id:'dynamic',label:'Dynamic'}
};
var TRACK_WEATHERS={
  horizon:['clear','rain','storm','fog'],
  metro:['clear','rain','storm','fog'],
  canyon:['clear','rain','storm','fog','sand'],
  alpine:['clear','rain','fog','snow']
};
var weatherMode='clear';
var lightningFlashesEnabled=true;
try{
  var _ws=JSON.parse(localStorage.getItem(WEATHER_STORAGE_KEY));
  if(_ws&&typeof _ws==='object'){
    if(typeof _ws.lightning==='boolean') lightningFlashesEnabled=_ws.lightning;
  }
}catch(e){}
function saveWeatherPrefs(){
  try{ localStorage.setItem(WEATHER_STORAGE_KEY,JSON.stringify({lightning:lightningFlashesEnabled})); }catch(e){}
}
function weatherSupportedOnTrack(w,tId){
  var list=TRACK_WEATHERS[tId||trackId]||TRACK_WEATHERS.horizon;
  return w==='dynamic'||list.indexOf(w)>=0;
}
function setWeatherMode(w){
  var tId=typeof trackId!=='undefined'?trackId:'horizon';
  weatherMode=(WEATHER_MODES[w]&&weatherSupportedOnTrack(w,tId))?w:'clear';
  if(typeof document!=='undefined'&&document.querySelectorAll){
    document.querySelectorAll('#weatherPick button').forEach(function(b){
      var ok=weatherSupportedOnTrack(b.dataset.weather,tId);
      b.hidden=!ok;
      b.disabled=!ok;
      b.classList.toggle('on',b.dataset.weather===weatherMode);
    });
  }
  return weatherMode;
}
function weatherSeededRand(seed){
  var a=(seed>>>0)||1;
  return function(){
    a|=0; a=a+0x6D2B79F5|0;
    var t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
function buildWeatherSchedule(tId,seed){
  var list=TRACK_WEATHERS[tId]||TRACK_WEATHERS.horizon;
  var rng=weatherSeededRand(seed||1337);
  var sched=[], t=0, last='';
  for(var i=0;i<16;i++){
    var pick=list[Math.floor(rng()*list.length)];
    if(pick===last&&list.length>1) pick=list[(list.indexOf(pick)+1)%list.length];
    last=pick;
    var dur=22+Math.floor(rng()*14);
    sched.push({cond:pick,start:t,end:t+dur});
    t+=dur;
  }
  return sched;
}

var weatherState={
  mode:'clear',seed:1337,schedule:[],elapsed:0,
  current:'clear',target:'clear',blend:1,
  wetness:0,fogWeight:0,rainAmt:0,snowAmt:0,sandAmt:0,
  lightningFlash:0,nextLightningT:8,
  lightningCount:0,lastLightningAt:null,
  activeParticles:0
};

function resetWeatherState(w,seed,tId){
  var useW=weatherSupportedOnTrack(w,tId)?w:'clear';
  weatherState.mode=useW;
  weatherState.seed=(seed>>>0)||1337;
  weatherState.elapsed=0;
  weatherState.lightningFlash=0;
  weatherState.lightningRand=weatherSeededRand(weatherState.seed^0x67a3d91b);
  weatherState.nextLightningT=6+weatherState.lightningRand()*7;
  weatherState.lightningCount=0;
  weatherState.lastLightningAt=null;
  if(useW==='dynamic'){
    weatherState.schedule=buildWeatherSchedule(tId||trackId,weatherState.seed);
    weatherState.current=weatherState.schedule[0].cond;
    weatherState.target=weatherState.current;
    weatherState.blend=1;
  }else{
    weatherState.schedule=[];
    weatherState.current=useW;
    weatherState.target=useW;
    weatherState.blend=1;
  }
  applyWeatherTargetsInstant();
}

function weatherParams(cond){
  switch(cond){
    case 'rain':  return {wet:0.85,fog:0.35,rain:0.65,snow:0,sand:0,fogNear:46,fogFar:265,fogTint:0x6d7d8f,sunMul:0.74,hemiMul:0.86,expMul:0.94};
    case 'storm': return {wet:1.00,fog:0.55,rain:1.00,snow:0,sand:0,fogNear:34,fogFar:210,fogTint:0x364252,sunMul:0.46,hemiMul:0.68,expMul:0.86};
    case 'fog':   return {wet:0.15,fog:1.00,rain:0,snow:0,sand:0,fogNear:24,fogFar:155,fogTint:0xb8c4cf,sunMul:0.68,hemiMul:0.95,expMul:0.95};
    case 'snow':  return {wet:0.20,fog:0.45,rain:0,snow:1.00,sand:0,fogNear:36,fogFar:230,fogTint:0xd8e4f0,sunMul:0.78,hemiMul:1.02,expMul:0.98};
    case 'sand':  return {wet:0.00,fog:0.75,rain:0,snow:0,sand:1.00,fogNear:26,fogFar:170,fogTint:0xc98c56,sunMul:0.72,hemiMul:0.88,expMul:0.94};
    default:      return {wet:0.00,fog:0.00,rain:0,snow:0,sand:0,fogNear:null,fogFar:null,fogTint:null,sunMul:1,hemiMul:1,expMul:1};
  }
}

function applyWeatherTargetsInstant(){
  var p=weatherParams(weatherState.current);
  weatherState.wetness=p.wet;
  weatherState.fogWeight=p.fog;
  weatherState.rainAmt=p.rain;
  weatherState.snowAmt=p.snow;
  weatherState.sandAmt=p.sand;
}

/* Pooled particle system (1 draw call via THREE.Points) */
var MAX_WEATHER_PARTICLES=420;
var weatherPoints=null, weatherPosArr=null, weatherVelArr=null, weatherGeo=null, weatherMat=null;
var weatherFogCol=typeof THREE!=='undefined'?new THREE.Color():null;
var weatherTargetCol=typeof THREE!=='undefined'?new THREE.Color():null;
var weatherRoadCol=typeof THREE!=='undefined'?new THREE.Color():null;

function initWeatherParticles(){
  if(weatherPoints||typeof THREE==='undefined'||typeof scene==='undefined'||!scene.add) return;
  if(typeof BufferGeometry==='undefined'&&!THREE.BufferGeometry) return;
  try{
    var c=document.createElement('canvas'); c.width=c.height=32;
    var g=c.getContext('2d');
    var gr=g.createRadialGradient(16,16,1,16,16,15);
    gr.addColorStop(0,'rgba(255,255,255,0.95)');
    gr.addColorStop(0.5,'rgba(225,235,245,0.55)');
    gr.addColorStop(1,'rgba(225,235,245,0)');
    g.fillStyle=gr; g.fillRect(0,0,32,32);
    var tex=new THREE.CanvasTexture(c);
    weatherPosArr=new Float32Array(MAX_WEATHER_PARTICLES*3);
    weatherVelArr=new Float32Array(MAX_WEATHER_PARTICLES*3);
    for(var i=0;i<MAX_WEATHER_PARTICLES;i++){
      weatherPosArr[i*3]=(Math.random()-0.5)*36;
      weatherPosArr[i*3+1]=Math.random()*16;
      weatherPosArr[i*3+2]=(Math.random()-0.5)*68-12;
      weatherVelArr[i*3]=(Math.random()-0.5)*2;
      weatherVelArr[i*3+1]=-14-Math.random()*10;
      weatherVelArr[i*3+2]=0;
    }
    weatherGeo=new THREE.BufferGeometry();
    weatherGeo.setAttribute('position',new THREE.BufferAttribute(weatherPosArr,3));
    weatherGeo.setDrawRange(0,0);
    weatherMat=new THREE.PointsMaterial({
      size:0.26,map:tex,transparent:true,opacity:0.75,depthWrite:false,color:0xd8ecff
    });
    weatherPoints=new THREE.Points(weatherGeo,weatherMat);
    weatherPoints.frustumCulled=false;
    weatherPoints.visible=false;
    scene.add(weatherPoints);
  }catch(e){}
}

function disposeWeatherResources(){
  if(weatherPoints){
    weatherPoints.visible=false;
    weatherState.activeParticles=0;
    if(weatherGeo) weatherGeo.setDrawRange(0,0);
  }
}

function stepWeather(dt){
  var settling=mode==='online'&&isHost&&state==='finished'&&onlineRace&&!onlineRace.result;
  if((state!=='racing'&&!settling)||(mode==='online'?!isHost:document.hidden)) return;
  weatherState.elapsed+=dt;
  if(weatherState.mode==='dynamic'&&weatherState.schedule.length){
    var totalT=weatherState.schedule[weatherState.schedule.length-1].end||1;
    var tMod=weatherState.elapsed%totalT;
    for(var i=0;i<weatherState.schedule.length;i++){
      var seg=weatherState.schedule[i];
      if(tMod>=seg.start&&tMod<seg.end){
        if(weatherState.target!==seg.cond){
          weatherState.current=weatherState.target;
          weatherState.target=seg.cond;
          weatherState.blend=0;
        }
        break;
      }
    }
  }
  if(weatherState.blend<1){
    weatherState.blend=Math.min(1,weatherState.blend+dt*0.22);
  }
  if(weatherState.target==='storm'&&weatherState.blend>0.4){
    weatherState.nextLightningT-=dt;
    if(weatherState.nextLightningT<=0){
      weatherState.nextLightningT+=7+weatherState.lightningRand()*9;
      weatherState.lightningCount++;
      weatherState.lastLightningAt=weatherState.elapsed;
      if(typeof thunderSfx==='function') thunderSfx();
    }
  }
  updateWeatherEffects();
}
function weatherReducedMotion(){
  try{ return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  catch(e){ return false; }
}
function updateWeatherEffects(){
  var pA=weatherParams(weatherState.current), pB=weatherParams(weatherState.target), b=weatherState.blend;
  weatherState.wetness=lerp(pA.wet,pB.wet,b);
  weatherState.fogWeight=lerp(pA.fog,pB.fog,b);
  weatherState.rainAmt=lerp(pA.rain,pB.rain,b);
  weatherState.snowAmt=lerp(pA.snow,pB.snow,b);
  weatherState.sandAmt=lerp(pA.sand,pB.sand,b);
  var last=weatherState.lastLightningAt;
  weatherState.lightningFlash=last!==null&&lightningFlashesEnabled&&!weatherReducedMotion()
    ?Math.max(0,0.65-(weatherState.elapsed-last)*3.2):0;
}

function receiveRaceWeather(row){
  var newThunder=row[4]>weatherState.lightningCount&&row[5]!==null&&row[3]-row[5]<=0.75;
  weatherState.current=row[0]; weatherState.target=row[1]; weatherState.blend=row[2];
  weatherState.elapsed=row[3]; weatherState.lightningCount=row[4]; weatherState.lastLightningAt=row[5];
  updateWeatherEffects();
  if(newThunder&&state==='racing'&&typeof thunderSfx==='function') thunderSfx();
}

function renderWeather(dt){
  initWeatherParticles();
  var pA=weatherParams(weatherState.current), pB=weatherParams(weatherState.target), b=weatherState.blend;
  var reduced=weatherReducedMotion();
  var flash=state==='racing'&&lightningFlashesEnabled&&!reduced?weatherState.lightningFlash:0;
  /* Apply atmosphere to scene fog, sun, hemi, and wet asphalt */
  if(typeof scene!=='undefined'&&scene.fog&&typeof ENVS!=='undefined'&&ENVS[envName]){
    var e=ENVS[envName];
    var fNear=lerp(pA.fogNear!==null?pA.fogNear:e.fogNear,pB.fogNear!==null?pB.fogNear:e.fogNear,b);
    var fFar=lerp(pA.fogFar!==null?pA.fogFar:e.fogFar,pB.fogFar!==null?pB.fogFar:e.fogFar,b);
    /* Night stays bounded for safe essential visibility */
    scene.fog.near=Math.max(22,Math.min(e.fogNear,fNear));
    scene.fog.far=Math.max(145,Math.min(e.fogFar,fFar));
    if(weatherFogCol&&weatherTargetCol){
      weatherFogCol.setHex(e.fog);
      var tintHex=pB.fogTint!==null?pB.fogTint:(pA.fogTint!==null?pA.fogTint:e.fog);
      weatherTargetCol.setHex(tintHex);
      if(envName==='night') weatherTargetCol.multiplyScalar(0.32);
      scene.fog.color.copy(weatherFogCol).lerp(weatherTargetCol,weatherState.fogWeight*0.85);
    }
    if(typeof sun!=='undefined'&&typeof hemi!=='undefined'){
      var sunM=lerp(pA.sunMul,pB.sunMul,b);
      var hemiM=lerp(pA.hemiMul,pB.hemiMul,b);
      sun.intensity=e.sunI*sunM+flash*1.8;
      hemi.intensity=e.hemiI*hemiM+flash*1.1;
    }
    if(typeof renderer!=='undefined'&&renderer.toneMappingExposure!==undefined){
      renderer.toneMappingExposure=e.exposure*lerp(pA.expMul,pB.expMul,b)+flash*0.18;
    }
  }

  /* Wet asphalt roughness & tint */
  if(typeof road!=='undefined'&&road&&road.material){
    road.material.roughness=lerp(0.94,0.42,weatherState.wetness);
    if(weatherRoadCol&&typeof currentTrack==='function'){
      weatherRoadCol.setHex(currentTrack().roadTint);
      var dark=lerp(1.0,0.74,weatherState.wetness);
      road.material.color.copy(weatherRoadCol).multiplyScalar(dark);
    }
  }

  /* Update pooled particles */
  if(weatherPoints&&weatherGeo&&weatherMat){
    var intensity=Math.max(weatherState.rainAmt,weatherState.snowAmt,weatherState.sandAmt);
    var tierCap=(typeof gfxActiveTier!=='undefined'&&gfxActiveTier==='low')?120:((typeof gfxActiveTier!=='undefined'&&gfxActiveTier==='medium')?240:MAX_WEATHER_PARTICLES);
    var count=(state!=='menu'&&intensity>0.03)?Math.round(tierCap*intensity):0;
    weatherState.activeParticles=count;
    if(count<=0){
      weatherPoints.visible=false;
      weatherGeo.setDrawRange(0,0);
    }else{
      weatherPoints.visible=true;
      weatherGeo.setDrawRange(0,count);
      var isSnow=weatherState.snowAmt>=weatherState.rainAmt&&weatherState.snowAmt>=weatherState.sandAmt;
      var isSand=weatherState.sandAmt>weatherState.rainAmt&&weatherState.sandAmt>weatherState.snowAmt;
      weatherMat.color.setHex(isSnow?0xf2f7ff:(isSand?0xe0a870:0xcce2ff));
      weatherMat.size=isSnow?0.34:(isSand?0.42:0.24);
      weatherMat.opacity=isSnow?0.8:(isSand?0.55:0.7);
      var spd=typeof P!=='undefined'?P.speed:0;
      var pDt=reduced?dt*0.25:dt;
      for(var k=0;k<count;k++){
        var ix=k*3;
        var vx=isSand?16:(isSnow?Math.sin(weatherState.elapsed+k)*1.6:-1.5);
        var vy=isSnow?-3.2:(isSand?-1.2:-24-weatherState.rainAmt*10);
        var vz=spd*0.85+(isSand?10:4);
        weatherPosArr[ix]+=vx*pDt;
        weatherPosArr[ix+1]+=vy*pDt;
        weatherPosArr[ix+2]+=vz*pDt;
        if(weatherPosArr[ix+1]<0.1||weatherPosArr[ix+2]>16||Math.abs(weatherPosArr[ix])>22){
          weatherPosArr[ix]=(typeof P!=='undefined'?P.x:0)+(Math.random()-0.5)*34;
          weatherPosArr[ix+1]=isSand?(0.5+Math.random()*7):(12+Math.random()*6);
          weatherPosArr[ix+2]=-48+Math.random()*54;
        }
      }
      weatherGeo.attributes.position.needsUpdate=true;
    }
  }

  /* Update weather badge in HUD */
  var wb=typeof $==='function'?$('weatherBadge'):null;
  if(wb){
    var wShow=state!=='menu'&&weatherState.target!=='clear';
    wb.hidden=!wShow;
    if(wShow){
      var lbl=(WEATHER_MODES[weatherState.target]&&WEATHER_MODES[weatherState.target].label)||weatherState.target;
      wb.textContent=(weatherState.mode==='dynamic'?'DYNAMIC · ':'')+lbl.toUpperCase();
    }
  }
}
