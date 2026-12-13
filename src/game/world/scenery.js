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

