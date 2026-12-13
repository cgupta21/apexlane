/* ---------------- Mobile tilt steering ---------------- */
var TILT_STORAGE_KEY='apexlane.steering.v1';
var TILT_DEFAULTS={mode:'touch',sensitivity:1,deadZone:3,smoothing:55,limit:1};
var TILT_RANGES={sensitivity:[0.5,2],deadZone:[0,10],smoothing:[20,140],limit:[0.4,1]};
function tiltPreferences(value){
  var settings=Object.assign({},TILT_DEFAULTS);
  if(!value||typeof value!=='object') return settings;
  if(['touch','gyro','hybrid'].includes(value.mode)) settings.mode=value.mode;
  Object.keys(TILT_RANGES).forEach(function(key){
    if(Number.isFinite(value[key])) settings[key]=clamp(value[key],TILT_RANGES[key][0],TILT_RANGES[key][1]);
  });
  return settings;
}
function screenTilt(beta,gamma,angle){
  if(!Number.isFinite(beta)||!Number.isFinite(gamma)||Math.abs(beta)>180||Math.abs(gamma)>90
    ||!Number.isFinite(angle)||angle%90!==0) return null;
  var rad=Math.PI/180,b=beta*rad,g=gamma*rad,a=angle*rad;
  /* Project world down onto the screen's right edge. Orientation uses
     intrinsic Z-X'-Y'' axes. World up in the device frame has x=-cos(b)sin(g)
     and y=sin(b). Screen right in device axes is [cos(a),-sin(a)]. */
  var down=Math.cos(b)*Math.sin(g)*Math.cos(a)+Math.sin(b)*Math.sin(a);
  return Math.asin(clamp(down,-1,1))/rad;
}
function landscapeSensorAngle(screenOrientation,legacyAngle){
  if(screenOrientation&&Number.isFinite(screenOrientation.angle)
    &&(/^landscape-/.test(screenOrientation.type)||!screenOrientation.type&&Math.abs(screenOrientation.angle%180)===90)){
    var angle=screenOrientation.angle;
    if(angle%90===0) return (angle%360+360)%360;
  }
  if(Number.isFinite(legacyAngle)&&Math.abs(legacyAngle)===90) return (legacyAngle+360)%360;
  return null;
}
function createTiltModel(){
  var neutral=null,windowStart=null,average=0,count=0,raw=null,lastAt=0,filtered=0;
  function clear(recalibrate){
    raw=null; filtered=0; windowStart=null; count=0;
    if(recalibrate) neutral=null;
  }
  function sample(tilt,now){
    if(!Number.isFinite(tilt)){ clear(false); return; }
    raw=tilt; lastAt=now;
    if(neutral!==null) return;
    if(windowStart===null||Math.abs(tilt-average)>3){
      windowStart=now; average=tilt; count=1;
    }else{
      average+=(tilt-average)/++count;
    }
  }
  function ready(now,settings){
    if(raw===null) return false;
    /* Some browsers emit only on a meaningful change. Allow more quiet
       time near centre, but never keep steering on a deflected old sample. */
    var limit=neutral===null||Math.abs(raw-neutral)<=settings.deadZone?2500:650;
    if(now-lastAt>limit){ clear(false); return false; }
    if(neutral===null&&now-windowStart>=140) neutral=average;
    return neutral!==null;
  }
  function step(dt,settings){
    if(raw===null||neutral===null) return 0;
    var offset=raw-neutral;
    var target=Math.sign(offset)*Math.min(settings.limit,Math.max(0,Math.abs(offset)-settings.deadZone)*settings.sensitivity/28);
    var change=(target-filtered)*(1-Math.exp(-dt*1000/settings.smoothing));
    filtered+=clamp(change,-8*dt,8*dt);
    if(target===0&&Math.abs(filtered)<0.005) filtered=0;
    return filtered;
  }
  return {sample:sample,ready:ready,step:step,clear:clear,
    centerOutput:function(){ filtered=0; }};
}

