/* ---------------- Native Gamepad API support ---------------- */
var GAMEPAD_STORAGE_KEY='apexlane.gamepad.v1';
var GAMEPAD_DEFAULTS={
  sensitivity:1.0,
  stickDeadZone:0.14,
  triggerDeadZone:0.08,
  vibration:true,
  vibrationIntensity:0.8,
  bindings:{drift:0,nitro:1,recover:2,cam:3,pause:9}
};
var GAMEPAD_BUTTON_NAMES={
  0:'A / Cross',1:'B / Circle',2:'X / Square',3:'Y / Triangle',
  4:'LB / L1',5:'RB / R1',6:'LT / L2',7:'RT / R2',
  8:'View / Share',9:'Menu / Options',10:'L3',11:'R3',
  12:'D-Up',13:'D-Down',14:'D-Left',15:'D-Right'
};

function sanitizeGamepadSettings(raw){
  var d=GAMEPAD_DEFAULTS;
  var out={
    sensitivity:d.sensitivity,
    stickDeadZone:d.stickDeadZone,
    triggerDeadZone:d.triggerDeadZone,
    vibration:d.vibration,
    vibrationIntensity:d.vibrationIntensity,
    bindings:Object.assign({},d.bindings)
  };
  if(!raw||typeof raw!=='object') return out;
  if(Number.isFinite(raw.sensitivity)) out.sensitivity=clamp(raw.sensitivity,0.5,2.0);
  if(Number.isFinite(raw.stickDeadZone)) out.stickDeadZone=clamp(raw.stickDeadZone,0.05,0.35);
  if(Number.isFinite(raw.triggerDeadZone)) out.triggerDeadZone=clamp(raw.triggerDeadZone,0.02,0.25);
  if(typeof raw.vibration==='boolean') out.vibration=raw.vibration;
  if(Number.isFinite(raw.vibrationIntensity)) out.vibrationIntensity=clamp(raw.vibrationIntensity,0,1);
  if(raw.bindings&&typeof raw.bindings==='object'){
    ['drift','nitro','recover','cam','pause'].forEach(function(k){
      var idx=raw.bindings[k];
      if(Number.isInteger(idx)&&idx>=0&&idx<=16) out.bindings[k]=idx;
    });
  }
  return out;
}

function loadGamepadSettings(){
  try{
    return sanitizeGamepadSettings(JSON.parse(localStorage.getItem(GAMEPAD_STORAGE_KEY)));
  }catch(e){ return sanitizeGamepadSettings(null); }
}

var gamepadSettings=loadGamepadSettings();
function saveGamepadSettings(){
  try{ localStorage.setItem(GAMEPAD_STORAGE_KEY,JSON.stringify(gamepadSettings)); }catch(e){}
}
function resetGamepadSettings(){
  gamepadSettings=sanitizeGamepadSettings(null);
  saveGamepadSettings();
}

function applyGamepadDeadZone(val,dz){
  var a=Math.abs(val);
  if(a<=dz) return 0;
  var norm=(a-dz)/Math.max(0.01,1-dz);
  return (val<0?-1:1)*clamp(norm,0,1);
}

var gamepadState={
  supported:typeof navigator!=='undefined'&&typeof navigator.getGamepads==='function',
  connected:false,
  index:-1,
  id:'',
  mapping:'',
  hasHaptics:false,
  activeSource:'keyboard',
  steer:0,gas:0,brake:0,drift:false,
  prevButtons:new Array(18).fill(false),
  navRepeatAt:0,navDir:null,
  rebindAction:null,
  hapticCd:{nitro:0,drift:0,scrape:0,collision:0,land:0,finish:0}
};

function clearGamepadDriving(){
  gamepadState.steer=0;
  gamepadState.gas=0;
  gamepadState.brake=0;
  gamepadState.drift=false;
}

