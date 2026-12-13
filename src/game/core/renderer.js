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

