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
  if((P.drifting||(P.dmg&&P.dmg.total>=75)||(typeof weatherState!=='undefined'&&weatherState.wetness>0.35&&P.speed>14))&&state==='racing'&&!P.airborne) spawnSmoke();
  updateSparks(dt);

  if(state==='menu'){
    menuAngle+=dt*0.32;
    var portrait=camera.aspect<1;
    var r=portrait?12.6:8.2;
    camPos.set(Math.sin(menuAngle)*r,(portrait?2.7:1.8)+Math.sin(tNow*0.0004)*0.25,Math.cos(menuAngle)*r);
    camera.position.lerp(camPos,1-Math.pow(0.000001,dt));
    camera.lookAt(0,portrait?-0.9:0.55,0);
    if(camera.fov!==55){ camera.fov=55; camera.updateProjectionMatrix(); }
    playerCar.rotation.y=(typeof garageYawOffset==='number'&&$('menu').dataset.view==='garage')?garageYawOffset:0;
  }else{
    var bendLook=clamp(trackCurv(P.dist+46)*880,-4.6,4.6); /* look into the turn */
    var onlineIntro=(state==='countdown'&&mode==='online'&&!introSkipped&&typeof effectiveCinematicMode==='function'&&effectiveCinematicMode()!=='off'&&countdownT>1.2);
    if(state==='intro'||onlineIntro){
      var u=state==='intro'?clamp(1-introT/Math.max(0.01,introDur),0,1):clamp(1-(countdownT-1.2)/2.4,0,1);
      var gx=camMode===2?P.x:(camMode===1?P.x*0.85-bendLook*0.22:P.x*0.72-bendLook*0.32);
      var gy=camMode===2?1.32+P.y:(camMode===1?1.25+P.y*0.6:3.05+P.y*0.55);
      var gz=camMode===2?-0.4:(camMode===1?6.4:8.6);
      var lx=camMode===2?P.x+bendLook:(camMode===1?P.x+bendLook*0.8:P.x*0.9+bendLook);
      var ly=camMode===2?1.0+P.y:(camMode===1?0.8+P.y*0.75:1.05+P.y*0.72);
      var lz=camMode===2?-30:(camMode===1?-16:-14);
      if(mode==='single'){
        var s=u*u*(3-2*u);
        camPos.set(clamp(lerp(P.x+3.4,gx,s),-(ROAD_HALF-0.6),ROAD_HALF-0.6),Math.max(0.95,lerp(1.4,gy,s)),lerp(-4.6,gz,s));
        camera.position.copy(camPos);
        camera.lookAt(lerp(P.x,lx,s),lerp(0.75,ly,s),lerp(0,lz,s));
      }else if(u<0.35){
        var p1=u/0.35;
        camPos.set(clamp(lerp(ROAD_HALF*0.65,-ROAD_HALF*0.55,p1),-(ROAD_HALF-0.6),ROAD_HALF-0.6),lerp(7.2,4.8,p1),lerp(-25,-11,p1));
        camera.position.copy(camPos);
        camera.lookAt(0,1.0,2);
      }else if(u<0.72){
        var p2=(u-0.35)/0.37;
        camPos.set(clamp(lerp(-4.2,P.x+2.4,p2),-(ROAD_HALF-0.6),ROAD_HALF-0.6),lerp(2.1,1.15,p2),lerp(10.5,4.2,p2));
        camera.position.copy(camPos);
        camera.lookAt(lerp(0,P.x,p2),lerp(0.9,0.75,p2),lerp(1,-2.5,p2));
      }else{
        var p3=(u-0.72)/0.28; p3=p3*p3*(3-2*p3);
        camPos.set(clamp(lerp(P.x+2.4,gx,p3),-(ROAD_HALF-0.6),ROAD_HALF-0.6),Math.max(0.95,lerp(1.15,gy,p3)),lerp(4.2,gz,p3));
        camera.position.copy(camPos);
        camera.lookAt(lerp(P.x,lx,p3),lerp(0.75,ly,p3),lerp(-2.5,lz,p3));
      }
      if(Math.abs(camera.fov-60)>0.05){ camera.fov=lerp(camera.fov,60,1-Math.pow(0.002,dt)); camera.updateProjectionMatrix(); }
    }else if(state==='finished'&&finishCamT>0){
      var fv=clamp(1-finishCamT/Math.max(0.01,finishCamDur),0,1);
      var ang=fv*2.2-0.4;
      camPos.set(clamp(P.x+Math.sin(ang)*5.2,-(ROAD_HALF-0.6),ROAD_HALF-0.6),1.65+0.55*Math.sin(fv*Math.PI)+P.y*0.5,Math.cos(ang)*5.6);
      camera.position.lerp(camPos,1-Math.pow(0.0001,dt));
      camera.lookAt(P.x,0.75+P.y,0);
      if(Math.abs(camera.fov-56)>0.05){ camera.fov=lerp(camera.fov,56,1-Math.pow(0.002,dt)); camera.updateProjectionMatrix(); }
    }else{
      var targetFov=P.boosting?(P.stage2?79:74):(62+clamp(P.speed/CARS[selCar].top,0,1)*7);
      if(Math.abs(camera.fov-targetFov)>0.05){ camera.fov=lerp(camera.fov,targetFov,1-Math.pow(0.002,dt)); camera.updateProjectionMatrix(); }
      var shakeX=0,shakeY=0;
      if(P.shake>0.01){ shakeX=(Math.random()-0.5)*P.shake*0.5; shakeY=(Math.random()-0.5)*P.shake*0.35; P.shake*=Math.pow(0.001,dt); }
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
/* pooled impact/scrape sparks */
var sparks=[];
(function(){
  var c=document.createElement('canvas'); c.width=c.height=32;
  var g=c.getContext('2d');
  var gr=g.createRadialGradient(16,16,1,16,16,15);
  gr.addColorStop(0,'rgba(255,245,200,1)'); gr.addColorStop(0.5,'rgba(255,160,30,0.85)'); gr.addColorStop(1,'rgba(255,90,0,0)');
  g.fillStyle=gr; g.fillRect(0,0,32,32);
  var tex=new THREE.CanvasTexture(c);
  for(var k=0;k<12;k++){
    var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    sp.visible=false; sp.userData.life=0; sp.userData.vx=0; sp.userData.vy=0; scene.add(sp); sparks.push(sp);
  }
})();
function spawnSparks(x,y,z){
  var pScale=typeof gfxRuntime!=='undefined'?gfxRuntime.particleScale:1;
  if(typeof gfxActiveTier!=='undefined'&&gfxActiveTier==='low') return;
  var count=0;
  sparks.forEach(function(sp){
    if(sp.userData.life<=0&&count<Math.ceil(6*pScale)){
      count++;
      sp.userData.life=rand(0.16,0.32);
      sp.userData.vx=rand(-4.5,4.5); sp.userData.vy=rand(1.5,5.0);
      sp.position.set(x+rand(-0.2,0.2),y,z+rand(-0.3,0.3));
      sp.scale.set(0.32,0.32,1); sp.visible=true;
    }
  });
}
function updateSparks(dt){
  sparks.forEach(function(sp){
    if(sp.userData.life>0){
      sp.userData.life-=dt;
      sp.userData.vy-=14*dt;
      sp.position.x+=sp.userData.vx*dt;
      sp.position.y=Math.max(0.05,sp.position.y+sp.userData.vy*dt);
      sp.position.z+=(P.speed*0.4+4)*dt;
      sp.material.opacity=clamp(sp.userData.life*3.5,0,1);
      if(sp.userData.life<=0) sp.visible=false;
    }
  });
}

