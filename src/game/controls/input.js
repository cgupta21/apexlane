/* ---------------- Input ---------------- */
var KEYMAP={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'nitro',KeyN:'nitro',ShiftLeft:'drift',ShiftRight:'drift'};
document.addEventListener('keydown',function(e){
  if(e.target&&e.target.tagName==='INPUT') return;
  initAudio();
  if(KEYMAP[e.code]&&!(mode==='online'&&$('pauseSheet').classList.contains('open'))){ keys[KEYMAP[e.code]]=true; e.preventDefault(); }
  if(e.code==='KeyC') cycleCam();
  if(e.code==='KeyP'||e.code==='Escape') togglePause();
  if(e.code==='KeyM') toggleMute();
});
document.addEventListener('keyup',function(e){
  if(KEYMAP[e.code]){ keys[KEYMAP[e.code]]=false; e.preventDefault(); }
});
function clearAllInputs(){
  Object.keys(keys).forEach(function(k){ keys[k]=false; });
  document.querySelectorAll('.tbtn.held').forEach(function(b){ b.classList.remove('held'); });
}
window.addEventListener('blur',clearAllInputs);
window.addEventListener('touchcancel',clearAllInputs);
function updateOrientation(){
  var ov=$('rotateOverlay'); if(!ov) return;
  if(!isTouch){ ov.classList.remove('on'); ov.setAttribute('aria-hidden','true'); return; }
  var portrait=window.innerHeight>window.innerWidth;
  ov.classList.toggle('on',portrait);
  ov.setAttribute('aria-hidden',portrait?'false':'true');
  if(portrait){
    clearAllInputs();
    if(state==='racing'&&mode!=='online') togglePause(true);
  }
}
function isFullscreen(){
  return !!(document.fullscreenElement||document.webkitFullscreenElement);
}
function requestMobileFullscreen(){
  var el=document.documentElement;
  var req=el.requestFullscreen||el.webkitRequestFullscreen;
  if(req){
    try{
      var p=req.call(el);
      if(p&&p.then) p.then(function(){
        if(screen.orientation&&screen.orientation.lock) screen.orientation.lock('landscape').catch(function(){});
      }).catch(function(){});
    }catch(e){}
  }
}
function toggleMobileFullscreen(){
  if(isFullscreen()){
    var ex=document.exitFullscreen||document.webkitExitFullscreen;
    if(ex) try{ ex.call(document); }catch(e){}
  }else{
    requestMobileFullscreen();
  }
}
if($('btnFullscreen')) $('btnFullscreen').addEventListener('click',toggleMobileFullscreen);
if($('btnEnterFs')) $('btnEnterFs').addEventListener('click',requestMobileFullscreen);
['fullscreenchange','webkitfullscreenchange','orientationchange'].forEach(function(ev){
  window.addEventListener(ev,function(){
    if(ev==='orientationchange') clearAllInputs();
    setTimeout(function(){
      updateOrientation();
      window.dispatchEvent(new Event('resize'));
    },120);
  });
});
window.addEventListener('resize',updateOrientation);
updateOrientation();
document.addEventListener('visibilitychange',function(){
  if(document.hidden&&state==='racing') togglePause(true);
});
document.querySelectorAll('.tbtn').forEach(function(btn){
  var k=btn.dataset.k;
  function on(e){ e.preventDefault(); initAudio(); keys[k]=true; btn.classList.add('held'); }
  function off(e){ e.preventDefault(); keys[k]=false; btn.classList.remove('held'); }
  btn.addEventListener('pointerdown',on);
  btn.addEventListener('pointerup',off);
  btn.addEventListener('pointercancel',off);
  btn.addEventListener('pointerleave',off);
  btn.addEventListener('contextmenu',function(e){ e.preventDefault(); });
});
function cycleCam(){
  camMode=(camMode+1)%3;
  toast(['Chase camera','Low camera','Hood camera'][camMode],1);
}
function toggleMute(){
  muted=!muted;
  $('btnSound').textContent=muted?'✕':'♪';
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
  if(state==='racing'||force===true&&state==='racing'){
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

