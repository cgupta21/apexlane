
setTimeout(function(){
var $=function(id){return document.getElementById(id);};
var clamp=function(v,a,b){return Math.max(a,Math.min(b,v));};
var lerp=function(a,b,t){return a+(b-a)*t;};
var rand=function(a,b){return a+Math.random()*(b-a);};
var pick=function(arr){return arr[Math.floor(Math.random()*arr.length)];};

/* ---------------- Cars catalogue ---------------- */
var CARS=[
 {id:'apex', name:'Apex GT', kind:'Supercar · V8', top:82, accel:26, grip:1.0, mass:1380, body:'sport', w:1.92,h:1.18,l:4.55, wing:0.55, colors:[0xff6a00,0xd92323,0xf2f2f2,0x16181c,0xffc400]},
 {id:'vortex', name:'Vortex S', kind:'Hypercar · V12', top:92, accel:30, grip:0.92, mass:1320, body:'hyper', w:2.02,h:1.08,l:4.7, wing:0.85, colors:[0x1450c8,0x101216,0xc0c6ce,0x7a1fa2,0x00a3a3]},
 {id:'muscle', name:'Chevelle 454', kind:'Muscle · Big block V8', top:74, accel:28, grip:0.82, mass:1720, body:'muscle', w:1.95,h:1.32,l:5.0, wing:0, colors:[0xb01e24,0x1c3f7c,0x111111,0xe8e2d4,0x2e6b34]},
 {id:'phantom', name:'Phantom EV', kind:'Electric GT · Dual motor', top:80, accel:34, grip:1.02, mass:1850, body:'ev', w:1.96,h:1.34,l:4.85, wing:0.18, colors:[0xe9ebee,0x2b2f36,0x5b7a99,0x8c2f39,0x3f5a4c]},
 {id:'rally', name:'Rally Hatch R', kind:'Rally hatch · AWD turbo', top:70, accel:27, grip:1.18, mass:1240, body:'hatch', w:1.86,h:1.45,l:4.3, wing:0.7, colors:[0x2e9e4f,0xffd400,0x1450c8,0xf2f2f2,0xd92323]},
 {id:'titan', name:'Titan Pickup', kind:'Pickup · V8 truck', top:66, accel:22, grip:0.86, mass:2450, body:'truck', w:2.05,h:1.78,l:5.3, wing:0, colors:[0x3a4a3a,0x8a8f96,0x1c3f7c,0x111111,0x9c4a1a]},
 {id:'valkyrie', name:'Valkyrie ZR', kind:'Hypercar · Twin-turbo V10', top:94, accel:31, grip:0.98, mass:1290, body:'valkyrie', w:2.04,h:1.06,l:4.78, wing:0.95, colors:[0x00e5ff,0x14161c,0xa855f7,0xf4f4f5,0xd92323]},
 {id:'kuro', name:'Kuro RS', kind:'Sports Coupe · Flat-6', top:77, accel:29, grip:1.15, mass:1190, body:'coupe', w:1.84,h:1.22,l:4.36, wing:0.35, colors:[0xf4f4f5,0x00e5ff,0xd92323,0x16181c,0xffc400]},
 {id:'stratos', name:'Stratos GT3', kind:'Track GT · Aero V8', top:85, accel:28, grip:1.22, mass:1310, body:'gt', w:2.00,h:1.14,l:4.68, wing:1.05, colors:[0xa855f7,0x111218,0x00e5ff,0xf4f4f5,0xff6a00]},
 {id:'hellhound', name:'Hellhound V8', kind:'Super Muscle · Supercharged V8', top:83, accel:32, grip:0.86, mass:1790, body:'hellhound', w:1.98,h:1.30,l:4.96, wing:0.22, colors:[0xd92323,0x101018,0xff6a00,0x00e5ff,0xe8e2d4]}
];
var BOT_NAMES=['Viper','Nova','Kaze','Rogue','Blitz','Echo','Onyx'];
var BOT_COLORS=[0x1450c8,0xd92323,0xffc400,0x2e9e4f,0xe9ebee,0x7a1fa2,0x00a3a3];
var TRAFFIC_COLORS=[0xb8bcc2,0x4a5568,0x7a2e2e,0x2e4a6b,0xd8d3c8,0x33383f,0x6b7a5a,0x9c7a4a];
var LANES=[-5.4,-1.8,1.8,5.4];
var ROAD_HALF=7.6;
/* Bot skill: Legend rivals are genuinely quick, not rubber-banded props. */
var DIFFS={
 rookie:{label:'Rookie',top:0.88,accel:0.85,react:[0.45,0.9],think:0.3,aggr:0.35,nitroUse:0.25,mistake:0.5,lat:7},
 pro:{label:'Pro',top:0.97,accel:1.0,react:[0.18,0.45],think:0.16,aggr:0.7,nitroUse:0.65,mistake:0.14,lat:10.5},
 legend:{label:'Legend',top:1.045,accel:1.14,react:[0.04,0.2],think:0.08,aggr:1.0,nitroUse:1.0,mistake:0.03,lat:13.5}
};
var difficulty='legend';
/* Nitro option: Street is safe, Pro balanced, Overdrive huge but overheats. */
var NITRO_MODES={
 street:{label:'Street',power:1.17,accel:1.45,drain:0.26,start:0.55,heatRate:0},
 pro:{label:'Pro',power:1.29,accel:1.75,drain:0.3,start:0.7,heatRate:0.16},
 overdrive:{label:'Overdrive',power:1.42,accel:2.15,drain:0.36,start:0.9,heatRate:0.34}
};
var nitroMode='pro';
/* Road type: straight expressway, or a snake road that winds left and
   right. All gameplay stays in logical coordinates (dist along the road,
   x = lateral offset from the centreline); the snake centreline is a sine
   wave, and trackPoint() maps logical positions into the player's frame
   so the road, rails, scenery and every car bend together. */
var TRACKS={
  horizon:{id:'horizon',name:'Horizon Highway',desc:'Coastal expressway & pine hills',defaultRoad:'straight',ground:null,mount:0x5a5468,roadTint:0xffffff,snakeAmp:55,snakeWave:650,rampBoost:1.0},
  metro:{id:'metro',name:'Metro Rush',desc:'Urban expressway · skyscrapers & overpasses',defaultRoad:'straight',ground:0x272b34,mount:0x1b2030,roadTint:0xd8dde8,snakeAmp:48,snakeWave:680,rampBoost:1.0},
  canyon:{id:'canyon',name:'Crimson Canyon',desc:'Desert highway · red rock mesas & jumps',defaultRoad:'straight',ground:0x9c5534,mount:0x7c3420,roadTint:0xf2dfd2,snakeAmp:52,snakeWave:660,rampBoost:1.15},
  alpine:{id:'alpine',name:'Alpine Edge',desc:'Snowy mountain pass · tight hairpins',defaultRoad:'snake',ground:0xcbd6e2,mount:0x8fa2b8,roadTint:0xd6e0ea,snakeAmp:68,snakeWave:560,rampBoost:1.0}
};
var GAME_MODES={
  single:{id:'single',label:'Free Run',bots:0,traffic:true,endless:true,dist:0},
  bots:{id:'bots',label:'Classic Race',bots:7,traffic:false,endless:false,dist:3000},
  timetrial:{id:'timetrial',label:'Time Trial',bots:0,traffic:false,endless:false,distSelectable:true},
  elimination:{id:'elimination',label:'Elimination',bots:7,traffic:false,endless:true,elimInterval:30},
  drift:{id:'drift',label:'Drift Challenge',bots:0,traffic:false,endless:false,distSelectable:true,requireSnake:true},
  online:{id:'online',label:'Play with Friends',bots:6,traffic:false,endless:false,dist:3000}
};
var trialDist=3000;
var trackId='horizon';
var roadType='straight';
var SNAKE_AMP=55,SNAKE_WAVE=650;
function currentTrack(){ return TRACKS[trackId]||TRACKS.horizon; }
function trackPhi(s){ /* heading of the centreline, + = turning right */
  if(roadType!=='snake') return 0;
  var tr=currentTrack(), w=2*Math.PI/tr.snakeWave;
  return Math.atan(tr.snakeAmp*w*Math.cos(w*s));
}
function trackCurv(s){ /* d(heading)/ds, + = right turn, - = left turn */
  if(roadType!=='snake') return 0;
  var tr=currentTrack(), w=2*Math.PI/tr.snakeWave;
  var slope=tr.snakeAmp*w*Math.cos(w*s);
  return -tr.snakeAmp*w*w*Math.sin(w*s)/(1+slope*slope);
}
function trackCenterX(s){
  var tr=currentTrack();
  return roadType==='snake'?tr.snakeAmp*Math.sin(2*Math.PI*s/tr.snakeWave):0;
}
/* Logical (dist, lateral) -> local scene coords relative to the player.
   Origin is the centreline at the player's distance, facing along the
   road, so in straight mode this is exactly (x, -(dist-P.dist)). */
function trackPoint(dist,lat){
  var phi=trackPhi(dist),phip=trackPhi(P.dist);
  var px=trackCenterX(dist)+lat*Math.cos(phi);
  var pz=-dist+lat*Math.sin(phi);
  var dx=px-trackCenterX(P.dist),dz=pz+P.dist;
  var cosP=Math.cos(phip),sinP=Math.sin(phip);
  return {
    x:dx*cosP+dz*sinP,
    z:-(dx*sinP-dz*cosP),
    phi:phi-phip
  };
}
var PERSONALITIES=[
 {trait:'Aggressor',aggr:1.35,nitro:1.10,defend:0.90,brake:0.85,risk:1.25,apex:0.40},
 {trait:'Defender',aggr:0.75,nitro:0.85,defend:1.45,brake:1.00,risk:0.75,apex:0.60},
 {trait:'Strategist',aggr:0.95,nitro:1.15,defend:0.95,brake:1.05,risk:0.85,apex:0.95},
 {trait:'Technician',aggr:0.90,nitro:0.95,defend:0.85,brake:1.15,risk:0.70,apex:1.15},
 {trait:'Risk Taker',aggr:1.25,nitro:1.25,defend:0.70,brake:0.75,risk:1.40,apex:0.50},
 {trait:'Balanced',aggr:1.00,nitro:1.00,defend:1.00,brake:1.00,risk:1.00,apex:0.75},
 {trait:'Opportunist',aggr:1.10,nitro:1.20,defend:0.80,brake:0.95,risk:1.15,apex:0.80}
];

/* ---------------- Renderer / scene ---------------- */
var renderer;
try{
  renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
}catch(e){ $('errbox').style.display='block'; $('errbox').textContent='WebGL is not available in this browser, so the 3D game cannot start.'; return; }
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
var gameViewport=$('game');
gameViewport.appendChild(renderer.domElement);

var scene=new THREE.Scene();
scene.fog=new THREE.Fog(0xe8906a,60,420);
var camera=new THREE.PerspectiveCamera(62,1,0.1,900);
var GFX_STORAGE_KEY='apexlane.graphics.v1';
var GFX_PRESETS={
  low:{dprCap:1.0,dprScale:0.75,shadows:false,shadowSize:512,sceneryDist:250,particleScale:0.35,headlightPool:2},
  medium:{dprCap:1.25,dprScale:0.9,shadows:true,shadowSize:512,sceneryDist:360,particleScale:0.65,headlightPool:3},
  high:{dprCap:1.75,dprScale:1.0,shadows:true,shadowSize:1024,sceneryDist:470,particleScale:1.0,headlightPool:5}
};
function defaultGfxSettings(){
  var mobile=!!(window.ApexMobile&&window.ApexMobile.isMobile);
  return {quality:mobile?'auto':'high',fpsLimit:0,showFps:false};
}
function loadGfxSettings(){
  var def=defaultGfxSettings();
  try{
    var raw=JSON.parse(localStorage.getItem(GFX_STORAGE_KEY));
    if(raw&&typeof raw==='object'){
      if(['low','medium','high','auto'].includes(raw.quality)) def.quality=raw.quality;
      if([0,30,60].includes(raw.fpsLimit)) def.fpsLimit=raw.fpsLimit;
      if(typeof raw.showFps==='boolean') def.showFps=raw.showFps;
    }
  }catch(e){}
  return def;
}
var gfxSettings=loadGfxSettings();
var gfxActiveTier=gfxSettings.quality==='auto'?((window.ApexMobile&&window.ApexMobile.isMobile)?'medium':'high'):gfxSettings.quality;
var gfxRuntime=Object.assign({},GFX_PRESETS[gfxActiveTier]);
var gfxAuto={samples:[],lastSwitch:0,graceUntil:0};
function saveGfxSettings(){
  try{ localStorage.setItem(GFX_STORAGE_KEY,JSON.stringify(gfxSettings)); }catch(e){}
}
var renderWidth=0,renderHeight=0,renderDpr=0,resizeFrame=0;
function resizeGame(){
  resizeFrame=0;
  var width=gameViewport.clientWidth,height=gameViewport.clientHeight;
  var dpr=Math.max(0.65,Math.min(window.devicePixelRatio||1,gfxRuntime.dprCap)*gfxRuntime.dprScale);
  if(!width||!height||(width===renderWidth&&height===renderHeight&&dpr===renderDpr)) return;
  if(dpr!==renderDpr) renderer.setPixelRatio(dpr);
  renderWidth=width; renderHeight=height; renderDpr=dpr;
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  renderer.setSize(width,height,false);
  gfxAuto.graceUntil=performance.now()+1500;
}
function queueGameResize(){
  if(!resizeFrame) resizeFrame=requestAnimationFrame(resizeGame);
}
window.addEventListener('resize',queueGameResize);
if(typeof ResizeObserver==='function') new ResizeObserver(queueGameResize).observe(gameViewport);
resizeGame();
camera.position.set(4.6,1.7,5.6);

var hemi=new THREE.HemisphereLight(0xffd9b0,0x3a3230,0.85); scene.add(hemi);
var sun=new THREE.DirectionalLight(0xffb37a,2.4);
sun.position.set(-40,34,-60); sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-26; sun.shadow.camera.right=26; sun.shadow.camera.top=26; sun.shadow.camera.bottom=-26;
sun.shadow.camera.far=180; sun.shadow.bias=-0.0004;
scene.add(sun); scene.add(sun.target);
function applyGfxTier(tier){
  if(!GFX_PRESETS[tier]) tier='high';
  gfxActiveTier=tier;
  gfxRuntime=Object.assign({},GFX_PRESETS[tier]);
  renderDpr=0;
  resizeGame();
  renderer.shadowMap.enabled=gfxRuntime.shadows;
  sun.castShadow=gfxRuntime.shadows;
  if(sun.shadow.mapSize.x!==gfxRuntime.shadowSize){
    sun.shadow.mapSize.set(gfxRuntime.shadowSize,gfxRuntime.shadowSize);
    if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; }
  }
  var fc=$('fpsCounter');
  if(fc) fc.hidden=!gfxSettings.showFps;
}
function setGfxQuality(q){
  if(!['low','medium','high','auto'].includes(q)) return;
  gfxSettings.quality=q;
  saveGfxSettings();
  gfxAuto.samples.length=0;
  var tier=q==='auto'?((window.ApexMobile&&window.ApexMobile.isMobile)?'medium':'high'):q;
  applyGfxTier(tier);
}
function resetGfxSettings(){
  gfxSettings=defaultGfxSettings();
  saveGfxSettings();
  setGfxQuality(gfxSettings.quality);
}
function sampleAutoGfx(frameMs,now){
  if(gfxSettings.quality!=='auto'||state!=='racing'||now<gfxAuto.graceUntil) return;
  gfxAuto.samples.push(frameMs);
  if(gfxAuto.samples.length>90) gfxAuto.samples.shift();
  if(gfxAuto.samples.length<40||now-gfxAuto.lastSwitch<4500) return;
  var sorted=gfxAuto.samples.slice().sort(function(a,b){return a-b;});
  var med=sorted[Math.floor(sorted.length*0.5)];
  if(med>38){
    var down=gfxActiveTier==='high'?'medium':gfxActiveTier==='medium'?'low':null;
    if(down){ gfxAuto.lastSwitch=now; gfxAuto.samples.length=0; applyGfxTier(down); }
  }else if(med<17&&now-gfxAuto.lastSwitch>6500){
    var up=gfxActiveTier==='low'?'medium':gfxActiveTier==='medium'?'high':null;
    if(up){ gfxAuto.lastSwitch=now; gfxAuto.samples.length=0; applyGfxTier(up); }
  }
}
applyGfxTier(gfxActiveTier);

/* sky dome with vertical gradient painted on canvas */
function skyTexture(top,mid,bot){
  var c=document.createElement('canvas'); c.width=4; c.height=256;
  var g=c.getContext('2d'); var gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,top); gr.addColorStop(0.34,mid); gr.addColorStop(0.5,bot); gr.addColorStop(0.56,bot); gr.addColorStop(1,mid);
  g.fillStyle=gr; g.fillRect(0,0,4,256);
  var t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
var skyMat=new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,depthWrite:false});
var sky=new THREE.Mesh(new THREE.SphereGeometry(760,24,16),skyMat);
scene.add(sky);
var sunDisc=new THREE.Mesh(new THREE.CircleGeometry(25,32),new THREE.MeshBasicMaterial({color:0xffd9a0,fog:false,transparent:true,opacity:0.95}));
sunDisc.position.set(-115,64,-620); sunDisc.lookAt(0,0,0); scene.add(sunDisc);

/* ---------------- Road & ground ---------------- */
function roadTexture(){
  var c=document.createElement('canvas'); c.width=512; c.height=512;
  var g=c.getContext('2d');
  g.fillStyle='#2c2d30'; g.fillRect(0,0,512,512);
  for(var i=0;i<2600;i++){ g.fillStyle=Math.random()<0.5?'rgba(255,255,255,0.045)':'rgba(0,0,0,0.16)'; g.fillRect(Math.random()*512,Math.random()*512,2,2); }
  /* edge lines */
  g.fillStyle='#e8e4da'; g.fillRect(14,0,7,512); g.fillRect(491,0,7,512);
  g.fillStyle='#c8452c'; g.fillRect(0,0,12,512); g.fillRect(500,0,12,512);
  /* lane dashes: 3 dividers for 4 lanes */
  g.fillStyle='#f0ead8';
  [128,256,384].forEach(function(x){ g.fillRect(x-4,30,8,150); g.fillRect(x-4,330,8,150); });
  var t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(1,1);
  t.anisotropy=4; t.colorSpace=THREE.SRGBColorSpace;
  return t;
}
var roadTex=roadTexture();
/* Ribbon geometry rebuilt along the centreline every frame, so the road
   surface and guardrails bend with the snake instead of staying flat. */
function makeRibbon(segments){
  var verts=new Float32Array((segments+1)*2*3);
  var uvs=new Float32Array((segments+1)*2*2);
  var idx=[];
  for(var k=0;k<segments;k++){
    var a=k*2,b=k*2+1,c=k*2+2,d=k*2+3;
    idx.push(a,b,c,b,d,c);
  }
  var geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(verts,3));
  geo.setAttribute('uv',new THREE.BufferAttribute(uvs,2));
  geo.setIndex(idx);
  geo.userData.segments=segments;
  return geo;
}
var ROAD_SEG=150,ROAD_STEP=4,ROAD_BACK=40;
var road=new THREE.Mesh(makeRibbon(ROAD_SEG),
  new THREE.MeshStandardMaterial({map:roadTex,roughness:0.94,metalness:0,polygonOffset:true,polygonOffsetFactor:-1}));
road.receiveShadow=true; road.frustumCulled=false; scene.add(road);

var groundMat=new THREE.MeshStandardMaterial({color:0x4a5a3c,roughness:1});
var ground=new THREE.Mesh(new THREE.PlaneGeometry(920,720),groundMat);
ground.rotation.x=-Math.PI/2; ground.position.set(0,-0.05,-240);
ground.receiveShadow=true; scene.add(ground);

/* guardrails: ribbon bars following the road + recycled posts */
var railMat=new THREE.MeshStandardMaterial({color:0x9aa0a8,roughness:0.45,metalness:0.75,side:THREE.DoubleSide});
var RAIL_SEG=100,RAIL_STEP=6;
var railBars=[];
[-1,1].forEach(function(sd){
  [0.42,0.72].forEach(function(y){
    var bar=new THREE.Mesh(makeRibbon(RAIL_SEG),railMat);
    bar.frustumCulled=false; scene.add(bar);
    railBars.push({mesh:bar,lat:sd*(ROAD_HALF+1.15),y:y});
  });
});
function updateTrackGeometry(){
  var pos=road.geometry.attributes.position,uv=road.geometry.attributes.uv;
  var half=ROAD_HALF+0.8;
  for(var k=0;k<=ROAD_SEG;k++){
    var dist=P.dist-ROAD_BACK+k*ROAD_STEP;
    var c=trackPoint(dist,0);
    var cosD=Math.cos(c.phi),sinD=Math.sin(c.phi);
    pos.setXYZ(k*2,  c.x-half*cosD,0,c.z-half*sinD);
    pos.setXYZ(k*2+1,c.x+half*cosD,0,c.z+half*sinD);
    var v=dist/(560/26);
    uv.setXY(k*2,0,v); uv.setXY(k*2+1,1,v);
  }
  pos.needsUpdate=true; uv.needsUpdate=true;
  if(roadType==='snake') road.geometry.computeVertexNormals();
  railBars.forEach(function(bar){
    var rp=bar.mesh.geometry.attributes.position;
    for(var j=0;j<=RAIL_SEG;j++){
      var d2=P.dist-ROAD_BACK+j*RAIL_STEP;
      var pt=trackPoint(d2,bar.lat);
      rp.setXYZ(j*2,pt.x,bar.y-0.08,pt.z);
      rp.setXYZ(j*2+1,pt.x,bar.y+0.08,pt.z);
    }
    rp.needsUpdate=true;
    if(roadType==='snake') bar.mesh.geometry.computeVertexNormals();
  });
}
var postGeo=new THREE.BoxGeometry(0.14,0.78,0.14);
var postMat=new THREE.MeshStandardMaterial({color:0x6a6f76,roughness:0.6,metalness:0.5});
var posts=new THREE.InstancedMesh(postGeo,postMat,120);
posts.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(posts);

/* ---------------- Scenery pools ---------------- */
var scenery=[]; /* {obj, base, cycle} positioned by modulo */
function addScenery(obj,base,cycle,follow){
  obj.userData.base=base; obj.userData.cycle=cycle;
  obj.userData.lat=obj.position.x; obj.userData.baseRot=obj.rotation.y;
  obj.userData.follow=follow!==false;
  scene.add(obj); scenery.push(obj);
}

var trunkMat=new THREE.MeshStandardMaterial({color:0x4a3626,roughness:1});
var leafMats=[0x39543a,0x46683e,0x2f4a34,0x5a6e35].map(function(c){return new THREE.MeshStandardMaterial({color:c,roughness:1});});
var trunkGeo=new THREE.CylinderGeometry(0.16,0.24,1.8,7);
var pineConeGeos=[0,1,2].map(function(i){return new THREE.ConeGeometry(1.5-i*0.36,2.1,8);});
var blobGeo1=new THREE.IcosahedronGeometry(1.55,1);
var blobGeo2=new THREE.IcosahedronGeometry(1.0,1);
function makeTree(){
  var g=new THREE.Group();
  var trunk=new THREE.Mesh(trunkGeo,trunkMat);
  trunk.position.y=0.9; g.add(trunk);
  var lm=pick(leafMats);
  if(Math.random()<0.5){ /* pine */
    for(var i=0;i<3;i++){
      var cone=new THREE.Mesh(pineConeGeos[i],lm);
      cone.position.y=2.2+i*1.15; g.add(cone);
    }
  }else{
    var blob=new THREE.Mesh(blobGeo1,lm);
    blob.position.y=3.1; blob.scale.y=1.15; g.add(blob);
    var blob2=new THREE.Mesh(blobGeo2,lm);
    blob2.position.set(0.9,2.4,0.3); g.add(blob2);
  }
  return g;
}
var i,s;
for(i=0;i<46;i++){
  s=i%2?1:-1;
  var tree=makeTree();
  var sc=rand(0.9,1.9); tree.scale.set(sc,sc*rand(0.9,1.25),sc);
  tree.position.x=s*rand(15,44);
  tree.rotation.y=Math.random()*Math.PI*2;
  addScenery(tree,i*20+rand(0,9),920);
}
/* distant mountains, fixed to horizon */
var mountMat=new THREE.MeshStandardMaterial({color:0x5a5468,roughness:1,flatShading:true});
var mountGroup=new THREE.Group(); scene.add(mountGroup);
for(i=0;i<14;i++){
  var m=new THREE.Mesh(new THREE.ConeGeometry(rand(90,170),rand(46,96),5),mountMat);
  var ang=(i/14)*Math.PI*2;
  m.position.set(Math.sin(ang)*560,0,-Math.abs(Math.cos(ang))*560-80);
  if(Math.abs(m.position.x)<150) m.position.x+=Math.sign(m.position.x||1)*190;
  m.rotation.y=Math.random()*3;
  mountGroup.add(m);
}
/* street lights (instanced) */
var lampHeadMat=new THREE.MeshStandardMaterial({color:0xd8d8d8,roughness:0.4,metalness:0.4,emissive:0x000000});
var poleMat=new THREE.MeshStandardMaterial({color:0x3c4046,roughness:0.5,metalness:0.6});
var LAMP_COUNT=20;
var lampPoles=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09,0.12,6.4,8),poleMat,LAMP_COUNT);
var lampArms=new THREE.InstancedMesh(new THREE.BoxGeometry(2.4,0.1,0.1),poleMat,LAMP_COUNT);
var lampHeads=new THREE.InstancedMesh(new THREE.BoxGeometry(0.85,0.12,0.34),lampHeadMat,LAMP_COUNT);
[lampPoles,lampArms,lampHeads].forEach(function(im){ im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled=false; scene.add(im); });
var lampData=[];
for(i=0;i<LAMP_COUNT;i++){ lampData.push({side:i%2?1:-1,base:i*47}); }
/* road signs */
var signPoleGeo=new THREE.CylinderGeometry(0.07,0.07,3.4,8);
var signBoardGeo=new THREE.BoxGeometry(2.6,1.3,0.08);
function makeSign(){
  var g=new THREE.Group();
  var pole=new THREE.Mesh(signPoleGeo,poleMat);
  pole.position.y=1.7; g.add(pole);
  var c=document.createElement('canvas'); c.width=256; c.height=128;
  var x=c.getContext('2d');
  x.fillStyle='#14532d'; x.fillRect(0,0,256,128);
  x.strokeStyle='#fff'; x.lineWidth=6; x.strokeRect(6,6,244,116);
  x.fillStyle='#fff'; x.font='bold 34px Archivo, sans-serif'; x.textAlign='center';
  x.fillText(pick(['HIGHWAY X','NITRO CITY','EXPRESSWAY','COAST RD']),128,56);
  x.font='bold 28px Archivo, sans-serif'; x.fillText(pick(['12 km','EXIT 4','40 km','7 km']),128,98);
  var tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace;
  var board=new THREE.Mesh(signBoardGeo,
    [poleMat,poleMat,poleMat,poleMat,new THREE.MeshStandardMaterial({map:tex,roughness:0.6}),poleMat]);
  board.position.y=3.6; board.castShadow=true; g.add(board);
  g.position.x=ROAD_HALF+3.4;
  return g;
}
for(i=0;i<7;i++){ addScenery(makeSign(),i*150+70,1050); }
/* clouds (instanced) */
var cloudMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.5,fog:false});
var CLOUD_PUFFS=30;
var cloudMesh=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),cloudMat,CLOUD_PUFFS);
cloudMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); cloudMesh.frustumCulled=false; scene.add(cloudMesh);
var cloudData=[];
for(i=0;i<10;i++){
  var cx=rand(-320,320), cy=rand(70,130), cbase=i*150;
  for(var j=0;j<3;j++){
    cloudData.push({base:cbase,x:cx+j*rand(7,12)-16,y:cy+rand(-2,2),zOff:rand(-4,4),r:rand(7,15)});
  }
}

