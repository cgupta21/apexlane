/* ---------------- Game state ---------------- */
var RACE_DIST=3000;
var state='menu'; /* menu | countdown | racing | paused | finished */
var mode='single'; /* single | bots | online */
var P={dist:0,x:0,y:0,vy:0,airborne:false,airTime:0,airStart:0,pitch:0,roll:0,rollVel:0,suspY:0,suspVy:0,onRamp:null,speed:0,steer:0,steerAngle:0,heading:0,slip:0,angVel:0,kbX:0,impactTimer:0,nitro:0.7,score:0,combo:1,comboTimer:0,shake:0,finished:false,finishTime:0,
  boosting:false,nitroActive:false,wasBoosting:false,boostTime:0,heat:0,overheated:false,perfectT:0,draft:false,drifting:false,driftTurn:false,curv:0,lastPos:0,contactCd:0,railCd:0};
var eventCd=0;
var raceTime=0,countdownT=0,camMode=0,menuAngle=0.6,toastTimer=0;
var keys={gas:false,brake:false,left:false,right:false,nitro:false,drift:false};
var isTouch=!!(window.ApexMobile&&window.ApexMobile.isMobile);

function toast(msg,secs){
  var t=$('toast'); t.textContent=msg; t.style.opacity='1'; t.classList.add('active'); toastTimer=secs||1.6;
}
function fmtTime(s){
  var m=Math.floor(s/60), sec=s-m*60;
  return m+':'+(sec<10?'0':'')+sec.toFixed(1);
}
function ordinal(n){ return n+(n===1?'st':n===2?'nd':n===3?'rd':'th'); }

