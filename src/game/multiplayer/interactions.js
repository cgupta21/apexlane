/* Host-owned contacts and shared pickup allocation. */
var CONTACT_QUEUE_LIMIT=12, CONTACT_HISTORY_LIMIT=96, PICKUP_WINDOW_MS=340;
var CONTACT_ZONES=['front','rear','left','right'];
function newOnlineInteractions(){
  return {
    history:[], contacts:Object.create(null), guestSeq:0,
    previousGuest:null,
    nextImpact:0, appliedImpact:0, pendingImpacts:[],
    pickupClaims:[], urgentPose:false, nextPoseAt:0,
    rate:{pos:{tokens:10,at:null},world:{tokens:8,at:null}}
  };
}
function exactNetworkFields(packet, fields){
  var count=0;
  for(var key in packet){
    if(!Object.hasOwn(packet,key)||!fields.includes(key)||++count>fields.length) return false;
  }
  return count===fields.length;
}
function networkNumber(value,min,max){
  return Number.isFinite(value)&&value>=min&&value<=max;
}
function allowRacePacket(type,now){
  var bucket=onlineRace.interactions.rate[type];
  var limit=type==='pos'?10:8, perMs=type==='pos'?0.055:0.040;
  if(bucket.at!==null) bucket.tokens=Math.min(limit,bucket.tokens+Math.max(0,now-bucket.at)*perMs);
  bucket.at=now;
  if(bucket.tokens<1) return false;
  bucket.tokens--;
  return true;
}
function damageChannels(actor){
  var d=actor.dmg;
  return d?[d.front,d.rear,d.left,d.right]:[0,0,0,0];
}
function validDamageChannels(row){
  return Array.isArray(row)&&row.length===4&&Array.from(row).every(function(v){
    return Number.isInteger(v)&&v>=0&&v<=100;
  });
}
function applyDamageChannels(actor,row){
  var d=actor.dmg||(actor.dmg=makeDamageState());
  if(d.front===row[0]&&d.rear===row[1]&&d.left===row[2]&&d.right===row[3]) return;
  d.front=row[0]; d.rear=row[1]; d.left=row[2]; d.right=row[3];
  d.total=Math.min(100,Math.round((d.front+d.rear+d.left+d.right)*0.45));
  d.level=damageLevel(d.total);
  if(actor.mesh&&typeof updateCarDamageVisuals==='function') updateCarDamageVisuals(actor.mesh,d);
}
function contactPose(actor,spec){
  var vx=actor===P?P.speed*Math.sin(P.heading+P.slip*0.45)+P.kbX:actor.vx||0;
  return {dist:actor.dist,x:actor.x,y:actor.y||0,speed:actor.speed,vx:vx,spec:spec,finished:actor.finished};
}
function rememberContactFrame(interactions,elapsed){
  var history=interactions.history, last=history[history.length-1];
  if(last&&Math.floor(elapsed/8)===Math.floor(last.at/8)) history.pop();
  history.push({at:elapsed,player:contactPose(P,CARS[selCar]),bots:bots.map(function(b){return contactPose(b,b.spec);})});
  if(history.length>CONTACT_HISTORY_LIMIT) history.shift();
}
function plausibleContactStep(old,pose){
  if(!old) return true;
  var dt=(pose.elapsed-old.elapsed)/1000;
  return dt>=0&&Math.abs(pose.dist-old.dist)<=Math.max(pose.speed,old.speed)*dt+5&&
    Math.abs(pose.x-old.x)<=Math.max(Math.abs(pose.vx),Math.abs(old.vx))*dt+2.5;
}
function closestContactFrame(history,elapsed){
  var best=null, error=120;
  for(var i=history.length-1;i>=0;i--){
    var delta=Math.abs(history[i].at-elapsed);
    if(delta<=error){ best=history[i]; error=delta; }
    if(history[i].at<elapsed-error) break;
  }
  return best;
}
function contactResponse(a,b,side,includeImpact){
  var dx=b.x-a.x, dz=b.dist-a.dist;
  var penX=(a.spec.w+b.spec.w)*0.5-Math.abs(dx);
  var penZ=(a.spec.l+b.spec.l)*0.5-Math.abs(dz);
  var normal=side?(Math.sign(dx)||1):(Math.sign(dz)||1);
  var closing=(side?a.vx-b.vx:a.speed-b.speed)*normal;
  var invA=1/a.spec.mass, invB=1/b.spec.mass;
  var invTotal=invA+invB;
  var correction=Math.min(1.35,(side?penX:penZ)+0.04);
  var impulse=includeImpact&&closing>0?1.28*closing/invTotal:0;
  var arm=side?clamp(dz,-(a.spec.l+b.spec.l)*0.225,(a.spec.l+b.spec.l)*0.225):
    -clamp(dx,-(a.spec.w+b.spec.w)*0.225,(a.spec.w+b.spec.w)*0.225);
  var kick=side?0:clamp(dx/((a.spec.w+b.spec.w)*0.225),-1,1)*impulse*0.15;
  var centered=Math.abs(dx)<(a.spec.w+b.spec.w)*0.375;
  function effect(spec,invMass,sign){
    var movement=sign*normal*correction*invMass/invTotal;
    var velocity=sign*normal*impulse*invMass, severity=Math.abs(velocity);
    var inertia=spec.mass*(spec.w*spec.w+spec.l*spec.l)/12;
    var spin=clamp(-sign*normal*impulse*arm/inertia,-4.5,4.5);
    var zone=side?(normal*sign<0?3:2):(normal*sign<0?0:1);
    var lift=0, roll=0;
    if(side?severity>8&&penX>0.25:severity>9&&centered){
      lift=side?clamp((severity-7.5)*0.35,1.2,4.5):clamp((severity-8.5)*0.32,1.2,4.8);
      roll=side?sign*normal*clamp(severity*0.18,0.8,4):
        sign*(Math.sign(dx)||1)*clamp(severity*0.14,0.6,3.5);
    }
    return [side?movement:0,side?0:movement,side?velocity:sign*kick*invMass,side?0:velocity,
      spin,zone,lift,roll,impulse?closing:0];
  }
  return [effect(a.spec,invA,-1),effect(b.spec,invB,1)];
}
function applyContactEffect(actor,spec,e){
  var dx=e[0], dz=e[1], dvx=e[2], dvz=e[3], spin=e[4], zone=e[5], lift=e[6], roll=e[7], closing=e[8];
  var player=actor===P;
  var rail=player?Math.max(0.5,RAIL_INNER-vehicleHalfExtentX(spec.w,spec.l,P.heading+P.slip)):ROAD_HALF-0.9;
  actor.x=clamp(actor.x+dx,-rail,rail); actor.dist+=dz;
  if(!closing) return;
  if(player) P.kbX+=dvx;
  else actor.vx=(actor.vx||0)+dvx;
  actor.speed=clamp(actor.speed+dvz,0,200);
  actor.angVel=clamp((actor.angVel||0)+spin,-4.5,4.5);
  var severity=Math.abs(dvx||dvz);
  applyVehicleDamage(actor,CONTACT_ZONES[zone],severity);
  var mesh=player?playerCar:actor.mesh;
  if(mesh&&typeof updateCarDamageVisuals==='function') updateCarDamageVisuals(mesh,actor.dmg);
  if(severity>3.5){
    actor.impactTimer=Math.max(actor.impactTimer||0,Math.min(1.4,severity*0.06));
    if(player&&typeof spawnSparks==='function') spawnSparks(P.x,P.y+0.5,0);
  }
  if(lift&&!actor.airborne){
    actor.airborne=true; actor.vy=Math.max(actor.vy||0,lift);
    actor.rollVel=clamp((actor.rollVel||0)+roll,-5,5);
    if(zone<2) actor.pitch=clamp((actor.pitch||0)+(zone===0?0.18:-0.18),-0.35,0.35);
  }
  if(player&&closing>3.5&&P.contactCd<=0){
    thud(clamp(closing/22,0.4,1.4)); P.shake=Math.min(0.7,0.25+closing*0.03);
    if(typeof profileRecordCollision==='function') profileRecordCollision();
    if(typeof playGamepadHaptic==='function') playGamepadHaptic('collision',clamp(closing/20,0.35,1));
    toast('Contact!',0.9); P.combo=1; P.contactCd=0.7;
    P.heat=Math.min(1,P.heat+0.2); P.nitro=Math.max(0,P.nitro-0.06);
  }
}
function authoritativeContact(key,a,b,localA,localB,guestActor){
  var net=onlineRace.interactions;
  var dx=Math.abs(b.x-a.x), dz=Math.abs(b.dist-a.dist);
  var penX=(a.spec.w+b.spec.w)*0.5-dx, penZ=(a.spec.l+b.spec.l)*0.5-dz;
  var height=Math.abs(a.y-b.y);
  if(a.finished||b.finished||height>1.4||penX<-0.35||penZ<-0.45){
    delete net.contacts[key];
    return;
  }
  if(height>1.15||penX<=0||penZ<=0) return;
  var existing=net.contacts[key];
  var side=existing?existing.side:penX<penZ&&dz<(a.spec.l+b.spec.l)*0.25;
  if(guestActor!==null&&net.pendingImpacts.length>=CONTACT_QUEUE_LIMIT) return;
  var effects=contactResponse(a,b,side,!(existing&&existing.impacted));
  net.contacts[key]={side:side,impacted:!!((existing&&existing.impacted)||effects[0][8])};
  if(localA) applyContactEffect(localA,a.spec,effects[0]);
  if(localB) applyContactEffect(localB,b.spec,effects[1]);
  if(guestActor!==null){
    var shadow=localA?b:a, effect=localA?effects[1]:effects[0];
    // Resolve any second contact in the same sample from the first result.
    shadow.x+=effect[0]; shadow.dist+=effect[1];
    shadow.vx+=effect[2]; shadow.speed+=effect[3];
    net.pendingImpacts.push([++net.nextImpact,guestActor].concat(effect));
  }
}
function validImpact(row){
  return Array.isArray(row)&&row.length===11&&Array.from(row).every(Number.isFinite)&&
    Number.isSafeInteger(row[0])&&row[0]>0&&Number.isInteger(row[1])&&row[1]>=0&&row[1]<=bots.length&&
    Math.abs(row[2])<=1.35&&Math.abs(row[3])<=1.35&&Math.abs(row[4])<=410&&Math.abs(row[5])<=256&&
    Math.abs(row[6])<=4.5&&Number.isInteger(row[7])&&row[7]>=0&&row[7]<CONTACT_ZONES.length&&
    row[8]>=0&&row[8]<=4.8&&Math.abs(row[9])<=4&&row[10]>=0&&row[10]<=400;
}
function applyRaceImpacts(rows){
  var net=onlineRace.interactions, dx=0, dz=0, spec=CARS[selCar];
  rows.forEach(function(row){
    if(row[0]<=net.appliedImpact) return;
    net.appliedImpact=row[0];
    if(state!=='racing') return;
    var effect=row.slice(2);
    dx+=effect[0]; dz+=effect[1];
    effect[0]=effect[1]=0;
    applyContactEffect(P,spec,effect);
  });
  // A delayed batch applies all impulses but limits the total pose correction.
  var correction=Math.hypot(dx,dz);
  if(correction>0){
    var scale=Math.min(1,1.35/correction);
    applyContactEffect(P,spec,[dx*scale,dz*scale,0,0,0,0,0,0,0]);
  }
}
function acknowledgeRaceImpacts(seq){
  var net=onlineRace.interactions;
  while(net.pendingImpacts.length&&net.pendingImpacts[0][0]<=seq) net.pendingImpacts.shift();
}
function queuePickupClaim(idx,collector,elapsed,now){
  var net=onlineRace.interactions, p=pickups[idx];
  if(!p||p.taken) return;
  var claim=net.pickupClaims[idx]||(net.pickupClaims[idx]={deadline:now+PICKUP_WINDOW_MS,at:[null,null,null]});
  if(now<=claim.deadline&&claim.at[collector]===null) claim.at[collector]=elapsed;
}
function allocatePickups(now){
  var claims=onlineRace.interactions.pickupClaims;
  claims.forEach(function(claim,idx){
    if(!claim||now<claim.deadline) return;
    var p=pickups[idx];
    p.owner=claim.at[1]===null||(claim.at[2]!==null&&claim.at[2]<claim.at[1]-1000/60)?2:1;
    p.taken=true; p.pending=0;
    claims[idx]=null;
    if(p.owner===1&&state==='racing') rewardPickup();
  });
}
function updateOnlinePickup(p){
  if(!onlineRace||onlineRace.goAt===null||state!=='racing'||p.taken) return;
  var now=performance.now();
  if(p.pending&&now>=p.pending) p.pending=0;
  if(P.finished||!canCollectPickup(p,P)) return;
  if(isHost) queuePickupClaim(p.id,1,now-onlineRace.goAt,now);
  else onlineRace.interactions.urgentPose=true;
  p.pending=now+1100;
}
function applyPickupOwners(owners){
  owners.forEach(function(owner,i){
    var p=pickups[i];
    if(!owner||p.taken) return;
    p.owner=owner; p.taken=true; p.pending=0;
    if(owner===2&&state==='racing') rewardPickup();
  });
}
function stepOnlineContacts(){
  if(!onlineRace||onlineRace.goAt===null||onlineRace.result) return;
  var now=performance.now(), elapsed=now-onlineRace.goAt, net=onlineRace.interactions;
  if(!isHost){
    function nearby(a){ return Math.abs(a.dist-P.dist)<8&&Math.abs(a.x-P.x)<3&&Math.abs((a.y||0)-P.y)<1.5; }
    if(!P.finished&&(bots.some(nearby)||(remote.connected&&nearby(remote)))) net.urgentPose=true;
    return;
  }
  rememberContactFrame(net,elapsed);
  var sample=onlineRace.lastPosition;
  if(sample&&sample.seq>net.guestSeq){
    net.guestSeq=sample.seq;
    acknowledgeRaceImpacts(sample.ack);
    var plausible=plausibleContactStep(net.previousGuest,sample);
    net.previousGuest=sample;
    var frame=closestContactFrame(net.history,sample.elapsed);
    if(plausible&&!sample.finished&&frame&&Math.abs(elapsed-sample.elapsed)<=ONLINE_POS_MAX_AGE){
      var guestPose=contactPose(sample,CARS[remote.carIdx]);
      if(!P.finished) authoritativeContact('human',frame.player,guestPose,P,null,0);
      frame.bots.forEach(function(pose,i){
        authoritativeContact('guest:'+i,guestPose,pose,null,bots[i],i+1);
      });
      pickups.forEach(function(p){
        if(sample.y>=-0.35&&canCollectPickup(p,sample)) queuePickupClaim(p.id,2,sample.elapsed,now);
      });
    }
  }
  if(!P.finished){
    bots.forEach(function(b,i){
      authoritativeContact('host:'+i,contactPose(P,CARS[selCar]),contactPose(b,b.spec),P,b,null);
    });
  }
  allocatePickups(now);
}