/* Turn chevron boards: planted on the outside of every snake turn,
   arrows pointing the way the road bends. Hidden on the straight run. */
function chevronTexture(dir){ /* dir -1 = left turn, +1 = right turn */
  var c=document.createElement('canvas'); c.width=256; c.height=128;
  var g=c.getContext('2d');
  g.fillStyle='#0c0d0f'; g.fillRect(0,0,256,128);
  g.strokeStyle='#ffd400'; g.lineWidth=8; g.strokeRect(6,6,244,116);
  g.strokeStyle='#ffd400'; g.lineWidth=26; g.lineCap='square';
  [78,142,206].forEach(function(cx){
    g.beginPath();
    g.moveTo(cx-dir*30,26); g.lineTo(cx+dir*30,64); g.lineTo(cx-dir*30,102);
    g.stroke();
  });
  var t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
var chevMats={
  left:new THREE.MeshStandardMaterial({map:chevronTexture(-1),roughness:0.6,side:THREE.DoubleSide}),
  right:new THREE.MeshStandardMaterial({map:chevronTexture(1),roughness:0.6,side:THREE.DoubleSide})
};
var chevrons=[];
for(i=0;i<12;i++){
  var cg=new THREE.Group();
  var cpost=new THREE.Mesh(new THREE.BoxGeometry(0.14,1.15,0.14),poleMat);
  cpost.position.y=0.57; cg.add(cpost);
  var cboard=new THREE.Mesh(new THREE.PlaneGeometry(2.9,1.45),chevMats.left);
  cboard.position.y=1.9; cboard.castShadow=true; cg.add(cboard);
  cg.userData.board=cboard;
  cg.visible=false; scene.add(cg); chevrons.push(cg);
}
function updateChevrons(){
  var show=roadType==='snake';
  if(!show){ chevrons.forEach(function(c){ c.visible=false; }); return; }
  /* turn apexes sit every half wavelength, starting a quarter in */
  var trW=currentTrack().snakeWave;
  var first=trW/4;
  if(P.dist-70>first) first+=Math.ceil((P.dist-70-first)/(trW/2))*(trW/2);
  chevrons.forEach(function(c,idx){
    /* two boards per turn: one on entry, one at the apex */
    var apex=first+Math.floor(idx/2)*(trW/2);
    var at=apex+(idx%2?15:-70);
    if(at-P.dist>520||at-P.dist<-70){ c.visible=false; return; }
    var curv=trackCurv(apex);
    var outside=curv<0?1:-1; /* left turn -> board on the right shoulder */
    var pt=trackPoint(at,outside*(ROAD_HALF+2.6));
    c.position.set(pt.x,0,pt.z);
    c.rotation.y=-pt.phi;
    c.userData.board.material=curv<0?chevMats.left:chevMats.right;
    c.visible=true;
  });
}

/* Track-specific instanced scenery: Metro Rush skyscrapers/overpasses, Crimson Canyon mesas */
var metroMat=new THREE.MeshStandardMaterial({color:0x1e2433,roughness:0.55,metalness:0.35});
var metroWinMat=new THREE.MeshStandardMaterial({color:0x00e5ff,emissive:0x00aacc,emissiveIntensity:0.5,roughness:0.3});
var METRO_COUNT=32;
var metroBuildings=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),metroMat,METRO_COUNT);
var metroOverpasses=new THREE.InstancedMesh(new THREE.BoxGeometry(ROAD_HALF*2+6,1.2,2.6),metroWinMat,6);
[metroBuildings,metroOverpasses].forEach(function(im){ im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled=false; im.visible=false; scene.add(im); });
var metroData=[];
for(i=0;i<METRO_COUNT;i++){
  metroData.push({side:i%2?1:-1,lat:(i%2?1:-1)*rand(17,36),base:i*34,w:rand(7,14),h:rand(18,52),d:rand(8,16)});
}
var canyonMat=new THREE.MeshStandardMaterial({color:0x8c3a22,roughness:0.95,flatShading:true});
var CANYON_COUNT=26;
var canyonRocks=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.65,1.1,1,6),canyonMat,CANYON_COUNT);
canyonRocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); canyonRocks.frustumCulled=false; canyonRocks.visible=false; scene.add(canyonRocks);
var canyonData=[];
for(i=0;i<CANYON_COUNT;i++){
  canyonData.push({lat:(i%2?1:-1)*rand(16,42),base:i*40+rand(0,12),r:rand(6,15),h:rand(12,34),rot:rand(0,3.14)});
}

/* ---------------- Car builder ---------------- */
var glassMat=new THREE.MeshPhysicalMaterial({color:0x141c26,roughness:0.08,metalness:0.1,clearcoat:1});
var tyreMat=new THREE.MeshStandardMaterial({color:0x141416,roughness:0.95});
var rimMat=new THREE.MeshStandardMaterial({color:0xc8ccd2,roughness:0.3,metalness:0.9});
var darkMat=new THREE.MeshStandardMaterial({color:0x1a1b1e,roughness:0.7,metalness:0.2});
var headMat=new THREE.MeshStandardMaterial({color:0xfff3d0,emissive:0xffe9b0,emissiveIntensity:1.6,roughness:0.3});
var tailMat=new THREE.MeshStandardMaterial({color:0x7a0f0f,emissive:0xd81a1a,emissiveIntensity:1.4,roughness:0.3});

function roundedBox(w,h,d,r,mat){
  var geo;
  if(THREE.RoundedBoxGeometry) geo=new THREE.RoundedBoxGeometry(w,h,d,3,r);
  else geo=new THREE.BoxGeometry(w,h,d);
  var m=new THREE.Mesh(geo,mat); m.castShadow=true; return m;
}
/* side-profile extrusion: points are [zAlong(length, +front), yUp] */
function profileMesh(pts,width,mat,bevel){
  var shape=new THREE.Shape();
  shape.moveTo(pts[0][0],pts[0][1]);
  for(var k=1;k<pts.length;k++) shape.lineTo(pts[k][0],pts[k][1]);
  shape.closePath();
  var geo=new THREE.ExtrudeGeometry(shape,{depth:width-bevel*2,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,steps:1});
  geo.translate(0,0,-(width-bevel*2)/2);
  geo.rotateY(Math.PI/2); /* shape x (length) -> -z? fix below */
  var m=new THREE.Mesh(geo,mat); m.castShadow=true; return m;
}
function makeWheel(r,w){
  var g=new THREE.Group();
  var tyre=new THREE.Mesh(new THREE.CylinderGeometry(r,r,w,22),tyreMat);
  tyre.rotation.z=Math.PI/2; tyre.castShadow=true; g.add(tyre);
  var rim=new THREE.Mesh(new THREE.CylinderGeometry(r*0.58,r*0.58,w+0.02,14),rimMat);
  rim.rotation.z=Math.PI/2; g.add(rim);
  for(var k=0;k<5;k++){
    var spoke=new THREE.Mesh(new THREE.BoxGeometry(w+0.05,r*0.95,r*0.16),darkMat);
    spoke.rotation.x=k*Math.PI/5; g.add(spoke);
  }
  var hub=new THREE.Mesh(new THREE.CylinderGeometry(r*0.16,r*0.16,w+0.06,10),darkMat);
  hub.rotation.z=Math.PI/2; g.add(hub);
  return g;
}
function buildCar(spec,colorHex){
  var car=new THREE.Group();
  var paint=new THREE.MeshPhysicalMaterial({color:colorHex,roughness:0.38,metalness:0.12,clearcoat:0.7,clearcoatRoughness:0.25});
  var W=spec.w,H=spec.h,L=spec.l,hl=L/2;
  var bodyPts,cabinPts,cabinW=W*0.8;
  if(spec.body==='muscle'){
    bodyPts=[[-hl,0.28],[-hl,0.78],[-hl+0.5,0.86],[0.2,0.88],[hl-0.7,0.8],[hl,0.62],[hl,0.3]];
    cabinPts=[[-hl+0.9,0.84],[-hl+1.5,1.24],[-0.1,1.28],[0.75,0.86]];
  }else if(spec.body==='truck'){
    bodyPts=[[-hl,0.34],[-hl,1.02],[0.1,1.04],[hl-0.65,0.98],[hl,0.78],[hl,0.34]];
    cabinPts=[[-0.15,1.0],[0.05,1.66],[1.45,1.68],[1.95,1.02]];
    cabinW=W*0.9;
  }else if(spec.body==='hatch'){
    bodyPts=[[-hl,0.3],[-hl,0.92],[-hl+0.35,1.0],[0.7,0.92],[hl-0.55,0.72],[hl,0.52],[hl,0.3]];
    cabinPts=[[-hl+0.45,0.95],[-hl+1.0,1.38],[0.35,1.4],[1.15,0.94]];
  }else if(spec.body==='ev'){
    bodyPts=[[-hl,0.3],[-hl,0.72],[-hl+0.6,0.86],[hl-0.9,0.78],[hl,0.55],[hl,0.3]];
    cabinPts=[[-hl+0.85,0.8],[-hl+1.7,1.26],[0.55,1.3],[1.55,0.82]];
  }else if(spec.body==='hyper'||spec.body==='valkyrie'){
    bodyPts=spec.body==='valkyrie'
      ?[[-hl,0.24],[-hl,0.58],[-hl+0.8,0.74],[hl-1.15,0.60],[hl,0.38],[hl,0.24]]
      :[[-hl,0.26],[-hl,0.62],[-hl+0.7,0.76],[hl-1.0,0.62],[hl,0.42],[hl,0.26]];
    cabinPts=[[-hl+1.0,0.7],[-hl+1.8,1.04],[0.3,1.06],[1.35,0.68]];
    cabinW=W*0.72;
  }else if(spec.body==='gt'){
    bodyPts=[[-hl,0.26],[-hl,0.68],[-hl+0.6,0.80],[hl-0.95,0.70],[hl,0.46],[hl,0.26]];
    cabinPts=[[-hl+0.9,0.76],[-hl+1.6,1.12],[0.38,1.14],[1.32,0.74]];
    cabinW=W*0.76;
  }else if(spec.body==='coupe'){
    bodyPts=[[-hl,0.28],[-hl,0.74],[-hl+0.48,0.85],[hl-0.85,0.74],[hl,0.52],[hl,0.28]];
    cabinPts=[[-hl+0.78,0.82],[-hl+1.45,1.19],[0.32,1.21],[1.22,0.80]];
    cabinW=W*0.78;
  }else if(spec.body==='hellhound'){
    bodyPts=[[-hl,0.28],[-hl,0.80],[-hl+0.52,0.90],[0.25,0.92],[hl-0.75,0.82],[hl,0.62],[hl,0.28]];
    cabinPts=[[-hl+0.88,0.86],[-hl+1.52,1.25],[-0.08,1.28],[0.82,0.86]];
  }else{ /* sport */
    bodyPts=[[-hl,0.28],[-hl,0.72],[-hl+0.55,0.84],[hl-0.95,0.74],[hl,0.52],[hl,0.28]];
    cabinPts=[[-hl+0.95,0.8],[-hl+1.65,1.14],[0.4,1.16],[1.4,0.78]];
  }
  var body=profileMesh(bodyPts,W,paint,0.07); car.add(body);
  var cabin=profileMesh(cabinPts,cabinW,glassMat,0.06); car.add(cabin);
  /* roof panel in paint */
  var roofY=spec.body==='truck'?1.68:(spec.body==='hatch'?1.4:(spec.body==='muscle'||spec.body==='hellhound'?1.27:H-0.01));
  var roofZ=spec.body==='truck'?-0.75:(spec.body==='muscle'||spec.body==='hatch'||spec.body==='hellhound'?0.55:0.1);
  var roof=roundedBox(cabinW*0.92,0.06,L*0.32,0.03,paint);
  roof.position.set(0,roofY,roofZ);
  car.add(roof);
  /* front is -Z in world; profile +x mapped to -z after rotateY(PI/2)? verify: shape x -> world -z... */
  var frontZ=-hl, rearZ=hl;
  /* grille / intake */
  if(spec.body!=='ev'){
    var grille=roundedBox(W*0.62,0.26,0.08,0.03,darkMat);
    grille.position.set(0,0.48,frontZ+0.02); car.add(grille);
  }else{
    var lightbar=roundedBox(W*0.8,0.09,0.06,0.03,headMat);
    lightbar.position.set(0,0.68,frontZ+0.03); car.add(lightbar);
  }
  /* headlights */
  [-1,1].forEach(function(sd){
    var hlMesh=roundedBox(0.42,0.13,0.07,0.03,headMat);
    hlMesh.position.set(sd*(W/2-0.34),spec.body==='truck'?0.82:0.64,frontZ+0.04);
    hlMesh.rotation.y=-sd*0.18; car.add(hlMesh);
    var tl=roundedBox(0.46,0.12,0.07,0.03,tailMat);
    tl.position.set(sd*(W/2-0.36),spec.body==='truck'?0.88:0.7,rearZ-0.04);
    car.add(tl);
    /* mirrors */
    var mir=roundedBox(0.22,0.12,0.1,0.03,paint);
    mir.position.set(sd*(W/2+0.08),H*0.82,spec.body==='truck'?-1.8:-0.55);
    car.add(mir);
    /* exhausts */
    if(spec.body!=='ev'){
      var ex=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.055,0.16,10),rimMat);
      ex.rotation.x=Math.PI/2; ex.position.set(sd*(W/2-0.32),0.3,rearZ+0.02); car.add(ex);
    }
  });
  /* rear light bar for ev/hyper/valkyrie/gt */
  if(spec.body==='ev'||spec.body==='hyper'||spec.body==='valkyrie'||spec.body==='gt'){
    var rbar=roundedBox(W*0.82,0.09,0.06,0.03,tailMat);
    rbar.position.set(0,0.72,rearZ-0.03); car.add(rbar);
  }
  /* supercharger blower / hood scoop for hellhound */
  if(spec.body==='hellhound'){
    var blower=roundedBox(0.46,0.16,0.78,0.04,darkMat);
    blower.position.set(0,0.92,frontZ+1.15); car.add(blower);
  }
  /* front aero splitter for gt/valkyrie */
  if(spec.body==='gt'||spec.body==='valkyrie'){
    var splitter=roundedBox(W*1.04,0.05,0.34,0.02,darkMat);
    splitter.position.set(0,0.24,frontZ-0.06); car.add(splitter);
  }
  /* spoiler */
  if(spec.wing>0){
    var wingY=0.92+spec.wing*0.35;
    var wing=roundedBox(W*0.92,0.06,0.42,0.02,darkMat);
    wing.position.set(0,wingY,rearZ-0.28); wing.rotation.x=0.1; car.add(wing);
    [-1,1].forEach(function(sd){
      var strut=roundedBox(0.07,wingY-0.68,0.2,0.02,darkMat);
      strut.position.set(sd*W*0.3,(wingY+0.68)/2,rearZ-0.28); car.add(strut);
    });
  }
  /* rally roof scoop + mudflaps */
  if(spec.body==='hatch'){
    var scoop=roundedBox(0.5,0.14,0.6,0.04,darkMat);
    scoop.position.set(0,1.48,-0.1); car.add(scoop);
  }
  /* truck bed walls */
  if(spec.body==='truck'){
    [-1,1].forEach(function(sd){
      var wall=roundedBox(0.08,0.34,L*0.42,0.02,paint);
      wall.position.set(sd*(W/2-0.06),1.14,hl-L*0.22); car.add(wall);
    });
    var bedFloor=roundedBox(W*0.86,0.06,L*0.42,0.02,darkMat);
    bedFloor.position.set(0,1.0,hl-L*0.22); car.add(bedFloor);
  }
  /* side skirts + splitter */
  var skirt=roundedBox(W*0.98,0.14,L*0.62,0.03,darkMat);
  skirt.position.set(0,0.2,0); car.add(skirt);
  /* nitro exhaust flames (shown while boosting) */
  var flameMat=new THREE.MeshBasicMaterial({color:0x19c8e8,transparent:true,opacity:0.85,blending:THREE.AdditiveBlending,depthWrite:false});
  var flameCones=[];
  [-1,1].forEach(function(sd){
    var cone=new THREE.Mesh(new THREE.ConeGeometry(0.17,1.5,12,1,true),flameMat);
    cone.rotation.x=Math.PI/2;
    cone.position.set(sd*(W/2-0.32),0.3,rearZ+0.75);
    cone.visible=false; car.add(cone); flameCones.push(cone);
    var core=new THREE.Mesh(new THREE.ConeGeometry(0.08,1.0,10,1,true),
      new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.9,blending:THREE.AdditiveBlending,depthWrite:false}));
    core.rotation.x=Math.PI/2;
    core.position.set(sd*(W/2-0.32),0.3,rearZ+0.5);
    core.visible=false; car.add(core); flameCones.push(core);
  });
  car.userData.flameCones=flameCones;
  car.userData.flameMat=flameMat;
  /* wheels */
  var wr=spec.body==='truck'?0.44:0.36, ww=spec.body==='hyper'?0.34:0.28;
  var wheelZ=hl-0.95;
  var wheels=[];
  [[-1,-wheelZ],[1,-wheelZ],[-1,wheelZ],[1,wheelZ]].forEach(function(p){
    var wh=makeWheel(wr,ww);
    wh.position.set(p[0]*(W/2-0.08),wr,p[1]);
    car.add(wh); wheels.push(wh);
  });
  car.userData.wheels=wheels;
  car.userData.paint=paint;
  car.userData.spec=spec;
  return car;
}

function makeNameplate(name,trait,colorHex){
  var c=document.createElement('canvas'); c.width=320; c.height=96;
  var g=c.getContext('2d');
  g.fillStyle='rgba(10,11,13,0.72)';
  g.beginPath(); if(g.roundRect) g.roundRect(28,8,264,72,14); else g.rect(28,8,264,72); g.fill();
  g.fillStyle='#'+colorHex.toString(16).padStart(6,'0');
  g.fillRect(28,8,10,72);
  g.fillStyle='#ffffff'; g.font='900 34px Archivo, sans-serif'; g.textAlign='center';
  g.fillText(name.toUpperCase(),168,46);
  g.fillStyle='#ffd400'; g.font='700 21px Archivo, sans-serif';
  g.fillText(trait,168,72);
  var tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace;
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
  sp.scale.set(2.35,0.7,1); sp.position.y=2.1;
  return sp;
}
function makePickup(){
  var g=new THREE.Group();
  var ring=new THREE.Mesh(new THREE.TorusGeometry(1.05,0.09,10,28),
    new THREE.MeshBasicMaterial({color:0x19c8e8}));
  ring.position.y=1.15; g.add(ring);
  var can=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.3,0.95,14),
    new THREE.MeshStandardMaterial({color:0x19c8e8,emissive:0x0a7d99,emissiveIntensity:1.6,roughness:0.3,metalness:0.4}));
  can.position.y=1.15; can.rotation.z=0.5; g.add(can);
  var cap=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.16,0.22,10),
    new THREE.MeshStandardMaterial({color:0xf4f1ea,roughness:0.4,metalness:0.6}));
  cap.position.set(-0.24,1.62,0); cap.rotation.z=0.5; g.add(cap);
  g.userData.ring=ring; g.userData.can=can;
  return g;
}

/* ---------------- Environments ---------------- */
var ENVS={
 sunset:{sky:['#2e3a5c','#c65a3a','#f2a65a'],fog:0xd98a5f,fogNear:70,fogFar:430,sun:0xffb37a,sunI:2.4,sunPos:[-40,30,-60],hemiSky:0xffd9b0,hemiGround:0x3a3230,hemiI:1.05,ground:0x5a6a48,exposure:1.12,lamp:0x000000,cloud:0xffd9c2,cloudO:0.3,sunDisc:0xffd9a0,sunDiscY:86,head:0},
 day:{sky:['#3a7bd5','#7fb2e0','#cfe6f5'],fog:0xbcd6ea,fogNear:90,fogFar:520,sun:0xfff2dd,sunI:2.7,sunPos:[36,70,-40],hemiSky:0xcfe6ff,hemiGround:0x55604a,hemiI:0.95,ground:0x5a7247,exposure:1.05,lamp:0x000000,cloud:0xffffff,cloudO:0.65,sunDisc:0xfff6dd,sunDiscY:190,head:0},
 night:{sky:['#05070f','#0d1626','#1c2a44'],fog:0x0d1626,fogNear:45,fogFar:330,sun:0x8fb4e8,sunI:0.55,sunPos:[30,55,-50],hemiSky:0x33455e,hemiGround:0x14161c,hemiI:0.55,ground:0x232b22,exposure:1.0,lamp:0xffc37a,cloud:0x2a3850,cloudO:0.35,sunDisc:0xe8eef7,sunDiscY:150,head:1}
};
var envName='sunset';
function applyEnv(name){
  envName=name; var e=ENVS[name];
  skyMat.map=skyTexture(e.sky[0],e.sky[1],e.sky[2]); skyMat.needsUpdate=true;
  scene.fog.color.setHex(e.fog); scene.fog.near=e.fogNear; scene.fog.far=e.fogFar;
  sun.color.setHex(e.sun); sun.intensity=e.sunI; sun.position.set(e.sunPos[0],e.sunPos[1],e.sunPos[2]);
  hemi.color.setHex(e.hemiSky); hemi.groundColor.setHex(e.hemiGround); hemi.intensity=e.hemiI;
  var tr=currentTrack();
  groundMat.color.setHex(tr.ground!==null?tr.ground:e.ground);
  mountMat.color.setHex(tr.mount);
  if(road&&road.material) road.material.color.setHex(tr.roadTint);
  if(typeof metroBuildings!=='undefined'){
    var isMetro=trackId==='metro', isCanyon=trackId==='canyon';
    metroBuildings.visible=isMetro; metroOverpasses.visible=isMetro;
    canyonRocks.visible=isCanyon;
  }
  renderer.toneMappingExposure=e.exposure;
  lampHeadMat.emissive.setHex(e.lamp); lampHeadMat.emissiveIntensity=name==='night'?2.2:0;
  cloudMat.color.setHex(e.cloud); cloudMat.opacity=e.cloudO;
  sunDisc.material.color.setHex(e.sunDisc); sunDisc.position.y=e.sunDiscY;
  headLight.intensity=e.head?260:0;
  headMat.emissiveIntensity=name==='night'?3.2:1.6;
  document.querySelectorAll('#envpick button').forEach(function(b){ b.classList.toggle('on',b.dataset.env===name); });
}

/* ---------------- Player & actors ---------------- */
var selCar=0, selColor=0;
var playerCar=null;
var headLight=new THREE.SpotLight(0xffe9b0,0,90,0.46,0.5,1.2);
scene.add(headLight); scene.add(headLight.target);
var headLightPool=[]; var POOL_SIZE=5; var _v3=new THREE.Vector3(); var _cands=[];
function initHeadLightPool(){
  for(var k=0;k<POOL_SIZE;k++){
    var lt=new THREE.SpotLight(0xffe9b0,0,90,0.46,0.5,1.2);
    lt.castShadow=false;
    var tg=new THREE.Object3D(); lt.target=tg; scene.add(tg);
    scene.add(lt); headLightPool.push({light:lt,target:tg});
  }
}
function updateVehicleHeadlights(){
  var base=envName==='night'?260:0;
  _cands.length=0;
  bots.forEach(function(b){ if(b.mesh&&b.mesh.visible) _cands.push(b); });
  traffic.forEach(function(t){ if(t.mesh&&t.mesh.visible) _cands.push(t); });
  if(mode==='online'&&remote.connected&&remote.mesh&&remote.mesh.visible){
    _cands.push({mesh:remote.mesh,dist:remote.dist});
  }
  _cands.sort(function(a,b){ return a.dist-b.dist; });
  var poolMax=typeof gfxRuntime!=='undefined'?gfxRuntime.headlightPool:POOL_SIZE;
  for(var k=0;k<POOL_SIZE;k++){
    var vh=headLightPool[k]; var c=k<poolMax?_cands[k]:null;
    if(c){
      var m=c.mesh; var yaw=m.rotation.y||0;
      _v3.set(-Math.sin(yaw),0,-Math.cos(yaw));
      var h=m.position.y+(m.userData.spec&&m.userData.spec.body==='truck'?0.85:0.66);
      vh.light.position.set(m.position.x,h,m.position.z);
      vh.light.position.addScaledVector(_v3,1.2);
      vh.target.position.copy(vh.light.position).addScaledVector(_v3,40);
      vh.light.intensity=base;
    }else{
      vh.light.intensity=0;
    }
  }
}

function disposeObject(obj){
  if(!obj||typeof obj.traverse!=='function') return;
  var sharedMats=typeof glassMat!=='undefined'?[glassMat,tyreMat,rimMat,darkMat,headMat,tailMat]:[];
  obj.traverse(function(n){
    if(n.geometry) n.geometry.dispose();
    if(n.material){
      var mats=Array.isArray(n.material)?n.material:[n.material];
      mats.forEach(function(mt){
        if(mt&&!sharedMats.includes(mt)){
          if(mt.map) mt.map.dispose();
          mt.dispose();
        }
      });
    }
  });
}
function setPlayerCar(){
  if(playerCar){ scene.remove(playerCar); disposeObject(playerCar); }
  playerCar=buildCar(CARS[selCar],CARS[selCar].colors[selColor]);
  scene.add(playerCar);
  updateGarageUI();
}
function updateGarageUI(){
  var c=CARS[selCar];
  $('carName').textContent=c.name;
  $('carKind').textContent=c.kind+' · Top speed '+Math.round(c.top*3.6)+' km/h';
  function stat(label,v,max){
    return '<span class="stat">'+label+'<span class="bar"><i style="width:'+Math.round(clamp(v/max,0,1)*100)+'%"></i></span></span>';
  }
  $('carStats').innerHTML=stat('Speed',c.top,95)+stat('Accel',c.accel,36)+stat('Grip',c.grip,1.25);
  var sw=$('swatches'); sw.innerHTML='';
  c.colors.forEach(function(hex,idx){
    var b=document.createElement('button');
    b.className='swatch'+(idx===selColor?' on':'');
    b.style.background='#'+hex.toString(16).padStart(6,'0');
    b.setAttribute('aria-label','Paint colour '+(idx+1));
    b.addEventListener('click',function(){ selColor=idx; setPlayerCar(); blip(660,0.05); });
    sw.appendChild(b);
  });
  var roster=$('carRoster');
  if(roster){
    roster.innerHTML='';
    CARS.forEach(function(car,idx){
      var rb=document.createElement('button');
      rb.type='button';
      rb.className=idx===selCar?'on':'';
      rb.textContent=car.name;
      rb.addEventListener('click',function(){ selCar=idx; selColor=0; setPlayerCar(); blip(620,0.06); });
      roster.appendChild(rb);
    });
  }
}

