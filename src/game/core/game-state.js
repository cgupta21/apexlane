/* ---------------- Game state ---------------- */
var RACE_DIST=3000;
var RECORDS_STORAGE_KEY='apexlane.records.v1';
var CINEMATIC_STORAGE_KEY='apexlane.cinematic.v1';
var state='menu'; /* menu | intro | countdown | racing | paused | finished */
var mode='single'; /* single | bots | timetrial | elimination | drift | online */
var cinematicMode='full';
try{
  var _cm=localStorage.getItem(CINEMATIC_STORAGE_KEY);
  if(_cm==='full'||_cm==='short'||_cm==='off') cinematicMode=_cm;
}catch(e){}
function saveCinematicMode(m){
  cinematicMode=(m==='short'||m==='off')?m:'full';
  try{ localStorage.setItem(CINEMATIC_STORAGE_KEY,cinematicMode); }catch(e){}
}
function effectiveCinematicMode(){
  try{
    if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'off';
  }catch(e){}
  return cinematicMode;
}
var introT=0,introDur=0,introSkipped=false,finishCamT=0,finishCamDur=0;
function makeDamageState(){
  return {front:0,rear:0,left:0,right:0,total:0,level:'Pristine',cd:{front:0,rear:0,left:0,right:0}};
}
function damageLevel(total){
  if(total>=85) return 'Critical';
  if(total>=60) return 'Heavy';
  if(total>=30) return 'Moderate';
  if(total>=10) return 'Light';
  return 'Pristine';
}
function applyVehicleDamage(actor,zone,impulseDv){
  if(!actor) return;
  if(!actor.dmg) actor.dmg=makeDamageState();
  var d=actor.dmg;
  if(d.cd[zone]>0) return;
  var add=clamp((impulseDv-1.5)*2.8,0,42);
  if(add<=0.5) return;
  d.cd[zone]=0.22;
  d[zone]=clamp(Math.round(d[zone]+add),0,100);
  d.total=Math.min(100,Math.round((d.front+d.rear+d.left+d.right)*0.45));
  d.level=damageLevel(d.total);
}
function stepDamageCooldowns(actor,dt){
  if(!actor||!actor.dmg) return;
  var cd=actor.dmg.cd;
  if(cd.front>0) cd.front=Math.max(0,cd.front-dt);
  if(cd.rear>0) cd.rear=Math.max(0,cd.rear-dt);
  if(cd.left>0) cd.left=Math.max(0,cd.left-dt);
  if(cd.right>0) cd.right=Math.max(0,cd.right-dt);
}
var P={dist:0,x:0,y:0,vy:0,airborne:false,airTime:0,airStart:0,pitch:0,roll:0,rollVel:0,suspY:0,suspVy:0,onRamp:null,speed:0,steer:0,steerAngle:0,heading:0,slip:0,angVel:0,kbX:0,impactTimer:0,nitro:0.7,score:0,combo:1,comboTimer:0,shake:0,finished:false,finishTime:0,
  boosting:false,nitroActive:false,wasBoosting:false,boostTime:0,heat:0,overheated:false,perfectT:0,draft:false,drifting:false,driftTurn:false,curv:0,lastPos:0,contactCd:0,railCd:0,
  driftScore:0,driftBank:0,driftCombo:1,driftHoldT:0,driftAngleDeg:0,driftEligible:false,eliminated:false,newRecord:false,dmg:makeDamageState()};