function setupTiltSteering(){
  var selector=$('steeringMode'),enable=$('steeringEnable'),recalibrate=$('steeringCalibrate');
  var pauseCalibrate=$('pauseSteeringCalibrate'),status=$('steeringStatus'),tuning=$('steeringTuning');
  var settings;
  try{ settings=tiltPreferences(JSON.parse(localStorage.getItem(TILT_STORAGE_KEY))); }
  catch(e){ settings=tiltPreferences(); }
  var api=window.isSecureContext&&window.DeviceOrientationEvent;
  var needsGrant=api&&typeof api.requestPermission==='function';
  var permission=!api?'unavailable':needsGrant?'prompt':'granted';
  var pageActive=true, listening=false, angle=null, waitedAt=0, invalid=false;
  var active=false,fallbackOverride=false,model=createTiltModel();
  selector.value=settings.mode;
  function save(){
    try{ localStorage.setItem(TILT_STORAGE_KEY,JSON.stringify(settings)); }catch(e){}
  }
  function syncUI(message){
    var activeOnly=settings.mode==='gyro'&&active&&!fallbackOverride;
    $('touch').classList.toggle('gyro-only',activeOnly);
    if(status.textContent!==message) status.textContent=message;
    enable.hidden=settings.mode==='touch'||!needsGrant||permission==='granted';
    enable.disabled=permission==='pending';
    recalibrate.disabled=settings.mode==='touch'||permission!=='granted';
    pauseCalibrate.hidden=recalibrate.disabled;
    tuning.hidden=settings.mode==='touch';
  }
  function sample(event){
    if(!listening||document.hidden||window.ApexMobile.isPortrait()||(state!=='menu'&&!drivingInputAllowed())) return;
    var sensedAngle=landscapeSensorAngle(screen.orientation,window.orientation);
    if(sensedAngle===null||sensedAngle!==angle) return;
    var tilt=screenTilt(event.beta,event.gamma,angle);
    invalid=tilt===null;
    model.sample(tilt,performance.now());
    if(invalid) active=false;
  }
  function listen(want,now){
    if(want===listening) return;
    listening=want;
    if(want){
      waitedAt=now;
      window.addEventListener('deviceorientation',sample);
    }else{
      window.removeEventListener('deviceorientation',sample);
      model.clear(false);
    }
  }
  function clear(recenter){
    active=false; fallbackOverride=false; invalid=false;
    waitedAt=performance.now();
    model.clear(recenter);
    $('touch').classList.remove('gyro-only');
  }
  function update(now){
    var nextAngle=window.ApexMobile.isPortrait()?null:landscapeSensorAngle(screen.orientation,window.orientation);
    if(nextAngle!==angle){ angle=nextAngle; clear(true); }
    var selected=settings.mode!=='touch';
    var usable=selected&&permission==='granted'&&angle!==null&&pageActive&&!document.hidden
      &&(state==='menu'||drivingInputAllowed());
    listen(usable,now);
    if(!active&&(keys.left||keys.right)) fallbackOverride=true;
    if(!keys.left&&!keys.right) fallbackOverride=false;
    active=usable&&model.ready(now,settings);
    var message='Touch steering active.';
    if(selected){
      if(permission==='unavailable') message='Tilt is unavailable here. Using Touch.';
      else if(permission==='denied') message='Motion access was denied. Using Touch.';
      else if(permission==='pending') message='Waiting for motion permission…';
      else if(permission==='prompt') message='Enable tilt to grant motion access. Using Touch.';
      else if(angle===null) message='Rotate to landscape for tilt steering. Using Touch.';
      else if(active) message='Tilt ready. Recalibrate if your grip changes.';
      else if(!usable) message='Tilt will resume with a fresh reading.';
      else if(invalid||now-waitedAt>2500) message='No usable motion reading. Using Touch.';
      else message='Hold the phone steady in your normal position.';
    }
    syncUI(message);
  }
  enable.addEventListener('click',function(){
    if(!needsGrant||settings.mode==='touch'||permission==='pending'||permission==='granted') return;
    permission='pending';
    function finish(result){
      permission=result==='granted'?'granted':'denied';
      clear(true); update(performance.now());
    }
    try{ Promise.resolve(api.requestPermission()).then(finish,function(){ finish('denied'); }); }
    catch(e){ finish('denied'); }
    update(performance.now());
  });
  selector.addEventListener('change',function(){
    settings=tiltPreferences(Object.assign({},settings,{mode:selector.value}));
    save(); clear(true); update(performance.now());
  });
  [recalibrate,pauseCalibrate].forEach(function(button){
    button.addEventListener('click',function(){
      clear(true); update(performance.now());
      if(button===pauseCalibrate) toast('Hold the phone steady, then resume.',2);
    });
  });
  Object.keys(TILT_RANGES).forEach(function(key){
    var input=$('tilt-'+key),value=$('tilt-'+key+'-value');
    function show(){
      input.value=key==='limit'?settings[key]*100:settings[key];
      value.textContent=input.value+({sensitivity:'×',deadZone:'°',smoothing:' ms',limit:'%'}[key]);
    }
    input.addEventListener('input',function(){
      settings[key]=clamp(+input.value/(key==='limit'?100:1),TILT_RANGES[key][0],TILT_RANGES[key][1]);
      save(); show();
    });
    show();
  });
  window.addEventListener('pagehide',function(){ pageActive=false; clear(false); listen(false,performance.now()); });
  window.addEventListener('pageshow',function(){ pageActive=true; });
  update(performance.now());
  return {
    update:update,
    clear:function(){ clear(false); },
    steer:function(dt,manual,pressed){
      if(!active) return manual;
      if(pressed&&(settings.mode==='hybrid'||fallbackOverride)){
        model.centerOutput(); return manual;
      }
      return model.step(dt,settings);
    }
  };
}
var tiltSteering=isTouch?setupTiltSteering():null;