/* bots + traffic pools */
var bots=[]; /* trained rivals: personality, nitro, drafting, defence */
var traffic=[]; /* NPC traffic with lane changes and awareness */
var pickups=[]; /* nitro canisters */
var ramps=[]; /* jump tracks: chevron ramps you launch off */
var RAMP_CYCLE=2760;
var RAMP_KINDS={narrow:{w:3.7,len:12,h:1.8},standard:{w:7.4,len:16,h:2.0},wide:{w:15.2,len:18,h:2.3}};
var RAMP_PATTERN=[
 {entry:380,x:-3.6,kind:'standard'},
 {entry:840,x:1.8,kind:'narrow'},
 {entry:1300,x:0,kind:'wide'},
 {entry:1760,x:3.6,kind:'standard'},
 {entry:2220,x:-1.8,kind:'narrow'},
 {entry:2680,x:0,kind:'wide'}
];
function clearActors(){
  bots.forEach(function(b){ scene.remove(b.mesh); disposeObject(b.mesh); }); bots=[];
  traffic.forEach(function(t){ scene.remove(t.mesh); disposeObject(t.mesh); }); traffic=[];
  pickups.forEach(function(p){ scene.remove(p.mesh); disposeObject(p.mesh); }); pickups=[];
  ramps.forEach(function(r){ scene.remove(r.mesh); disposeObject(r.mesh); }); ramps=[];
  if(remote.mesh){ scene.remove(remote.mesh); disposeObject(remote.mesh); remote.mesh=null; }
}
/* Only spawn-time randomness is shared online. The AI still reacts
   to each client's live physics after GO. */
function spawnRange(random,a,b){ return a+random()*(b-a); }
function spawnPick(random,list){ return list[Math.floor(random()*list.length)]; }
function spawnBots(count,slots,random){
  random=random||Math.random;
  var diff=DIFFS[difficulty];
  /* Legend grid is stacked with fast machinery; Rookie grid is gentler. */
  var specPool=difficulty==='legend'?[6,1,8,0,3,9,7]:difficulty==='pro'?[8,0,7,3,6,9,2]:[7,4,2,0,3,5,9];
  /* Shuffle pool deterministically so bots showcase distinct models without duplicates */
  for(var s=specPool.length-1;s>0;s--){
    var j=Math.floor(random()*(s+1));
    var tmp=specPool[s]; specPool[s]=specPool[j]; specPool[j]=tmp;
  }
  var grid=[13,13,5,5,-5,-5,-13]; /* player starts mid-grid, rivals all around */
  for(var k=0;k<count;k++){
    var spec=CARS[specPool[k%specPool.length]];
    var botColor=spec.colors[(k+Math.floor(random()*spec.colors.length))%spec.colors.length];
    var mesh=buildCar(spec,botColor);
    var pers=PERSONALITIES[k%PERSONALITIES.length];
    mesh.add(makeNameplate(BOT_NAMES[k%BOT_NAMES.length],pers.trait,BOT_COLORS[k%BOT_COLORS.length]));
    scene.add(mesh);
    var slot=slots?slots[k]:{dist:grid[k%grid.length],x:k%2?3.6:-3.6};
    bots.push({
      id:k,
      mesh:mesh,name:BOT_NAMES[k%BOT_NAMES.length],trait:pers.trait,pers:pers,
      dist:slot.dist, x:slot.x, vx:0, y:0, vy:0, airborne:false, airTime:0, airStart:0, pitch:0, onRamp:null,
      speed:0, skill:spawnRange(random,0.97,1.03), targetX:slot.x,
      nitro:spawnRange(random,0.45,0.85), boosting:false, boostCd:spawnRange(random,1,4),
      react:spawnRange(random,diff.react[0],diff.react[1]), think:spawnRange(random,0,diff.think),
      mistakeT:0, draft:false, finished:false, finishTime:0, spec:spec
    });
  }
}
function spawnTraffic(random){
  random=random||Math.random;
  var count=14;
  for(var k=0;k<count;k++){
    var spec=spawnPick(random,[CARS[2],CARS[3],CARS[4],CARS[5],CARS[0]]);
    var mesh=buildCar(spec,spawnPick(random,TRAFFIC_COLORS));
    scene.add(mesh);
    var lane=spawnPick(random,LANES);
    var t={mesh:mesh,dist:120+k*85+spawnRange(random,0,40),x:lane,targetX:lane,y:0,vy:0,airborne:false,airTime:0,airStart:0,pitch:0,onRamp:null,
      speed:spawnRange(random,16,25),cruise:spawnRange(random,17,26),passed:false,spec:spec,
      changeT:spawnRange(random,3,11),aware:random()<0.55};
    traffic.push(t);
  }
}
function spawnPickups(random){
  random=random||Math.random;
  for(var k=0;k<8;k++){
    var mesh=makePickup(); scene.add(mesh);
    pickups.push({mesh:mesh,dist:170+k*230+spawnRange(random,0,70),x:spawnPick(random,LANES),taken:false,spin:spawnRange(random,0,6)});
  }
}
initHeadLightPool();

/* ---------------- Jump tracks (ramps) ---------------- */
var rampTexCache=null;
function rampTextures(){
  if(rampTexCache) return rampTexCache;
  function tex(c){ var t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; return t; }
  /* chevrons pointing up the slope, toward the lip */
  var c=document.createElement('canvas'); c.width=256; c.height=256;
  var g=c.getContext('2d');
  g.fillStyle='#ffd400'; g.fillRect(0,0,256,256);
  g.strokeStyle='#0c0d0f'; g.lineWidth=36; g.lineCap='square';
  [196,116,36].forEach(function(y){
    g.beginPath(); g.moveTo(26,y+54); g.lineTo(128,y); g.lineTo(230,y+54); g.stroke();
  });
  var chev=tex(c);
  /* hazard stripes for the back face */
  c=document.createElement('canvas'); c.width=256; c.height=128;
  g=c.getContext('2d');
  g.fillStyle='#ffd400'; g.fillRect(0,0,256,128);
  g.fillStyle='#0c0d0f';
  for(var k=-2;k<8;k++){ g.beginPath(); g.moveTo(k*48,128); g.lineTo(k*48+64,0); g.lineTo(k*48+88,0); g.lineTo(k*48+24,128); g.fill(); }
  var hazard=tex(c);
  /* landing zone outline painted on the road */
  c=document.createElement('canvas'); c.width=256; c.height=256;
  g=c.getContext('2d');
  g.clearRect(0,0,256,256);
  g.strokeStyle='rgba(255,212,0,0.95)'; g.lineWidth=12; g.strokeRect(10,10,236,236);
  g.strokeStyle='rgba(255,255,255,0.75)'; g.lineWidth=7;
  [86,150].forEach(function(y){
    g.beginPath(); g.moveTo(56,y+40); g.lineTo(128,y); g.lineTo(200,y+40); g.stroke();
  });
  var landing=tex(c);
  /* warning board */
  c=document.createElement('canvas'); c.width=256; c.height=192;
  g=c.getContext('2d');
  g.fillStyle='#0c0d0f'; g.fillRect(0,0,256,192);
  g.strokeStyle='#ffd400'; g.lineWidth=10; g.strokeRect(8,8,240,176);
  g.fillStyle='#ffd400';
  g.beginPath(); g.moveTo(128,26); g.lineTo(178,92); g.lineTo(146,92); g.lineTo(146,122); g.lineTo(110,122); g.lineTo(110,92); g.lineTo(78,92); g.closePath(); g.fill();
  g.font='900 44px Archivo, sans-serif'; g.textAlign='center';
  g.fillText('JUMP',128,172);
  var sign=tex(c);
  rampTexCache={chev:chev,hazard:hazard,landing:landing,sign:sign};
  return rampTexCache;
}
function buildRampMesh(kind){
  var d=RAMP_KINDS[kind], tx=rampTextures();
  var grp=new THREE.Group();
  var angle=Math.atan2(d.h,d.len);
  var slopeLen=Math.sqrt(d.len*d.len+d.h*d.h);
  var slope=new THREE.Mesh(new THREE.PlaneGeometry(d.w,slopeLen),
    new THREE.MeshStandardMaterial({map:tx.chev,roughness:0.85,metalness:0}));
  slope.rotation.x=-Math.PI/2+angle;
  slope.position.y=d.h/2;
  slope.castShadow=true; slope.receiveShadow=true;
  grp.add(slope);
  /* solid sides + back face so it reads as a built track, not a floating plane */
  var sideMat=new THREE.MeshStandardMaterial({color:0x1a1b1e,roughness:0.8,side:THREE.DoubleSide});
  [-1,1].forEach(function(sd){
    var geo=new THREE.BufferGeometry();
    var x=sd*d.w/2;
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array([
      x,0,d.len/2,  x,0,-d.len/2,  x,d.h,-d.len/2
    ]),3));
    geo.computeVertexNormals();
    var side=new THREE.Mesh(geo,sideMat);
    side.castShadow=true; grp.add(side);
    var leg=new THREE.Mesh(new THREE.BoxGeometry(0.28,d.h,0.28),sideMat);
    leg.position.set(sd*(d.w/2-0.45),d.h/2,-d.len/2+0.35); grp.add(leg);
    /* warning board on the approach */
    var post=new THREE.Mesh(new THREE.BoxGeometry(0.12,1.0,0.12),sideMat);
    post.position.set(sd*(d.w/2+0.9),0.5,d.len/2+4.2); grp.add(post);
    var board=new THREE.Mesh(new THREE.PlaneGeometry(1.8,1.35),
      new THREE.MeshStandardMaterial({map:tx.sign,roughness:0.6,side:THREE.DoubleSide}));
    board.position.set(sd*(d.w/2+0.9),1.68,d.len/2+4.2);
    board.castShadow=true; grp.add(board);
  });
  var back=new THREE.Mesh(new THREE.PlaneGeometry(d.w,d.h),
    new THREE.MeshStandardMaterial({map:tx.hazard,roughness:0.85}));
  back.rotation.y=Math.PI;
  back.position.set(0,d.h/2,-d.len/2);
  grp.add(back);
  /* edge lights up both sides of the slope */
  var lightMat=new THREE.MeshStandardMaterial({color:0xffd400,emissive:0xffb400,emissiveIntensity:1.8,roughness:0.4});
  [-1,1].forEach(function(sd){
    for(var k=0;k<5;k++){
      var t=k/4;
      var lamp=new THREE.Mesh(new THREE.BoxGeometry(0.2,0.13,0.55),lightMat);
      lamp.position.set(sd*(d.w/2-0.14),d.h*t+0.09,d.len/2-d.len*t);
      lamp.rotation.x=angle;
      grp.add(lamp);
    }
  });
  /* landing zone + jump ring in the flight path */
  var zone=new THREE.Mesh(new THREE.PlaneGeometry(d.w,44),
    new THREE.MeshBasicMaterial({map:tx.landing,transparent:true,depthWrite:false}));
  zone.rotation.x=-Math.PI/2;
  zone.position.set(0,0.03,-(d.len/2+38));
  grp.add(zone);
  var ring=new THREE.Mesh(new THREE.TorusGeometry(1.9,0.1,10,36),
    new THREE.MeshBasicMaterial({color:0xffd400}));
  ring.position.set(0,4.4,-(d.len/2+30));
  grp.add(ring);
  grp.userData.ring=ring;
  return grp;
}
function spawnRamps(){
  RAMP_PATTERN.forEach(function(spec){
    var mesh=buildRampMesh(spec.kind);
    scene.add(mesh);
    var d=RAMP_KINDS[spec.kind];
    ramps.push({entry:spec.entry,x:spec.x,kind:spec.kind,w:d.w,len:d.len,h:d.h,mesh:mesh,ringTaken:false});
  });
}
function rampAt(dist,x,halfX,halfZ){
  var hx=halfX||0, hz=halfZ||0;
  for(var k=0;k<ramps.length;k++){
    var r=ramps[k];
    if(dist+hz>=r.entry&&dist-hz<=r.entry+r.len&&Math.abs(x-r.x)<=r.w/2+hx) return r;
  }
  return null;
}
/* Vertical physics shared by player, bots and traffic: climb the slope,
   launch off the lip, fly, land. Longer air pays out for the player. */
function handleVertical(a,prevDist,dt,isPlayer){
  if(a.airborne){
    a.vy-=18*dt;
    a.y+=a.vy*dt;
    a.airTime+=dt;
    a.pitch=lerp(a.pitch||0,clamp(a.vy*0.028,-0.3,0.34),1-Math.pow(0.001,dt));
    if(a.y<=0){
      var fall=a.vy, airT=a.airTime, airD=a.dist-a.airStart;
      a.y=0; a.vy=0; a.airborne=false; a.airTime=0; a.pitch=0;
      if(isPlayer){
        if(airT>0.45){
          var pts=Math.round(airT*200+airD*2);
          P.score+=pts;
          P.nitro=Math.min(1,P.nitro+Math.min(0.32,airT*0.13));
          toast('AIR TIME '+airT.toFixed(1)+'s · +'+pts+' · +NITRO',1.5);
          blip(880,0.16,'triangle',0.12);
        }
        if(fall<-14.5){ P.shake=Math.max(P.shake,0.32); P.speed*=0.95; thud(); }
        else if(airT>0.3) blip(520,0.08,'triangle',0.06);
      }else if(a.pers){
        a.nitro=Math.min(1,(a.nitro||0)+0.18); /* bots earn nitro for air too */
      }else{
        a.speed*=0.98;
      }
    }
    return;
  }
  var spec=isPlayer?CARS[selCar]:(a.spec||CARS[0]);
  var yaw=isPlayer?(P.heading+P.slip):(a.angYaw||0);
  var halfX=typeof vehicleHalfExtentX==='function'?vehicleHalfExtentX(spec.w,spec.l,yaw):spec.w*0.5;
  var halfZ=spec.l*0.35;
  var r=rampAt(a.dist,a.x,halfX,halfZ);
  if(r){
    var t=clamp((a.dist-r.entry)/r.len,0,1), slopeY=r.h*t;
    var wheelOnSlope=Math.abs(a.x-r.x)<=r.w/2+halfX*0.25;
    if(!wheelOnSlope&&slopeY>(a.y||0)+0.32){
      /* Deflect off the ramp's vertical side wall instead of clipping through */
      var side=a.x>=r.x?1:-1;
      a.x=r.x+side*(r.w/2+halfX+0.04);
      if(isPlayer){ P.heading=lerp(P.heading,0,0.5); P.speed=Math.max(0,P.speed-4*dt); }
      a.y=0; a.onRamp=null;
      return;
    }
    var maxRise=a.speed*(r.h/r.len)*dt*2.6+dt*1.5;
    a.y=Math.min(slopeY,(a.y||0)+maxRise);
    a.pitch=lerp(a.pitch||0,Math.atan2(r.h,r.len),1-Math.pow(0.0001,dt));
    a.onRamp=r;
  }else if(a.onRamp){
    var lr=a.onRamp; a.onRamp=null;
    var lip=lr.entry+lr.len;
    if(prevDist<=lip+0.01&&a.dist>lip&&Math.abs(a.x-lr.x)<=lr.w/2+halfX*0.25&&a.y>lr.h*0.5){
      a.airborne=true; a.airTime=0; a.airStart=a.dist;
      a.y=Math.max(a.y,lr.h*0.92);
      a.vy=(a.speed*(lr.h/lr.len)*1.28+1.1)*(typeof currentTrack==='function'?currentTrack().rampBoost:1);
      if(isPlayer){ whoosh(true); P.score+=50; P.shake=Math.max(P.shake,0.05); }
    }else if(a.y>0.05){
      a.airborne=true; a.vy=0; a.airTime=0; a.airStart=a.dist; /* rolled off the side */
    }else{
      a.y=0;
    }
  }else{
    a.y=0;
    a.pitch=lerp(a.pitch||0,0,1-Math.pow(0.0001,dt));
  }
}
function updateRamps(dt){
  var nearest=null,nearestDz=1e9;
  ramps.forEach(function(r){
    if(GAME_MODES[mode]&&GAME_MODES[mode].endless&&r.entry+r.len<P.dist-100){ r.entry+=RAMP_CYCLE; r.ringTaken=false; }
    var rel=(r.entry+r.len/2)-P.dist;
    var rpt=trackPoint(r.entry+r.len/2,r.x);
    r.mesh.position.set(rpt.x,0,rpt.z);
    r.mesh.rotation.y=-rpt.phi;
    r.mesh.visible=rel>-90&&rel<500;
    var ring=r.mesh.userData.ring;
    if(ring){
      ring.visible=!r.ringTaken;
      var sc=1+Math.sin(performance.now()*0.005)*0.05;
      ring.scale.set(sc,sc,sc);
      ring.rotation.y=Math.sin(performance.now()*0.003)*0.22;
    }
    var dz=r.entry-P.dist;
    if(dz>-10&&dz<nearestDz){ nearest=r; nearestDz=dz; }
    if(state==='racing'&&!r.ringTaken){
      var ringDist=r.entry+r.len+30;
      if(Math.abs(ringDist-P.dist)<3.4&&P.airborne&&Math.abs(P.x-r.x)<2.4&&Math.abs((P.y+0.9)-4.4)<2.7){
        r.ringTaken=true;
        P.score+=400; P.nitro=Math.min(1,P.nitro+0.3);
        toast('JUMP RING +400 · +NITRO',1.4);
        blip(1560,0.18,'triangle',0.13); whoosh(true);
      }
    }
  });
  var tag=$('jumpTag');
  if((state==='racing'||state==='countdown')&&nearest&&nearestDz<190){
    var label='JUMP RAMP · '+Math.max(0,Math.round(nearestDz))+' m';
    if(nearest.kind!=='wide'&&P.x<nearest.x-nearest.w/2) label='JUMP RAMP \u25B6 · '+Math.max(0,Math.round(nearestDz))+' m';
    else if(nearest.kind!=='wide'&&P.x>nearest.x+nearest.w/2) label='\u25C0 JUMP RAMP · '+Math.max(0,Math.round(nearestDz))+' m';
    else label='\u25B2 '+label;
    tag.textContent=label;
    tag.style.display='block';
  }else{
    tag.style.display='none';
  }
}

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
var audioCd={thud:0,scrape:0,gear:0};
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

  /* Track environmental ambience */
  var ambFreq=trackId==='alpine'?620:trackId==='canyon'?420:trackId==='metro'?280:340;
  if(ambFilter) ambFilter.frequency.setTargetAtTime(ambFreq,t,0.1);
  if(ambGain) ambGain.gain.setTargetAtTime(0.022,t,0.1);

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
/* ---------------- Game state ---------------- */
var RACE_DIST=3000;
var RECORDS_STORAGE_KEY='apexlane.records.v1';
var state='menu'; /* menu | countdown | racing | paused | finished */
var mode='single'; /* single | bots | timetrial | elimination | drift | online */
var P={dist:0,x:0,y:0,vy:0,airborne:false,airTime:0,airStart:0,pitch:0,roll:0,rollVel:0,suspY:0,suspVy:0,onRamp:null,speed:0,steer:0,steerAngle:0,heading:0,slip:0,angVel:0,kbX:0,impactTimer:0,nitro:0.7,score:0,combo:1,comboTimer:0,shake:0,finished:false,finishTime:0,
  boosting:false,nitroActive:false,wasBoosting:false,boostTime:0,heat:0,overheated:false,perfectT:0,draft:false,drifting:false,driftTurn:false,curv:0,lastPos:0,contactCd:0,railCd:0,
  driftScore:0,driftBank:0,driftCombo:1,driftHoldT:0,driftAngleDeg:0,eliminated:false,newRecord:false};
var eventCd=0,elimTimer=30,elimLastMsg='';
var raceTime=0,countdownT=0,camMode=0,menuAngle=0.6,toastTimer=0;
function activeRaceDist(){
  var gm=GAME_MODES[mode];
  return gm&&gm.distSelectable?trialDist:RACE_DIST;
}
function recordKey(m){
  return (m==='timetrial'?'tt':'dc')+':'+trackId+':'+roadType+':'+CARS[selCar].id+':'+activeRaceDist()+':'+nitroMode;
}
function loadRecords(){
  try{
    var r=JSON.parse(localStorage.getItem(RECORDS_STORAGE_KEY));
    return (r&&typeof r==='object'&&!Array.isArray(r))?r:{};
  }catch(e){ return {}; }
}
function getRecord(m){
  var r=loadRecords(), val=r[recordKey(m)];
  return Number.isFinite(val)?val:null;
}
function saveRecord(m,val){
  try{
    var r=loadRecords();
    r[recordKey(m)]=val;
    localStorage.setItem(RECORDS_STORAGE_KEY,JSON.stringify(r));
  }catch(e){}
}
var keys={gas:false,brake:false,left:false,right:false,nitro:false,drift:false};
var isTouch=!!(window.ApexMobile&&window.ApexMobile.isMobile);

function toast(msg,secs){
  var t=$('toast'); t.textContent=msg; t.style.opacity='1'; t.classList.add('active'); toastTimer=secs||1.6;
}
function fmtTime(s){
  var m=Math.floor(s/60), sec=s-m*60;
  return m+':'+(sec<10?'0':'')+sec.toFixed(1);
}
function ordinal(n){ return n+(n===1?'st':n===2?'nd':n===3?'rd':'th'); }

