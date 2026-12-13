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
  stepDamageCooldowns(a,dt);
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

  var gpActive=typeof gamepadState!=='undefined'&&gamepadState.activeSource==='gamepad';
  var gasAmt=keys.gas?1:(gpActive?gamepadState.gas:0);
  var brakeAmt=keys.brake?1:(gpActive?gamepadState.brake:0);
  var driftHeld=keys.drift||(gpActive&&gamepadState.drift);
  if(gasAmt>0||P.boosting) P.speed+=accel*(P.boosting?1:gasAmt)*(1-P.speed/(top*1.15))*dt;
  else P.speed-=6*dt;
  if(brakeAmt>0) P.speed-=42*brakeAmt*dt;
  P.drifting=!!(driftHeld&&!P.airborne&&P.speed>16&&Math.abs(P.steer)>0.35);
  if(driftHeld&&P.speed>14) P.speed-=8*dt;
  /* drifting through a snake turn is the fast line: extra score + nitro */
  P.driftTurn=!!(P.drifting&&Math.abs(P.curv)>0.0025);
  if(P.drifting){ if(!P.boosting) P.nitro=Math.min(1,P.nitro+dt*0.075); P.score+=dt*55; if(typeof playGamepadHaptic==='function') playGamepadHaptic('drift',0.35); }
  if(P.driftTurn){ if(!P.boosting) P.nitro=Math.min(1,P.nitro+dt*0.06); P.score+=dt*95; }
  var offRoad=Math.abs(P.x)>ROAD_HALF;
  if(offRoad&&!P.airborne&&P.speed>22){
    /* snake shoulder up to the rail is rumble strip, not deep grass */
    var scrub=(roadType==='snake'&&Math.abs(P.x)<=ROAD_HALF+0.85)?7:20;
    P.speed-=scrub*dt; P.shake=Math.max(P.shake,0.12);
  }
  P.speed=clamp(P.speed,0,Math.max(top*1.12,spec.top*1.5));
  if(gasAmt<=0&&!P.boosting&&P.speed<0.4) P.speed=0;

  stepDamageCooldowns(P,dt);
  if(P.impactTimer>0) P.impactTimer=Math.max(0,P.impactTimer-dt);
  var traction=1-clamp(P.impactTimer*0.55,0,0.7);
  var steerIn=(keys.left?-1:0)+(keys.right?1:0);
  if(gpActive&&!keys.left&&!keys.right) steerIn=gamepadState.steer;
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
        applyVehicleDamage(P,hitSide>0?'right':'left',Math.abs(P.speed*Math.sin(P.heading))+3.5);
        if(typeof updateCarDamageVisuals==='function'&&typeof playerCar!=='undefined') updateCarDamageVisuals(playerCar,P.dmg);
        if(typeof spawnSparks==='function') spawnSparks(P.x+hitSide*(spec.w*0.5),0.45+P.y,0);
        if(P.railCd<=0){ thud(0.7); if(typeof scrapeSfx==='function') scrapeSfx(); if(typeof profileRecordCollision==='function') profileRecordCollision(); if(typeof playGamepadHaptic==='function') playGamepadHaptic('scrape',0.65); toast('Guardrail!',0.8); P.combo=1; P.railCd=1.1; }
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
    if(Math.abs(preLandVy)>=3&&typeof profileRecordJump==='function') profileRecordJump();
    if(Math.abs(preLandVy)>=3&&typeof playGamepadHaptic==='function') playGamepadHaptic('land',clamp(Math.abs(preLandVy)/14,0.3,0.9));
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
        applyVehicleDamage(P,nx>0?'right':'left',sevX);
        if(typeof updateCarDamageVisuals==='function'&&typeof playerCar!=='undefined') updateCarDamageVisuals(playerCar,P.dmg);
        if(!isRemote){
          applyVehicleDamage(a,nx>0?'left':'right',Math.abs(jx*invM2));
          if(typeof updateCarDamageVisuals==='function') updateCarDamageVisuals(a.mesh,a.dmg);
        }
        if(sevX>3.5){ P.impactTimer=Math.min(1.4,Math.max(P.impactTimer,sevX*0.07)); if(typeof spawnSparks==='function') spawnSparks((P.x+a.x)*0.5,0.5+P.y,0); }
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
        applyVehicleDamage(P,nz>0?'front':'rear',dv1z);
        if(typeof updateCarDamageVisuals==='function'&&typeof playerCar!=='undefined') updateCarDamageVisuals(playerCar,P.dmg);
        if(!isRemote){
          applyVehicleDamage(a,nz>0?'rear':'front',Math.abs(jz*invM2));
          if(typeof updateCarDamageVisuals==='function') updateCarDamageVisuals(a.mesh,a.dmg);
        }
        if(dv1z>3.5){ P.impactTimer=Math.min(1.4,Math.max(P.impactTimer,dv1z*0.06)); if(typeof spawnSparks==='function') spawnSparks((P.x+a.x)*0.5,0.5+P.y,-nz*1.8); }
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
      if(typeof profileRecordCollision==='function') profileRecordCollision();
      if(typeof playGamepadHaptic==='function') playGamepadHaptic('collision',clamp(closing/20,0.35,1));
      P.driftBank=0; P.driftHoldT=0; P.driftCombo=1;
      toast('Contact!',0.9); P.combo=1; P.contactCd=0.7;
      P.heat=Math.min(1,P.heat+0.2);
      P.nitro=Math.max(0,P.nitro-0.06);
    }
    placeActor(a);
  });
}

