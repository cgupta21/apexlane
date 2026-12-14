/* ---------------- HUD ---------------- */
function updateHUD(){
  $('speedNum').textContent=Math.round(P.speed*3.6);
  $('speedNum').style.color=P.boosting?(P.stage2?'#A855F7':'#00E5FF'):'';
  var arc=$('speedArc');
  if(arc){
    var maxSpd=(CARS[selCar]?CARS[selCar].top:82)*1.42;
    var pct=clamp(P.speed/maxSpd,0,1);
    arc.setAttribute('stroke-dasharray',(pct*273).toFixed(1)+' 365');
  }
  var nf=$('nitroFill');
  nf.style.width=Math.round(P.nitro*100)+'%';
  var nitroState=P.overheated?'hot':P.boosting?(P.stage2?'overdrive':'boosting'):P.nitro<=0.01?'depleted':(P.nitro>0.92?'ready':'recharging');
  nf.className=nitroState;
  nf.id='nitroFill';
  var nbtn=document.querySelector('.tbtn.nitrobtn');
  if(nbtn){
    nbtn.style.setProperty('--nitro-pct',Math.round(P.nitro*100)+'%');
    nbtn.classList.toggle('is-boosting',P.boosting);
    nbtn.classList.toggle('is-hot',P.overheated);
    nbtn.classList.toggle('is-depleted',!P.boosting&&!P.overheated&&P.nitro<=0.01);
    nbtn.classList.toggle('is-ready',!P.boosting&&!P.overheated&&P.nitro>0.92);
  }
  $('nitroLabel').textContent=P.overheated?'NITRO OVERHEATED':P.boosting?(P.stage2?'OVERDRIVE!':'NITRO BURNING'):P.nitro<=0.01?'NITRO DEPLETED':P.nitro>0.92?'PERFECT NITRO READY':'NITRO '+Math.round(P.nitro*100)+'%'+(isTouch?'':' · TAP SPACE');
  var tag=$('boostTag');
  if(P.overheated){ tag.textContent='COOLING DOWN'; tag.className='warn'; tag.id='boostTag'; }
  else if(P.perfectT>0){ tag.textContent='PERFECT NITRO'; tag.className=''; tag.id='boostTag'; }
  else if(P.stage2&&P.boosting){ tag.textContent='STAGE 2 OVERDRIVE'; tag.className=''; tag.id='boostTag'; }
  else if(P.airborne){ tag.textContent='AIRBORNE '+P.airTime.toFixed(1)+'s'; tag.className=''; tag.id='boostTag'; }
  else if(P.draft){ tag.textContent='SLIPSTREAM +NITRO'; tag.className=''; tag.id='boostTag'; }
  else if(P.driftTurn){ tag.textContent='DRIFT TURN +NITRO'; tag.className=''; tag.id='boostTag'; }
  else if(mode==='drift'?P.driftEligible:P.drifting){ tag.textContent='DRIFT +NITRO'; tag.className=''; tag.id='boostTag'; }
  else { tag.textContent=''; tag.className=''; tag.id='boostTag'; }
  var db=$('dmgBadge');
  if(db){
    var dtot=P.dmg?P.dmg.total:0;
    db.hidden=dtot<10;
    if(!db.hidden){
      db.className=dtot>=60?'crit':'';
      db.textContent='DMG '+dtot+'% · '+(P.dmg.level||'').toUpperCase();
    }
  }
  $('scoreNum').textContent=mode==='drift'?Math.round(P.driftScore+P.driftBank*P.driftCombo).toLocaleString():Math.floor(P.score).toLocaleString();
  $('scoreSub').textContent=(mode==='single'?'Score':'Time '+fmtTime(raceTime))+' · '+(P.dist/1000).toFixed(2)+' km';
  var mb=$('modeBadge');
  if(mb){
    if(mode==='timetrial'){
      var ttBest=getRecord('timetrial'), remKm=Math.max(0,(activeRaceDist()-P.dist)/1000).toFixed(2);
      var delta=ttBest!==null?(raceTime-ttBest):null;
      mb.hidden=false; mb.className='';
      mb.textContent='TIME '+fmtTime(raceTime)+' · REM '+remKm+' km'+(ttBest!==null?' · BEST '+fmtTime(ttBest)+' ('+(delta>=0?'+':'')+delta.toFixed(1)+'s)':'');
    }else if(mode==='elimination'){
      var activeCount=1+bots.filter(function(b){return !b.eliminated;}).length;
      var posE=playerPosition(), warn=posE>=activeCount&&elimTimer<=8;
      mb.hidden=false; mb.className=warn?'warn':'';
      mb.textContent='ELIM '+Math.max(0,Math.ceil(elimTimer))+'s · ACTIVE '+activeCount+'/8'+(warn?' · LAST PLACE!':(elimLastMsg?' · '+elimLastMsg:''));
    }else if(mode==='drift'){
      var dBest=getRecord('drift');
      mb.hidden=false; mb.className='';
      mb.textContent='DRIFT '+Math.round(P.driftScore).toLocaleString()+(P.driftBank>0?' (+'+Math.round(P.driftBank)+'×'+P.driftCombo+')':'')+' · '+P.driftAngleDeg+'°'+(dBest!==null?' · BEST '+dBest.toLocaleString():'');
    }else{
      mb.hidden=true;
    }
  }
  if(mode==='timetrial'||mode==='drift'){
    $('progressFill').style.width=clamp(P.dist/activeRaceDist()*100,0,100)+'%';
  }
  if(mode==='bots'||mode==='elimination'||mode==='online'){
    var activeBots=bots.filter(function(b){return !b.eliminated;});
    var total=activeBots.length+1+(mode==='online'&&remote.connected?1:0);
    var posNow=playerPosition();
    if(state==='racing'&&P.lastPos&&posNow!==P.lastPos&&raceTime>2){
      if(posNow<P.lastPos){ toast('P'+posNow+' — overtake!',1.2); blip(1046,0.12,'triangle',0.1); }
      else{
        var rowsNow=standings();
        toast((rowsNow[posNow-2]?rowsNow[posNow-2].name:'A rival')+' passed you — P'+posNow,1.3);
      }
      eventCd=Math.max(eventCd,1.6);
    }
    if(state==='racing') P.lastPos=posNow;
    $('posNum').innerHTML=posNow+'<small>/'+total+'</small>';
    $('posSub').textContent=mode==='elimination'?('Survive · '+Math.max(0,Math.ceil(elimTimer))+'s'):('Position · '+Math.max(0,Math.round(activeRaceDist()-P.dist))+' m to go');
    $('progressFill').style.width=clamp(P.dist/activeRaceDist()*100,0,100)+'%';
    bots.forEach(function(b){ if(b.dot){ b.dot.style.display=b.eliminated?'none':''; b.dot.style.left=clamp(b.dist/activeRaceDist()*100,0,100)+'%'; } });
    if(remote.dot) remote.dot.style.left=clamp(remote.dist/activeRaceDist()*100,0,100)+'%';
  }
}

