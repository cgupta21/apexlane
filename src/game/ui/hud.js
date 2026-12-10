/* ---------------- HUD ---------------- */
function updateHUD(){
  $('speedNum').textContent=Math.round(P.speed*3.6);
  $('speedNum').style.color=P.boosting?(P.stage2?'#ffd400':'#19c8e8'):'';
  var nf=$('nitroFill');
  nf.style.width=Math.round(P.nitro*100)+'%';
  nf.className=P.overheated?'hot':P.boosting?(P.stage2?'overdrive':''):(P.nitro>0.92?'ready':'');
  nf.id='nitroFill';
  $('nitroLabel').textContent=P.overheated?'NITRO OVERHEATED':P.boosting?(P.stage2?'OVERDRIVE!':'NITRO BURNING'):P.nitro>0.92?'PERFECT NITRO READY':'NITRO '+Math.round(P.nitro*100)+'%'+(isTouch?'':' · HOLD SPACE');
  var tag=$('boostTag');
  if(P.overheated){ tag.textContent='COOLING DOWN'; tag.className='warn'; tag.id='boostTag'; }
  else if(P.perfectT>0){ tag.textContent='PERFECT NITRO'; tag.className=''; tag.id='boostTag'; }
  else if(P.stage2&&P.boosting){ tag.textContent='STAGE 2 OVERDRIVE'; tag.className=''; tag.id='boostTag'; }
  else if(P.airborne){ tag.textContent='AIRBORNE '+P.airTime.toFixed(1)+'s'; tag.className=''; tag.id='boostTag'; }
  else if(P.draft){ tag.textContent='SLIPSTREAM +NITRO'; tag.className=''; tag.id='boostTag'; }
  else if(P.driftTurn){ tag.textContent='DRIFT TURN +NITRO'; tag.className=''; tag.id='boostTag'; }
  else if(P.drifting){ tag.textContent='DRIFT +NITRO'; tag.className=''; tag.id='boostTag'; }
  else { tag.textContent=''; tag.className=''; tag.id='boostTag'; }
  $('scoreNum').textContent=Math.floor(P.score).toLocaleString();
  $('scoreSub').textContent=(mode==='single'?'Score':'Time '+fmtTime(raceTime))+' · '+(P.dist/1000).toFixed(2)+' km';
  if(mode!=='single'){
    var total=bots.length+1+(mode==='online'&&remote.connected?1:0);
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
    $('posSub').textContent='Position · '+Math.max(0,Math.round(RACE_DIST-P.dist))+' m to go';
    $('progressFill').style.width=clamp(P.dist/RACE_DIST*100,0,100)+'%';
    bots.forEach(function(b){ if(b.dot) b.dot.style.left=clamp(b.dist/RACE_DIST*100,0,100)+'%'; });
    if(remote.dot) remote.dot.style.left=clamp(remote.dist/RACE_DIST*100,0,100)+'%';
  }
}