function stopGamepadHaptics(){
  if(!gamepadState.connected||gamepadState.index<0) return;
  try{
    var list=navigator.getGamepads?navigator.getGamepads():null;
    var gp=list&&list[gamepadState.index];
    if(gp&&gp.vibrationActuator&&typeof gp.vibrationActuator.reset==='function'){
      gp.vibrationActuator.reset();
    }
  }catch(e){}
}

function playGamepadHaptic(kind,strength){
  if(!gamepadSettings.vibration||!gamepadState.connected||!gamepadState.hasHaptics) return;
  if(typeof document!=='undefined'&&document.hidden) return;
  if(kind!=='finish'&&typeof state!=='undefined'&&state!=='racing') return;
  var now=performance.now();
  var cdMs={nitro:300,drift:180,scrape:220,collision:160,land:200,finish:500}[kind]||200;
  if(now<(gamepadState.hapticCd[kind]||0)) return;
  gamepadState.hapticCd[kind]=now+cdMs;
  try{
    var list=navigator.getGamepads?navigator.getGamepads():null;
    var gp=list&&list[gamepadState.index];
    if(!gp||!gp.vibrationActuator||typeof gp.vibrationActuator.playEffect!=='function') return;
    var inten=clamp((strength||0.6)*gamepadSettings.vibrationIntensity,0,1);
    if(inten<=0.02) return;
    var dur=kind==='collision'||kind==='finish'?220:(kind==='land'?150:110);
    gp.vibrationActuator.playEffect('dual-rumble',{
      startDelay:0,
      duration:dur,
      weakMagnitude:clamp(inten*(kind==='drift'||kind==='scrape'?0.9:0.7),0,1),
      strongMagnitude:clamp(inten*(kind==='collision'||kind==='land'?1.0:0.45),0,1)
    });
  }catch(e){}
}

function gamepadLabel(id){
  if(!id) return 'Controller connected';
  var low=id.toLowerCase();
  if(low.indexOf('xbox')>=0||low.indexOf('045e')>=0) return 'Xbox Controller';
  if(low.indexOf('dualsense')>=0||low.indexOf('dualshock')>=0||low.indexOf('054c')>=0||low.indexOf('wireless controller')>=0) return 'PlayStation Controller';
  return id.slice(0,32);
}

function refreshGamepadStatusUI(){
  var el=typeof $==='function'?$('gpStatus'):null;
  if(!el) return;
  if(!gamepadState.supported){
    el.textContent='Gamepad API unavailable in this browser.';
  }else if(gamepadState.connected){
    el.textContent=gamepadLabel(gamepadState.id)+(gamepadState.hasHaptics?' · Rumble ready':' · No rumble');
  }else{
    el.textContent='No controller detected. Press any button to connect.';
  }
}

function getActiveMenuFocusables(){
  if(typeof document==='undefined'||!document.querySelectorAll) return [];
  var scope=null;
  var sheets=['finishSheet','pauseSheet','onlineSheet'];
  for(var i=0;i<sheets.length;i++){
    var sh=$(sheets[i]);
    if(sh&&sh.classList&&sh.classList.contains('open')){ scope=sh; break; }
  }
  if(!scope&&typeof state!=='undefined'&&state==='intro'){
    var skip=$('btnSkipIntro');
    return (skip&&!skip.hidden)?[skip]:[];
  }
  if(!scope&&typeof state!=='undefined'&&state==='menu') scope=$('menu');
  if(!scope) return [];
  var all=scope.querySelectorAll('button,input,select');
  var list=[];
  for(var k=0;k<all.length;k++){
    var el=all[k];
    if(el.disabled||el.hidden) continue;
    if(el.offsetParent===null&&el.style.position!=='fixed') continue;
    list.push(el);
  }
  return list;
}

function moveGamepadFocus(dir){
  var items=getActiveMenuFocusables();
  if(!items.length) return;
  var cur=document.activeElement;
  var idx=items.indexOf(cur);
  if(idx<0) idx=0;
  else idx=(idx+(dir==='down'||dir==='right'?1:-1)+items.length)%items.length;
  try{ items[idx].focus(); }catch(e){}
}

