/* ---------------- UI wiring ---------------- */
var OPT_NOTES={
 rookie:'<b>Rookie bots</b> make mistakes and rarely touch nitro. Learn the road here.',
 pro:'<b>Pro bots</b> pick clean lines, draft and defend. A real race.',
 legend:'<b>Legend bots</b> hunt your slipstream, defend their line and save nitro for the kill.'
};
var NITRO_NOTES={
 street:' <b>Street nitro</b> is gentle and never overheats.',
 pro:' <b>Pro nitro</b> is balanced, with a stage 2 overdrive.',
 overdrive:' <b>Overdrive nitro</b> is violent, but long burns overheat it.'
};
var ROAD_NOTES={
 straight:'<b>Straight run</b> is the classic expressway. ',
 snake:'<b>Winding road</b> (serpentine) curves left and right in S-bends. Brake or <b>drift the turns</b> (Shift / DRIFT), or the bend throws you at the rail. '
};
function refreshOptNote(){
  $('optNote').innerHTML=ROAD_NOTES[roadType]+OPT_NOTES[difficulty]+NITRO_NOTES[nitroMode];
}
function setRoadType(r){
  roadType=(r==='snake')?'snake':'straight';
  document.querySelectorAll('#roadPick button').forEach(function(x){
    var on=x.dataset.road===roadType;
    x.classList.toggle('on',on);
    x.setAttribute('aria-pressed',on?'true':'false');
  });
  refreshOptNote();
}
document.querySelectorAll('#roadPick button').forEach(function(b){
  b.addEventListener('click',function(){
    setRoadType(b.dataset.road);
    initAudio(); blip(roadType==='snake'?760:560,0.07,'triangle',0.1);
  });
});
document.querySelectorAll('#diffPick button').forEach(function(b){
  b.addEventListener('click',function(){
    difficulty=b.dataset.diff;
    document.querySelectorAll('#diffPick button').forEach(function(x){ x.classList.toggle('on',x===b); });
    refreshOptNote(); initAudio(); blip(600,0.06);
  });
});
document.querySelectorAll('#nitroPick button').forEach(function(b){
  b.addEventListener('click',function(){
    nitroMode=b.dataset.nitro;
    document.querySelectorAll('#nitroPick button').forEach(function(x){ x.classList.toggle('on',x===b); });
    refreshOptNote(); initAudio(); whoosh(nitroMode==='overdrive');
  });
});
function startMode(m){ initAudio(); blip(720,0.1,'triangle',0.1); resetRace(m); }
$('btnSingle').addEventListener('click',function(){ startMode('single'); });
$('btnBots').addEventListener('click',function(){ startMode('bots'); });
$('btnOnline').addEventListener('click',function(){
  initAudio();
  $('onlineSheet').classList.add('open');
  $('onlineHome').style.display=''; $('onlineLobby').style.display='none';
  onlineStatus('');
});
$('btnOnlineClose').addEventListener('click',function(){ $('onlineSheet').classList.remove('open'); });
$('btnHost').addEventListener('click',hostRoom);
$('btnJoin').addEventListener('click',joinRoom);
$('joinCode').addEventListener('keydown',function(e){ if(e.key==='Enter') joinRoom(); });
$('btnLeaveOnline').addEventListener('click',function(){
  destroyPeer();
  $('onlineHome').style.display=''; $('onlineLobby').style.display='none';
  onlineStatus('Left the room.');
});
$('btnStartOnline').addEventListener('click',function(){
  if(!isHost) return;
  sendNet({t:'start',road:roadType});
  $('onlineSheet').classList.remove('open');
  resetRace('online');
  toast(remote.connected?'Race vs '+remote.name:'Bots fill the grid',2);
});
$('carPrev').addEventListener('click',function(){ selCar=(selCar+CARS.length-1)%CARS.length; selColor=0; setPlayerCar(); blip(560,0.06); });
$('carNext').addEventListener('click',function(){ selCar=(selCar+1)%CARS.length; selColor=0; setPlayerCar(); blip(640,0.06); });
document.querySelectorAll('#envpick button').forEach(function(b){
  b.addEventListener('click',function(){ applyEnv(b.dataset.env); blip(600,0.06); });
});
$('btnCam').addEventListener('click',function(){ initAudio(); cycleCam(); });
$('btnSound').addEventListener('click',function(){ initAudio(); toggleMute(); });
$('btnPause').addEventListener('click',function(){ togglePause(); });
$('btnResume').addEventListener('click',function(){ togglePause(); });
$('btnEndRun').addEventListener('click',function(){ $('pauseSheet').classList.remove('open'); finishRace(); });
$('btnRestart').addEventListener('click',function(){
  $('pauseSheet').classList.remove('open');
  if(mode==='online'&&isHost) sendNet({t:'start',road:roadType});
  resetRace(mode);
});
$('btnQuit').addEventListener('click',function(){ if(mode==='online') destroyPeer(); quitToMenu(); });
$('btnAgain').addEventListener('click',function(){
  $('finishSheet').classList.remove('open');
  if(mode==='online'&&isHost) sendNet({t:'start',road:roadType});
  resetRace(mode);
});
$('btnFinishMenu').addEventListener('click',function(){ if(mode==='online') destroyPeer(); quitToMenu(); });
document.addEventListener('pointerdown',function(){ initAudio(); },{once:true});

window.addEventListener('resize',function(){
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth,window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));
});

