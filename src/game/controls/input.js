/* ---------------- Input ---------------- */
var KEYMAP={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'nitro',KeyN:'nitro',ShiftLeft:'drift',ShiftRight:'drift'};
var activeKeys=new Set(),touchPointers=new Map();
function drivingInputAllowed(){
  return !document.hidden&&!(window.ApexMobile&&window.ApexMobile.isPortrait())&&
    (state==='racing'||state==='countdown')&&!$('pauseSheet').classList.contains('open');
}
function updateAction(action){
  var held=false;
  activeKeys.forEach(function(code){ if(KEYMAP[code]===action) held=true; });
  touchPointers.forEach(function(btn){ if(btn.dataset.k===action) held=true; });
  keys[action]=held;
}
function triggerNitro(){
  if(!drivingInputAllowed()) return;
  if(P.nitroActive||P.overheated||P.nitro<=0.01) return;
  if(!(keys.gas||P.speed>4)) return;
  P.nitroActive=true;
  if(typeof profileRecordNitro==='function') profileRecordNitro();
  if(typeof playGamepadHaptic==='function') playGamepadHaptic('nitro',0.65);
}
document.addEventListener('keydown',function(e){
  if(window.ApexDialogs&&window.ApexDialogs.current()) return;
  if(e.target&&e.target.tagName==='INPUT') return;
  if(window.ApexMobile&&window.ApexMobile.isPortrait()) return;
  initAudio();
  if(KEYMAP[e.code]&&typeof gamepadState!=='undefined'){
    gamepadState.activeSource='keyboard';
    if(typeof clearGamepadDriving==='function') clearGamepadDriving();
  }
  if((e.code==='Space'||e.code==='Enter')&&!e.repeat){
    if(typeof skipIntro==='function'&&skipIntro()){ e.preventDefault(); return; }
    if(typeof skipFinishCam==='function'&&skipFinishCam()){ e.preventDefault(); return; }
  }
  if(KEYMAP[e.code]&&drivingInputAllowed()){
    e.preventDefault();
    activeKeys.add(e.code);
    updateAction(KEYMAP[e.code]);
    if(KEYMAP[e.code]==='nitro'&&!e.repeat) triggerNitro();
  }
  if(e.repeat) return;
  if(e.code==='KeyC') cycleCam();
  if(e.code==='KeyP'||e.code==='Escape') togglePause();
  if(e.code==='KeyM') toggleMute();
});
document.addEventListener('keyup',function(e){
  if(!activeKeys.delete(e.code)) return;
  updateAction(KEYMAP[e.code]);
  e.preventDefault();
});
function releaseTouch(pointer){
  var btn=touchPointers.get(pointer);
  if(!btn) return;
  touchPointers.delete(pointer);
  btn.classList.toggle('held',Array.from(touchPointers.values()).includes(btn));
  updateAction(btn.dataset.k);
}
function clearAllInputs(keepMotion){
  if(typeof tiltSteering!=='undefined'&&tiltSteering) tiltSteering.clear(keepMotion===true);
  if(typeof clearGamepadDriving==='function') clearGamepadDriving();
  if(typeof stopGamepadHaptics==='function') stopGamepadHaptics();
  activeKeys.clear();
  var pointers=Array.from(touchPointers);
  touchPointers.clear();
  pointers.forEach(function(entry){
    var btn=entry[1];
    btn.classList.remove('held');
    if(btn.hasPointerCapture&&btn.hasPointerCapture(entry[0])) btn.releasePointerCapture(entry[0]);
  });
  Object.keys(keys).forEach(function(k){ keys[k]=false; });
}
window.addEventListener('blur',clearAllInputs);
window.addEventListener('pagehide',clearAllInputs);
if($('btnSkipIntro')) $('btnSkipIntro').addEventListener('click',function(){ initAudio(); if(typeof skipIntro==='function') skipIntro(); blip(620,0.06); });
/* Reset held controls immediately. The motion controller compares the
   actual screen angle and discards readings only when their axes change. */
function clearDisplayInputs(){ clearAllInputs(true); }
window.addEventListener('apexfullscreenchange',clearDisplayInputs);
window.addEventListener('orientationchange',clearDisplayInputs);
if(screen.orientation&&screen.orientation.addEventListener) screen.orientation.addEventListener('change',clearDisplayInputs);
window.addEventListener('apexorientationchange',function(){
  clearDisplayInputs();
  if(window.ApexMobile.isPortrait()&&state==='racing'&&mode!=='online') togglePause(true);
});
document.addEventListener('visibilitychange',function(){
  clearAllInputs();
  if(document.hidden&&state==='racing'&&mode!=='online') togglePause(true);
});
document.querySelectorAll('.tbtn').forEach(function(btn){
  btn.addEventListener('pointerdown',function(e){
    if(e.button!==0||!drivingInputAllowed()||touchPointers.has(e.pointerId)) return;
    e.preventDefault();
    initAudio();
    if(typeof gamepadState!=='undefined'){
      gamepadState.activeSource='touch';
      if(typeof clearGamepadDriving==='function') clearGamepadDriving();
    }
    touchPointers.set(e.pointerId,btn);
    btn.classList.add('held');
    updateAction(btn.dataset.k);
    if(btn.dataset.k==='nitro') triggerNitro();
    try{ btn.setPointerCapture(e.pointerId); }catch(err){}
  });
  btn.addEventListener('lostpointercapture',function(e){ releaseTouch(e.pointerId); });
  btn.addEventListener('contextmenu',function(e){ e.preventDefault(); });
});
['pointerup','pointercancel'].forEach(function(event){
  window.addEventListener(event,function(e){ releaseTouch(e.pointerId); },true);
});
function cycleCam(){
  camMode=(camMode+1)%3;
  toast(['Chase camera','Low camera','Hood camera'][camMode],1);
}
function toggleMute(){
  audioSettings.muted=!audioSettings.muted;
  muted=audioSettings.muted;
  saveAudioSettings();
  applyAudioVolumes();
  $('btnSound').textContent=muted?'✕':'♪';
  if($('btnSettingsMute')) $('btnSettingsMute').textContent=muted?'Mute All: On':'Mute All: Off';
  toast(muted?'Sound off':'Sound on',0.9);
}
function togglePause(force){
  if(mode==='online'&&state==='racing'){
    /* This menu cannot pause the other peer's clock or physics. */
    clearAllInputs();
    if(force===true) return;
    var open=$('pauseSheet').classList.toggle('open');
    $('pauseInfo').textContent='Online race continues';
    $('btnEndRun').style.display='none';
    if(isTouch) $('touch').classList.toggle('on',!open);
    return;
  }
  if(state==='racing'){
    clearAllInputs();
    state='paused';
    $('pauseInfo').textContent=(mode==='single'?'Free run':'Race')+' · '+(roadType==='snake'?'Winding road':'Straight run')+' · '+(P.dist/1000).toFixed(2)+' km · Score '+Math.floor(P.score).toLocaleString();
    $('pauseSheet').classList.add('open');
    $('btnEndRun').style.display=mode==='single'?'':'none';
    $('touch').classList.remove('on');
    if(engineGain) engineGain.gain.value=0;
  }else if(state==='paused'&&force!==true){
    state='racing';
    $('pauseSheet').classList.remove('open');
    if(isTouch) $('touch').classList.add('on');
    lastT=performance.now();
  }
}

