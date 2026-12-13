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

