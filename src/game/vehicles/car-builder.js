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