function resetRace(newMode,shared){
  if(newMode==='online'&&!shared) return;
  if(typeof clearAllInputs==='function') clearAllInputs(true);
  mode=newMode;
  var gm=GAME_MODES[mode]||GAME_MODES.single;
  if(gm.requireSnake&&roadType!=='snake'){
    if(typeof setRoadType==='function') setRoadType('snake');
    else roadType='snake';
  }
  clearActors();
  P.dist=0; P.x=0; P.y=0; P.vy=0; P.airborne=false; P.airTime=0; P.pitch=0; P.roll=0; P.rollVel=0; P.suspY=0; P.suspVy=0; P.onRamp=null; P.speed=0; P.steer=0; P.steerAngle=0; P.heading=0; P.slip=0; P.angVel=0; P.kbX=0; P.impactTimer=0; P.nitro=NITRO_MODES[nitroMode].start;
  P.score=0; P.combo=1; P.comboTimer=0; P.shake=0;
  P.boosting=false; P.nitroActive=false; P.wasBoosting=false; P.boostTime=0; P.heat=0; P.overheated=false;
  P.perfectT=0; P.draft=false; P.drifting=false; P.driftTurn=false; P.curv=0; P.lastPos=0; P.railCd=0; P.contactCd=0; P.airStart=0; P.stage2=false; eventCd=0;
  P.driftScore=0; P.driftBank=0; P.driftCombo=1; P.driftHoldT=0; P.driftAngleDeg=0; P.eliminated=false; P.newRecord=false;
  P.finished=false; P.finishTime=0; raceTime=0; elimTimer=gm.elimInterval||30; elimLastMsg='';
  acc=0; frame._lastN=null;
  var random=shared?raceRandom(shared.offer.seed):Math.random;
  if(shared){
    var slot=localGridSlot();
    P.dist=slot.dist; P.x=slot.x;
    resetRemoteRace(peerGridSlot());
  }
  spawnPickups(random);
  spawnRamps();
  if(gm.traffic) spawnTraffic(random);
  if(gm.bots>0){
    spawnBots(gm.bots,shared?shared.grid.slice(2):null,random);
    $('posPlate').style.display='';
    $('progressWrap').style.display=mode==='elimination'?'none':'';
    buildProgressDots();
    P.lastPos=playerPosition();
  }else{
    $('posPlate').style.display='none';
    $('progressWrap').style.display=gm.distSelectable?'':'none';
    if(gm.distSelectable) buildProgressDots();
  }
  if(mode==='online'&&remote.connected){
    var rspec=CARS[remote.carIdx]||CARS[0];
    remote.mesh=buildCar(rspec,remote.color||0x1450c8);
    scene.add(remote.mesh);
  }
  $('menu').style.display='none';
  $('hud').classList.add('on');
  if(isTouch) $('touch').classList.add('on');
  state='countdown'; countdownT=shared?ONLINE_COUNTDOWN/1000:3.6;
  lastT=performance.now();
  $('countdown').textContent=shared?'Ready…':'3';
  $('countdown').style.color='#fff';
  $('countdown').style.display='block';
  updateHUD();
}
function buildProgressDots(){
  var track=$('progressTrack');
  track.querySelectorAll('.dot').forEach(function(d){ d.remove(); });
  bots.forEach(function(b,idx){
    var d=document.createElement('div'); d.className='dot';
    d.style.background='#'+BOT_COLORS[idx%BOT_COLORS.length].toString(16).padStart(6,'0');
    track.appendChild(d); b.dot=d;
  });
  if(mode==='online'&&remote.connected){
    var rd=document.createElement('div'); rd.className='dot'; rd.style.background='#fff';
    track.appendChild(rd); remote.dot=rd;
  }
}
function quitToMenu(){
  if(typeof clearAllInputs==='function') clearAllInputs();
  state='menu'; clearActors();
  $('hud').classList.remove('on'); $('touch').classList.remove('on');
  $('pauseSheet').classList.remove('open'); $('finishSheet').classList.remove('open');
  if($('modeBadge')) $('modeBadge').hidden=true;
  $('countdown').style.display='none';
  $('menu').style.display='';
  P.dist=0; P.x=0; P.y=0; P.vy=0; P.airborne=false; P.pitch=0; P.roll=0; P.rollVel=0; P.suspY=0; P.suspVy=0; P.onRamp=null; P.speed=0; P.steer=0; P.steerAngle=0; P.heading=0; P.slip=0; P.angVel=0; P.kbX=0; P.impactTimer=0; P.boosting=false; P.nitroActive=false;
  if(engineGain) engineGain.gain.value=0;
}
function standings(){
  var rows=[{name:playerName()+' (You)',dist:P.dist,me:true,finished:P.finished,time:P.finishTime,eliminated:P.eliminated,elimOrder:P.eliminated?0:999,id:-1}];
  bots.forEach(function(b){ rows.push({name:b.name,dist:b.dist,finished:b.finished,time:b.finishTime,eliminated:!!b.eliminated,elimOrder:b.elimOrder||999,id:b.id||0}); });
  if(mode==='online'&&remote.connected) rows.push({name:remote.name,dist:remote.dist,finished:remote.finished,time:remote.finishTime||0,eliminated:false,elimOrder:999,id:99});
  rows.sort(function(a,b){
    if(a.eliminated!==b.eliminated) return a.eliminated?1:-1;
    if(a.eliminated&&b.eliminated) return b.elimOrder-a.elimOrder;
    if(a.finished&&b.finished) return a.time-b.time;
    if(a.finished) return -1; if(b.finished) return 1;
    return b.dist-a.dist;
  });
  return rows;
}
function eliminateLastRacer(){
  if(mode!=='elimination'||state!=='racing') return;
  var active=[{isPlayer:true,dist:P.dist,id:-1,name:playerName()}];
  bots.forEach(function(b){ if(!b.eliminated) active.push({isPlayer:false,bot:b,dist:b.dist,id:b.id||0,name:b.name}); });
  if(active.length<=1){
    P.finished=true; P.finishTime=raceTime; finishRace(); return;
  }
  active.sort(function(a,b){ return (a.dist-b.dist)||(b.id-a.id); });
  var loser=active[0];
  var order=8-active.length+1;
  if(loser.isPlayer){
    P.eliminated=true; P.finished=true; P.finishTime=raceTime;
    toast('ELIMINATED!',1.8); blip(180,0.3,'sawtooth',0.15);
    finishRace();
    return;
  }
  loser.bot.eliminated=true;
  loser.bot.elimOrder=order;
  if(loser.bot.mesh) loser.bot.mesh.visible=false;
  elimLastMsg=loser.name+' eliminated';
  toast('ELIMINATED: '+loser.name.toUpperCase(),1.8);
  blip(240,0.22,'sawtooth',0.11);
  if(active.length-1<=1){
    P.finished=true; P.finishTime=raceTime; finishRace();
  }
}
function playerPosition(){
  var rows=standings();
  for(var k=0;k<rows.length;k++) if(rows[k].me) return k+1;
  return 1;
}
function finishRace(){
  if(typeof clearAllInputs==='function') clearAllInputs();
  P.nitroActive=false; P.boosting=false;
  if(mode==='drift'&&P.driftBank>0){
    P.driftScore+=Math.round(P.driftBank*P.driftCombo);
    P.driftBank=0; P.driftCombo=1;
  }
  state='finished';
  var rows=standings(), pos=playerPosition();
  if(mode==='timetrial'){
    var prevBest=getRecord('timetrial'), tVal=+(P.finishTime||raceTime).toFixed(3);
    if(prevBest===null||tVal<prevBest){ P.newRecord=true; saveRecord('timetrial',tVal); }
    $('finishPlace').textContent=fmtTime(tVal);
    $('finishTitle').textContent=P.newRecord?'New Personal Best!':'Time Trial Complete';
    $('finishInfo').textContent=(currentTrack().name)+' · '+(activeRaceDist()/1000)+' km · '+(prevBest!==null?'Best '+fmtTime(Math.min(prevBest,tVal)):'First record set');
  }else if(mode==='drift'){
    var dScore=Math.round(P.driftScore), dBest=getRecord('drift');
    if(dBest===null||dScore>dBest){ P.newRecord=true; saveRecord('drift',dScore); }
    $('finishPlace').textContent=dScore.toLocaleString();
    $('finishTitle').textContent=P.newRecord?'New Drift Record!':'Drift Challenge Complete';
    $('finishInfo').textContent=(currentTrack().name)+' · '+(activeRaceDist()/1000)+' km · Time '+fmtTime(raceTime)+(dBest!==null?' · Best '+Math.max(dBest,dScore).toLocaleString():'');
  }else if(mode==='elimination'){
    var won=!P.eliminated;
    $('finishPlace').textContent=won?'1st':ordinal(pos);
    $('finishTitle').textContent=won?'Elimination Winner!':'Eliminated';
    $('finishInfo').textContent=(currentTrack().name)+' · Survived '+fmtTime(raceTime)+' · '+DIFFS[difficulty].label+' bots';
  }else{
    $('finishPlace').textContent=mode==='single'?Math.floor(P.score).toLocaleString():ordinal(pos);
    $('finishTitle').textContent=mode==='single'?'Run complete':(pos===1?'You win':ordinal(pos)+' place');
    $('finishInfo').textContent=mode==='single'
      ? (roadType==='snake'?'Winding road · ':'Straight run · ')+'Distance '+(P.dist/1000).toFixed(2)+' km · Time '+fmtTime(raceTime)
      : '3 km '+(roadType==='snake'?'winding-road':'straight')+' sprint vs '+DIFFS[difficulty].label+' bots · Your time '+fmtTime(P.finishTime||raceTime)+' · Score '+Math.floor(P.score).toLocaleString()+(pos>1?' · '+rows[0].name+' took it this time.':'');
  }
  var html='';
  if(mode==='bots'||mode==='online'||mode==='elimination'){
    rows.forEach(function(r,idx){
      html+='<tr'+(r.me?' class="me"':'')+'><td>'+(idx+1)+'</td><td>'+escapeHtml(r.name)+'</td><td>'+(r.eliminated?'OUT':(r.finished?fmtTime(r.time):Math.round(r.dist)+' m'))+'</td></tr>';
    });
  }
  $('resultsTable').innerHTML=html;
  $('pauseSheet').classList.remove('open');
  $('finishSheet').classList.add('open');
  $('touch').classList.remove('on');
  if(engineGain) engineGain.gain.value=0;
  blip(pos===1?880:520,0.35,'triangle',0.16);
  if(pos===1) setTimeout(function(){ blip(1174,0.4,'triangle',0.14); },180);
}
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function playerName(){ return ($('playerName').value||'Racer').trim().slice(0,14)||'Racer'; }

var RAIL_INNER=ROAD_HALF+1.08; /* inner face of guardrail posts (ROAD_HALF + 1.15 - 0.07) */
function vehicleHalfExtentX(w,l,yaw){
  return w*0.5*Math.abs(Math.cos(yaw))+l*0.5*Math.abs(Math.sin(yaw));
}
/* ---------------- Physics / update ---------------- */
function vehicleAhead(dist,x,minDz,maxDz,maxDx){
  var best=null,bestDz=1e9;
  function scan(a){
    var dz=a.dist-dist;
    if(dz>minDz&&dz<maxDz&&Math.abs(a.x-x)<maxDx&&dz<bestDz){ best=a; bestDz=dz; }
  }
  bots.forEach(scan); traffic.forEach(scan);
  if(mode==='online'&&remoteRaceLive(performance.now())) scan(remote);
  return best?{a:best,dz:bestDz}:null;
}
function stepActorDynamics(a,dt){
  a.angYaw=clamp((a.angYaw||0)+(a.angVel||0)*dt,-1.1,1.1);
  a.angVel=lerp(a.angVel||0,0,1-Math.exp(-4.2*dt));
  if(!a.airborne){
    a.angYaw=lerp(a.angYaw,0,1-Math.exp(-3.5*dt));
    a.rollVel=(a.rollVel||0)-(a.roll||0)*28*dt;
    a.rollVel*=Math.exp(-6*dt);
  }
  a.roll=clamp((a.roll||0)+(a.rollVel||0)*dt,-Math.PI*0.9,Math.PI*0.9);
}
function updatePlayer(dt){
  var spec=CARS[selCar];
  var prevSpeed=P.speed;
  var nm=NITRO_MODES[nitroMode];
  var top=spec.top, accel=spec.accel;
  P.curv=trackCurv(P.dist);

  /* slipstream: tuck in behind any vehicle to charge nitro and gain pace */
  var ahead=P.airborne?null:vehicleAhead(P.dist,P.x,5,27,1.9);
  P.draft=!!(ahead&&P.speed>24&&ahead.a.speed>14);
  if(P.draft){ top+=5; accel*=1.22; if(!P.nitroActive) P.nitro=Math.min(1,P.nitro+dt*0.11); P.score+=dt*26; }

  /* nitro: single-tap sustained burn until depleted or overheated */
  if(P.nitroActive&&(P.nitro<=0||P.overheated)) P.nitroActive=false;
  var wantBoost=P.nitroActive&&P.nitro>0&&!P.overheated;
  if(wantBoost&&!P.wasBoosting){
    if(P.nitro>0.92){ P.perfectT=1.3; toast('PERFECT NITRO',1.2); P.score+=250; whoosh(true); }
    else whoosh(false);
    P.boostTime=0;
  }
  P.boosting=wantBoost;
  if(P.boosting){
    P.boostTime+=dt;
    var stage2=P.boostTime>1.1&&nitroMode!=='street';
    P.stage2=stage2;
    top*=nm.power*(stage2?1.07:1);
    accel*=nm.accel*(P.perfectT>0?1.35:1);
    P.nitro=Math.max(0,P.nitro-dt*nm.drain);
    if(P.nitro<=0) P.nitroActive=false;
    P.heat=Math.min(1.2,P.heat+dt*nm.heatRate*(stage2?1.5:1));
    if(P.heat>=1&&nm.heatRate>0){
      P.overheated=true; P.boosting=false; P.nitroActive=false; P.nitro=Math.max(0,P.nitro-0.25);
      toast('NITRO OVERHEATED',1.4); blip(220,0.3,'square',0.1);
    }
    P.shake=Math.max(P.shake,stage2?0.07:0.035);
  }else{
    P.stage2=false; P.boostTime=0;
    P.nitro=Math.min(1,P.nitro+dt*0.016);
    P.heat=Math.max(0,P.heat-dt*0.55);
    if(P.overheated&&P.heat<0.25) P.overheated=false;
  }
  if(P.perfectT>0) P.perfectT-=dt;
  P.wasBoosting=P.boosting;

  if(keys.gas||P.boosting) P.speed+=accel*(1-P.speed/(top*1.15))*dt;
  else P.speed-=6*dt;
  if(keys.brake) P.speed-=42*dt;
  P.drifting=!!(keys.drift&&!P.airborne&&P.speed>16&&Math.abs(P.steer)>0.35);
  if(keys.drift&&P.speed>14) P.speed-=8*dt;
  /* drifting through a snake turn is the fast line: extra score + nitro */
  P.driftTurn=!!(P.drifting&&Math.abs(P.curv)>0.0025);
  if(P.drifting){ if(!P.boosting) P.nitro=Math.min(1,P.nitro+dt*0.075); P.score+=dt*55; }
  if(P.driftTurn){ if(!P.boosting) P.nitro=Math.min(1,P.nitro+dt*0.06); P.score+=dt*95; }
  var offRoad=Math.abs(P.x)>ROAD_HALF;
  if(offRoad&&!P.airborne&&P.speed>22){
    /* snake shoulder up to the rail is rumble strip, not deep grass */
    var scrub=(roadType==='snake'&&Math.abs(P.x)<=ROAD_HALF+0.85)?7:20;
    P.speed-=scrub*dt; P.shake=Math.max(P.shake,0.12);
  }
  P.speed=clamp(P.speed,0,Math.max(top*1.12,spec.top*1.5));
  if(!keys.gas&&!P.boosting&&P.speed<0.4) P.speed=0;

  if(P.impactTimer>0) P.impactTimer=Math.max(0,P.impactTimer-dt);
  var traction=1-clamp(P.impactTimer*0.55,0,0.7);
  var steerIn=(keys.left?-1:0)+(keys.right?1:0);
  if(typeof tiltSteering!=='undefined'&&tiltSteering) steerIn=tiltSteering.steer(dt,steerIn,keys.left||keys.right);
  var steerRate=steerIn!==0?16:13;
  P.steer=lerp(P.steer,steerIn,1-Math.exp(-steerRate*dt));
  var maxSteerAngle=lerp(0.38,0.09,clamp((P.speed-8)/70,0,1))*(0.85+spec.grip*0.15)*(keys.drift?1.25:1)*traction;
  P.steerAngle=P.steer*maxSteerAngle;

  if(P.speed>0.2){
    var wheelbase=spec.l*0.62;
    var maxLatAccel=(20+spec.grip*3)*(keys.drift?1.25:1)*traction;
    var maxYawRate=maxLatAccel/Math.max(P.speed,6);
    var omega=clamp((P.speed/wheelbase)*Math.tan(P.steerAngle),-maxYawRate,maxYawRate)*(P.airborne?0.25:1);
    P.heading+=omega*dt;
    if(roadType==='snake'&&!P.airborne){
      /* road-relative heading shifts as the centreline curves */
      P.heading-=P.curv*P.speed*dt*(P.drifting?0.55:1);
    }
    if(steerIn===0&&!P.drifting&&!P.airborne&&P.speed>2&&P.impactTimer<=0){
      /* gentle road-relative heading recovery when steering is released */
      P.heading=lerp(P.heading,0,1-Math.exp(-4.5*dt));
    }
    var maxHead=P.drifting?0.62:0.42;
    P.heading=clamp(P.heading,-maxHead,maxHead);
  }
  P.heading=clamp(P.heading+P.angVel*dt,-1.1,1.1);
  P.angVel=lerp(P.angVel,0,1-Math.exp(-4.2*dt));
  if(!P.airborne){
    P.rollVel-=P.roll*28*dt;
    P.rollVel*=Math.exp(-6*dt);
  }
  P.roll=clamp(P.roll+P.rollVel*dt,-Math.PI*0.9,Math.PI*0.9);
  var targetSlip=P.drifting?P.steer*0.22*spec.grip:0;
  P.slip=lerp(P.slip,targetSlip,1-Math.exp(-(P.drifting?7:10)*dt));

  var moveHeading=P.heading+P.slip*0.45;
  P.x+=(P.speed*Math.sin(moveHeading)+P.kbX)*dt;
  P.kbX=lerp(P.kbX,0,1-Math.exp(-5.5*dt));
  var playerYaw=P.heading+P.slip;
  var maxPlayerX=Math.max(0.5,RAIL_INNER-vehicleHalfExtentX(spec.w,spec.l,playerYaw));
  if(Math.abs(P.x)>maxPlayerX){
    /* guardrail: keep entire vehicle footprint inside the physical barrier */
    var hitSide=Math.sign(P.x);
    P.x=hitSide*maxPlayerX;
    if(hitSide*P.heading>0) P.heading=lerp(P.heading,0,1-Math.exp(-16*dt));
    if(!P.airborne){
      if(P.railCd>0) P.railCd-=dt;
      if(P.speed>18){
        P.speed-=26*dt; P.shake=Math.max(P.shake,0.22);
        P.driftBank=0; P.driftHoldT=0; P.driftCombo=1;
        if(P.railCd<=0){ thud(0.7); if(typeof scrapeSfx==='function') scrapeSfx(); toast('Guardrail!',0.8); P.combo=1; P.railCd=1.1; }
      }
    }
  }
  if(mode==='drift'){
    var dAng=Math.abs(P.heading+P.slip);
    P.driftAngleDeg=Math.round(dAng*180/Math.PI);
    var validDrift=!P.airborne&&P.speed>18&&dAng>0.14&&Math.abs(P.angVel)<2.5&&Math.abs(P.x)<maxPlayerX-0.08;
    if(validDrift){
      P.driftBank+=P.speed*dAng*dt*12;
      P.driftHoldT+=dt;
      P.driftCombo=Math.min(5,1+Math.floor(P.driftHoldT/1.4));
    }else if(P.driftBank>0){
      P.driftScore+=Math.round(P.driftBank*P.driftCombo);
      P.driftBank=0; P.driftHoldT=0; P.driftCombo=1;
    }
  }
  var prevDist=P.dist;
  P.dist+=P.speed*dt;
  var wasAirborne=P.airborne, preLandVy=P.vy;
  handleVertical(P,prevDist,dt,true);
  if(wasAirborne&&!P.airborne){
    /* landing suspension compression + progressive traction recovery */
    P.suspVy-=clamp(Math.abs(preLandVy)*0.08,0.2,1.4);
    if(Math.abs(preLandVy)>4) P.impactTimer=Math.max(P.impactTimer,clamp(Math.abs(preLandVy)*0.03,0,0.35));
  }
  /* spring-damper suspension & longitudinal/lateral weight transfer */
  var kSusp=spec.body==='truck'?42:spec.body==='hatch'?52:68;
  var cSusp=2*Math.sqrt(kSusp)*0.72;
  if(!P.airborne){
    P.suspVy+=(-kSusp*P.suspY-cSusp*P.suspVy)*dt;
    P.suspY=clamp(P.suspY+P.suspVy*dt,-0.18,0.12);
    var longAccel=(P.speed-prevSpeed)/Math.max(dt,0.001);
    var targetPitch=clamp(-longAccel*0.0022,-0.045,0.055);
    P.pitch=lerp(P.pitch,targetPitch,1-Math.exp(-10*dt));
    var bodyRollTarget=P.steer*clamp(P.speed/spec.top,0,1.2)*0.045*(1.15/spec.grip);
    P.roll=lerp(P.roll,bodyRollTarget,1-Math.exp(-7*dt));
  }else{
    P.suspY=lerp(P.suspY,0,1-Math.exp(-5*dt));
    P.suspVy=0;
  }
  $('wrongway').style.display=offRoad&&roadType!=='snake'&&!P.airborne&&P.speed>8?'block':'none';
  if(P.comboTimer>0){ P.comboTimer-=dt; if(P.comboTimer<=0) P.combo=1; }
}
function botChooseLane(b,diff){
  /* Score every lane like a trained driver: clearance, slipstream,
     racing apex, attack line when hunting, defence when leading. */
  var look=34+b.speed*1.2;
  var gapToPlayer=P.dist-b.dist; /* >0: bot behind player */
  var curvAhead=roadType==='snake'?trackCurv(b.dist+24+b.speed*0.45):0;
  var apexSign=Math.abs(curvAhead)>0.0015?(curvAhead>0?1:-1):0;
  var rampAhead=null,rampDz=1e9;
  for(var ri=0;ri<ramps.length;ri++){
    var r=ramps[ri], rdz=r.entry-b.dist;
    if(rdz>0&&rdz<170&&rdz<rampDz){ rampAhead=r; rampDz=rdz; }
  }
  var bestLane=b.targetX,bestScore=-1e9,curScore=-1e9;
  var hasRemote=mode==='online'&&typeof remoteRaceLive==='function'&&remoteRaceLive(performance.now());
  for(var li=0;li<LANES.length;li++){
    var lane=LANES[li], score=-Math.abs(lane-b.x)*1.1;
    function hazard(a){
      if(Math.abs((a.y||0)-(b.y||0))>1.15) return;
      var dz=a.dist-b.dist,dx=Math.abs(a.x-lane);
      if(dz>-6&&dz<look){
        var closing=b.speed-a.speed;
        if(dx<2.2) score-=Math.max(0,(look-dz))*0.62*(closing>4?1.55:0.75)/Math.max(0.7,b.pers.risk||1);
        else if(dx<3.9) score-=Math.max(0,(look-dz))*0.1;
        /* slipstream pocket directly behind a vehicle */
        if(dz>7&&dz<27&&dx<1.8&&closing>-2) score+=13*diff.aggr;
      }
      if(Math.abs(dz)<7.5&&dx<2.2) score-=28; /* side-by-side squeeze */
    }
    for(var ti=0;ti<traffic.length;ti++) hazard(traffic[ti]);
    for(var bi=0;bi<bots.length;bi++){ if(bots[bi]!==b) hazard(bots[bi]); }
    hazard(P);
    if(hasRemote) hazard(remote);
    /* racing line: hug inside apex on winding turns */
    if(apexSign!==0) score+=apexSign*lane*0.65*(b.pers.apex||0.75)*diff.aggr;
    /* attack: sit on the player's shoulder, offset to the open side */
    if(gapToPlayer>4&&gapToPlayer<95){
      var attackX=P.x+(P.x>0?-3.4:3.4);
      score-=Math.abs(lane-attackX)*2.1*diff.aggr*b.pers.aggr;
      if(Math.abs(lane-P.x)<1.9&&gapToPlayer>16) score+=7; /* draft lane */
    }
    /* defence: leading bot covers the player's line */
    if(gapToPlayer<-4&&gapToPlayer>-70&&P.speed>b.speed-3){
      score-=Math.abs(lane-P.x)*2.4*diff.aggr*b.pers.defend;
    }
    /* trained rivals take the jump line at speed based on risk tolerance */
    if(rampAhead&&b.speed>30&&Math.abs(lane-rampAhead.x)<=rampAhead.w/2-0.4){
      score+=10*diff.aggr*(b.pers.risk||1)*(1-rampDz/220);
    }
    if(lane===b.targetX){ curScore=score; score+=4.2; } /* hysteresis, no weaving */
    if(score>bestScore){ bestScore=score; bestLane=lane; }
  }
  if(bestScore>curScore+1.5) b.targetX=bestLane;
}
function updateBots(dt){
  var diff=DIFFS[difficulty];
  var nm=NITRO_MODES[nitroMode]||NITRO_MODES.pro;
  var hasRemote=mode==='online'&&typeof remoteRaceLive==='function'&&remoteRaceLive(performance.now());
  for(var bi=0;bi<bots.length;bi++){
    var b=bots[bi], spec=b.spec, prevDist=b.dist;
    if(b.eliminated) continue;
    if(raceTime<b.react){ placeActor(b); continue; } /* launch reaction */
    /* occasional human error, almost never on Legend */
    if(b.mistakeT>0) b.mistakeT-=dt;
    else if(Math.random()<dt*0.05*diff.mistake*4) b.mistakeT=rand(0.5,1.1);

    b.think-=dt;
    if(b.think<=0){ b.think=diff.think*rand(0.8,1.3); if(b.mistakeT<=0) botChooseLane(b,diff); }

    /* slipstream charge + predictive blocker scan (zero allocations) */
    var ahead=null,aheadDz=1e9,blocker=null,blockDz=1e9;
    function scanBot(a){
      if(Math.abs((a.y||0)-(b.y||0))>1.15) return;
      var dz=a.dist-b.dist, dx=Math.abs(a.x-b.x);
      if(dz>5&&dz<27&&dx<1.9&&dz<aheadDz){ ahead=a; aheadDz=dz; }
      if(dz>0&&dz<blockDz&&dx<2.0){ blocker=a; blockDz=dz; }
    }
    for(var oi=0;oi<bots.length;oi++){ if(bots[oi]!==b) scanBot(bots[oi]); }
    for(var ti=0;ti<traffic.length;ti++) scanBot(traffic[ti]);
    scanBot(P);
    if(hasRemote) scanBot(remote);

    b.draft=!!(ahead&&b.speed>24);
    if(b.draft&&!b.boosting) b.nitro=Math.min(1,b.nitro+dt*0.1);
    var clearAhead=!blocker||blockDz>26+b.speed*0.75||blocker.speed>b.speed-4;

    /* track curvature ahead for corner braking & nitro strategy */
    var curvNow=trackCurv(b.dist),curvAhead=curvNow;
    for(var li=0;li<2;li++){
      var look=li===0?28:58;
      var c2=trackCurv(b.dist+look+b.speed*0.35);
      if(Math.abs(c2)>Math.abs(curvAhead)) curvAhead=c2;
    }
    var sharpCorner=roadType==='snake'&&Math.abs(curvAhead)>0.0022;
    var cornerExit=roadType==='snake'&&Math.abs(curvNow)>0.0015&&Math.abs(curvAhead)<Math.abs(curvNow)*0.8;

    /* strategic nitro respecting Street/Pro/Overdrive heat & straightaways */
    b.boostCd-=dt;
    var gapToPlayer=P.dist-b.dist, toFinish=RACE_DIST-b.dist;
    if(!b.boosting&&!b.overheated&&b.boostCd<=0&&b.nitro>0.28&&b.speed>26&&clearAhead&&!sharpCorner&&diff.nitroUse>0){
      var want=false;
      if(gapToPlayer>6&&gapToPlayer<110) want=true;
      else if(gapToPlayer<-6&&gapToPlayer>-55&&P.boosting) want=true;
      else if(toFinish<620&&toFinish>0) want=true;
      else if(cornerExit) want=true;
      else if(b.draft&&aheadDz<15) want=true;
      else if(Math.random()<dt*0.12*diff.nitroUse*b.pers.nitro) want=true;
      if(want&&Math.random()<diff.nitroUse*b.pers.nitro){
        b.boosting=true;
        if(Math.abs(gapToPlayer)<120&&eventCd<=0&&state==='racing'){
          toast(b.name+' burns NITRO',1.15); eventCd=3.2;
        }
      }
    }
    if(b.boosting){
      b.nitro=Math.max(0,b.nitro-dt*nm.drain);
      b.heat=Math.min(1.2,(b.heat||0)+dt*nm.heatRate);
      if(b.heat>=1&&nm.heatRate>0){ b.overheated=true; b.boosting=false; b.boostCd=3.0; }
      else if(b.nitro<=0.04||!clearAhead){ b.boosting=false; b.boostCd=rand(2.5,5.5)/Math.max(0.3,diff.nitroUse); }
    }else{
      b.nitro=Math.min(1,b.nitro+dt*0.025);
      b.heat=Math.max(0,(b.heat||0)-dt*0.55);
      if(b.overheated&&b.heat<0.25) b.overheated=false;
    }

    var target=spec.top*b.skill*diff.top;
    if(b.boosting) target*=nm.power;
    if(b.draft) target+=5;
    if(b.mistakeT>0) target*=0.93;
    if(roadType==='snake'&&Math.abs(curvAhead)>0.0012){
      var latLimit=(difficulty==='legend'?22:difficulty==='pro'?17:13)*(b.pers.brake||1);
      target=Math.min(target,Math.sqrt(latLimit/Math.abs(curvAhead)));
    }
    /* only the faintest catch-up, far beyond normal race gaps */
    var gap=b.dist-P.dist;
    if(gap>520) target*=0.96; else if(gap<-520) target*=1.03;
    if(blocker&&blockDz<20+b.speed*0.55&&Math.abs(b.targetX-b.x)<1.2){
      target=Math.min(target,blocker.speed+Math.max(0,(blockDz-9)*0.55));
    }
    var accel=spec.accel*diff.accel*(b.boosting?1.7:1)*(b.draft?1.2:1);
    if(b.speed<target) b.speed+=accel*(1-b.speed/(target*1.14))*dt;
    else b.speed-=Math.min(30,(b.speed-target)*1.6+6)*dt;
    b.speed=clamp(b.speed,0,spec.top*1.42);
    b.dist+=b.speed*dt;

    /* steering with real lateral velocity, faster hands on Legend */
    var wantVx=clamp((b.targetX-b.x)*2.1,-diff.lat,diff.lat)*clamp(b.speed/30,0.25,1.15);
    if(b.impactTimer>0){ b.impactTimer=Math.max(0,b.impactTimer-dt); b.vx=lerp(b.vx,wantVx,1-Math.exp(-2.2*dt)); }
    else b.vx=lerp(b.vx,wantVx,1-Math.pow(0.0005,dt));
    /* the bend pushes bots wide too; better drivers feed in opposite
       lock early, rookies wash out toward the rail */
    var botPush=roadType==='snake'&&!b.airborne?-curvNow*b.speed*b.speed*0.22:0;
    var feed=difficulty==='legend'?0.97:difficulty==='pro'?0.82:0.5;
    b.x=clamp(b.x+(b.vx+botPush*(1-feed))*dt,-ROAD_HALF+0.9,ROAD_HALF-0.9);
    /* no ghosting or overlap through traffic or each other: separate
       along the axis of least penetration, both cars move apart */
    traffic.concat(bots.filter(function(o){return o!==b;})).forEach(function(a){
      if(Math.abs((a.y||0)-(b.y||0))>1.15) return; /* flying over, not through */
      var dz=a.dist-b.dist,dx=a.x-b.x;
      var penZ=4.65-Math.abs(dz),penX=1.95-Math.abs(dx);
      if(penZ<=0||penX<=0) return;
      if(penX<penZ&&Math.abs(dz)<2.3){
        var side=Math.sign(dx)||1,share=a.pers?0.5:0.85;
        b.x=clamp(b.x-side*(penX+0.04)*share,-ROAD_HALF+0.9,ROAD_HALF-0.9);
        b.vx-=side*2;
        if(a.pers){ a.x=clamp(a.x+side*(penX+0.04)*(1-share),-ROAD_HALF+0.9,ROAD_HALF-0.9); a.vx=(a.vx||0)+side*2; }
        b.speed=Math.max(0,b.speed-1.2);
      }else if(dz>=0){
        b.dist=a.dist-4.69;
        if(b.speed>a.speed) b.speed=a.speed;
      }else if(a.pers){
        a.dist=b.dist-4.69;
        if(a.speed>b.speed) a.speed=b.speed;
      }else{
        b.dist=a.dist+4.69;
      }
      b.boosting=false;
    });
    handleVertical(b,prevDist,dt,false);
    stepActorDynamics(b,dt);
    /* nose tucked into the bend: rivals visibly drift the snake turns */
    b.leanY=clamp(-b.vx*0.028,-0.34,0.34)-clamp(curvNow*b.speed*0.0075,-0.3,0.3)*clamp(b.speed/38,0,1);
    if(!b.finished&&b.dist>=RACE_DIST){ b.finished=true; b.finishTime=raceTime; }
    placeActor(b);
  }
}
function updateTraffic(dt){
  traffic.forEach(function(t){
    var prevDist=t.dist;
    /* NPC awareness: some drivers move over for a fast car behind,
       others change lanes on their own, all brake for queues. */
    t.changeT-=dt;
    var behindFast=(t.dist-P.dist>6&&t.dist-P.dist<46&&Math.abs(P.x-t.x)<2.2&&P.speed>t.speed+13)
      ||bots.some(function(b){ return t.dist-b.dist>6&&t.dist-b.dist<40&&Math.abs(b.x-t.x)<2.2&&b.speed>t.speed+13; });
    /* ordinary drivers steer off the jump line when they can; if a wide
       ramp catches them anyway, they launch like everyone else */
    var rampAhead=null;
    ramps.forEach(function(r){
      var dz=r.entry-t.dist;
      if(dz>15&&dz<110&&r.kind!=='wide'&&Math.abs(t.x-r.x)<=r.w/2) rampAhead=r;
    });
    if(rampAhead&&!t.airborne){
      var clear=LANES.filter(function(l){
        return Math.abs(l-rampAhead.x)>rampAhead.w/2+0.6
          &&!traffic.some(function(o){return o!==t&&Math.abs(o.dist-t.dist)<16&&Math.abs(o.x-l)<2.2;});
      });
      if(clear.length){
        clear.sort(function(a,b){ return Math.abs(a-t.x)-Math.abs(b-t.x); });
        t.targetX=clear[0];
      }
    }else if(behindFast&&t.aware&&Math.abs(t.targetX-t.x)<0.2){
      var opts=LANES.filter(function(l){ return Math.abs(l-t.x)>3&&!traffic.some(function(o){return o!==t&&Math.abs(o.dist-t.dist)<16&&Math.abs(o.x-l)<2.2;}); });
      if(opts.length) t.targetX=pick(opts);
    }else if(t.changeT<=0){
      t.changeT=rand(5,13);
      if(Math.random()<0.55){
        var idx=LANES.indexOf(t.targetX);
        var ni=clamp(idx+(Math.random()<0.5?-1:1),0,LANES.length-1);
        var nl=LANES[ni];
        var blocked=traffic.some(function(o){return o!==t&&Math.abs(o.dist-t.dist)<18&&Math.abs(o.x-nl)<2.2;});
        if(!blocked) t.targetX=nl;
      }
    }
    var trafPush=roadType==='snake'&&!t.airborne?-trackCurv(t.dist)*t.speed*t.speed*0.22*0.18:0;
    if(t.impactTimer>0){ t.impactTimer=Math.max(0,t.impactTimer-dt); }
    t.vx=lerp(t.vx||0,0,1-Math.exp(-4.5*dt));
    t.x=clamp(t.x+clamp(t.targetX-t.x,-1.35*dt,1.35*dt)+(trafPush+t.vx)*dt,-ROAD_HALF+0.9,ROAD_HALF-0.9);
    t.leanY=clamp((t.x-t.targetX)*0.05,-0.12,0.12);
    var queue=null;
    traffic.forEach(function(o){
      if(Math.abs((o.y||0)-(t.y||0))>1.15) return;
      var dz=o.dist-t.dist;
      if(o!==t&&dz>0&&dz<26&&Math.abs(o.x-t.x)<2.0) queue=o;
    });
    var want=queue?Math.min(t.cruise,queue.speed+Math.max(0,(queue.dist-t.dist-11)*0.4)):t.cruise;
    t.speed+=clamp(want-t.speed,-16*dt,7*dt);
    t.dist+=t.speed*dt;
    /* traffic never overlaps traffic either */
    traffic.forEach(function(o){
      if(o===t) return;
      if(Math.abs((o.y||0)-(t.y||0))>1.15) return;
      var dz=o.dist-t.dist,dx=o.x-t.x;
      if(Math.abs(dz)<4.65&&Math.abs(dx)<1.95){
        if(dz>=0){ t.dist=o.dist-4.65; if(t.speed>o.speed) t.speed=o.speed; }
        t.x=clamp(t.x-Math.sign(dx||1)*(1.95-Math.abs(dx))*0.5,-ROAD_HALF+0.9,ROAD_HALF-0.9);
      }
    });
    /* recycle far-behind traffic ahead */
    if(t.dist<P.dist-40){
      var maxD=P.dist+520;
      traffic.forEach(function(o){ if(o.dist>maxD) maxD=o.dist; });
      t.dist=maxD+rand(55,110);
      t.x=pick(LANES); t.targetX=t.x; t.cruise=rand(17,26); t.speed=t.cruise; t.passed=false;
      t.y=0; t.vy=0; t.airborne=false; t.pitch=0; t.onRamp=null;
      t.aware=Math.random()<0.55;
      /* keep the finish straight clear */
      if(mode!=='single'&&t.dist>RACE_DIST-120) t.dist=RACE_DIST+400+rand(0,200);
    }
    handleVertical(t,prevDist,dt,false);
    stepActorDynamics(t,dt);
    placeActor(t);
    /* near miss / overtake scoring */
    if(!t.passed&&P.dist>t.dist+3){
      t.passed=true;
      var lat=Math.abs(P.x-t.x);
      if(P.airborne&&P.y>1.1&&lat<2.8&&P.speed>t.speed+2){
        P.combo=Math.min(8,P.combo+1); P.comboTimer=4; P.nitro=Math.min(1,P.nitro+0.12);
        P.score+=250*P.combo; toast('Jumped traffic \u00D7'+P.combo,1.1); blip(1174,0.14,'triangle',0.11);
      }else if(P.speed>t.speed+8){
        if(lat<2.6){ P.combo=Math.min(8,P.combo+1); P.comboTimer=4; P.nitro=Math.min(1,P.nitro+0.16);
          P.score+=150*P.combo; toast('Near miss ×'+P.combo+' · +NITRO',1.1); blip(980,0.12,'triangle',0.1); }
        else { P.score+=40*P.combo; P.nitro=Math.min(1,P.nitro+0.03); }
      }
    }
  });
}
function updatePickups(dt){
  pickups.forEach(function(p,idx){
    if(!p.taken&&Math.abs(p.dist-P.dist)<3.2&&Math.abs(p.x-P.x)<1.7&&P.y<2.3&&P.speed>6){
      p.taken=true;
      P.nitro=Math.min(1,P.nitro+0.42); P.score+=120; P.heat=Math.max(0,P.heat-0.35);
      toast('+NITRO CANISTER',1.1); blip(1320,0.16,'triangle',0.12); whoosh(false);
      if(mode==='online'&&!isHost&&typeof sendOnlinePickup==='function') sendOnlinePickup(idx);
    }
    if(mode!=='online'&&p.dist<P.dist-30){
      var maxD=P.dist+900;
      pickups.forEach(function(o){ if(o.dist>maxD) maxD=o.dist; });
      p.dist=maxD+rand(140,260); p.x=pick(LANES); p.taken=false;
      if(!(GAME_MODES[mode]&&GAME_MODES[mode].endless)&&p.dist>activeRaceDist()-80) p.dist=activeRaceDist()+500;
    }
    p.spin+=dt*2.6;
    var ppt=trackPoint(p.dist,p.x);
    p.mesh.position.set(ppt.x,Math.sin(p.spin*1.4)*0.14,ppt.z);
    p.mesh.rotation.y=p.spin-ppt.phi;
    p.mesh.visible=!p.taken&&Math.abs(p.dist-P.dist)<430;
    var s=1+Math.sin(p.spin*2)*0.07;
    p.mesh.scale.set(s,s,s);
  });
}
function setFlames(mesh,on,hot){
  var cones=mesh.userData.flameCones; if(!cones) return;
  var flick=0.85+Math.random()*0.45;
  cones.forEach(function(c,idx){
    c.visible=!!on;
    if(on) c.scale.set(1,flick*(idx%2?0.8:1.15),1);
  });
  if(mesh.userData.flameMat) mesh.userData.flameMat.color.setHex(hot?0xff6a00:0x19c8e8);
}
function placeActor(a){
  var apt=trackPoint(a.dist,a.x);
  a.mesh.position.set(apt.x,a.y||0,apt.z);
  a.mesh.rotation.y=-apt.phi+(a.leanY||0)+(a.angYaw||0);
  a.mesh.rotation.x=a.pitch||0;
  a.mesh.rotation.z=a.roll||0;
  a.mesh.visible=Math.abs(a.dist-P.dist)<430;
  spinWheels(a.mesh,a.airborne?a.speed*0.35:a.speed,a.steerAngle);
  setFlames(a.mesh,!!a.boosting,false);
}
var wheelSpin=0;
function spinWheels(mesh,speed,steerAngle){
  var w=mesh.userData.wheels; if(!w) return;
  var sa=steerAngle||0;
  w.forEach(function(wh,idx){
    wh.rotation.order='YXZ';
    wh.rotation.x-=speed*0.016/0.36;
    if(idx<2) wh.rotation.y=-sa;
  });
}
/* Car bodies are ~4.6 m long and ~1.9 m wide. Any overlap is resolved
   along the axis of least penetration, moving BOTH cars apart, so bodies
   can never sit inside each other — rear-end, side swipe, or a rival
   driving into the player from behind. */
