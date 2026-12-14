/* ---------------- Environments ---------------- */
var ENVS={
 sunset:{sky:['#2e3a5c','#c65a3a','#f2a65a'],fog:0xd98a5f,fogNear:70,fogFar:430,sun:0xffb37a,sunI:2.4,sunPos:[-40,30,-60],hemiSky:0xffd9b0,hemiGround:0x3a3230,hemiI:1.05,ground:0x5a6a48,exposure:1.12,lamp:0x000000,cloud:0xffd9c2,cloudO:0.3,sunDisc:0xffd9a0,sunDiscY:86,head:0},
 day:{sky:['#3a7bd5','#7fb2e0','#cfe6f5'],fog:0xbcd6ea,fogNear:90,fogFar:520,sun:0xfff2dd,sunI:2.7,sunPos:[36,70,-40],hemiSky:0xcfe6ff,hemiGround:0x55604a,hemiI:0.95,ground:0x5a7247,exposure:1.05,lamp:0x000000,cloud:0xffffff,cloudO:0.65,sunDisc:0xfff6dd,sunDiscY:190,head:0},
 night:{sky:['#05070f','#0d1626','#1c2a44'],fog:0x0d1626,fogNear:45,fogFar:330,sun:0x8fb4e8,sunI:0.55,sunPos:[30,55,-50],hemiSky:0x33455e,hemiGround:0x14161c,hemiI:0.55,ground:0x232b22,exposure:1.0,lamp:0xffc37a,cloud:0x2a3850,cloudO:0.35,sunDisc:0xe8eef7,sunDiscY:150,head:1}
};
var envName='sunset', ownedSkyMap=null;
function applyEnv(name){
  var e=ENVS[name];
  if(!ownedSkyMap||envName!==name){
    var previous=ownedSkyMap;
    ownedSkyMap=skyTexture(e.sky[0],e.sky[1],e.sky[2]);
    // The sky material is the sole consumer of these generated maps.
    skyMat.map=ownedSkyMap;
    skyMat.needsUpdate=true;
    if(previous) previous.dispose();
  }
  envName=name;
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

