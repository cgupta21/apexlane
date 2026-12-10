/* ---------------- Main loop (fixed-step physics) ---------------- */
var lastT=performance.now(),acc=0;
var STEP=1/120;
function frame(now){
  requestAnimationFrame(frame);
  try{
    var dt=Math.min((now-lastT)/1000,0.1); lastT=now;
    if(state==='countdown'){
      countdownT-=dt;
      var n=Math.ceil(countdownT-0.6);
      var cd=$('countdown');
      if(countdownT>0.6){ cd.textContent=n; }
      else if(countdownT>0){ cd.textContent='GO'; cd.style.color='#7ee08a'; }
      else{
        cd.style.display='none'; cd.style.color='#fff';
        state='racing'; blip(1046,0.3,'triangle',0.16);
        toast(roadType==='snake'?'Winding road: drift the turns, mind the rail':(mode==='single'?'Free run: grab canisters, burn nitro':DIFFS[difficulty].label+' rivals will not wait for you'),2.2);
      }
      if(n!==frame._lastN&&n>=1&&n<=3){ frame._lastN=n; blip(440,0.14,'square',0.08); }
      /* revving allowed, no movement */
      P.speed=0;
      bots.forEach(placeActor); traffic.forEach(placeActor);
      pickups.forEach(function(p){
        var cpt=trackPoint(p.dist,p.x);
        p.mesh.position.set(cpt.x,0,cpt.z);
        p.mesh.visible=Math.abs(p.dist-P.dist)<430;
      });
      if(remote.mesh) placeActor(remote);
    }
    if(state==='racing'){
      acc+=dt;
      var guard=0;
      while(acc>=STEP&&guard<14){
        raceTime+=STEP;
        updatePlayer(STEP);
        updateBots(STEP);
        updateTraffic(STEP);
        updatePickups(STEP);
        checkCollisions();
        acc-=STEP; guard++;
      }
      if(guard>=14) acc=0; /* drop backlog instead of spiralling */
      if(eventCd>0) eventCd-=dt;
      P.score+=P.speed*dt*0.6*(P.boosting?(P.stage2?3:2):1);
      updateRemote(dt);
      if(mode!=='single'&&!P.finished&&P.dist>=RACE_DIST){
        P.finished=true; P.finishTime=raceTime;
        sendNet({t:'pos',dist:P.dist,x:P.x,y:P.y,pitch:P.pitch,speed:P.speed,finished:true,time:P.finishTime});
        finishRace();
      }
      updateHUD();
    }
    if(toastTimer>0){ toastTimer-=dt; if(toastTimer<=0) $('toast').style.opacity='0'; }
    updateFlames(dt);
    updateSmoke(dt);
    updateVehicleHeadlights();
    updateWorld(dt,now);
    /* engine sound follows speed */
    if(engineGain&&audioCtx){
      var target=(state==='racing'&&!muted)?0.028+clamp(P.speed/90,0,1)*0.05:0;
      engineGain.gain.value=lerp(engineGain.gain.value,target,0.12);
      engineOsc.frequency.value=55+P.speed*2.6+(keys.gas?14:0)+(P.boosting?36:0);
    }
    renderer.render(scene,camera);
  }catch(err){
    var b=$('errbox'); b.style.display='block';
    b.textContent='The game hit a problem: '+err.message+'. Reloading usually fixes it.';
  }
}

