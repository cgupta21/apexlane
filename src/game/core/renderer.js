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
var renderWidth=0,renderHeight=0,renderDpr=0,resizeFrame=0;
function resizeGame(){
  resizeFrame=0;
  var width=gameViewport.clientWidth,height=gameViewport.clientHeight;
  var dpr=Math.min(window.devicePixelRatio||1,1.75);
  if(!width||!height||(width===renderWidth&&height===renderHeight&&dpr===renderDpr)) return;
  if(dpr!==renderDpr) renderer.setPixelRatio(dpr);
  renderWidth=width; renderHeight=height; renderDpr=dpr;
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  renderer.setSize(width,height,false);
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