var eventCd=0,elimTimer=30,elimLastMsg='';
var raceTime=0,countdownT=0,camMode=0,menuAngle=0.6,toastTimer=0;
function activeRaceDist(){
  var gm=GAME_MODES[mode];
  return gm&&gm.distSelectable?trialDist:RACE_DIST;
}
function recordKey(m){
  return (m==='timetrial'?'tt':'dc')+':'+trackId+':'+roadType+':'+CARS[selCar].id+':'+activeRaceDist()+':'+nitroMode;
}
function loadRecords(){
  if(typeof profile!=='undefined') return profile.records;
  try{
    var r=JSON.parse(localStorage.getItem(RECORDS_STORAGE_KEY));
    return (r&&typeof r==='object'&&!Array.isArray(r))?r:{};
  }catch(e){ return {}; }
}
function getRecord(m){
  var r=loadRecords(), val=r[recordKey(m)];
  return Number.isFinite(val)?val:null;
}
function saveRecord(m,val){
  if(typeof profile!=='undefined'){
    profile.records[recordKey(m)]=val;
    return saveProfileNow();
  }
  try{
    var r=loadRecords();
    r[recordKey(m)]=val;
    localStorage.setItem(RECORDS_STORAGE_KEY,JSON.stringify(r));
  }catch(e){}
}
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
  if(typeof pwaReloading==='function'&&pwaReloading()) return;
  if(newMode==='online'&&!shared) return;
  if(typeof clearAllInputs==='function') clearAllInputs(true);
  mode=newMode;
  var gm=GAME_MODES[mode]||GAME_MODES.single;
  if(gm.requireSnake&&roadType!=='snake'){
    if(typeof setRoadType==='function') setRoadType('snake');
    else roadType='snake';
  }
  clearActors();
  P.dist=0; P.x=0; P.y=0; P.vy=0; P.airborne=false; P.airTime=0; P.pitch=0; P.roll=0; P.rollVel=0; P.suspY=0; P.suspVy=0; P.onRamp=null; P.speed=0; P.steer=0; P.steerAngle=0; P.heading=0; P.slip=0; P.angVel=0; P.kbX=0; P.impactTimer=0; P.nitro=NITRO_MODES[nitroMode].start;
  P.score=0; P.combo=1; P.comboTimer=0; P.shake=0;
  P.boosting=false; P.nitroActive=false; P.wasBoosting=false; P.boostTime=0; P.heat=0; P.overheated=false;
  P.perfectT=0; P.draft=false; P.drifting=false; P.driftTurn=false; P.curv=0; P.lastPos=0; P.railCd=0; P.contactCd=0; P.airStart=0; P.stage2=false; eventCd=0;
  P.driftScore=0; P.driftBank=0; P.driftCombo=1; P.driftHoldT=0; P.driftAngleDeg=0; P.driftEligible=false; P.eliminated=false; P.newRecord=false; P.dmg=makeDamageState();
  if(typeof updateCarDamageVisuals==='function'&&playerCar) updateCarDamageVisuals(playerCar,P.dmg);
  P.finished=false; P.finishTime=0; raceTime=0; elimTimer=gm.elimInterval||30; elimLastMsg='';
  acc=0; frame._lastN=null;
  var random=shared?raceRandom(shared.offer.seed):Math.random;
  if(shared){
    var slot=localGridSlot();
    P.dist=slot.dist; P.x=slot.x;
    resetRemoteRace(peerGridSlot());
  }
  spawnPickups(random);
  spawnRamps();
  if(gm.traffic) spawnTraffic(random);
  if(typeof resetWeatherState==='function'){
    var wUse=(shared&&shared.offer&&shared.offer.weather)?shared.offer.weather:(typeof weatherMode!=='undefined'?weatherMode:'clear');
    var wSeed=(shared&&shared.offer&&shared.offer.weatherSeed)?shared.offer.weatherSeed:(Date.now()>>>0);
    resetWeatherState(wUse,wSeed,trackId);
  }
  if(gm.bots>0){
    spawnBots(gm.bots,shared?shared.grid.slice(2):null,random);
    $('posPlate').style.display='';
    $('progressWrap').style.display=mode==='elimination'?'none':'';
    buildProgressDots();
    P.lastPos=playerPosition();
  }else{
    $('posPlate').style.display='none';
    $('progressWrap').style.display=gm.distSelectable?'':'none';
    if(gm.distSelectable) buildProgressDots();
  }
  if(mode==='online'&&remote.connected){
    var rspec=CARS[remote.carIdx]||CARS[0];
    remote.mesh=buildCar(rspec,remote.color||0x1450c8,remote.custom);
    scene.add(remote.mesh);
  }
  $('menu').style.display='none';
  $('pauseSheet').classList.remove('open');
  $('finishSheet').classList.remove('open');
  if($('updateToast')) $('updateToast').hidden=true;
  $('hud').classList.add('on');
  if(typeof beginProfileRun==='function') beginProfileRun(newMode,shared);
  if(isTouch) $('touch').classList.add('on');
  finishCamT=0; finishCamDur=0;
  if($('finishBanner')) $('finishBanner').hidden=true;
  var effCin=effectiveCinematicMode();
  if(mode!=='online'&&effCin!=='off'){
    introDur=(mode==='single')?(effCin==='short'?1.0:1.8):(effCin==='short'?2.0:4.0);
    introT=introDur; introSkipped=false;
    state='intro';
    if($('introTrack')) $('introTrack').textContent=currentTrack().name;
    if($('introSub')) $('introSub').textContent=((GAME_MODES[mode]&&GAME_MODES[mode].label)||mode)+' · '+CARS[selCar].name;
    if($('introOverlay')) $('introOverlay').hidden=false;
    $('hud').classList.add('intro-active');
    $('countdown').style.display='none';
    lastT=performance.now();
    updateHUD();
  }else{
    beginCountdown(shared);
    if(mode==='online'&&effCin!=='off'){
      introSkipped=false;
      if($('introTrack')) $('introTrack').textContent=currentTrack().name;
      if($('introSub')) $('introSub').textContent='Play with Friends · '+CARS[selCar].name;
      if($('introOverlay')) $('introOverlay').hidden=false;
      $('hud').classList.add('intro-active');
    }
  }
}
function beginCountdown(shared){
  introT=0; introSkipped=true;
  if($('introOverlay')) $('introOverlay').hidden=true;
  $('hud').classList.remove('intro-active');
  state='countdown'; countdownT=shared?ONLINE_COUNTDOWN/1000:3.6;
  lastT=performance.now();
  var cd=$('countdown');
  cd.textContent=shared?'Ready…':'3';
  cd.classList.remove('go','pop');
  cd.style.color='';
  cd.style.display='block';
  void cd.offsetWidth;
  cd.classList.add('pop');
  frame._lastCdText=cd.textContent;
  updateHUD();
}
function skipIntro(){
  if(state==='intro'){ beginCountdown(false); return true; }
  if(state==='countdown'&&mode==='online'&&!introSkipped){
    introSkipped=true;
    if($('introOverlay')) $('introOverlay').hidden=true;
    $('hud').classList.remove('intro-active');
    return true;
  }
  return false;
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
  if(typeof flushPartialDistanceOnQuit==='function') flushPartialDistanceOnQuit();
  if(typeof stopGamepadHaptics==='function') stopGamepadHaptics();
  if(typeof clearAllInputs==='function') clearAllInputs();
  state='menu'; clearActors();
  introT=0; introDur=0; introSkipped=false; finishCamT=0; finishCamDur=0;
  $('hud').classList.remove('on','intro-active'); $('touch').classList.remove('on');
  $('pauseSheet').classList.remove('open'); $('finishSheet').classList.remove('open');
  if($('introOverlay')) $('introOverlay').hidden=true;
  if($('finishBanner')) $('finishBanner').hidden=true;
  if($('modeBadge')) $('modeBadge').hidden=true;
  if($('dmgBadge')) $('dmgBadge').hidden=true;
  if($('weatherBadge')) $('weatherBadge').hidden=true;
  if(typeof disposeWeatherResources==='function') disposeWeatherResources();
  if(typeof resetWeatherState==='function') resetWeatherState('clear',1337,trackId);
  $('countdown').style.display='none';
  $('countdown').classList.remove('go','pop');
  $('menu').style.display='';
  P.dist=0; P.x=0; P.y=0; P.vy=0; P.airborne=false; P.pitch=0; P.roll=0; P.rollVel=0; P.suspY=0; P.suspVy=0; P.onRamp=null; P.speed=0; P.steer=0; P.steerAngle=0; P.heading=0; P.slip=0; P.angVel=0; P.kbX=0; P.impactTimer=0; P.boosting=false; P.nitroActive=false; P.dmg=makeDamageState();
  if(typeof updateCarDamageVisuals==='function'&&playerCar) updateCarDamageVisuals(playerCar,P.dmg);
  if(engineGain) engineGain.gain.value=0;
  if(typeof showUpdateBannerIfSafe==='function') showUpdateBannerIfSafe();
}
function standings(){
  var rows=[{name:playerName()+' (You)',dist:P.dist,me:true,finished:P.finished,time:P.finishTime,eliminated:P.eliminated,elimOrder:P.eliminated?0:999,id:-1}];
  bots.forEach(function(b){ rows.push({name:b.name,dist:b.dist,finished:b.finished,time:b.finishTime,eliminated:!!b.eliminated,elimOrder:b.elimOrder||999,id:b.id||0}); });
  if(mode==='online'&&remote.connected) rows.push({name:remote.name,dist:remote.dist,finished:remote.finished,time:remote.finishTime||0,eliminated:false,elimOrder:999,id:99});
  rows.sort(function(a,b){
    if(a.eliminated!==b.eliminated) return a.eliminated?1:-1;
    if(a.eliminated&&b.eliminated) return b.elimOrder-a.elimOrder;
    if(a.finished&&b.finished) return a.time-b.time;
    if(a.finished) return -1; if(b.finished) return 1;
    return b.dist-a.dist;
  });
  return rows;
}
function eliminateLastRacer(){
  if(mode!=='elimination'||state!=='racing') return;
  var active=[{isPlayer:true,dist:P.dist,id:-1,name:playerName()}];
  bots.forEach(function(b){ if(!b.eliminated) active.push({isPlayer:false,bot:b,dist:b.dist,id:b.id||0,name:b.name}); });
  if(active.length<=1){
    P.finished=true; P.finishTime=raceTime; finishRace(); return;
  }
  active.sort(function(a,b){ return (a.dist-b.dist)||(b.id-a.id); });
  var loser=active[0];
  var order=8-active.length+1;
  if(loser.isPlayer){
    P.eliminated=true; P.finished=true; P.finishTime=raceTime;
    toast('ELIMINATED!',1.8); blip(180,0.3,'sawtooth',0.15);
    finishRace();
    return;
  }
  loser.bot.eliminated=true;
  loser.bot.elimOrder=order;
  if(loser.bot.mesh) loser.bot.mesh.visible=false;
  elimLastMsg=loser.name+' eliminated';
  toast('ELIMINATED: '+loser.name.toUpperCase(),1.8);
  blip(240,0.22,'sawtooth',0.11);
  if(active.length-1<=1){
    P.finished=true; P.finishTime=raceTime; finishRace();
  }
}
function playerPosition(){
  var rows=standings();
  for(var k=0;k<rows.length;k++) if(rows[k].me) return k+1;
  return 1;
}
function stopRaceDriving(){
  if(typeof stopGamepadHaptics==='function') stopGamepadHaptics();
  if(typeof clearAllInputs==='function') clearAllInputs();
  P.nitroActive=false; P.boosting=false;
  $('pauseSheet').classList.remove('open');
  $('touch').classList.remove('on');
  if(engineGain) engineGain.gain.value=0;
}
function finishRace(){
  if(mode==='online'){
    reachOnlineFinish(performance.now());
    return;
  }
  stopRaceDriving();
  if(mode==='drift'&&P.driftBank>0){
    P.driftScore+=Math.round(P.driftBank*P.driftCombo);
    P.driftBank=0; P.driftCombo=1;
  }
  state='finished';
  var rows=standings(), pos=playerPosition();
  var improvedTT=false;
  if(mode==='timetrial'){
    var prevBest=getRecord('timetrial'), tVal=+(P.finishTime||raceTime).toFixed(3);
    if(prevBest!==null&&tVal<prevBest) improvedTT=true;
    if(prevBest===null||tVal<prevBest){ P.newRecord=true; saveRecord('timetrial',tVal); }
    $('finishPlace').textContent=fmtTime(tVal);
    $('finishTitle').textContent=P.newRecord?'New Personal Best!':'Time Trial Complete';
    $('finishInfo').textContent=(currentTrack().name)+' · '+(activeRaceDist()/1000)+' km · '+(prevBest!==null?'Best '+fmtTime(Math.min(prevBest,tVal)):'First record set');
  }else if(mode==='drift'){
    var dScore=Math.round(P.driftScore), dBest=getRecord('drift');
    if(dBest===null||dScore>dBest){ P.newRecord=true; saveRecord('drift',dScore); }
    $('finishPlace').textContent=dScore.toLocaleString();
    $('finishTitle').textContent=P.newRecord?'New Drift Record!':'Drift Challenge Complete';
    $('finishInfo').textContent=(currentTrack().name)+' · '+(activeRaceDist()/1000)+' km · Time '+fmtTime(raceTime)+(dBest!==null?' · Best '+Math.max(dBest,dScore).toLocaleString():'');
  }else if(mode==='elimination'){
    var won=!P.eliminated;
    $('finishPlace').textContent=won?'1st':ordinal(pos);
    $('finishTitle').textContent=won?'Elimination Winner!':'Eliminated';
    $('finishInfo').textContent=(currentTrack().name)+' · Survived '+fmtTime(raceTime)+' · '+DIFFS[difficulty].label+' bots';
  }else{
    $('finishPlace').textContent=mode==='single'?Math.floor(P.score).toLocaleString():ordinal(pos);
    $('finishTitle').textContent=mode==='single'?'Run complete':(pos===1?'You win':ordinal(pos)+' place');
    $('finishInfo').textContent=mode==='single'
      ? (roadType==='snake'?'Winding road · ':'Straight run · ')+'Distance '+(P.dist/1000).toFixed(2)+' km · Time '+fmtTime(raceTime)
      : '3 km '+(roadType==='snake'?'winding-road':'straight')+' sprint vs '+DIFFS[difficulty].label+' bots · Your time '+fmtTime(P.finishTime||raceTime)+' · Score '+Math.floor(P.score).toLocaleString()+(pos>1?' · '+rows[0].name+' took it this time.':'');
  }
  var html='';
  if(mode==='bots'||mode==='elimination'){
    rows.forEach(function(r,idx){
      html+='<tr'+(r.me?' class="me"':'')+'><td>'+(idx+1)+'</td><td>'+escapeHtml(r.name)+'</td><td>'+(r.eliminated?'OUT':(r.finished?fmtTime(r.time):Math.round(r.dist)+' m'))+'</td></tr>';
    });
  }
  $('resultsTable').innerHTML=html;
  setFinishActions(true);
  if(typeof recordRaceFinish==='function'){
    recordRaceFinish({
      mode:mode,pos:pos,total:rows.length,eliminated:P.eliminated,
      time:P.finishTime||raceTime,distM:P.dist,
      score:mode==='drift'?Math.round(P.driftScore):Math.round(P.score),
      newRecord:P.newRecord,improvedTT:improvedTT
    });
  }
  presentFinish(pos);
}
function setFinishActions(available){
  $('btnAgain').disabled=!available;
  $('btnChangeSetup').disabled=!available;
}
function presentFinish(pos){
  blip(pos===1?880:520,0.35,'triangle',0.16);
  if(pos===1) setTimeout(function(){ blip(1174,0.4,'triangle',0.14); },180);
  if(typeof playGamepadHaptic==='function') playGamepadHaptic('finish',0.7);
  var effCin=effectiveCinematicMode();
  if(mode!=='single'&&effCin!=='off'){
    $('finishSheet').classList.remove('open');
    finishCamDur=(effCin==='short')?0.95:1.9;
    finishCamT=finishCamDur;
    if($('fbPlace')) $('fbPlace').textContent=$('finishPlace').textContent;
    if($('fbTitle')) $('fbTitle').textContent=$('finishTitle').textContent;
    if($('fbSub')) $('fbSub').textContent=(currentTrack().name)+(P.newRecord?' · New Record!':'');
    if($('finishBanner')) $('finishBanner').hidden=false;
    if(typeof showUpdateBannerIfSafe==='function') showUpdateBannerIfSafe();
  }else{
    openFinishSheet();
  }
}
function openFinishSheet(){
  finishCamT=0;
  if($('finishBanner')) $('finishBanner').hidden=true;
  $('finishSheet').classList.add('open');
  if(typeof showUpdateBannerIfSafe==='function') showUpdateBannerIfSafe();
}
function skipFinishCam(){
  if(state==='finished'&&finishCamT>0){ openFinishSheet(); return true; }
  return false;
}
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function playerName(){ return ($('playerName').value||'Racer').trim().slice(0,14)||'Racer'; }

