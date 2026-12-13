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