var CAR_LEN=4.65,CAR_WID=1.95;
function checkCollisions(){
  if(P.contactCd>0) P.contactCd-=1/120;
  var pSpec=CARS[selCar];
  var invM1=1/(pSpec.mass||1400);
  var pVx=P.speed*Math.sin(P.heading+P.slip*0.45);
  var maxPX=Math.max(0.5,RAIL_INNER-vehicleHalfExtentX(pSpec.w,pSpec.l,P.heading+P.slip));
  var all=bots.concat(traffic);
  if(mode==='online'&&remote.mesh&&remoteRaceLive(performance.now())) all=all.concat([remote]);
  all.forEach(function(a){
    if(a.eliminated) return;
    if(Math.abs((a.y||0)-P.y)>1.15) return; /* one of you is flying over the other */
    var aSpec=a.spec||CARS[a.carIdx||0]||{w:CAR_WID,l:CAR_LEN,mass:1500};
    var lenSum=(pSpec.l+aSpec.l)*0.5, widSum=(pSpec.w+aSpec.w)*0.5;
    var dz=a.dist-P.dist, dx=a.x-P.x;
    var penZ=lenSum-Math.abs(dz), penX=widSum-Math.abs(dx);
    if(penZ<=0||penX<=0) return;
    var isRemote=(a===remote);
    var isGuestBot=(mode==='online'&&!isHost&&!!a.pers);
    var movable=!!a.pers&&!isGuestBot;
    var m2=(aSpec.mass||1500)*(a.pers?1:1.15);
    var invM2=isRemote?0:(isGuestBot?0:1/m2);
    var invMSum=invM1+invM2;
    var pShare=isGuestBot?0.5:invM1/invMSum;
    var e=0.28;
    var closing=Math.abs(P.speed-a.speed);
    if(penX<penZ&&Math.abs(dz)<lenSum*0.5){
      var nx=Math.sign(dx)||1;
      P.x=clamp(P.x-nx*(penX+0.04)*pShare,-maxPX,maxPX);
      if(!isRemote){
        a.x=clamp(a.x+nx*(penX+0.04)*(1-pShare),-ROAD_HALF+0.9,ROAD_HALF-0.9);
      }
      var aVx=a.vx||0;
      var vRelX=(aVx-pVx)*nx;
      if(vRelX<0){
        var jx=-(1+e)*vRelX/invMSum;
        var dv1x=-jx*invM1*nx;
        P.kbX=clamp(P.kbX+dv1x,-22,22);
        var I1=(pSpec.mass||1400)*(pSpec.w*pSpec.w+pSpec.l*pSpec.l)/12;
        var rz=clamp(dz,-lenSum*0.45,lenSum*0.45);
        P.angVel=clamp(P.angVel+(rz*jx*nx)/I1,-4.5,4.5);
        P.speed=Math.max(0,P.speed-Math.abs(dv1x)*0.22);
        var sevX=Math.abs(dv1x);
        if(sevX>3.5) P.impactTimer=Math.min(1.4,Math.max(P.impactTimer,sevX*0.07));
        if(sevX>8.0&&penX>0.25&&!P.airborne){
          P.vy=Math.max(P.vy,clamp((sevX-7.5)*0.35,1.2,4.5));
          P.airborne=true;
          P.rollVel=clamp(P.rollVel-nx*clamp(sevX*0.18,0.8,4.0),-5,5);
        }
        if(!isRemote&&!isGuestBot){
          var dv2x=Math.abs(jx*invM2);
          var I2x=m2*(aSpec.w*aSpec.w+aSpec.l*aSpec.l)/12;
          a.vx=aVx+jx*invM2*nx;
          a.angVel=clamp((a.angVel||0)-(rz*jx*nx)/I2x,-4.5,4.5);
          a.impactTimer=Math.max(a.impactTimer||0,0.65);
          if(dv2x>8.0&&penX>0.25&&!a.airborne){
            a.vy=Math.max(a.vy||0,clamp((dv2x-7.5)*0.35,1.2,4.5));
            a.airborne=true;
            a.rollVel=clamp((a.rollVel||0)+nx*clamp(dv2x*0.18,0.8,4.0),-5,5);
          }
          if(movable){
            a.targetX=clamp(a.x+nx*1.6,-5.4,5.4);
            a.speed=Math.max(0,a.speed-(difficulty==='legend'?0.4:1.0));
          }else if(a.cruise!==undefined){
            a.targetX=a.x;
          }
        }else if(isGuestBot&&typeof sendBotHit==='function'){
          sendBotHit(a.id,0,clamp(jx/(m2||1400)*nx,-22,22),clamp(-(rz*jx*nx)/(m2*3),-4,4));
        }
      }
      P.steer*=0.65;
    }else{
      var nz=dz>=0?1:-1;
      var vRelZ=(a.speed-P.speed)*nz;
      if(dz>=0){
        P.dist=a.dist-lenSum-0.04;
      }else if(movable){
        a.dist=P.dist-lenSum-0.04;
        a.boosting=false; a.boostCd=Math.max(a.boostCd,1.6);
        a.targetX=clamp(a.x+(a.x>=P.x?2.6:-2.6),-5.4,5.4);
      }else if(!isRemote){
        P.dist=a.dist+lenSum+0.04;
      }
      if(vRelZ<0){
        var jz=-(1+e)*vRelZ/invMSum;
        var dv1z=Math.abs(jz*invM1);
        P.speed=Math.max(0,P.speed-jz*invM1*nz);
        var I1z=(pSpec.mass||1400)*(pSpec.w*pSpec.w+pSpec.l*pSpec.l)/12;
        var rx=clamp(dx,-widSum*0.45,widSum*0.45);
        P.angVel=clamp(P.angVel-(rx*jz*nz)/I1z,-4.5,4.5);
        P.kbX=clamp(P.kbX-Math.sign(dx||1)*dv1z*0.15,-22,22);
        if(dv1z>3.5) P.impactTimer=Math.min(1.4,Math.max(P.impactTimer,dv1z*0.06));
        if(dv1z>9.0&&Math.abs(dx)<widSum*0.75&&!P.airborne){
          P.vy=Math.max(P.vy,clamp((dv1z-8.5)*0.32,1.2,4.8));
          P.airborne=true;
          P.pitch=clamp(P.pitch+nz*0.18,-0.35,0.35);
          P.rollVel=clamp(P.rollVel-(dx>=0?1:-1)*clamp(dv1z*0.14,0.6,3.5),-5,5);
        }
        if(!isRemote&&!isGuestBot){
          var dv2z=Math.abs(jz*invM2);
          var I2z=m2*(aSpec.w*aSpec.w+aSpec.l*aSpec.l)/12;
          var maxTop=(aSpec.top||70)*1.3;
          a.speed=clamp(a.speed+jz*invM2*nz,0,maxTop);
          a.angVel=clamp((a.angVel||0)+(rx*jz*nz)/I2z,-4.5,4.5);
          a.vx=(a.vx||0)+Math.sign(dx||1)*dv2z*0.15;
          a.impactTimer=Math.max(a.impactTimer||0,0.65);
          if(dv2z>9.0&&Math.abs(dx)<widSum*0.75&&!a.airborne){
            a.vy=Math.max(a.vy||0,clamp((dv2z-8.5)*0.32,1.2,4.8));
            a.airborne=true;
            a.pitch=clamp((a.pitch||0)-nz*0.18,-0.35,0.35);
            a.rollVel=clamp((a.rollVel||0)+(dx>=0?1:-1)*clamp(dv2z*0.14,0.6,3.5),-5,5);
          }
        }else if(isGuestBot&&typeof sendBotHit==='function'){
          sendBotHit(a.id,clamp(jz/(m2||1400)*nz,-45,45),clamp(Math.sign(dx||1)*Math.abs(jz/(m2||1400))*0.15,-22,22),clamp((rx*jz*nz)/(m2*3),-4,4));
        }
      }
      if(!movable&&dz>=0) P.boosting=false;
    }
    if(closing>3.5&&P.contactCd<=0){
      thud(clamp(closing/22,0.4,1.4)); P.shake=Math.min(0.7,0.25+closing*0.03);
      P.driftBank=0; P.driftHoldT=0; P.driftCombo=1;
      toast('Contact!',0.9); P.combo=1; P.contactCd=0.7;
      P.heat=Math.min(1,P.heat+0.2);
      P.nitro=Math.max(0,P.nitro-0.06);
    }
    placeActor(a);
  });
}

/* ---------------- Online (PeerJS WebRTC) ---------------- */
var remote={connected:false,mesh:null,name:'Friend',carIdx:0,color:0x1450c8,dot:null};
var peer=null,conn=null,isHost=false,roomCodeStr='',sendTimer=0,worldTimer=0;
var remoteHello=null,onlineRace=null,round=0;
var ONLINE_COUNTDOWN=3600, ONLINE_POS_MAX_AGE=750, ONLINE_READY_TIMEOUT=10000;
var ONLINE_WORLD_INTERVAL=0.055; /* ~18 Hz host world snapshots */

function onlineStatus(msg,cls){
  var el=$('onlineStatus'); el.textContent=msg; el.className='status '+(cls||'');
}
function makeCode(){
  var chars='ABCDEFGHJKMNPQRSTUVWXYZ23456789',s='';
  for(var k=0;k<6;k++) s+=chars[Math.floor(Math.random()*chars.length)];
  return s;
}
function updateLobby(){
  var rows='<li>'+escapeHtml(playerName())+' <span>'+(isHost?'Host · You':'You')+'</span></li>';
  if(remoteHello) rows+='<li>'+escapeHtml(remote.name)+' <span>Ready</span></li>';
  else rows+='<li style="color:var(--muted)">Waiting for friend…</li>';
  $('lobbyList').innerHTML=rows;
  $('btnStartOnline').disabled=!isHost||!remoteHello||!!onlineRace;
  $('btnStartOnline').textContent=isHost?'Start race':'Waiting for host…';
}
function showLobby(code){
  $('onlineHome').style.display='none';
  $('onlineLobby').style.display='';
  $('roomCode').textContent=code;
  updateLobby();
}
function sendNet(obj){
  if(!conn||!conn.open) return;
  if((obj.t==='pos'||obj.t==='world')&&conn.dataChannel&&conn.dataChannel.bufferedAmount>65536) return;
  try{ conn.send(obj); }catch(e){}
}
function myHello(){
  return {t:'hello',name:playerName(),carIdx:selCar,color:CARS[selCar].colors[selColor]};
}
function validDriver(d){
  return !!d&&Number.isInteger(d.carIdx)&&!!CARS[d.carIdx]&&CARS[d.carIdx].colors.includes(d.color);
}

/* Two drivers share row zero. Three bot rows leave room for the full
   footprint of even the longest car. Both lanes are clear of the rails. */