function pickActiveGamepad(){
  if(!gamepadState.supported) return null;
  var pads=null;
  try{ pads=navigator.getGamepads(); }catch(e){ return null; }
  if(!pads) return null;
  if(gamepadState.index>=0&&pads[gamepadState.index]&&pads[gamepadState.index].connected){
    return pads[gamepadState.index];
  }
  for(var i=0;i<pads.length;i++){
    if(pads[i]&&pads[i].connected) return pads[i];
  }
  return null;
}

function updateGamepad(now){
  var gp=pickActiveGamepad();
  if(!gp){
    if(gamepadState.connected){
      gamepadState.connected=false;
      gamepadState.index=-1;
      gamepadState.id='';
      gamepadState.hasHaptics=false;
      clearGamepadDriving();
      if(gamepadState.activeSource==='gamepad') gamepadState.activeSource='keyboard';
      refreshGamepadStatusUI();
    }
    return;
  }
  if(!gamepadState.connected||gamepadState.index!==gp.index){
    gamepadState.connected=true;
    gamepadState.index=gp.index;
    gamepadState.id=gp.id||'Standard Controller';
    gamepadState.mapping=gp.mapping||'';
    gamepadState.hasHaptics=!!(gp.vibrationActuator&&typeof gp.vibrationActuator.playEffect==='function');
    refreshGamepadStatusUI();
  }

  var btns=gp.buttons||[];
  var axes=gp.axes||[];
  var dz=gamepadSettings.stickDeadZone;
  var tdz=gamepadSettings.triggerDeadZone;

  /* Custom remapping capture in Settings */
  if(gamepadState.rebindAction){
    for(var bi=0;bi<Math.min(btns.length,16);bi++){
      var bPressed=!!(btns[bi]&&btns[bi].pressed);
      if(bPressed&&!gamepadState.prevButtons[bi]){
        gamepadSettings.bindings[gamepadState.rebindAction]=bi;
        gamepadState.rebindAction=null;
        saveGamepadSettings();
        if(typeof window!=='undefined'&&typeof window.refreshGamepadUI==='function') window.refreshGamepadUI();
        if(typeof blip==='function') blip(760,0.08);
        break;
      }
    }
    for(var pj=0;pj<Math.min(btns.length,18);pj++) gamepadState.prevButtons[pj]=!!(btns[pj]&&btns[pj].pressed);
    return;
  }

  var rawStickX=Number.isFinite(axes[0])?axes[0]:0;
  var rawStickY=Number.isFinite(axes[1])?axes[1]:0;
  var steerVal=applyGamepadDeadZone(rawStickX,dz);
  if(steerVal!==0) steerVal=clamp(steerVal*gamepadSettings.sensitivity,-1,1);

  var rtVal=btns[7]?(Number.isFinite(btns[7].value)?btns[7].value:(btns[7].pressed?1:0)):0;
  var ltVal=btns[6]?(Number.isFinite(btns[6].value)?btns[6].value:(btns[6].pressed?1:0)):0;
  var gasVal=applyGamepadDeadZone(rtVal,tdz);
  var brakeVal=applyGamepadDeadZone(ltVal,tdz);

  var anyPressed=false;
  for(var i=0;i<Math.min(btns.length,18);i++){
    if(btns[i]&&btns[i].pressed){ anyPressed=true; break; }
  }
  if(steerVal!==0||gasVal>0||brakeVal>0||anyPressed){
    gamepadState.activeSource='gamepad';
  }

  function rising(idx){
    return idx>=0&&idx<btns.length&&!!(btns[idx]&&btns[idx].pressed)&&!gamepadState.prevButtons[idx];
  }
  function held(idx){
    return idx>=0&&idx<btns.length&&!!(btns[idx]&&btns[idx].pressed);
  }

  var inMenu=(typeof state!=='undefined'&&(state==='menu'||state==='intro'||state==='paused'||state==='finished'))||
    (typeof $==='function'&&$('pauseSheet')&&$('pauseSheet').classList.contains('open'))||
    (typeof $==='function'&&$('onlineSheet')&&$('onlineSheet').classList.contains('open'));

  if(inMenu){
    clearGamepadDriving();
    var nav=null;
    if(held(12)||rawStickY<-0.65) nav='up';
    else if(held(13)||rawStickY>0.65) nav='down';
    else if(held(14)||rawStickX<-0.65) nav='left';
    else if(held(15)||rawStickX>0.65) nav='right';
    if(nav){
      if(nav!==gamepadState.navDir){
        gamepadState.navDir=nav;
        gamepadState.navRepeatAt=now+360;
        moveGamepadFocus(nav);
      }else if(now>=gamepadState.navRepeatAt){
        gamepadState.navRepeatAt=now+150;
        moveGamepadFocus(nav);
      }
    }else{
      gamepadState.navDir=null;
    }
    if(rising(0)){
      if(state==='intro'&&typeof skipIntro==='function'){ skipIntro(); }
      else if(state==='finished'&&typeof finishCamT!=='undefined'&&finishCamT>0&&typeof skipFinishCam==='function'){ skipFinishCam(); }
      else if(document.activeElement&&typeof document.activeElement.click==='function'){ document.activeElement.click(); }
    }
    if(rising(1)){
      if($('pauseSheet')&&$('pauseSheet').classList.contains('open')&&typeof togglePause==='function'){ togglePause(); }
      else if($('onlineSheet')&&$('onlineSheet').classList.contains('open')&&$('btnOnlineClose')){
        if(window.ApexDialogs) window.ApexDialogs.dismiss($('onlineSheet'));
        else $('btnOnlineClose').click();
      }
      else if(state==='menu'){
        var backBtn=document.querySelector('#menu .cinema-back');
        if(backBtn&&$('menu').dataset.view!=='home') backBtn.click();
      }
    }
    if(rising(gamepadSettings.bindings.pause)){
      if($('pauseSheet')&&$('pauseSheet').classList.contains('open')&&typeof togglePause==='function') togglePause();
      else if(state==='intro'&&typeof skipIntro==='function') skipIntro();
    }
  }else if(typeof drivingInputAllowed==='function'&&drivingInputAllowed()){
    if(gamepadState.activeSource==='gamepad'){
      gamepadState.steer=steerVal;
      gamepadState.gas=gasVal;
      gamepadState.brake=brakeVal;
      gamepadState.drift=held(gamepadSettings.bindings.drift);
    }else{
      clearGamepadDriving();
    }
    if(rising(gamepadSettings.bindings.nitro)&&typeof triggerNitro==='function'){
      triggerNitro();
    }
    if(rising(gamepadSettings.bindings.cam)&&typeof cycleCam==='function'){
      cycleCam();
    }
    if(rising(gamepadSettings.bindings.pause)&&typeof togglePause==='function'){
      togglePause();
    }
  }else{
    clearGamepadDriving();
  }

  for(var k=0;k<Math.min(btns.length,18);k++){
    gamepadState.prevButtons[k]=!!(btns[k]&&btns[k].pressed);
  }
}

if(typeof window!=='undefined'&&window.addEventListener){
  window.addEventListener('gamepadconnected',function(e){
    if(e&&e.gamepad){
      gamepadState.connected=true;
      gamepadState.index=e.gamepad.index;
      gamepadState.id=e.gamepad.id||'Standard Controller';
      gamepadState.hasHaptics=!!(e.gamepad.vibrationActuator&&typeof e.gamepad.vibrationActuator.playEffect==='function');
      refreshGamepadStatusUI();
    }
  });
  window.addEventListener('gamepaddisconnected',function(e){
    if(!e.gamepad||e.gamepad.index===gamepadState.index){
      gamepadState.connected=false;
      gamepadState.index=-1;
      gamepadState.id='';
      gamepadState.hasHaptics=false;
      clearGamepadDriving();
      stopGamepadHaptics();
      if(gamepadState.activeSource==='gamepad') gamepadState.activeSource='keyboard';
      refreshGamepadStatusUI();
    }
  });
}