function resetRace(newMode,shared){
  if(newMode==='online'&&!shared) return;
  /* Race reset clears held controls, but a stationary sensor may not emit
     another event until you tilt. Keep the latest validated pose. */
  if(typeof clearAllInputs==='function') clearAllInputs(true);
  mode=newMode;
  clearActors();
  P.dist=0; P.x=0; P.y=0; P.vy=0; P.airborne=false; P.airTime=0; P.pitch=0; P.roll=0; P.rollVel=0; P.suspY=0; P.suspVy=0; P.onRamp=null; P.speed=0; P.steer=0; P.steerAngle=0; P.heading=0; P.slip=0; P.angVel=0; P.kbX=0; P.impactTimer=0; P.nitro=NITRO_MODES[nitroMode].start;
  P.score=0; P.combo=1; P.comboTimer=0; P.shake=0;
  P.boosting=false; P.nitroActive=false; P.wasBoosting=false; P.boostTime=0; P.heat=0; P.overheated=false;
  P.perfectT=0; P.draft=false; P.drifting=false; P.driftTurn=false; P.curv=0; P.lastPos=0; P.railCd=0; P.contactCd=0; P.airStart=0; P.stage2=false; eventCd=0;
  P.finished=false; P.finishTime=0; raceTime=0;
  acc=0; frame._lastN=null;
  var random=shared?raceRandom(shared.offer.seed):Math.random;
  if(shared){
    var slot=localGridSlot();
    P.dist=slot.dist; P.x=slot.x;
    resetRemoteRace(peerGridSlot());
  }
  spawnPickups(random);
  spawnRamps();
  if(mode==='single'){
    spawnTraffic(random);
    $('posPlate').style.display='none';
    $('progressWrap').style.display='none';
  }else{
    var botCount=mode==='online'?6:7;
    spawnBots(botCount,shared?shared.grid.slice(2):null,random);
    $('posPlate').style.display='';
    $('progressWrap').style.display='';
    buildProgressDots();
    P.lastPos=playerPosition();
  }
  if(mode==='online'&&remote.connected){
    var rspec=CARS[remote.carIdx]||CARS[0];
    remote.mesh=buildCar(rspec,remote.color||0x1450c8);
    scene.add(remote.mesh);
  }
  $('menu').style.display='none';
  $('hud').classList.add('on');
  if(isTouch) $('touch').classList.add('on');
  state='countdown'; countdownT=shared?ONLINE_COUNTDOWN/1000:3.6;
  lastT=performance.now();
  $('countdown').textContent=shared?'Ready…':'3';
  $('countdown').style.color='#fff';
  $('countdown').style.display='block';
  updateHUD();
}
function buildProgressDots(){
  var track=$('progressTrack');
  track.querySelectorAll('.dot').forEach(function(d){ d.remove(); });
  bots.forEach(function(b,idx){
    var d=document.createElement('div'); d.className='dot';
    d.style.background='#'+BOT_COLORS[idx%BOT_COLORS.length].toString(16).padStart(6,'0');
    track.appendChild(d); b.dot=d;
  });
  if(mode==='online'&&remote.connected){
    var rd=document.createElement('div'); rd.className='dot'; rd.style.background='#fff';
    track.appendChild(rd); remote.dot=rd;
  }
}
function quitToMenu(){
  if(typeof clearAllInputs==='function') clearAllInputs();
  state='menu'; clearActors();
  $('hud').classList.remove('on'); $('touch').classList.remove('on');
  $('pauseSheet').classList.remove('open'); $('finishSheet').classList.remove('open');
  $('countdown').style.display='none';
  $('menu').style.display='';
  P.dist=0; P.x=0; P.y=0; P.vy=0; P.airborne=false; P.pitch=0; P.roll=0; P.rollVel=0; P.suspY=0; P.suspVy=0; P.onRamp=null; P.speed=0; P.steer=0; P.steerAngle=0; P.heading=0; P.slip=0; P.angVel=0; P.kbX=0; P.impactTimer=0; P.boosting=false; P.nitroActive=false;
  if(engineGain) engineGain.gain.value=0;
}
function standings(){
  var rows=[{name:playerName()+' (You)',dist:P.dist,me:true,finished:P.finished,time:P.finishTime}];
  bots.forEach(function(b){ rows.push({name:b.name,dist:b.dist,finished:b.finished,time:b.finishTime}); });
  if(mode==='online'&&remote.connected) rows.push({name:remote.name,dist:remote.dist,finished:remote.finished,time:remote.finishTime||0});
  rows.sort(function(a,b){
    if(a.finished&&b.finished) return a.time-b.time;
    if(a.finished) return -1; if(b.finished) return 1;
    return b.dist-a.dist;
  });
  return rows;
}
function playerPosition(){
  var rows=standings();
  for(var k=0;k<rows.length;k++) if(rows[k].me) return k+1;
  return 1;
}
function finishRace(){
  if(typeof clearAllInputs==='function') clearAllInputs();
  P.nitroActive=false; P.boosting=false;
  state='finished';
  var rows=standings(), pos=playerPosition();
  $('finishPlace').textContent=mode==='single'?Math.floor(P.score).toLocaleString():ordinal(pos);
  $('finishTitle').textContent=mode==='single'?'Run complete':(pos===1?'You win':ordinal(pos)+' place');
  $('finishInfo').textContent=mode==='single'
    ? (roadType==='snake'?'Winding road · ':'Straight run · ')+'Distance '+(P.dist/1000).toFixed(2)+' km · Time '+fmtTime(raceTime)
    : '3 km '+(roadType==='snake'?'winding-road':'straight')+' sprint vs '+DIFFS[difficulty].label+' bots · Your time '+fmtTime(P.finishTime||raceTime)+' · Score '+Math.floor(P.score).toLocaleString()+(pos>1?' · '+rows[0].name+' took it this time.':'');
  var html='';
  rows.forEach(function(r,idx){
    html+='<tr'+(r.me?' class="me"':'')+'><td>'+(idx+1)+'</td><td>'+escapeHtml(r.name)+'</td><td>'+(r.finished?fmtTime(r.time):Math.round(r.dist)+' m')+'</td></tr>';
  });
  $('resultsTable').innerHTML=mode==='single'?'':html;
  $('pauseSheet').classList.remove('open');
  $('finishSheet').classList.add('open');
  $('touch').classList.remove('on');
  if(engineGain) engineGain.gain.value=0;
  blip(pos===1?880:520,0.35,'triangle',0.16);
  if(pos===1) setTimeout(function(){ blip(1174,0.4,'triangle',0.14); },180);
}
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function playerName(){ return ($('playerName').value||'Racer').trim().slice(0,14)||'Racer'; }

