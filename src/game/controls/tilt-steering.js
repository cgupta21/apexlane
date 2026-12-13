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
    &&(/^landscape-/.test(screenOrientation.type)||Math.abs(screenOrientation.angle%180)===90)){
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
  function sample(tilt,now,observedAt){
    if(!Number.isFinite(tilt)){ clear(false); return; }
    raw=tilt; lastAt=now;
    if(neutral!==null) return;
    if(windowStart===null||Math.abs(tilt-average)>3){
      windowStart=observedAt===undefined?now:observedAt; average=tilt; count=1;
    }else{
      average+=(tilt-average)/++count;
    }
  }
  function freshFor(tilt,settings){
    /* Some browsers emit only on a meaningful change. Allow more quiet
       time near centre, but never keep steering on a deflected old sample. */
    return neutral===null||Math.abs(tilt-neutral)<=settings.deadZone?2500:650;
  }
  function ready(now,settings){
    if(raw===null) return false;
    if(now-lastAt>freshFor(raw,settings)){ clear(false); return false; }
    if(neutral===null&&now-windowStart>=140) neutral=average;
    return neutral!==null;
  }
  function step(dt,settings){
    if(raw===null||neutral===null) return 0;
    var offset=raw-neutral;
    var target=Math.sign(offset)*Math.min(settings.limit,Math.max(0,Math.abs(offset)-settings.deadZone)*settings.sensitivity/28);
    var change=(target-filtered)*(1-Math.exp(-dt*1000/settings.smoothing));
    filtered=clamp(filtered+clamp(change,-8*dt,8*dt),-settings.limit,settings.limit);
    if(target===0&&Math.abs(filtered)<0.005) filtered=0;
    return filtered;
  }
  return {sample:sample,ready:ready,step:step,clear:clear,freshFor:freshFor,
    neutral:function(){ return neutral; },
    centerOutput:function(){ filtered=0; }};
}

/* Motion fallback uses gravity plus proper acceleration where the browser
   exposes it. Subtract linear acceleration when available. Correct iOS
   CoreMotion's down-vector convention to match Chromium's up vector. */
function gravityVector(total,linear){
  function valid(v){ return v&&[v.x,v.y,v.z].every(Number.isFinite); }
  if(!valid(total)) return null;
  var vector=valid(linear)?[total.x-linear.x,total.y-linear.y,total.z-linear.z]:[total.x,total.y,total.z];
  var size=Math.hypot(vector[0],vector[1],vector[2]);
  return size>=5&&size<=15?vector.map(function(value){ return value/size; }):null;
}
function gravityScreenTilt(vector,angle,polarity){
  if(!vector||!Number.isFinite(angle)||angle%90!==0) return null;
  var a=angle*Math.PI/180;
  return Math.asin(clamp(polarity*(vector[1]*Math.sin(a)-vector[0]*Math.cos(a)),-1,1))*180/Math.PI;
}
function motionPolarity(vector,raw,fallback){
  if(!vector||!raw||!Number.isFinite(raw.beta)||!Number.isFinite(raw.gamma)) return fallback;
  var b=raw.beta*Math.PI/180,g=raw.gamma*Math.PI/180;
  var dot=-vector[0]*Math.cos(b)*Math.sin(g)+vector[1]*Math.sin(b)+vector[2]*Math.cos(b)*Math.cos(g);
  return Math.abs(dot)>=0.8?Math.sign(dot):fallback;
}
function tiltEventTime(timestamp,now,origin){
  if(!Number.isFinite(timestamp)||timestamp<=0) return now;
  var at=timestamp>1e12?timestamp-origin:timestamp;
  return !Number.isFinite(at)||at>now+20||now-at>650?null:Math.min(now,at);
}
function tiltSource(api,exposed,type){
  var permission=!exposed?'missing':api&&typeof api.requestPermission==='function'?'prompt':'managed';
  return {api:api,type:type,permission:permission,listening:false,last:null,events:[],issue:'waiting',error:''};
}
function tiltPolicyBlocked(){
  var policy=document.permissionsPolicy||document.featurePolicy;
  if(!policy||typeof policy.features!=='function') return false;
  var known=policy.features();
  return ['accelerometer','gyroscope'].some(function(name){
    return known.includes(name)&&!policy.allowsFeature(name);
  });
}

