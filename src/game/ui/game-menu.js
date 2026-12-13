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
function setTrack(id,keepRoad){
  trackId=Object.hasOwn(TRACKS,id)?id:'horizon';
  document.querySelectorAll('#trackPick button').forEach(function(x){
    x.classList.toggle('on',x.dataset.track===trackId);
  });
  if(!keepRoad) setRoadType(currentTrack().defaultRoad);
  if(typeof applyEnv==='function') applyEnv(envName);
}
document.querySelectorAll('#trackPick button').forEach(function(b){
  b.addEventListener('click',function(){
    setTrack(b.dataset.track,false);
    initAudio(); blip(680,0.07,'triangle',0.1);
  });
});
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
function refreshGfxUI(){
  document.querySelectorAll('#gfxQualPick button').forEach(function(x){ x.classList.toggle('on',x.dataset.gfxq===gfxSettings.quality); });
  document.querySelectorAll('#gfxFpsPick button').forEach(function(x){ x.classList.toggle('on',+x.dataset.gfxfps===gfxSettings.fpsLimit); });
  document.querySelectorAll('#gfxShowFpsPick button').forEach(function(x){ x.classList.toggle('on',(+x.dataset.gfxsfps===1)===gfxSettings.showFps); });
}
document.querySelectorAll('#gfxQualPick button').forEach(function(b){
  b.addEventListener('click',function(){ setGfxQuality(b.dataset.gfxq); refreshGfxUI(); blip(620,0.06); });
});
document.querySelectorAll('#gfxFpsPick button').forEach(function(b){
  b.addEventListener('click',function(){ gfxSettings.fpsLimit=+b.dataset.gfxfps; saveGfxSettings(); refreshGfxUI(); blip(620,0.06); });
});
document.querySelectorAll('#gfxShowFpsPick button').forEach(function(b){
  b.addEventListener('click',function(){
    gfxSettings.showFps=+b.dataset.gfxsfps===1; saveGfxSettings();
    var fc=$('fpsCounter'); if(fc) fc.hidden=!gfxSettings.showFps;
    refreshGfxUI(); blip(620,0.06);
  });
});
if($('btnResetGfx')) $('btnResetGfx').addEventListener('click',function(){ resetGfxSettings(); refreshGfxUI(); blip(540,0.08); });
refreshGfxUI();
document.querySelectorAll('#settingsTabs button').forEach(function(b){
  b.addEventListener('click',function(){
    var tab=b.dataset.stab;
    document.querySelectorAll('#settingsTabs button').forEach(function(x){
      var on=x===b; x.classList.toggle('on',on); x.setAttribute('aria-selected',on?'true':'false');
    });
    var raceEl=document.querySelector('.cinema-race');
    if(raceEl&&$('menu').dataset.view==='settings') raceEl.hidden=tab!=='gameplay';
    document.querySelectorAll('.settings-pane').forEach(function(p){ p.hidden=p.dataset.spane!==tab; });
    blip(620,0.05);
  });
});
if($('btnSettingsMute')) $('btnSettingsMute').addEventListener('click',function(){
  initAudio(); toggleMute();
});
function refreshAudioUI(){
  if(typeof audioSettings==='undefined') return;
  ['master','engine','sfx','opponent','ambience','ui'].forEach(function(k){
    var inp=$('aud-'+k), out=$('aud-'+k+'-val');
    if(inp) inp.value=Math.round(audioSettings[k]*100);
    if(out) out.textContent=Math.round(audioSettings[k]*100)+'%';
  });
  $('btnSound').textContent=muted?'✕':'♪';
  if($('btnSettingsMute')) $('btnSettingsMute').textContent=muted?'Mute All: On':'Mute All: Off';
}
['master','engine','sfx','opponent','ambience','ui'].forEach(function(k){
  var inp=$('aud-'+k);
  if(inp) inp.addEventListener('input',function(){
    audioSettings[k]=clamp(+inp.value/100,0,1);
    saveAudioSettings(); applyAudioVolumes(); refreshAudioUI();
  });
});
if($('btnResetAudio')) $('btnResetAudio').addEventListener('click',function(){
  resetAudioSettings(); refreshAudioUI(); blip(540,0.08);
});
refreshAudioUI();
function startMode(m){ if(peer) destroyPeer(); initAudio(); blip(720,0.1,'triangle',0.1); resetRace(m); }
$('btnSingle').addEventListener('click',function(){ startMode('single'); });
$('btnBots').addEventListener('click',function(){ startMode('bots'); });
if($('btnTimeTrial')) $('btnTimeTrial').addEventListener('click',function(){ startMode('timetrial'); });
if($('btnElimination')) $('btnElimination').addEventListener('click',function(){ startMode('elimination'); });
if($('btnDriftChallenge')) $('btnDriftChallenge').addEventListener('click',function(){ startMode('drift'); });
document.querySelectorAll('#distPick button').forEach(function(b){
  b.addEventListener('click',function(){
    trialDist=+b.dataset.dist||3000;
    document.querySelectorAll('#distPick button').forEach(function(x){ x.classList.toggle('on',x===b); });
    initAudio(); blip(600,0.06);
  });
});
if($('btnChangeSetup')) $('btnChangeSetup').addEventListener('click',function(){
  if(mode==='online') destroyPeer();
  quitToMenu();
  var playBtn=document.querySelector('.cinema-nav [data-go="play"]');
  if(playBtn) playBtn.click();
});
$('btnOnline').addEventListener('click',function(){
  initAudio();
  $('onlineSheet').classList.add('open');
  if(peer&&roomCodeStr&&(isHost||conn)) showLobby(roomCodeStr);
  else{ $('onlineHome').style.display=''; $('onlineLobby').style.display='none'; }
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
$('btnStartOnline').addEventListener('click',startOnlineRace);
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
  if(mode==='online') requestOnlineRestart();
  else{ $('pauseSheet').classList.remove('open'); resetRace(mode); }
});
$('btnQuit').addEventListener('click',function(){ if(mode==='online') destroyPeer(); quitToMenu(); });
$('btnAgain').addEventListener('click',function(){
  if(mode==='online') requestOnlineRestart();
  else{ $('finishSheet').classList.remove('open'); resetRace(mode); }
});
$('btnFinishMenu').addEventListener('click',function(){ if(mode==='online') destroyPeer(); quitToMenu(); });
document.addEventListener('pointerdown',function(){ initAudio(); },{once:true});