function onlineGrid(){
  var width=Math.max.apply(null,CARS.map(function(c){ return c.w; }));
  var length=Math.max.apply(null,CARS.map(function(c){ return c.l; }));
  var lane=width/2+1.2,row=length+3;
  return Array.from({length:8},function(_,i){
    return {x:i%2?lane:-lane,dist:Math.floor(i/2)*row};
  });
}
function raceRandom(seed){
  return function(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
function validOffer(d){
  return Number.isSafeInteger(d.round)&&d.round>round&&typeof d.id==='string'&&d.id.length<=64&&d.id.length>0
    &&(d.track===undefined||(typeof d.track==='string'&&Object.hasOwn(TRACKS,d.track)))
    &&(d.road==='straight'||d.road==='snake')&&typeof d.difficulty==='string'&&Object.hasOwn(DIFFS,d.difficulty)
    &&typeof d.nitro==='string'&&Object.hasOwn(NITRO_MODES,d.nitro)&&Number.isInteger(d.seed)&&d.seed>=0&&d.seed<=0xffffffff
    &&Number.isFinite(d.sentAt)&&validDriver(d.host)&&validDriver(d.guest);
}
function resetRemoteRace(slot){
  Object.assign(remote,{dist:slot.dist,txDist:slot.dist,x:slot.x,tx:slot.x,y:0,ty:0,
    pitch:0,tPitch:0,roll:0,tRoll:0,leanY:0,tYaw:0,steerAngle:0,tSteer:0,
    vx:0,speed:0,boosting:false,airborne:false,finished:false,finishTime:0});
}
function prepareOnlineRace(offer){
  if(onlineRace) clearTimeout(onlineRace.timeout);
  round=offer.round;
  onlineRace={id:offer.id,offer:offer,grid:onlineGrid(),goAt:null,seq:0,lastSeq:0,
    worldSeq:0,lastWorldSeq:0,lastWorld:null,worldTracking:false,worldAppliedAt:0,
    lastPosition:null,tracking:false,timeout:null};
  worldTimer=0;
  var localDriver=isHost?offer.host:offer.guest;
  var friend=isHost?offer.guest:offer.host;
  remote.carIdx=friend.carIdx; remote.color=friend.color;
  var color=CARS[localDriver.carIdx].colors.indexOf(localDriver.color);
  if(selCar!==localDriver.carIdx||selColor!==color){
    selCar=localDriver.carIdx; selColor=color; setPlayerCar();
  }
  difficulty=offer.difficulty; nitroMode=offer.nitro;
  if(offer.track&&typeof setTrack==='function') setTrack(offer.track,true);
  setRoadType(offer.road);
  ['diff','nitro'].forEach(function(option){
    document.querySelectorAll('#'+option+'Pick button').forEach(function(button){
      button.classList.toggle('on',button.dataset[option]===(option==='diff'?difficulty:nitroMode));
    });
  });
  resetRace('online',onlineRace);
  $('onlineSheet').classList.remove('open');
  $('pauseSheet').classList.remove('open');
  $('finishSheet').classList.remove('open');
  var active=onlineRace;
  active.timeout=setTimeout(function(){
    if(onlineRace===active&&active.goAt===null){
      sendNet({t:'cancel',id:active.id});
      returnToOnlineLobby('Race setup timed out. Start again when both players are ready.');
    }
  },ONLINE_READY_TIMEOUT);
}
function startOnlineRace(){
  if(!isHost||!remoteHello||!conn||!conn.open) return false;
  if(onlineRace&&state==='countdown') return false;
  var values=crypto.getRandomValues(new Uint32Array(3));
  var offer={t:'start',round:round+1,id:values[0].toString(36)+'-'+values[1].toString(36)+'-'+(round+1),
    seed:values[2],track:trackId,road:roadType,difficulty:difficulty,nitro:nitroMode,host:myHello(),guest:remoteHello};
  prepareOnlineRace(offer);
  offer.sentAt=performance.now();
  sendNet(offer);
  return true;
}
function requestOnlineRestart(){
  if(isHost) startOnlineRace();
  else if(onlineRace&&conn&&conn.open){
    sendNet({t:'restart',id:onlineRace.id});
    toast('Restart requested. Waiting for the host.',2);
  }
}
function localGridSlot(){ return onlineRace.grid[isHost?0:1]; }
function peerGridSlot(){ return onlineRace.grid[isHost?1:0]; }
function matchesSlot(d,slot){ return d.dist===slot.dist&&d.x===slot.x; }
function armOnlineCountdown(goAt){
  onlineRace.goAt=goAt;
  clearTimeout(onlineRace.timeout);
  sendTimer=0;
}
function sampleOnlineClock(active,sentAt,receivedAt,readyAt,now){
  if(!Number.isFinite(receivedAt)||!Number.isFinite(readyAt)||readyAt<receivedAt) return;
  var rtt=Math.max(0,now-sentAt-(readyAt-receivedAt));
  var offset=((receivedAt-sentAt)+(readyAt-now))/2;
  if(!active.clock||rtt<active.clock.rtt) active.clock={rtt:rtt,offset:offset};
  active.samples=(active.samples||0)+1;
  /* Prefer the least delayed sample so a slow render or queued callback
     is less likely to be mistaken for a difference between clocks. */
  if(active.samples<4&&now-active.offer.sentAt<ONLINE_READY_TIMEOUT/2){
    active.probeAt=performance.now();
    sendNet({t:'clock',id:active.id,probe:active.samples});
    return;
  }
  var startAt=now+Math.max(200,active.clock.rtt*1.5)+ONLINE_COUNTDOWN;
  armOnlineCountdown(startAt);
  active.awaitingAck=true;
  active.timeout=setTimeout(function(){
    if(onlineRace!==active) return;
    sendNet({t:'cancel',id:active.id});
    returnToOnlineLobby('Your friend did not confirm the countdown. Start again when ready.');
  },startAt-now-250);
  sendNet({t:'countdown',id:active.id,goAt:startAt+active.clock.offset});
}
function returnToOnlineLobby(message){
  if(onlineRace) clearTimeout(onlineRace.timeout);
  onlineRace=null; sendTimer=0;
  quitToMenu();
  if(typeof clearAllInputs==='function') clearAllInputs();
  $('onlineSheet').classList.add('open');
  if(isHost||remoteHello) showLobby(roomCodeStr);
  else{
    $('onlineHome').style.display='';
    $('onlineLobby').style.display='none';
    $('joinCode').value=roomCodeStr;
  }
  onlineStatus(message,'err');
}
function lostConnection(c,message){
  if(conn!==c) return;
  conn=null; remote.connected=false; remoteHello=null;
  try{ c.close(); }catch(e){}
  if(onlineRace) returnToOnlineLobby(message);
  else{
    if(!isHost){
      $('onlineHome').style.display='';
      $('onlineLobby').style.display='none';
    }
    onlineStatus(message,'err'); updateLobby();
  }
}
function receivePosition(d,now){
  if(!onlineRace||d.id!==onlineRace.id||!Number.isSafeInteger(d.seq)||d.seq<=onlineRace.lastSeq) return;
  if(d.phase==='grid'){
    if(!matchesSlot(d,peerGridSlot())||onlineRace.lastPosition) return;
    onlineRace.lastSeq=d.seq;
    return; /* The approved grid already supplies the exact render/physics position. */
  }
  if(d.phase!=='race'||onlineRace.goAt===null||!Number.isFinite(d.elapsed)
    ||d.elapsed<0||now-onlineRace.goAt-d.elapsed>ONLINE_POS_MAX_AGE
    ||d.elapsed-(now-onlineRace.goAt)>ONLINE_POS_MAX_AGE) return;
  var fields=['dist','x','y','yaw','pitch','roll','steer','vx','speed','time'];
  if(!fields.every(function(key){ return Number.isFinite(d[key]); })
    ||d.speed<0||d.speed>200||Math.abs(d.x)>ROAD_HALF+3||Math.abs(d.y)>200
    ||d.dist< -30||d.dist>RACE_DIST+500||Math.abs(d.yaw)>Math.PI
    ||Math.abs(d.pitch)>Math.PI||Math.abs(d.roll)>Math.PI||Math.abs(d.steer)>1
    ||Math.abs(d.vx)>250||d.time<0) return;
  onlineRace.lastSeq=d.seq;
  onlineRace.lastPosition=d;
}
function handleOnlineData(d){
  if(!d||typeof d!=='object') return;
  if(d.t==='hello'&&validDriver(d)&&!remoteHello){
    remoteHello={carIdx:d.carIdx,color:d.color};
    remote.name=(typeof d.name==='string'&&d.name.trim()||'Friend').slice(0,14);
    onlineStatus(isHost?'Both drivers ready. Start when ready.':'Ready. Waiting for the host.','ok');
    updateLobby();
    return;
  }
  if(!remoteHello) return;
  if(d.t==='start'&&!isHost&&validOffer(d)){
    var receivedAt=performance.now();
    prepareOnlineRace(d);
    var slot=localGridSlot();
    sendNet({t:'ready',id:d.id,dist:slot.dist,x:slot.x,receivedAt:receivedAt,readyAt:performance.now()});
    return;
  }
  if(!onlineRace||d.id!==onlineRace.id) return;
  var active=onlineRace,now=performance.now();
  if(d.t==='ready'&&isHost&&active.goAt===null&&!active.samples&&matchesSlot(d,peerGridSlot())){
    sampleOnlineClock(active,active.offer.sentAt,d.receivedAt,d.readyAt,now);
  }else if(d.t==='clock'&&!isHost&&active.goAt===null&&Number.isInteger(d.probe)&&d.probe>=1&&d.probe<=3){
    sendNet({t:'clock-reply',id:active.id,probe:d.probe,receivedAt:now,readyAt:performance.now()});
  }else if(d.t==='clock-reply'&&isHost&&active.goAt===null&&active.samples&&d.probe===active.samples){
    sampleOnlineClock(active,active.probeAt,d.receivedAt,d.readyAt,now);
  }else if(d.t==='countdown-ack'&&isHost&&active.awaitingAck){
    active.awaitingAck=false;
    clearTimeout(active.timeout);
  }else if(d.t==='countdown'&&!isHost&&active.goAt===null&&Number.isFinite(d.goAt)
    &&d.goAt>now&&d.goAt-now<ONLINE_READY_TIMEOUT){
    armOnlineCountdown(d.goAt);
    sendNet({t:'countdown-ack',id:active.id});
  }else if(d.t==='pos'){
    receivePosition(d,now);
  }else if(d.t==='world'){
    receiveWorldSnapshot(d,now);
  }else if(d.t==='bot-hit'&&isHost){
    receiveBotHit(d);
  }else if(d.t==='pickup'&&isHost){
    receiveOnlinePickup(d);
  }else if(d.t==='cancel'&&state==='countdown'){
    returnToOnlineLobby('Race setup canceled. The host can start again.');
  }else if(d.t==='restart'&&isHost&&state!=='countdown'){
    toast(remote.name+' requested a restart. Use Restart or Race again.',3);
  }
}
function wireConn(c){
  if(conn){ c.on('open',function(){ c.close(); }); if(c.open) c.close(); return; }
  conn=c;
  var openTimer=setTimeout(function(){
    if(conn===c&&!remoteHello) lostConnection(c,'Connection timed out. Check the code and try again.');
  },ONLINE_READY_TIMEOUT);
  c.on('open',function(){
    if(conn!==c) return;
    remote.connected=true;
    onlineStatus('Connected. Waiting for driver details…');
    sendNet(myHello());
    blip(880,0.15,'triangle',0.12);
  });
  c.on('data',function(d){
    if(conn!==c) return;
    if(d&&d.t==='bye'){ lostConnection(c,'Your friend left the room.'); return; }
    handleOnlineData(d);
    if(remoteHello) clearTimeout(openTimer);
  });
  c.on('close',function(){ clearTimeout(openTimer); lostConnection(c,'Connection closed. Rejoin the room to start again.'); });
  c.on('error',function(){ clearTimeout(openTimer); lostConnection(c,'Connection problem. Check the code and try again.'); });
}
function destroyPeer(){
  sendNet({t:'bye'});
  var oldConn=conn,oldPeer=peer;
  peer=null; conn=null; remote.connected=false; remoteHello=null; round=0; sendTimer=0;
  if(onlineRace) clearTimeout(onlineRace.timeout);
  onlineRace=null;
  try{ if(oldConn) oldConn.close(); }catch(e){}
  try{ if(oldPeer) oldPeer.destroy(); }catch(e){}
}
function watchSignaling(p){
  p.on('disconnected',function(){
    if(peer!==p||p.destroyed) return;
    try{ p.reconnect(); }catch(e){}
  });
}
function hostRoom(retries){
  initAudio();
  if(typeof Peer==='undefined'){ onlineStatus('Online play could not load. You can still race bots.','err'); return; }
  destroyPeer(); isHost=true; roomCodeStr=makeCode();
  onlineStatus('Creating room…');
  var p=peer=new Peer('nhrx-'+roomCodeStr.toLowerCase());
  watchSignaling(p);
  p.on('open',function(){
    if(peer!==p) return;
    showLobby(roomCodeStr);
    if(!conn) onlineStatus('Room ready. Share the code with your friend.','ok');
  });
  p.on('connection',function(c){ if(peer===p) wireConn(c); else c.close(); });
  p.on('error',function(err){
    if(peer!==p) return;
    if(err&&err.type==='unavailable-id'&&(retries||0)<3){ hostRoom((retries||0)+1); return; }
    onlineStatus('Could not create the room ('+(err&&err.type||'network')+'). Check your connection and retry.','err');
  });
}
function joinRoom(){
  initAudio();
  var code=($('joinCode').value||'').trim().toUpperCase();
  if(!/^[A-Z2-9]{6}$/.test(code)){ onlineStatus('Enter the 6-character room code from your friend.','err'); return; }
  if(typeof Peer==='undefined'){ onlineStatus('Online play could not load. You can still race bots.','err'); return; }
  destroyPeer(); isHost=false; roomCodeStr=code;
  onlineStatus('Joining room '+code+'…');
  var p=peer=new Peer(), opened=false;
  watchSignaling(p);
  p.on('open',function(){
    if(peer!==p||opened) return;
    opened=true;
    showLobby(code);
    wireConn(p.connect('nhrx-'+code.toLowerCase(),{reliable:true}));
  });
  p.on('error',function(err){
    if(peer!==p) return;
    if(conn&&!remoteHello) lostConnection(conn,'Could not join. Check the code and retry.');
    onlineStatus('Could not join ('+(err&&err.type||'network')+'). Check the code and retry.','err');
  });
}
function sendOnlinePosition(now){
  if(!onlineRace||!remote.connected) return;
  var msg={t:'pos',id:onlineRace.id,seq:++onlineRace.seq};
  if(state==='countdown'){
    var slot=localGridSlot();
    Object.assign(msg,{phase:'grid',dist:slot.dist,x:slot.x});
  }else{
    Object.assign(msg,{phase:'race',elapsed:Math.max(0,now-onlineRace.goAt),
      dist:P.dist,x:P.x,y:P.y+(P.suspY||0),pitch:P.pitch,roll:P.roll,
      yaw:-(P.heading+P.slip),steer:P.steerAngle,vx:P.speed*Math.sin(P.heading+P.slip*0.45)+P.kbX,
      speed:P.speed,boosting:P.boosting,airborne:P.airborne,finished:P.finished,time:P.finishTime});
  }
  sendNet(msg);
}
function remoteRaceLive(now){
  if(!remote.connected||!onlineRace||!onlineRace.lastPosition) return false;
  var sample=onlineRace.lastPosition;
  return onlineRace.tracking&&now-onlineRace.goAt-sample.elapsed<=ONLINE_POS_MAX_AGE;
}
function sendOnlinePickup(idx){
  if(onlineRace&&remote.connected&&Number.isInteger(idx)&&idx>=0&&idx<pickups.length){
    sendNet({t:'pickup',id:onlineRace.id,idx:idx});
  }
}
function receiveOnlinePickup(d){
  if(!onlineRace||!Number.isInteger(d.idx)||d.idx<0||d.idx>=pickups.length) return;
  var p=pickups[d.idx];
  if(!p.taken&&Math.abs(p.dist-remote.dist)<14&&Math.abs(p.x-remote.x)<5) p.taken=true;
}
function sendBotHit(botId,dvZ,dvX,angVel){
  if(!onlineRace||!remote.connected||!Number.isInteger(botId)) return;
  var now=performance.now();
  if(onlineRace.lastHitAt&&now-onlineRace.lastHitAt<80) return;
  onlineRace.lastHitAt=now;
  sendNet({t:'bot-hit',id:onlineRace.id,botId:botId,dvZ:+dvZ.toFixed(2),dvX:+dvX.toFixed(2),angVel:+angVel.toFixed(3)});
}
function receiveBotHit(d){
  if(!onlineRace||!Number.isInteger(d.botId)||d.botId<0||d.botId>=bots.length) return;
  if(!Number.isFinite(d.dvZ)||!Number.isFinite(d.dvX)||!Number.isFinite(d.angVel)) return;
  var b=bots[d.botId];
  if(Math.abs(b.dist-remote.dist)>18||Math.abs(b.x-remote.x)>5.5) return;
  b.speed=clamp(b.speed+clamp(d.dvZ,-45,45),0,(b.spec.top||70)*1.3);
  b.vx=clamp((b.vx||0)+clamp(d.dvX,-22,22),-25,25);
  b.angVel=clamp((b.angVel||0)+clamp(d.angVel,-4,4),-4.5,4.5);
  b.impactTimer=Math.max(b.impactTimer||0,0.65);
}
function sendWorldSnapshot(now){
  if(!onlineRace||!remote.connected||!isHost) return;
  var msg={
    t:'world',id:onlineRace.id,seq:++onlineRace.worldSeq,
    elapsed:Math.max(0,now-onlineRace.goAt),
    pickups:pickups.map(function(p){ return p.taken?1:0; }),
    bots:bots.map(function(b){
      return [+b.dist.toFixed(2),+b.x.toFixed(2),+(b.y||0).toFixed(2),
        +(b.vx||0).toFixed(2),+b.speed.toFixed(2),+(b.leanY||0).toFixed(3),
        +(b.pitch||0).toFixed(3),+(b.roll||0).toFixed(3),+(b.angYaw||0).toFixed(3),
        b.boosting?1:0,b.airborne?1:0,b.finished?1:0,+(b.finishTime||0).toFixed(3)];
    })
  };
  sendNet(msg);
}
function receiveWorldSnapshot(d,now){
  if(!onlineRace||isHost||d.id!==onlineRace.id||!Number.isSafeInteger(d.seq)||d.seq<=onlineRace.lastWorldSeq) return;
  if(onlineRace.goAt===null||!Number.isFinite(d.elapsed)||d.elapsed<0
    ||now-onlineRace.goAt-d.elapsed>ONLINE_POS_MAX_AGE||d.elapsed-(now-onlineRace.goAt)>ONLINE_POS_MAX_AGE) return;
  if(!Array.isArray(d.bots)||d.bots.length!==bots.length) return;
  for(var i=0;i<d.bots.length;i++){
    var row=d.bots[i];
    if(!Array.isArray(row)||row.length<13) return;
    for(var j=0;j<13;j++) if(!Number.isFinite(row[j])) return;
    if(row[4]<0||row[4]>200||Math.abs(row[1])>ROAD_HALF+3||Math.abs(row[2])>200
      ||row[0]<-30||row[0]>RACE_DIST+500||Math.abs(row[3])>250||row[12]<0) return;
  }
  onlineRace.lastWorldSeq=d.seq;
  onlineRace.lastWorld=d;
  onlineRace.worldReceivedAt=now;
  if(Array.isArray(d.pickups)&&d.pickups.length===pickups.length){
    for(var pi=0;pi<pickups.length;pi++) pickups[pi].taken=!!d.pickups[pi];
  }
}
function applyRemoteWorld(dt,now){
  if(isHost||!onlineRace||!onlineRace.lastWorld) return;
  var w=onlineRace.lastWorld;
  var age=Math.min(0.25,Math.max(0,(now-onlineRace.worldReceivedAt)/1000));
  var snapAll=!onlineRace.worldTracking||(w.elapsed-(onlineRace.worldAppliedElapsed||0)>ONLINE_POS_MAX_AGE);
  var t=snapAll?1:1-Math.pow(0.001,dt);
  for(var i=0;i<bots.length;i++){
    var b=bots[i], row=w.bots[i];
    var txDist=row[0]+row[4]*age;
    if(Math.abs(b.dist-txDist)>22) b.dist=txDist;
    else b.dist=lerp(b.dist,txDist,t);
    b.x=lerp(b.x,row[1],t); b.y=lerp(b.y||0,row[2],t);
    b.vx=row[3]; b.speed=row[4];
    b.leanY=lerp(b.leanY||0,row[5],t); b.pitch=lerp(b.pitch||0,row[6],t);
    b.roll=lerp(b.roll||0,row[7],t); b.angYaw=lerp(b.angYaw||0,row[8],t);
    b.boosting=!!row[9]; b.airborne=!!row[10];
    if(row[11]){ b.finished=true; b.finishTime=row[12]; }
    placeActor(b);
  }
  onlineRace.worldAppliedElapsed=w.elapsed;
  onlineRace.worldTracking=true;
}
function updateRemote(dt,now){
  if(mode!=='online'||!remote.connected||!onlineRace) return;
  if(state==='racing'||state==='finished'){
    applyRemoteWorld(dt,now);
    var sample=onlineRace.lastPosition;
    if(sample&&now-onlineRace.goAt-sample.elapsed<=ONLINE_POS_MAX_AGE){
      var d=sample;
      /* Snap the first fresh sample (also after a gap) to avoid sweeping
         a collider across the track from an abandoned render position. */
      var t=onlineRace.tracking&&d.elapsed-onlineRace.appliedElapsed<=ONLINE_POS_MAX_AGE?1-Math.pow(0.001,dt):1;
      remote.txDist=d.dist; remote.tx=d.x; remote.ty=d.y;
      remote.tPitch=d.pitch; remote.tRoll=d.roll; remote.tYaw=d.yaw; remote.tSteer=d.steer;
      remote.dist=lerp(remote.dist,remote.txDist,t); remote.x=lerp(remote.x,remote.tx,t);
      remote.y=lerp(remote.y,remote.ty,t); remote.pitch=lerp(remote.pitch,remote.tPitch,t);
      remote.roll=lerp(remote.roll,remote.tRoll,t); remote.leanY=lerp(remote.leanY,remote.tYaw,t);
      remote.steerAngle=lerp(remote.steerAngle,remote.tSteer,t);
      remote.speed=d.speed; remote.vx=d.vx;
      remote.boosting=d.boosting===true; remote.airborne=d.airborne===true;
      if(d.finished===true){ remote.finished=true; remote.finishTime=d.time; }
      onlineRace.appliedElapsed=d.elapsed;
      onlineRace.tracking=true;
    }else onlineRace.tracking=false;
  }
  if(remote.mesh) placeActor(remote);
  sendTimer-=dt;
  if(sendTimer<=0&&(state==='countdown'||state==='racing'||(state==='finished'&&P.finished))){
    sendTimer=0.08;
    sendOnlinePosition(now);
  }
  if(isHost){
    worldTimer-=dt;
    if(worldTimer<=0&&(state==='racing'||state==='finished')){
      worldTimer=ONLINE_WORLD_INTERVAL;
      sendWorldSnapshot(now);
    }
  }
}
/* ---------------- HUD ---------------- */
function updateHUD(){
  $('speedNum').textContent=Math.round(P.speed*3.6);
  $('speedNum').style.color=P.boosting?(P.stage2?'#A855F7':'#00E5FF'):'';
  var arc=$('speedArc');
  if(arc){
    var maxSpd=(CARS[selCar]?CARS[selCar].top:82)*1.42;
    var pct=clamp(P.speed/maxSpd,0,1);
    arc.setAttribute('stroke-dasharray',(pct*273).toFixed(1)+' 365');
  }
  var nf=$('nitroFill');
  nf.style.width=Math.round(P.nitro*100)+'%';
  var nitroState=P.overheated?'hot':P.boosting?(P.stage2?'overdrive':'boosting'):P.nitro<=0.01?'depleted':(P.nitro>0.92?'ready':'recharging');
  nf.className=nitroState;
  nf.id='nitroFill';
  var nbtn=document.querySelector('.tbtn.nitrobtn');
  if(nbtn){
    nbtn.style.setProperty('--nitro-pct',Math.round(P.nitro*100)+'%');
    nbtn.classList.toggle('is-boosting',P.boosting);
    nbtn.classList.toggle('is-hot',P.overheated);
    nbtn.classList.toggle('is-depleted',!P.boosting&&!P.overheated&&P.nitro<=0.01);
    nbtn.classList.toggle('is-ready',!P.boosting&&!P.overheated&&P.nitro>0.92);
  }
  $('nitroLabel').textContent=P.overheated?'NITRO OVERHEATED':P.boosting?(P.stage2?'OVERDRIVE!':'NITRO BURNING'):P.nitro<=0.01?'NITRO DEPLETED':P.nitro>0.92?'PERFECT NITRO READY':'NITRO '+Math.round(P.nitro*100)+'%'+(isTouch?'':' · TAP SPACE');
  var tag=$('boostTag');
  if(P.overheated){ tag.textContent='COOLING DOWN'; tag.className='warn'; tag.id='boostTag'; }
  else if(P.perfectT>0){ tag.textContent='PERFECT NITRO'; tag.className=''; tag.id='boostTag'; }
  else if(P.stage2&&P.boosting){ tag.textContent='STAGE 2 OVERDRIVE'; tag.className=''; tag.id='boostTag'; }
  else if(P.airborne){ tag.textContent='AIRBORNE '+P.airTime.toFixed(1)+'s'; tag.className=''; tag.id='boostTag'; }
  else if(P.draft){ tag.textContent='SLIPSTREAM +NITRO'; tag.className=''; tag.id='boostTag'; }
  else if(P.driftTurn){ tag.textContent='DRIFT TURN +NITRO'; tag.className=''; tag.id='boostTag'; }
  else if(P.drifting){ tag.textContent='DRIFT +NITRO'; tag.className=''; tag.id='boostTag'; }
  else { tag.textContent=''; tag.className=''; tag.id='boostTag'; }
  $('scoreNum').textContent=mode==='drift'?Math.round(P.driftScore+P.driftBank*P.driftCombo).toLocaleString():Math.floor(P.score).toLocaleString();
  $('scoreSub').textContent=(mode==='single'?'Score':'Time '+fmtTime(raceTime))+' · '+(P.dist/1000).toFixed(2)+' km';
  var mb=$('modeBadge');
  if(mb){
    if(mode==='timetrial'){
      var ttBest=getRecord('timetrial'), remKm=Math.max(0,(activeRaceDist()-P.dist)/1000).toFixed(2);
      var delta=ttBest!==null?(raceTime-ttBest):null;
      mb.hidden=false; mb.className='';
      mb.textContent='TIME '+fmtTime(raceTime)+' · REM '+remKm+' km'+(ttBest!==null?' · BEST '+fmtTime(ttBest)+' ('+(delta>=0?'+':'')+delta.toFixed(1)+'s)':'');
    }else if(mode==='elimination'){
      var activeCount=1+bots.filter(function(b){return !b.eliminated;}).length;
      var posE=playerPosition(), warn=posE>=activeCount&&elimTimer<=8;
      mb.hidden=false; mb.className=warn?'warn':'';
      mb.textContent='ELIM '+Math.max(0,Math.ceil(elimTimer))+'s · ACTIVE '+activeCount+'/8'+(warn?' · LAST PLACE!':(elimLastMsg?' · '+elimLastMsg:''));
    }else if(mode==='drift'){
      var dBest=getRecord('drift');
      mb.hidden=false; mb.className='';
      mb.textContent='DRIFT '+Math.round(P.driftScore).toLocaleString()+(P.driftBank>0?' (+'+Math.round(P.driftBank)+'×'+P.driftCombo+')':'')+' · '+P.driftAngleDeg+'°'+(dBest!==null?' · BEST '+dBest.toLocaleString():'');
    }else{
      mb.hidden=true;
    }
  }
  if(mode==='timetrial'||mode==='drift'){
    $('progressFill').style.width=clamp(P.dist/activeRaceDist()*100,0,100)+'%';
  }
  if(mode==='bots'||mode==='elimination'||mode==='online'){
    var activeBots=bots.filter(function(b){return !b.eliminated;});
    var total=activeBots.length+1+(mode==='online'&&remote.connected?1:0);
    var posNow=playerPosition();
    if(state==='racing'&&P.lastPos&&posNow!==P.lastPos&&raceTime>2){
      if(posNow<P.lastPos){ toast('P'+posNow+' — overtake!',1.2); blip(1046,0.12,'triangle',0.1); }
      else{
        var rowsNow=standings();
        toast((rowsNow[posNow-2]?rowsNow[posNow-2].name:'A rival')+' passed you — P'+posNow,1.3);
      }
      eventCd=Math.max(eventCd,1.6);
    }
    if(state==='racing') P.lastPos=posNow;
    $('posNum').innerHTML=posNow+'<small>/'+total+'</small>';
    $('posSub').textContent=mode==='elimination'?('Survive · '+Math.max(0,Math.ceil(elimTimer))+'s'):('Position · '+Math.max(0,Math.round(activeRaceDist()-P.dist))+' m to go');
    $('progressFill').style.width=clamp(P.dist/activeRaceDist()*100,0,100)+'%';
    bots.forEach(function(b){ if(b.dot){ b.dot.style.display=b.eliminated?'none':''; b.dot.style.left=clamp(b.dist/activeRaceDist()*100,0,100)+'%'; } });
    if(remote.dot) remote.dot.style.left=clamp(remote.dist/activeRaceDist()*100,0,100)+'%';
  }
}

/* ---------------- Camera & world scroll ---------------- */
var camPos=new THREE.Vector3(4.6,1.7,5.6);
function updateTurnTag(){
  var tag=$('turnTag');
  if(roadType!=='snake'||(state!=='racing'&&state!=='countdown')){
    if(tag.style.display!=='none') tag.style.display='none';
    return;
  }
  var ahead=trackCurv(P.dist+clamp(P.speed*1.35,74,125));
  var now=trackCurv(P.dist);
  var label='';
  if(Math.abs(now)>0.0032) label=(now>0?'RIGHT TURN \u25B6':'\u25C0 LEFT TURN')+(P.speed>34?' \u00B7 DRIFT!':'');
  else if(Math.abs(ahead)>0.0022) label=ahead>0?'RIGHT TURN AHEAD \u25B6':'\u25C0 LEFT TURN AHEAD';
  if(label){
    if(tag.textContent!==label) tag.textContent=label;
    tag.style.display='block';
  }else if(tag.style.display!=='none') tag.style.display='none';
}
function updateWorld(dt,tNow){
  /* road + guardrail ribbons follow the centreline (straight or snake) */
  updateTrackGeometry();
  updateChevrons();
  updateTurnTag();
  /* horizon stays fixed in the world while the road winds under it */
  var heading=trackPhi(P.dist);
  mountGroup.rotation.y=heading;
  var sunY=sunDisc.position.y;
  sunDisc.position.set(-115*Math.cos(heading)-620*Math.sin(heading),sunY,115*Math.sin(heading)-620*Math.cos(heading));
  sunDisc.lookAt(0,0,0);
  /* scenery modulo recycling, planted beside the centreline */
  var maxScenery=typeof gfxRuntime!=='undefined'?gfxRuntime.sceneryDist:470;
  var hideTrees=(trackId==='metro'||trackId==='canyon');
  scenery.forEach(function(o){
    var cycle=o.userData.cycle;
    var rel=((o.userData.base-P.dist)%cycle+cycle)%cycle;
    if(o.userData.follow){
      var spt=trackPoint(P.dist+rel-24,o.userData.lat);
      o.position.set(spt.x,0,spt.z);
      o.rotation.y=o.userData.baseRot-spt.phi;
    }else{
      o.position.z=24-rel;
    }
    o.visible=rel<maxScenery&&!(hideTrees&&o.userData.follow&&o.userData.lat&&Math.abs(o.userData.lat)>13);
  });
  /* guardrail posts + instanced street lights + instanced clouds + track scenery */
  var m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),one=new THREE.Vector3(1,1,1),pv=new THREE.Vector3(),scv=new THREE.Vector3();
  if(typeof metroBuildings!=='undefined'&&metroBuildings.visible){
    for(var mi=0;mi<METRO_COUNT;mi++){
      var md=metroData[mi], relM=((md.base-P.dist)%1088+1088)%1088;
      if(relM>maxScenery+80){ scv.set(0,0,0); m.compose(pv.set(0,-80,0),q,scv); }
      else{
        var mpt=trackPoint(P.dist+relM-24,md.lat);
        e.set(0,-mpt.phi,0); q.setFromEuler(e);
        scv.set(md.w,md.h,md.d); m.compose(pv.set(mpt.x,md.h*0.5,mpt.z),q,scv);
      }
      metroBuildings.setMatrixAt(mi,m);
    }
    metroBuildings.instanceMatrix.needsUpdate=true;
    for(var oi=0;oi<6;oi++){
      var relO=((oi*180-P.dist)%1080+1080)%1080;
      if(relO>maxScenery+40){ scv.set(0,0,0); m.compose(pv.set(0,-80,0),q,scv); }
      else{
        var opt=trackPoint(P.dist+relO-24,0);
        e.set(0,-opt.phi,0); q.setFromEuler(e);
        m.compose(pv.set(opt.x,7.6,opt.z),q,one);
      }
      metroOverpasses.setMatrixAt(oi,m);
    }
    metroOverpasses.instanceMatrix.needsUpdate=true;
  }
  if(typeof canyonRocks!=='undefined'&&canyonRocks.visible){
    for(var ri=0;ri<CANYON_COUNT;ri++){
      var rd=canyonData[ri], relR=((rd.base-P.dist)%1040+1040)%1040;
      if(relR>maxScenery+80){ scv.set(0,0,0); m.compose(pv.set(0,-80,0),q,scv); }
      else{
        var rpt=trackPoint(P.dist+relR-24,rd.lat);
        e.set(0,rd.rot-rpt.phi,0); q.setFromEuler(e);
        scv.set(rd.r,rd.h,rd.r); m.compose(pv.set(rpt.x,rd.h*0.5,rpt.z),q,scv);
      }
      canyonRocks.setMatrixAt(ri,m);
    }
    canyonRocks.instanceMatrix.needsUpdate=true;
  }
  for(var li=0;li<LAMP_COUNT;li++){
    var ld=lampData[li], relL=((ld.base-P.dist)%940+940)%940;
    if(relL>maxScenery){
      scv.set(0,0,0); m.compose(pv.set(0,-50,0),q,scv);
      lampPoles.setMatrixAt(li,m); lampArms.setMatrixAt(li,m); lampHeads.setMatrixAt(li,m);
    }else{
      var lpt=trackPoint(P.dist+relL-24,ld.side*(ROAD_HALF+2.1));
      e.set(0,-lpt.phi,0); q.setFromEuler(e);
      m.compose(pv.set(lpt.x,3.2,lpt.z),q,one); lampPoles.setMatrixAt(li,m);
      var cosL=Math.cos(-lpt.phi),sinL=Math.sin(-lpt.phi);
      var ax=-ld.side*1.15, hx=-ld.side*2.25;
      m.compose(pv.set(lpt.x+ax*cosL,6.35,lpt.z-ax*sinL),q,one); lampArms.setMatrixAt(li,m);
      m.compose(pv.set(lpt.x+hx*cosL,6.28,lpt.z-hx*sinL),q,one); lampHeads.setMatrixAt(li,m);
    }
  }
  lampPoles.instanceMatrix.needsUpdate=true; lampArms.instanceMatrix.needsUpdate=true; lampHeads.instanceMatrix.needsUpdate=true;
  q.identity();
  for(var ci=0;ci<CLOUD_PUFFS;ci++){
    var cd=cloudData[ci], relC=((cd.base-P.dist)%1500+1500)%1500;
    if(relC>maxScenery+120){ scv.set(0,0,0); m.compose(pv.set(0,-50,0),q,scv); }
    else{ scv.set(cd.r,cd.r*0.38,cd.r); m.compose(pv.set(cd.x,cd.y,24-relC+cd.zOff),q,scv); }
    cloudMesh.setMatrixAt(ci,m);
  }
  cloudMesh.instanceMatrix.needsUpdate=true;
  for(var k=0;k<120;k++){
    var side=k%2?1:-1, idx=Math.floor(k/2);
    var rel2=((idx*9.5-P.dist)%570+570)%570;
    var ppt2=trackPoint(P.dist+rel2-24,side*(ROAD_HALF+1.15));
    e.set(0,-ppt2.phi,0); q.setFromEuler(e);
    pv.set(ppt2.x,0.39,ppt2.z);
    m.compose(pv,q,one);
    posts.setMatrixAt(k,m);
  }
  posts.instanceMatrix.needsUpdate=true;
  sun.target.position.set(P.x,0,-30);
  updateRamps(dt);
  /* player car placement + body language */
  playerCar.position.set(P.x,P.y+(P.suspY||0),0);
  playerCar.rotation.y=-(P.heading+P.slip);
  playerCar.rotation.z=lerp(playerCar.rotation.z,P.steer*clamp(P.speed/60,0,1)*0.045+(P.roll||0),1-Math.pow(0.001,dt));
  playerCar.rotation.x=lerp(playerCar.rotation.x,(P.pitch||0),1-Math.pow(0.00001,dt));
  spinWheels(playerCar,P.speed,P.steerAngle);
  headLight.position.set(P.x,1.0+P.y,-1.8);
  headLight.target.position.set(P.x+P.steer*3,P.y*0.5,-42);
  /* nitro flames */
  setFlames(playerCar,P.boosting&&state==='racing',P.stage2);
  if(P.boosting&&state==='racing') spawnFlames();
  if(P.drifting&&state==='racing'&&!P.airborne) spawnSmoke();

  if(state==='menu'){
    menuAngle+=dt*0.32;
    var portrait=camera.aspect<1;
    var r=portrait?12.6:8.2;
    camPos.set(Math.sin(menuAngle)*r,(portrait?2.7:1.8)+Math.sin(tNow*0.0004)*0.25,Math.cos(menuAngle)*r);
    camera.position.lerp(camPos,1-Math.pow(0.000001,dt));
    camera.lookAt(0,portrait?-0.9:0.55,0);
    if(camera.fov!==55){ camera.fov=55; camera.updateProjectionMatrix(); }
    playerCar.rotation.y=0;
  }else{
    var targetFov=P.boosting?(P.stage2?79:74):(62+clamp(P.speed/CARS[selCar].top,0,1)*7);
    if(Math.abs(camera.fov-targetFov)>0.05){ camera.fov=lerp(camera.fov,targetFov,1-Math.pow(0.002,dt)); camera.updateProjectionMatrix(); }
    var shakeX=0,shakeY=0;
    if(P.shake>0.01){ shakeX=(Math.random()-0.5)*P.shake*0.5; shakeY=(Math.random()-0.5)*P.shake*0.35; P.shake*=Math.pow(0.001,dt); }
    var bendLook=clamp(trackCurv(P.dist+46)*880,-4.6,4.6); /* look into the turn */
    if(camMode===0){ /* chase */
      camPos.set(P.x*0.72-bendLook*0.32+shakeX,3.05+P.y*0.55+shakeY,8.6);
      camera.position.lerp(camPos,1-Math.pow(0.0000001,dt));
      camera.lookAt(P.x*0.9+bendLook,1.05+P.y*0.72,-14);
    }else if(camMode===1){ /* low cinematic */
      camPos.set(P.x*0.85-bendLook*0.22+shakeX,1.25+P.y*0.6+shakeY,6.4);
      camera.position.lerp(camPos,1-Math.pow(0.0000001,dt));
      camera.lookAt(P.x+bendLook*0.8,0.8+P.y*0.75,-16);
    }else{ /* hood */
      camera.position.set(P.x,1.32+P.y,-0.4);
      camera.lookAt(P.x+P.steer*4+bendLook,1.0+P.y,-30);
    }
  }
}

/* nitro flame particles (pooled sprites) */
var flames=[];
(function(){
  var c=document.createElement('canvas'); c.width=c.height=64;
  var g=c.getContext('2d');
  var gr=g.createRadialGradient(32,32,2,32,32,30);
  gr.addColorStop(0,'rgba(255,240,200,1)'); gr.addColorStop(0.4,'rgba(255,140,30,0.85)'); gr.addColorStop(1,'rgba(255,80,0,0)');
  g.fillStyle=gr; g.fillRect(0,0,64,64);
  var tex=new THREE.CanvasTexture(c);
  for(var k=0;k<26;k++){
    var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    sp.visible=false; sp.userData.life=0; scene.add(sp); flames.push(sp);
  }
})();
function spawnFlames(){
  var spec=CARS[selCar], pScale=typeof gfxRuntime!=='undefined'?gfxRuntime.particleScale:1;
  flames.forEach(function(sp){
    if(sp.userData.life<=0&&Math.random()<0.6*pScale){
      sp.userData.life=rand(0.14,0.3);
      sp.position.set(P.x+(Math.random()<0.5?-1:1)*(spec.w/2-0.32)+rand(-0.05,0.05),0.3+P.y,spec.l/2+0.25);
      var fs=P.stage2?0.85:0.55;
      sp.scale.set(fs,fs,1); sp.visible=true;
    }
  });
}
/* tyre smoke while drifting (pooled sprites) */
var smoke=[];
(function(){
  var c=document.createElement('canvas'); c.width=c.height=64;
  var g=c.getContext('2d');
  var gr=g.createRadialGradient(32,32,3,32,32,30);
  gr.addColorStop(0,'rgba(235,235,235,0.75)'); gr.addColorStop(0.55,'rgba(200,200,200,0.35)'); gr.addColorStop(1,'rgba(190,190,190,0)');
  g.fillStyle=gr; g.fillRect(0,0,64,64);
  var tex=new THREE.CanvasTexture(c);
  for(var k=0;k<30;k++){
    var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,opacity:0}));
    sp.visible=false; sp.userData.life=0; scene.add(sp); smoke.push(sp);
  }
})();
function spawnSmoke(){
  var spec=CARS[selCar], pScale=typeof gfxRuntime!=='undefined'?gfxRuntime.particleScale:1;
  smoke.forEach(function(sp){
    if(sp.userData.life<=0&&Math.random()<0.55*pScale){
      sp.userData.life=rand(0.45,0.85);
      sp.userData.maxLife=sp.userData.life;
      sp.position.set(P.x+(Math.random()<0.5?-1:1)*(spec.w/2-0.18)+rand(-0.08,0.08),0.32+P.y,spec.l/2-0.75);
      var ss=rand(0.55,0.9); sp.scale.set(ss,ss,1); sp.visible=true;
    }
  });
}
function updateSmoke(dt){
  smoke.forEach(function(sp){
    if(sp.userData.life>0){
      sp.userData.life-=dt;
      sp.position.z+=(P.speed*0.42+4.5)*dt;
      sp.position.y+=dt*0.85;
      sp.position.x-=P.steer*dt*1.6;
      var sc=sp.scale.x+dt*2.6; sp.scale.set(sc,sc,1);
      sp.material.opacity=0.5*clamp(sp.userData.life/(sp.userData.maxLife||1),0,1);
      if(sp.userData.life<=0){ sp.visible=false; sp.material.opacity=0; }
    }
  });
}
function updateFlames(dt){
  flames.forEach(function(sp){
    if(sp.userData.life>0){
      sp.userData.life-=dt;
      sp.position.z+=(P.speed*0.55+7)*dt;
      var s=sp.scale.x+dt*2.4; sp.scale.set(s,s,1);
      sp.material.opacity=clamp(sp.userData.life*3.4,0,1);
      if(sp.userData.life<=0) sp.visible=false;
    }
  });
}