function setupTiltSteering(){
  var selector=$('steeringMode'),enable=$('steeringEnable'),recalibrate=$('steeringCalibrate');
  var pauseCalibrate=$('pauseSteeringCalibrate'),status=$('steeringStatus'),tuning=$('steeringTuning');
  var diagnostics=$('steeringDiagnostics'),values={};
  ['permission','availability','frequency','raw','screen','calibration','input','mode','fallback'].forEach(function(key){
    values[key]=$('tilt-info-'+key);
  });
  var meter=$('tilt-indicator');
  var settings;
  try{ settings=tiltPreferences(JSON.parse(localStorage.getItem(TILT_STORAGE_KEY))); }
  catch(e){ settings=tiltPreferences(); }
  var blocked=tiltPolicyBlocked();
  var orientation=tiltSource(window.DeviceOrientationEvent,
    typeof window.DeviceOrientationEvent==='function'||'ondeviceorientation' in window,'deviceorientation');
  var motion=tiltSource(window.DeviceMotionEvent,
    typeof window.DeviceMotionEvent==='function'||'ondevicemotion' in window,'devicemotion');
  var sources=[orientation,motion],pageActive=true,angle=null,lastLandscape=null;
  var active=false,fallbackOverride=false,applied=null,model=createTiltModel(),raw=null,rawAt=-Infinity;
  var lastUpdate=null,lastDisplay=-Infinity,waitedAt=performance.now(),output=0;
  var reportedPermissions={},permissionCheck=0;
  function checkBrowserPermissions(){
    if(!window.isSecureContext||blocked||!sources.some(function(source){ return source.permission==='managed'; })
      ||!navigator.permissions||typeof navigator.permissions.query!=='function') return;
    var check=++permissionCheck;
    ['accelerometer','gyroscope'].forEach(function(name){
      try{
        navigator.permissions.query({name:name}).then(function(result){
          if(check===permissionCheck) reportedPermissions[name]=result.state;
        }).catch(function(){});
      }catch(error){}
    });
  }
  var polarity=/iPhone|iPad|iPod/i.test(navigator.userAgent)
    ||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?-1:1;
  selector.value=settings.mode;
  function save(){
    try{ localStorage.setItem(TILT_STORAGE_KEY,JSON.stringify(settings)); }catch(e){}
  }
  function permits(source){ return source.permission==='granted'||source.permission==='managed'; }
  function canRead(){
    return window.isSecureContext&&!blocked&&settings.mode!=='touch'&&pageActive&&!document.hidden
      &&!window.ApexMobile.isPortrait()&&(state==='menu'||state==='intro'||drivingInputAllowed());
  }
  function updateListeners(want){
    sources.forEach(function(source){
      var listen=want&&permits(source);
      if(listen===source.listening) return;
      source.listening=listen;
      if(listen){
        source.issue='waiting';
        window.addEventListener(source.type,source.handler);
      }else{
        window.removeEventListener(source.type,source.handler);
        source.last=null;
      }
    });
  }
  function discardSamples(recenter){
    sources.forEach(function(source){ source.last=null; source.issue='waiting'; });
    applied=null;
    model.clear(recenter);
    raw=null; rawAt=-Infinity;
    waitedAt=performance.now();
  }
  function clear(keepReading){
    active=false; fallbackOverride=false; output=0;
    if(keepReading) model.centerOutput();
    else discardSamples(false);
    $('touch').classList.remove('gyro-only');
  }
  function receive(source,event){
    if(!source.listening||!canRead()) return;
    var now=performance.now(),at=tiltEventTime(event.timeStamp,now,performance.timeOrigin);
    source.events.push(now);
    if(source.events.length>150) source.events.shift();
    if(at===null||source.last&&at<source.last.at){ source.issue='delayed'; return; }
    if(source===orientation){
      raw={alpha:event.alpha,beta:event.beta,gamma:event.gamma}; rawAt=at;
    }
    var sensed=landscapeSensorAngle(screen.orientation,window.orientation),tilt=null;
    if(sensed!==null&&sensed===angle){
      if(source===orientation) tilt=screenTilt(event.beta,event.gamma,sensed);
      else{
        var vector=gravityVector(event.accelerationIncludingGravity,event.acceleration);
        if(vector&&Math.abs(at-rawAt)<150) polarity=motionPolarity(vector,raw,polarity);
        tilt=gravityScreenTilt(vector,sensed,polarity);
      }
    }
    if(tilt===null){
      source.last=null;
      source.issue=sensed===null||sensed!==angle?'angle':'invalid';
    }else{
      source.last={tilt:tilt,at:at,angle:sensed};
      source.issue='ready';
    }
  }
  orientation.handler=function(event){ receive(orientation,event); };
  motion.handler=function(event){ receive(motion,event); };
  function pick(now){
    function fresh(source){
      var reading=source.last;
      if(!reading||reading.angle!==angle) return null;
      return now-reading.at<=model.freshFor(reading.tilt,settings)?reading:null;
    }
    var a=fresh(orientation),b=fresh(motion);
    /* Orientation is the cleaner signal while updates arrive. During
       change-only pauses use the regular gravity feed, if available. */
    if(a&&(!b||now-a.at<=250)) return {reading:a,label:'Orientation'};
    return b?{reading:b,label:'Motion gravity'}:null;
  }
  function permissionLabel(source){
    return {missing:'API unavailable',managed:'Browser-managed',prompt:'Prompt needed',
      pending:'Requesting',granted:'Granted',denied:'Denied',error:source.error||'Request failed'}[source.permission];
  }
  function showDiagnostics(now,chosen,message,usingButtons){
    if(!diagnostics.open||state!=='menu'||$('menu').dataset.view!=='steering'||now-lastDisplay<100) return;
    lastDisplay=now;
    function show(key,text){ if(values[key].textContent!==text) values[key].textContent=text; }
    function count(source){ return source.events.filter(function(at){return now-at<1000;}).length; }
    function num(x){ return Number.isFinite(x)?x.toFixed(1)+'°':'null'; }
    show('permission',!window.isSecureContext?'HTTPS required':blocked?'Blocked by page policy':
      'Orientation: '+permissionLabel(orientation)+' / Motion: '+permissionLabel(motion)+
      Object.keys(reportedPermissions).map(function(name){ return ' · '+name+' '+reportedPermissions[name]; }).join(''));
    function availability(source){
      if(source.permission==='missing') return 'API unavailable';
      if(source.issue==='invalid') return 'Invalid values';
      if(source.issue==='delayed') return 'Delayed event';
      if(source.last) return now-source.last.at>model.freshFor(source.last.tilt,settings)?'Stale':'Receiving';
      return 'No usable readings';
    }
    show('availability','Orientation: '+availability(orientation)+' / Motion: '+availability(motion)+(chosen?' · '+chosen.label:''));
    show('frequency',count(orientation)+' Hz orientation / '+count(motion)+' Hz motion');
    show('raw',raw?'α '+num(raw.alpha)+' · β '+num(raw.beta)+' · γ '+num(raw.gamma):'Waiting for orientation data');
    show('screen',window.ApexMobile.isPortrait()?'Portrait':
      angle===null?'Landscape angle unknown':(angle===90?'Landscape left':angle===270?'Landscape right':'Landscape')+' ('+angle+'°)');
    show('calibration',model.neutral()===null?'Waiting for neutral':
      num(model.neutral())+' neutral'+(chosen?' · '+num(chosen.reading.tilt-model.neutral())+' from neutral':''));
    show('input',output.toFixed(2));
    show('mode',settings.mode==='touch'||!active?'Touch':settings.mode==='gyro'?'Gyroscope':usingButtons?'Hybrid · arrows':'Hybrid · tilt');
    show('fallback',active||settings.mode==='touch'?'—':message);
    meter.setAttribute('aria-valuenow',output.toFixed(2));
    meter.style.setProperty('--tilt-marker',(50+output*50)+'%');
  }
  function update(now){
    var dt=lastUpdate===null?0:clamp((now-lastUpdate)/1000,0,0.05);
    lastUpdate=now;
    var nextAngle=window.ApexMobile.isPortrait()?null:landscapeSensorAngle(screen.orientation,window.orientation);
    if(nextAngle!==angle){
      if(nextAngle!==null&&lastLandscape!==null&&nextAngle!==lastLandscape) discardSamples(true);
      else if(window.ApexMobile.isPortrait()) discardSamples(false);
      angle=nextAngle;
      if(angle!==null) lastLandscape=angle;
    }
    var selected=settings.mode!=='touch',canCollect=canRead(),chosen=canCollect&&angle!==null?pick(now):null;
    updateListeners(canCollect);
    if(chosen&&chosen.reading!==applied){
      applied=chosen.reading;
      model.sample(applied.tilt,applied.at,now);
    }else if(!chosen&&applied){
      applied=null;
      model.clear(false);
    }
    var pressed=keys.left||keys.right;
    if(!active&&pressed) fallbackOverride=true;
    if(!pressed) fallbackOverride=false;
    active=!!chosen&&model.ready(now,settings);
    if(state==='menu') output=active?model.step(dt,settings):0;
    var denied=sources.some(function(source){return source.permission==='denied'||source.permission==='error';});
    var waiting=sources.some(function(source){return source.permission==='prompt';});
    var requesting=sources.some(function(source){return source.permission==='pending';});
    var anyAPI=sources.some(function(source){return source.permission!=='missing';});
    var anyAllowed=sources.some(permits);
    var reportedBlocked=Object.values(reportedPermissions).includes('denied');
    var extra=' Open this page directly and allow Motion Sensors in browser/site settings if offered.';
    var message='Touch steering active.';
    if(selected){
      if(!window.isSecureContext) message='Motion requires HTTPS. Open the secure game page. Using Touch.';
      else if(blocked) message='Motion is blocked by this page’s permissions policy. Open the game directly. Using Touch.';
      else if(!anyAPI) message='This browser exposes neither motion event API. Try another mobile browser. Using Touch.';
      else if(angle===null) message='Landscape angle unavailable. Rotate the phone and unlock auto-rotation if needed. Using Touch.';
      else if(active) message='Tilt ready · '+chosen.label+'. Recalibrate if your grip changes.';
      else if(!anyAllowed&&requesting) message='Waiting for motion permission…';
      else if(!anyAllowed&&waiting) message='Tap Enable Motion Sensors and allow access. Using Touch.';
      else if(!anyAllowed&&denied) message='Motion access was denied or the request failed.'+extra+' Using Touch.';
      else if(!canCollect) message='Sensor steering is suspended. It will resume with a fresh reading.';
      else if(chosen) message='Hold the phone steady to calibrate. Using Touch.';
      else if(reportedBlocked) message='The browser reports motion access blocked.'+extra+' Using Touch.';
      else if(sources.some(function(source){return source.issue==='invalid';}))
        message='Motion events arrived with null or invalid readings.'+extra+' Using Touch.';
      else if(sources.some(function(source){return source.issue==='delayed';}))
        message='Delayed motion readings were ignored. Tilt again. Using Touch.';
      else if(sources.some(function(source){return source.last!==null;}))
        message='The last usable sensor reading is stale. Tilt again. Using Touch.';
      else if(now-waitedAt>1800)
        message='No usable motion reading: no sensor events received.'+extra+' Using Touch.';
      else message='Waiting for sensor readings. Hold the phone steady. Using Touch.';
    }
    $('touch').classList.toggle('gyro-only',settings.mode==='gyro'&&active&&!fallbackOverride);
    if(status.textContent!==message) status.textContent=message;
    var hideEnable=!selected||!window.isSecureContext||blocked||!anyAPI;
    if(enable.hidden!==hideEnable) enable.hidden=hideEnable;
    if(enable.disabled!==requesting) enable.disabled=requesting;
    var disableRecalibrate=!selected||!anyAllowed||blocked||!window.isSecureContext;
    if(recalibrate.disabled!==disableRecalibrate) recalibrate.disabled=disableRecalibrate;
    if(pauseCalibrate.hidden!==disableRecalibrate) pauseCalibrate.hidden=disableRecalibrate;
    if(tuning.hidden===selected) tuning.hidden=!selected;
    showDiagnostics(now,chosen,message,pressed);
  }

  enable.addEventListener('click',function(){
    if(settings.mode==='touch'||blocked||!window.isSecureContext) return;
    checkBrowserPermissions();
    var requestable=sources.filter(function(source){
      return source.api&&typeof source.api.requestPermission==='function'
        &&source.permission!=='granted'&&source.permission!=='pending';
    });
    if(!requestable.length&&!active){
      updateListeners(false);
      discardSamples(false);
    }
    requestable.forEach(function(source){
      source.permission='pending';
      function finish(result,error){
        source.permission=result; source.error=error||'';
        if(result==='granted') waitedAt=performance.now();
        update(performance.now());
      }
      /* Invoke both calls directly in this gesture. Awaiting the first
         before requesting the other can lose Safari's user activation. */
      try{
        Promise.resolve(source.api.requestPermission()).then(function(result){
          finish(result==='granted'?'granted':'denied');
        },function(error){ finish('error',error&&error.name); });
      }catch(error){ finish('error',error&&error.name); }
    });
    update(performance.now());
  });
  selector.addEventListener('change',function(){
    settings=tiltPreferences(Object.assign({},settings,{mode:selector.value}));
    save(); discardSamples(true);
    if(settings.mode!=='touch') checkBrowserPermissions();
    update(performance.now());
  });
  [recalibrate,pauseCalibrate].forEach(function(button){
    button.addEventListener('click',function(){
      /* Keep the current fresh pose as the seed for change-only sensors. */
      var reading=pick(performance.now());
      discardSamples(true);
      if(reading){
        var source=reading.label==='Orientation'?orientation:motion;
        source.last=reading.reading;
        source.issue='ready';
      }
      update(performance.now());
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
  window.addEventListener('pagehide',function(){ pageActive=false; clear(false); updateListeners(false); });
  window.addEventListener('pageshow',function(){ pageActive=true; });
  if(settings.mode!=='touch') checkBrowserPermissions();
  update(performance.now());
  return {
    update:update,
    clear:clear,
    steer:function(dt,manual,pressed){
      if(!active||!canRead()) return output=manual;
      if(pressed&&(settings.mode==='hybrid'||fallbackOverride)){
        model.centerOutput(); return output=manual;
      }
      return output=model.step(dt,settings);
    }
  };
}
var tiltSteering=isTouch?setupTiltSteering():null;
