/* ---------------- Main loop (fixed-step physics) ---------------- */
var lastT=performance.now(),lastRenderT=lastT,acc=0,fpsFrames=0,fpsTimer=lastT;
var STEP=1/120;
function frame(now){
  requestAnimationFrame(frame);
  try{
    var dt=Math.min((now-lastT)/1000,0.1); lastT=now;
    var alreadyFinished=state==='finished';
    if(typeof updateGamepad==='function') updateGamepad(now);
    if(typeof tiltSteering!=='undefined'&&tiltSteering) tiltSteering.update(performance.now());
    if(state==='intro'){
      if(!document.hidden&&!(window.ApexMobile&&window.ApexMobile.isPortrait())) introT-=dt;
      P.speed=0;
      bots.forEach(placeActor); traffic.forEach(placeActor);
      pickups.forEach(function(p){
        var cpt=trackPoint(p.dist,p.x);
        p.mesh.position.set(cpt.x,0,cpt.z);
        p.mesh.visible=Math.abs(p.dist-P.dist)<430;
      });
      if(introT<=0) beginCountdown(false);
    }
    if(state==='countdown'){
      var goAt=mode==='online'?onlineRace.goAt:null;
      var waiting=mode==='online'&&(goAt===null||onlineRace.awaitingAck&&now>=goAt);
      if(mode==='online') countdownT=waiting?ONLINE_COUNTDOWN/1000:(goAt-now)/1000;
      else if(!document.hidden&&!(window.ApexMobile&&window.ApexMobile.isPortrait())) countdownT-=dt;
      if(mode==='online'&&!introSkipped&&!waiting&&countdownT<=1.2){
        introSkipped=true;
        if($('introOverlay')) $('introOverlay').hidden=true;
        $('hud').classList.remove('intro-active');
      }
      var n=mode==='online'?Math.ceil(countdownT):Math.ceil(countdownT-0.6);
      var cd=$('countdown');
      if(waiting){ cd.textContent='Ready…'; cd.classList.remove('go'); }
      else if(n>0){ cd.textContent=Math.min(3,n); cd.classList.remove('go'); }
      else if(mode!=='online'&&countdownT>0){ cd.textContent='GO'; cd.classList.add('go'); }
      else{
        cd.textContent='GO'; cd.classList.add('go');
        if(mode==='online') dt=Math.min(dt,Math.max(0,-countdownT));
        else{ cd.style.display='none'; cd.classList.remove('go'); }
        if(!introSkipped){ introSkipped=true; if($('introOverlay')) $('introOverlay').hidden=true; $('hud').classList.remove('intro-active'); }
        state='racing'; blip(1046,0.3,'triangle',0.16);
        toast(roadType==='snake'?'Winding road: drift the turns, mind the rail':(mode==='single'?'Free run: grab canisters, burn nitro':DIFFS[difficulty].label+' rivals will not wait for you'),2.2);
      }
      if(cd.textContent!==frame._lastCdText){
        frame._lastCdText=cd.textContent;
        cd.classList.remove('pop'); void cd.offsetWidth; cd.classList.add('pop');
      }
      if(!waiting&&n!==frame._lastN&&n>=1&&n<=3){ frame._lastN=n; blip(440,0.14,'square',0.08); }
      /* revving allowed, no movement */
      P.speed=0;
      bots.forEach(placeActor); traffic.forEach(placeActor);
      pickups.forEach(function(p){
        var cpt=trackPoint(p.dist,p.x);
        p.mesh.position.set(cpt.x,0,cpt.z);
        p.mesh.visible=Math.abs(p.dist-P.dist)<430;
      });
      if(state==='countdown') updateRemote(dt,now);
    }
    if(state==='racing'){
      if(mode==='online'&&now-onlineRace.goAt>=600) $('countdown').style.display='none';
      updateRemote(dt,now);
      acc+=dt;
      var guard=0;
      while(acc>=STEP&&guard<14){
        raceTime+=STEP;
        if(typeof profileStepDriving==='function') profileStepDriving(STEP);
        updatePlayer(STEP);
        if(typeof stepWeather==='function') stepWeather(STEP);
        if(mode!=='online'||isHost) updateBots(STEP);
        updateTraffic(STEP);
        updatePickups(STEP);
        checkCollisions();
        if(mode==='drift') stepDriftScore(STEP);
        if(mode==='elimination'&&state==='racing'){
          elimTimer-=STEP;
          if(elimTimer<=0){ elimTimer+=30; eliminateLastRacer(); }
        }
        acc-=STEP; guard++;
      }
      if(guard>=14) acc=0; /* drop backlog instead of spiralling */
      if(eventCd>0) eventCd-=dt;
      P.score+=P.speed*dt*0.6*(P.boosting?(P.stage2?3:2):1);
      var gmNow=GAME_MODES[mode];
      if(gmNow&&!gmNow.endless&&!P.finished&&P.dist>=activeRaceDist()){
        P.finished=true; P.finishTime=raceTime;
        finishRace();
      }
      updateHUD();
    }
    if(state==='finished'){
      updateRemote(dt,now);
      if(alreadyFinished&&mode==='online'&&isHost&&onlineRace&&!onlineRace.result){
        acc+=dt;
        while(acc>=STEP){
          raceTime+=STEP;
          if(typeof stepWeather==='function') stepWeather(STEP);
          updateBots(STEP);
          stepOnlineContacts();
          acc-=STEP;
        }
      }
      if(finishCamT>0){
        if(!document.hidden&&!(window.ApexMobile&&window.ApexMobile.isPortrait())) finishCamT-=dt;
        P.dist+=P.speed*dt*0.35;
        bots.forEach(placeActor); traffic.forEach(placeActor);
        if(finishCamT<=0) openFinishSheet();
      }
    }
    if(mode==='online'&&(state==='racing'||state==='finished')) updateOnlineResult(now);
    if(toastTimer>0){ toastTimer-=dt; if(toastTimer<=0){ $('toast').style.opacity='0'; $('toast').classList.remove('active'); } }
    if(typeof stepAchievementBanner==='function') stepAchievementBanner(dt);
    updateFlames(dt);
    updateSmoke(dt);
    var minRenderInterval=(typeof gfxSettings!=='undefined'&&gfxSettings.fpsLimit>0)?(1000/gfxSettings.fpsLimit)-1.5:0;
    if(minRenderInterval<=0||now-lastRenderT>=minRenderInterval){
      var renderDt=now-lastRenderT;
      lastRenderT=now;
      updateVehicleHeadlights();
      if(typeof renderWeather==='function') renderWeather(Math.min(renderDt/1000,0.1));
      updateWorld(dt,now);
      renderer.render(scene,camera);
      if(typeof sampleAutoGfx==='function') sampleAutoGfx(renderDt,now);
      fpsFrames++;
      if(now-fpsTimer>=500){
        if(typeof gfxSettings!=='undefined'&&gfxSettings.showFps){
          var fc=$('fpsCounter');
          if(fc){ fc.hidden=false; fc.textContent=Math.round(fpsFrames*1000/(now-fpsTimer))+' FPS · '+gfxActiveTier.toUpperCase(); }
        }
        fpsFrames=0; fpsTimer=now;
      }
    }
    /* engine, spatial opponent, SFX & environmental audio */
    if(typeof updateAudio==='function') updateAudio(dt);
  }catch(err){
    var b=$('errbox'); b.style.display='block';
    b.textContent='The game hit a problem: '+err.message+'. Reloading usually fixes it.';
  }
}