/* ---------------- Main loop (fixed-step physics) ---------------- */
var lastT=performance.now(),lastRenderT=lastT,acc=0,fpsFrames=0,fpsTimer=lastT;
var STEP=1/120;
function frame(now){
  requestAnimationFrame(frame);
  try{
    var dt=Math.min((now-lastT)/1000,0.1); lastT=now;
    if(typeof tiltSteering!=='undefined'&&tiltSteering) tiltSteering.update(performance.now());
    if(state==='countdown'){
      var goAt=mode==='online'?onlineRace.goAt:null;
      var waiting=mode==='online'&&(goAt===null||onlineRace.awaitingAck&&now>=goAt);
      if(mode==='online') countdownT=waiting?ONLINE_COUNTDOWN/1000:(goAt-now)/1000;
      else if(!document.hidden&&!(window.ApexMobile&&window.ApexMobile.isPortrait())) countdownT-=dt;
      var n=mode==='online'?Math.ceil(countdownT):Math.ceil(countdownT-0.6);
      var cd=$('countdown');
      if(waiting){ cd.textContent='Ready…'; }
      else if(n>0){ cd.textContent=Math.min(3,n); }
      else if(mode!=='online'&&countdownT>0){ cd.textContent='GO'; cd.style.color='#7ee08a'; }
      else{
        cd.textContent='GO'; cd.style.color='#7ee08a';
        if(mode==='online') dt=Math.min(dt,Math.max(0,-countdownT));
        else{ cd.style.display='none'; cd.style.color='#fff'; }
        state='racing'; blip(1046,0.3,'triangle',0.16);
        toast(roadType==='snake'?'Winding road: drift the turns, mind the rail':(mode==='single'?'Free run: grab canisters, burn nitro':DIFFS[difficulty].label+' rivals will not wait for you'),2.2);
      }
      if(!waiting&&n!==frame._lastN&&n>=1&&n<=3){ frame._lastN=n; blip(440,0.14,'square',0.08); }
      /* revving allowed, no movement */
      P.speed=0;
      bots.forEach(placeActor); traffic.forEach(placeActor);
      pickups.forEach(function(p){
        var cpt=trackPoint(p.dist,p.x);
        p.mesh.position.set(cpt.x,0,cpt.z);
        p.mesh.visible=Math.abs(p.dist-P.dist)<430;
      });
      if(state==='countdown') updateRemote(dt,now);
    }
    if(state==='racing'){
      if(mode==='online'&&now-onlineRace.goAt>=600) $('countdown').style.display='none';
      updateRemote(dt,now);
      acc+=dt;
      var guard=0;
      while(acc>=STEP&&guard<14){
        raceTime+=STEP;
        updatePlayer(STEP);
        if(mode!=='online'||isHost) updateBots(STEP);
        updateTraffic(STEP);
        updatePickups(STEP);
        checkCollisions();
        if(mode==='elimination'&&state==='racing'){
          elimTimer-=STEP;
          if(elimTimer<=0){ elimTimer+=30; eliminateLastRacer(); }
        }
        acc-=STEP; guard++;
      }
      if(guard>=14) acc=0; /* drop backlog instead of spiralling */
      if(eventCd>0) eventCd-=dt;
      P.score+=P.speed*dt*0.6*(P.boosting?(P.stage2?3:2):1);
      var gmNow=GAME_MODES[mode];
      if(gmNow&&!gmNow.endless&&!P.finished&&P.dist>=activeRaceDist()){
        P.finished=true; P.finishTime=raceTime;
        if(mode==='online') sendOnlinePosition(now);
        finishRace();
      }
      updateHUD();
    }
    if(state==='finished') updateRemote(dt,now);
    if(toastTimer>0){ toastTimer-=dt; if(toastTimer<=0){ $('toast').style.opacity='0'; $('toast').classList.remove('active'); } }
    updateFlames(dt);
    updateSmoke(dt);
    var minRenderInterval=(typeof gfxSettings!=='undefined'&&gfxSettings.fpsLimit>0)?(1000/gfxSettings.fpsLimit)-1.5:0;
    if(minRenderInterval<=0||now-lastRenderT>=minRenderInterval){
      var renderDt=now-lastRenderT;
      lastRenderT=now;
      updateVehicleHeadlights();
      updateWorld(dt,now);
      renderer.render(scene,camera);
      if(typeof sampleAutoGfx==='function') sampleAutoGfx(renderDt,now);
      fpsFrames++;
      if(now-fpsTimer>=500){
        if(typeof gfxSettings!=='undefined'&&gfxSettings.showFps){
          var fc=$('fpsCounter');
          if(fc){ fc.hidden=false; fc.textContent=Math.round(fpsFrames*1000/(now-fpsTimer))+' FPS · '+gfxActiveTier.toUpperCase(); }
        }
        fpsFrames=0; fpsTimer=now;
      }
    }
    /* engine, spatial opponent, SFX & environmental audio */
    if(typeof updateAudio==='function') updateAudio(dt);
  }catch(err){
    var b=$('errbox'); b.style.display='block';
    b.textContent='The game hit a problem: '+err.message+'. Reloading usually fixes it.';
  }
}

/* ---------------- Input ---------------- */
var KEYMAP={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'nitro',KeyN:'nitro',ShiftLeft:'drift',ShiftRight:'drift'};
var activeKeys=new Set(),touchPointers=new Map();
function drivingInputAllowed(){
  return !document.hidden&&!(window.ApexMobile&&window.ApexMobile.isPortrait())&&
    (state==='racing'||state==='countdown')&&!$('pauseSheet').classList.contains('open');
}
function updateAction(action){
  var held=false;
  activeKeys.forEach(function(code){ if(KEYMAP[code]===action) held=true; });
  touchPointers.forEach(function(btn){ if(btn.dataset.k===action) held=true; });
  keys[action]=held;
}
function triggerNitro(){
  if(!drivingInputAllowed()) return;
  if(P.nitroActive||P.overheated||P.nitro<=0.01) return;
  if(!(keys.gas||P.speed>4)) return;
  P.nitroActive=true;
}
document.addEventListener('keydown',function(e){
  if(e.target&&e.target.tagName==='INPUT') return;
  if(window.ApexMobile&&window.ApexMobile.isPortrait()) return;
  initAudio();
  if(KEYMAP[e.code]&&drivingInputAllowed()){
    e.preventDefault();
    activeKeys.add(e.code);
    updateAction(KEYMAP[e.code]);
    if(KEYMAP[e.code]==='nitro'&&!e.repeat) triggerNitro();
  }
  if(e.repeat) return;
  if(e.code==='KeyC') cycleCam();
  if(e.code==='KeyP'||e.code==='Escape') togglePause();
  if(e.code==='KeyM') toggleMute();
});
document.addEventListener('keyup',function(e){
  if(!activeKeys.delete(e.code)) return;
  updateAction(KEYMAP[e.code]);
  e.preventDefault();
});
function releaseTouch(pointer){
  var btn=touchPointers.get(pointer);
  if(!btn) return;
  touchPointers.delete(pointer);
  btn.classList.toggle('held',Array.from(touchPointers.values()).includes(btn));
  updateAction(btn.dataset.k);
}
function clearAllInputs(keepMotion){
  if(typeof tiltSteering!=='undefined'&&tiltSteering) tiltSteering.clear(keepMotion===true);
  activeKeys.clear();
  var pointers=Array.from(touchPointers);
  touchPointers.clear();
  pointers.forEach(function(entry){
    var btn=entry[1];
    btn.classList.remove('held');
    if(btn.hasPointerCapture&&btn.hasPointerCapture(entry[0])) btn.releasePointerCapture(entry[0]);
  });
  Object.keys(keys).forEach(function(k){ keys[k]=false; });
}
window.addEventListener('blur',clearAllInputs);
window.addEventListener('pagehide',clearAllInputs);
/* Reset held controls immediately. The motion controller compares the
   actual screen angle and discards readings only when their axes change. */
function clearDisplayInputs(){ clearAllInputs(true); }
window.addEventListener('apexfullscreenchange',clearDisplayInputs);
window.addEventListener('orientationchange',clearDisplayInputs);
if(screen.orientation&&screen.orientation.addEventListener) screen.orientation.addEventListener('change',clearDisplayInputs);
window.addEventListener('apexorientationchange',function(){
  clearDisplayInputs();
  if(window.ApexMobile.isPortrait()&&state==='racing'&&mode!=='online') togglePause(true);
});
document.addEventListener('visibilitychange',function(){
  clearAllInputs();
  if(document.hidden&&state==='racing'&&mode!=='online') togglePause(true);
});
document.querySelectorAll('.tbtn').forEach(function(btn){
  btn.addEventListener('pointerdown',function(e){
    if(e.button!==0||!drivingInputAllowed()||touchPointers.has(e.pointerId)) return;
    e.preventDefault();
    initAudio();
    touchPointers.set(e.pointerId,btn);
    btn.classList.add('held');
    updateAction(btn.dataset.k);
    if(btn.dataset.k==='nitro') triggerNitro();
    try{ btn.setPointerCapture(e.pointerId); }catch(err){}
  });
  btn.addEventListener('lostpointercapture',function(e){ releaseTouch(e.pointerId); });
  btn.addEventListener('contextmenu',function(e){ e.preventDefault(); });
});
['pointerup','pointercancel'].forEach(function(event){
  window.addEventListener(event,function(e){ releaseTouch(e.pointerId); },true);
});
function cycleCam(){
  camMode=(camMode+1)%3;
  toast(['Chase camera','Low camera','Hood camera'][camMode],1);
}
function toggleMute(){
  audioSettings.muted=!audioSettings.muted;
  muted=audioSettings.muted;
  saveAudioSettings();
  applyAudioVolumes();
  $('btnSound').textContent=muted?'✕':'♪';
  if($('btnSettingsMute')) $('btnSettingsMute').textContent=muted?'Mute All: On':'Mute All: Off';
  toast(muted?'Sound off':'Sound on',0.9);
}
function togglePause(force){
  if(mode==='online'&&state==='racing'){
    /* This menu cannot pause the other peer's clock or physics. */
    clearAllInputs();
    if(force===true) return;
    var open=$('pauseSheet').classList.toggle('open');
    $('pauseInfo').textContent='Online race continues';
    $('btnEndRun').style.display='none';
    if(isTouch) $('touch').classList.toggle('on',!open);
    return;
  }
  if(state==='racing'){
    clearAllInputs();
    state='paused';
    $('pauseInfo').textContent=(mode==='single'?'Free run':'Race')+' · '+(roadType==='snake'?'Winding road':'Straight run')+' · '+(P.dist/1000).toFixed(2)+' km · Score '+Math.floor(P.score).toLocaleString();
    $('pauseSheet').classList.add('open');
    $('btnEndRun').style.display=mode==='single'?'':'none';
    $('touch').classList.remove('on');
    if(engineGain) engineGain.gain.value=0;
  }else if(state==='paused'&&force!==true){
    state='racing';
    $('pauseSheet').classList.remove('open');
    if(isTouch) $('touch').classList.add('on');
    lastT=performance.now();
  }
}

/* ---------------- Mobile tilt steering ---------------- */
var TILT_STORAGE_KEY='apexlane.steering.v1';
var TILT_DEFAULTS={mode:'touch',sensitivity:1,deadZone:3,smoothing:55,limit:1};
var TILT_RANGES={sensitivity:[0.5,2],deadZone:[0,10],smoothing:[20,140],limit:[0.4,1]};
function tiltPreferences(value){
  var settings=Object.assign({},TILT_DEFAULTS);
  if(!value||typeof value!=='object') return settings;
  if(['touch','gyro','hybrid'].includes(value.mode)) settings.mode=value.mode;
  Object.keys(TILT_RANGES).forEach(function(key){
    if(Number.isFinite(value[key])) settings[key]=clamp(value[key],TILT_RANGES[key][0],TILT_RANGES[key][1]);
  });
  return settings;
}
function screenTilt(beta,gamma,angle){
  if(!Number.isFinite(beta)||!Number.isFinite(gamma)||Math.abs(beta)>180||Math.abs(gamma)>90
    ||!Number.isFinite(angle)||angle%90!==0) return null;
  var rad=Math.PI/180,b=beta*rad,g=gamma*rad,a=angle*rad;
  /* Project world down onto the screen's right edge. Orientation uses
     intrinsic Z-X'-Y'' axes. World up in the device frame has x=-cos(b)sin(g)
     and y=sin(b). Screen right in device axes is [cos(a),-sin(a)]. */
  var down=Math.cos(b)*Math.sin(g)*Math.cos(a)+Math.sin(b)*Math.sin(a);
  return Math.asin(clamp(down,-1,1))/rad;
}
function landscapeSensorAngle(screenOrientation,legacyAngle){
  if(screenOrientation&&Number.isFinite(screenOrientation.angle)
    &&(/^landscape-/.test(screenOrientation.type)||Math.abs(screenOrientation.angle%180)===90)){
    var angle=screenOrientation.angle;
    if(angle%90===0) return (angle%360+360)%360;
  }
  if(Number.isFinite(legacyAngle)&&Math.abs(legacyAngle)===90) return (legacyAngle+360)%360;
  return null;
}
function createTiltModel(){
  var neutral=null,windowStart=null,average=0,count=0,raw=null,lastAt=0,filtered=0;
  function clear(recalibrate){
    raw=null; filtered=0; windowStart=null; count=0;
    if(recalibrate) neutral=null;
  }
  function sample(tilt,now,observedAt){
    if(!Number.isFinite(tilt)){ clear(false); return; }
    raw=tilt; lastAt=now;
    if(neutral!==null) return;
    if(windowStart===null||Math.abs(tilt-average)>3){
      windowStart=observedAt===undefined?now:observedAt; average=tilt; count=1;
    }else{
      average+=(tilt-average)/++count;
    }
  }
  function freshFor(tilt,settings){
    /* Some browsers emit only on a meaningful change. Allow more quiet
       time near centre, but never keep steering on a deflected old sample. */
    return neutral===null||Math.abs(tilt-neutral)<=settings.deadZone?2500:650;
  }
  function ready(now,settings){
    if(raw===null) return false;
    if(now-lastAt>freshFor(raw,settings)){ clear(false); return false; }
    if(neutral===null&&now-windowStart>=140) neutral=average;
    return neutral!==null;
  }
  function step(dt,settings){
    if(raw===null||neutral===null) return 0;
    var offset=raw-neutral;
    var target=Math.sign(offset)*Math.min(settings.limit,Math.max(0,Math.abs(offset)-settings.deadZone)*settings.sensitivity/28);
    var change=(target-filtered)*(1-Math.exp(-dt*1000/settings.smoothing));
    filtered=clamp(filtered+clamp(change,-8*dt,8*dt),-settings.limit,settings.limit);
    if(target===0&&Math.abs(filtered)<0.005) filtered=0;
    return filtered;
  }
  return {sample:sample,ready:ready,step:step,clear:clear,freshFor:freshFor,
    neutral:function(){ return neutral; },
    centerOutput:function(){ filtered=0; }};
}

/* Motion fallback uses gravity plus proper acceleration where the browser
   exposes it. Subtract linear acceleration when available. Correct iOS
   CoreMotion's down-vector convention to match Chromium's up vector. */
function gravityVector(total,linear){
  function valid(v){ return v&&[v.x,v.y,v.z].every(Number.isFinite); }
  if(!valid(total)) return null;
  var vector=valid(linear)?[total.x-linear.x,total.y-linear.y,total.z-linear.z]:[total.x,total.y,total.z];
  var size=Math.hypot(vector[0],vector[1],vector[2]);
  return size>=5&&size<=15?vector.map(function(value){ return value/size; }):null;
}
function gravityScreenTilt(vector,angle,polarity){
  if(!vector||!Number.isFinite(angle)||angle%90!==0) return null;
  var a=angle*Math.PI/180;
  return Math.asin(clamp(polarity*(vector[1]*Math.sin(a)-vector[0]*Math.cos(a)),-1,1))*180/Math.PI;
}
function motionPolarity(vector,raw,fallback){
  if(!vector||!raw||!Number.isFinite(raw.beta)||!Number.isFinite(raw.gamma)) return fallback;
  var b=raw.beta*Math.PI/180,g=raw.gamma*Math.PI/180;
  var dot=-vector[0]*Math.cos(b)*Math.sin(g)+vector[1]*Math.sin(b)+vector[2]*Math.cos(b)*Math.cos(g);
  return Math.abs(dot)>=0.8?Math.sign(dot):fallback;
}
function tiltEventTime(timestamp,now,origin){
  if(!Number.isFinite(timestamp)||timestamp<=0) return now;
  var at=timestamp>1e12?timestamp-origin:timestamp;
  return !Number.isFinite(at)||at>now+20||now-at>650?null:Math.min(now,at);
}
function tiltSource(api,exposed,type){
  var permission=!exposed?'missing':api&&typeof api.requestPermission==='function'?'prompt':'managed';
  return {api:api,type:type,permission:permission,listening:false,last:null,events:[],issue:'waiting',error:''};
}
function tiltPolicyBlocked(){
  var policy=document.permissionsPolicy||document.featurePolicy;
  if(!policy||typeof policy.features!=='function') return false;
  var known=policy.features();
  return ['accelerometer','gyroscope'].some(function(name){
    return known.includes(name)&&!policy.allowsFeature(name);
  });
}

function setupTiltSteering(){
  var selector=$('steeringMode'),enable=$('steeringEnable'),recalibrate=$('steeringCalibrate');
  var pauseCalibrate=$('pauseSteeringCalibrate'),status=$('steeringStatus'),tuning=$('steeringTuning');
  var diagnostics=$('steeringDiagnostics'),values={};
  ['permission','availability','frequency','raw','screen','calibration','input','mode','fallback'].forEach(function(key){
    values[key]=$('tilt-info-'+key);
  });
  var meter=$('tilt-indicator');
  var settings;
  try{ settings=tiltPreferences(JSON.parse(localStorage.getItem(TILT_STORAGE_KEY))); }
  catch(e){ settings=tiltPreferences(); }
  var blocked=tiltPolicyBlocked();
  var orientation=tiltSource(window.DeviceOrientationEvent,
    typeof window.DeviceOrientationEvent==='function'||'ondeviceorientation' in window,'deviceorientation');
  var motion=tiltSource(window.DeviceMotionEvent,
    typeof window.DeviceMotionEvent==='function'||'ondevicemotion' in window,'devicemotion');
  var sources=[orientation,motion],pageActive=true,angle=null,lastLandscape=null;
  var active=false,fallbackOverride=false,applied=null,model=createTiltModel(),raw=null,rawAt=-Infinity;
  var lastUpdate=null,lastDisplay=-Infinity,waitedAt=performance.now(),output=0;
  var reportedPermissions={},permissionCheck=0;
  function checkBrowserPermissions(){
    if(!window.isSecureContext||blocked||!sources.some(function(source){ return source.permission==='managed'; })
      ||!navigator.permissions||typeof navigator.permissions.query!=='function') return;
    var check=++permissionCheck;
    ['accelerometer','gyroscope'].forEach(function(name){
      try{
        navigator.permissions.query({name:name}).then(function(result){
          if(check===permissionCheck) reportedPermissions[name]=result.state;
        }).catch(function(){});
      }catch(error){}
    });
  }
  var polarity=/iPhone|iPad|iPod/i.test(navigator.userAgent)
    ||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?-1:1;
  selector.value=settings.mode;
  function save(){
    try{ localStorage.setItem(TILT_STORAGE_KEY,JSON.stringify(settings)); }catch(e){}
  }
  function permits(source){ return source.permission==='granted'||source.permission==='managed'; }
  function canRead(){
    return window.isSecureContext&&!blocked&&settings.mode!=='touch'&&pageActive&&!document.hidden
      &&!window.ApexMobile.isPortrait()&&(state==='menu'||drivingInputAllowed());
  }
  function updateListeners(want){
    sources.forEach(function(source){
      var listen=want&&permits(source);
      if(listen===source.listening) return;
      source.listening=listen;
      if(listen){
        source.issue='waiting';
        window.addEventListener(source.type,source.handler);
      }else{
        window.removeEventListener(source.type,source.handler);
        source.last=null;
      }
    });
  }
  function discardSamples(recenter){
    sources.forEach(function(source){ source.last=null; source.issue='waiting'; });
    applied=null;
    model.clear(recenter);
    raw=null; rawAt=-Infinity;
    waitedAt=performance.now();
  }
  function clear(keepReading){
    active=false; fallbackOverride=false; output=0;
    if(keepReading) model.centerOutput();
    else discardSamples(false);
    $('touch').classList.remove('gyro-only');
  }
  function receive(source,event){
    if(!source.listening||!canRead()) return;
    var now=performance.now(),at=tiltEventTime(event.timeStamp,now,performance.timeOrigin);
    source.events.push(now);
    if(source.events.length>150) source.events.shift();
    if(at===null||source.last&&at<source.last.at){ source.issue='delayed'; return; }
    if(source===orientation){
      raw={alpha:event.alpha,beta:event.beta,gamma:event.gamma}; rawAt=at;
    }
    var sensed=landscapeSensorAngle(screen.orientation,window.orientation),tilt=null;
    if(sensed!==null&&sensed===angle){
      if(source===orientation) tilt=screenTilt(event.beta,event.gamma,sensed);
      else{
        var vector=gravityVector(event.accelerationIncludingGravity,event.acceleration);
        if(vector&&Math.abs(at-rawAt)<150) polarity=motionPolarity(vector,raw,polarity);
        tilt=gravityScreenTilt(vector,sensed,polarity);
      }
    }
    if(tilt===null){
      source.last=null;
      source.issue=sensed===null||sensed!==angle?'angle':'invalid';
    }else{
      source.last={tilt:tilt,at:at,angle:sensed};
      source.issue='ready';
    }
  }
  orientation.handler=function(event){ receive(orientation,event); };
  motion.handler=function(event){ receive(motion,event); };
  function pick(now){
    function fresh(source){
      var reading=source.last;
      if(!reading||reading.angle!==angle) return null;
      return now-reading.at<=model.freshFor(reading.tilt,settings)?reading:null;
    }
    var a=fresh(orientation),b=fresh(motion);
    /* Orientation is the cleaner signal while updates arrive. During
       change-only pauses use the regular gravity feed, if available. */
    if(a&&(!b||now-a.at<=250)) return {reading:a,label:'Orientation'};
    return b?{reading:b,label:'Motion gravity'}:null;
  }
  function permissionLabel(source){
    return {missing:'API unavailable',managed:'Browser-managed',prompt:'Prompt needed',
      pending:'Requesting',granted:'Granted',denied:'Denied',error:source.error||'Request failed'}[source.permission];
  }
  function showDiagnostics(now,chosen,message,usingButtons){
    if(!diagnostics.open||state!=='menu'||$('menu').dataset.view!=='steering'||now-lastDisplay<100) return;
    lastDisplay=now;
    function show(key,text){ if(values[key].textContent!==text) values[key].textContent=text; }
    function count(source){ return source.events.filter(function(at){return now-at<1000;}).length; }
    function num(x){ return Number.isFinite(x)?x.toFixed(1)+'°':'null'; }
    show('permission',!window.isSecureContext?'HTTPS required':blocked?'Blocked by page policy':
      'Orientation: '+permissionLabel(orientation)+' / Motion: '+permissionLabel(motion)+
      Object.keys(reportedPermissions).map(function(name){ return ' · '+name+' '+reportedPermissions[name]; }).join(''));
    function availability(source){
      if(source.permission==='missing') return 'API unavailable';
      if(source.issue==='invalid') return 'Invalid values';
      if(source.issue==='delayed') return 'Delayed event';
      if(source.last) return now-source.last.at>model.freshFor(source.last.tilt,settings)?'Stale':'Receiving';
      return 'No usable readings';
    }
    show('availability','Orientation: '+availability(orientation)+' / Motion: '+availability(motion)+(chosen?' · '+chosen.label:''));
    show('frequency',count(orientation)+' Hz orientation / '+count(motion)+' Hz motion');
    show('raw',raw?'α '+num(raw.alpha)+' · β '+num(raw.beta)+' · γ '+num(raw.gamma):'Waiting for orientation data');
    show('screen',window.ApexMobile.isPortrait()?'Portrait':
      angle===null?'Landscape angle unknown':(angle===90?'Landscape left':angle===270?'Landscape right':'Landscape')+' ('+angle+'°)');
    show('calibration',model.neutral()===null?'Waiting for neutral':
      num(model.neutral())+' neutral'+(chosen?' · '+num(chosen.reading.tilt-model.neutral())+' from neutral':''));
    show('input',output.toFixed(2));
    show('mode',settings.mode==='touch'||!active?'Touch':settings.mode==='gyro'?'Gyroscope':usingButtons?'Hybrid · arrows':'Hybrid · tilt');
    show('fallback',active||settings.mode==='touch'?'—':message);
    meter.setAttribute('aria-valuenow',output.toFixed(2));
    meter.style.setProperty('--tilt-marker',(50+output*50)+'%');
  }
  function update(now){
    var dt=lastUpdate===null?0:clamp((now-lastUpdate)/1000,0,0.05);
    lastUpdate=now;
    var nextAngle=window.ApexMobile.isPortrait()?null:landscapeSensorAngle(screen.orientation,window.orientation);
    if(nextAngle!==angle){
      if(nextAngle!==null&&lastLandscape!==null&&nextAngle!==lastLandscape) discardSamples(true);
      else if(window.ApexMobile.isPortrait()) discardSamples(false);
      angle=nextAngle;
      if(angle!==null) lastLandscape=angle;
    }
    var selected=settings.mode!=='touch',canCollect=canRead(),chosen=canCollect&&angle!==null?pick(now):null;
    updateListeners(canCollect);
    if(chosen&&chosen.reading!==applied){
      applied=chosen.reading;
      model.sample(applied.tilt,applied.at,now);
    }else if(!chosen&&applied){
      applied=null;
      model.clear(false);
    }
    var pressed=keys.left||keys.right;
    if(!active&&pressed) fallbackOverride=true;
    if(!pressed) fallbackOverride=false;
    active=!!chosen&&model.ready(now,settings);
    if(state==='menu') output=active?model.step(dt,settings):0;
    var denied=sources.some(function(source){return source.permission==='denied'||source.permission==='error';});
    var waiting=sources.some(function(source){return source.permission==='prompt';});
    var requesting=sources.some(function(source){return source.permission==='pending';});
    var anyAPI=sources.some(function(source){return source.permission!=='missing';});
    var anyAllowed=sources.some(permits);
    var reportedBlocked=Object.values(reportedPermissions).includes('denied');
    var extra=' Open this page directly and allow Motion Sensors in browser/site settings if offered.';
    var message='Touch steering active.';
    if(selected){
      if(!window.isSecureContext) message='Motion requires HTTPS. Open the secure game page. Using Touch.';
      else if(blocked) message='Motion is blocked by this page’s permissions policy. Open the game directly. Using Touch.';
      else if(!anyAPI) message='This browser exposes neither motion event API. Try another mobile browser. Using Touch.';
      else if(angle===null) message='Landscape angle unavailable. Rotate the phone and unlock auto-rotation if needed. Using Touch.';
      else if(active) message='Tilt ready · '+chosen.label+'. Recalibrate if your grip changes.';
      else if(!anyAllowed&&requesting) message='Waiting for motion permission…';
      else if(!anyAllowed&&waiting) message='Tap Enable Motion Sensors and allow access. Using Touch.';
      else if(!anyAllowed&&denied) message='Motion access was denied or the request failed.'+extra+' Using Touch.';
      else if(!canCollect) message='Sensor steering is suspended. It will resume with a fresh reading.';
      else if(chosen) message='Hold the phone steady to calibrate. Using Touch.';
      else if(reportedBlocked) message='The browser reports motion access blocked.'+extra+' Using Touch.';
      else if(sources.some(function(source){return source.issue==='invalid';}))
        message='Motion events arrived with null or invalid readings.'+extra+' Using Touch.';
      else if(sources.some(function(source){return source.issue==='delayed';}))
        message='Delayed motion readings were ignored. Tilt again. Using Touch.';
      else if(sources.some(function(source){return source.last!==null;}))
        message='The last usable sensor reading is stale. Tilt again. Using Touch.';
      else if(now-waitedAt>1800)
        message='No usable motion reading: no sensor events received.'+extra+' Using Touch.';
      else message='Waiting for sensor readings. Hold the phone steady. Using Touch.';
    }
    $('touch').classList.toggle('gyro-only',settings.mode==='gyro'&&active&&!fallbackOverride);
    if(status.textContent!==message) status.textContent=message;
    var hideEnable=!selected||!window.isSecureContext||blocked||!anyAPI;
    if(enable.hidden!==hideEnable) enable.hidden=hideEnable;
    if(enable.disabled!==requesting) enable.disabled=requesting;
    var disableRecalibrate=!selected||!anyAllowed||blocked||!window.isSecureContext;
    if(recalibrate.disabled!==disableRecalibrate) recalibrate.disabled=disableRecalibrate;
    if(pauseCalibrate.hidden!==disableRecalibrate) pauseCalibrate.hidden=disableRecalibrate;
    if(tuning.hidden===selected) tuning.hidden=!selected;
    showDiagnostics(now,chosen,message,pressed);
  }

  enable.addEventListener('click',function(){
    if(settings.mode==='touch'||blocked||!window.isSecureContext) return;
    checkBrowserPermissions();
    var requestable=sources.filter(function(source){
      return source.api&&typeof source.api.requestPermission==='function'
        &&source.permission!=='granted'&&source.permission!=='pending';
    });
    if(!requestable.length&&!active){
      updateListeners(false);
      discardSamples(false);
    }
    requestable.forEach(function(source){
      source.permission='pending';
      function finish(result,error){
        source.permission=result; source.error=error||'';
        if(result==='granted') waitedAt=performance.now();
        update(performance.now());
      }
      /* Invoke both calls directly in this gesture. Awaiting the first
         before requesting the other can lose Safari's user activation. */
      try{
        Promise.resolve(source.api.requestPermission()).then(function(result){
          finish(result==='granted'?'granted':'denied');
        },function(error){ finish('error',error&&error.name); });
      }catch(error){ finish('error',error&&error.name); }
    });
    update(performance.now());
  });
  selector.addEventListener('change',function(){
    settings=tiltPreferences(Object.assign({},settings,{mode:selector.value}));
    save(); discardSamples(true);
    if(settings.mode!=='touch') checkBrowserPermissions();
    update(performance.now());
  });
  [recalibrate,pauseCalibrate].forEach(function(button){
    button.addEventListener('click',function(){
      /* Keep the current fresh pose as the seed for change-only sensors. */
      var reading=pick(performance.now());
      discardSamples(true);
      if(reading){
        var source=reading.label==='Orientation'?orientation:motion;
        source.last=reading.reading;
        source.issue='ready';
      }
      update(performance.now());
      if(button===pauseCalibrate) toast('Hold the phone steady, then resume.',2);
    });
  });
  Object.keys(TILT_RANGES).forEach(function(key){
    var input=$('tilt-'+key),value=$('tilt-'+key+'-value');
    function show(){
      input.value=key==='limit'?settings[key]*100:settings[key];
      value.textContent=input.value+({sensitivity:'×',deadZone:'°',smoothing:' ms',limit:'%'}[key]);
    }
    input.addEventListener('input',function(){
      settings[key]=clamp(+input.value/(key==='limit'?100:1),TILT_RANGES[key][0],TILT_RANGES[key][1]);
      save(); show();
    });
    show();
  });
  window.addEventListener('pagehide',function(){ pageActive=false; clear(false); updateListeners(false); });
  window.addEventListener('pageshow',function(){ pageActive=true; });
  if(settings.mode!=='touch') checkBrowserPermissions();
  update(performance.now());
  return {
    update:update,
    clear:clear,
    steer:function(dt,manual,pressed){
      if(!active||!canRead()) return output=manual;
      if(pressed&&(settings.mode==='hybrid'||fallbackOverride)){
        model.centerOutput(); return output=manual;
      }
      return output=model.step(dt,settings);
    }
  };
}
var tiltSteering=isTouch?setupTiltSteering():null;
/* ---------------- UI wiring ---------------- */
var OPT_NOTES={
 rookie:'<b>Rookie bots</b> make mistakes and rarely touch nitro. Learn the road here.',
 pro:'<b>Pro bots</b> pick clean lines, draft and defend. A real race.',
 legend:'<b>Legend bots</b> hunt your slipstream, defend their line and save nitro for the kill.'
};
var NITRO_NOTES={
 street:' <b>Street nitro</b> is gentle and never overheats.',
 pro:' <b>Pro nitro</b> is balanced, with a stage 2 overdrive.',
 overdrive:' <b>Overdrive nitro</b> is violent, but long burns overheat it.'
};
var ROAD_NOTES={
 straight:'<b>Straight run</b> is the classic expressway. ',
 snake:'<b>Winding road</b> (serpentine) curves left and right in S-bends. Brake or <b>drift the turns</b> (Shift / DRIFT), or the bend throws you at the rail. '
};
function refreshOptNote(){
  $('optNote').innerHTML=ROAD_NOTES[roadType]+OPT_NOTES[difficulty]+NITRO_NOTES[nitroMode];
}
function setTrack(id,keepRoad){
  trackId=Object.hasOwn(TRACKS,id)?id:'horizon';
  document.querySelectorAll('#trackPick button').forEach(function(x){
    x.classList.toggle('on',x.dataset.track===trackId);
  });
  if(!keepRoad) setRoadType(currentTrack().defaultRoad);
  if(typeof applyEnv==='function') applyEnv(envName);
}
document.querySelectorAll('#trackPick button').forEach(function(b){
  b.addEventListener('click',function(){
    setTrack(b.dataset.track,false);
    initAudio(); blip(680,0.07,'triangle',0.1);
  });
});
function setRoadType(r){
  roadType=(r==='snake')?'snake':'straight';
  document.querySelectorAll('#roadPick button').forEach(function(x){
    var on=x.dataset.road===roadType;
    x.classList.toggle('on',on);
    x.setAttribute('aria-pressed',on?'true':'false');
  });
  refreshOptNote();
}
document.querySelectorAll('#roadPick button').forEach(function(b){
  b.addEventListener('click',function(){
    setRoadType(b.dataset.road);
    initAudio(); blip(roadType==='snake'?760:560,0.07,'triangle',0.1);
  });
});
document.querySelectorAll('#diffPick button').forEach(function(b){
  b.addEventListener('click',function(){
    difficulty=b.dataset.diff;
    document.querySelectorAll('#diffPick button').forEach(function(x){ x.classList.toggle('on',x===b); });
    refreshOptNote(); initAudio(); blip(600,0.06);
  });
});
document.querySelectorAll('#nitroPick button').forEach(function(b){
  b.addEventListener('click',function(){
    nitroMode=b.dataset.nitro;
    document.querySelectorAll('#nitroPick button').forEach(function(x){ x.classList.toggle('on',x===b); });
    refreshOptNote(); initAudio(); whoosh(nitroMode==='overdrive');
  });
});
function refreshGfxUI(){
  document.querySelectorAll('#gfxQualPick button').forEach(function(x){ x.classList.toggle('on',x.dataset.gfxq===gfxSettings.quality); });
  document.querySelectorAll('#gfxFpsPick button').forEach(function(x){ x.classList.toggle('on',+x.dataset.gfxfps===gfxSettings.fpsLimit); });
  document.querySelectorAll('#gfxShowFpsPick button').forEach(function(x){ x.classList.toggle('on',(+x.dataset.gfxsfps===1)===gfxSettings.showFps); });
}
document.querySelectorAll('#gfxQualPick button').forEach(function(b){
  b.addEventListener('click',function(){ setGfxQuality(b.dataset.gfxq); refreshGfxUI(); blip(620,0.06); });
});
document.querySelectorAll('#gfxFpsPick button').forEach(function(b){
  b.addEventListener('click',function(){ gfxSettings.fpsLimit=+b.dataset.gfxfps; saveGfxSettings(); refreshGfxUI(); blip(620,0.06); });
});
document.querySelectorAll('#gfxShowFpsPick button').forEach(function(b){
  b.addEventListener('click',function(){
    gfxSettings.showFps=+b.dataset.gfxsfps===1; saveGfxSettings();
    var fc=$('fpsCounter'); if(fc) fc.hidden=!gfxSettings.showFps;
    refreshGfxUI(); blip(620,0.06);
  });
});
if($('btnResetGfx')) $('btnResetGfx').addEventListener('click',function(){ resetGfxSettings(); refreshGfxUI(); blip(540,0.08); });
refreshGfxUI();
document.querySelectorAll('#settingsTabs button').forEach(function(b){
  b.addEventListener('click',function(){
    var tab=b.dataset.stab;
    document.querySelectorAll('#settingsTabs button').forEach(function(x){
      var on=x===b; x.classList.toggle('on',on); x.setAttribute('aria-selected',on?'true':'false');
    });
    var raceEl=document.querySelector('.cinema-race');
    if(raceEl&&$('menu').dataset.view==='settings') raceEl.hidden=tab!=='gameplay';
    document.querySelectorAll('.settings-pane').forEach(function(p){ p.hidden=p.dataset.spane!==tab; });
    blip(620,0.05);
  });
});
if($('btnSettingsMute')) $('btnSettingsMute').addEventListener('click',function(){
  initAudio(); toggleMute();
});
function refreshAudioUI(){
  if(typeof audioSettings==='undefined') return;
  ['master','engine','sfx','opponent','ambience','ui'].forEach(function(k){
    var inp=$('aud-'+k), out=$('aud-'+k+'-val');
    if(inp) inp.value=Math.round(audioSettings[k]*100);
    if(out) out.textContent=Math.round(audioSettings[k]*100)+'%';
  });
  $('btnSound').textContent=muted?'✕':'♪';
  if($('btnSettingsMute')) $('btnSettingsMute').textContent=muted?'Mute All: On':'Mute All: Off';
}
['master','engine','sfx','opponent','ambience','ui'].forEach(function(k){
  var inp=$('aud-'+k);
  if(inp) inp.addEventListener('input',function(){
    audioSettings[k]=clamp(+inp.value/100,0,1);
    saveAudioSettings(); applyAudioVolumes(); refreshAudioUI();
  });
});
if($('btnResetAudio')) $('btnResetAudio').addEventListener('click',function(){
  resetAudioSettings(); refreshAudioUI(); blip(540,0.08);
});
refreshAudioUI();
function startMode(m){ if(peer) destroyPeer(); initAudio(); blip(720,0.1,'triangle',0.1); resetRace(m); }
$('btnSingle').addEventListener('click',function(){ startMode('single'); });
$('btnBots').addEventListener('click',function(){ startMode('bots'); });
if($('btnTimeTrial')) $('btnTimeTrial').addEventListener('click',function(){ startMode('timetrial'); });
if($('btnElimination')) $('btnElimination').addEventListener('click',function(){ startMode('elimination'); });
if($('btnDriftChallenge')) $('btnDriftChallenge').addEventListener('click',function(){ startMode('drift'); });
document.querySelectorAll('#distPick button').forEach(function(b){
  b.addEventListener('click',function(){
    trialDist=+b.dataset.dist||3000;
    document.querySelectorAll('#distPick button').forEach(function(x){ x.classList.toggle('on',x===b); });
    initAudio(); blip(600,0.06);
  });
});
if($('btnChangeSetup')) $('btnChangeSetup').addEventListener('click',function(){
  if(mode==='online') destroyPeer();
  quitToMenu();
  var playBtn=document.querySelector('.cinema-nav [data-go="play"]');
  if(playBtn) playBtn.click();
});
$('btnOnline').addEventListener('click',function(){
  initAudio();
  $('onlineSheet').classList.add('open');
  if(peer&&roomCodeStr&&(isHost||conn)) showLobby(roomCodeStr);
  else{ $('onlineHome').style.display=''; $('onlineLobby').style.display='none'; }
  onlineStatus('');
});
$('btnOnlineClose').addEventListener('click',function(){ $('onlineSheet').classList.remove('open'); });
$('btnHost').addEventListener('click',hostRoom);
$('btnJoin').addEventListener('click',joinRoom);
$('joinCode').addEventListener('keydown',function(e){ if(e.key==='Enter') joinRoom(); });
$('btnLeaveOnline').addEventListener('click',function(){
  destroyPeer();
  $('onlineHome').style.display=''; $('onlineLobby').style.display='none';
  onlineStatus('Left the room.');
});
$('btnStartOnline').addEventListener('click',startOnlineRace);
$('carPrev').addEventListener('click',function(){ selCar=(selCar+CARS.length-1)%CARS.length; selColor=0; setPlayerCar(); blip(560,0.06); });
$('carNext').addEventListener('click',function(){ selCar=(selCar+1)%CARS.length; selColor=0; setPlayerCar(); blip(640,0.06); });
document.querySelectorAll('#envpick button').forEach(function(b){
  b.addEventListener('click',function(){ applyEnv(b.dataset.env); blip(600,0.06); });
});
$('btnCam').addEventListener('click',function(){ initAudio(); cycleCam(); });
$('btnSound').addEventListener('click',function(){ initAudio(); toggleMute(); });
$('btnPause').addEventListener('click',function(){ togglePause(); });
$('btnResume').addEventListener('click',function(){ togglePause(); });
$('btnEndRun').addEventListener('click',function(){ $('pauseSheet').classList.remove('open'); finishRace(); });
$('btnRestart').addEventListener('click',function(){
  if(mode==='online') requestOnlineRestart();
  else{ $('pauseSheet').classList.remove('open'); resetRace(mode); }
});
$('btnQuit').addEventListener('click',function(){ if(mode==='online') destroyPeer(); quitToMenu(); });
$('btnAgain').addEventListener('click',function(){
  if(mode==='online') requestOnlineRestart();
  else{ $('finishSheet').classList.remove('open'); resetRace(mode); }
});
$('btnFinishMenu').addEventListener('click',function(){ if(mode==='online') destroyPeer(); quitToMenu(); });
document.addEventListener('pointerdown',function(){ initAudio(); },{once:true});
/* ---------------- Boot ---------------- */
setPlayerCar();
applyEnv('sunset');
refreshOptNote();
requestAnimationFrame(frame);
},30);
