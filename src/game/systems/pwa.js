/* ---------------- PWA, Offline & Safe Update Manager ---------------- */
var pwaState={
  swSupported:typeof navigator!=='undefined'&&'serviceWorker'in navigator,
  offlineReady:false,
  standalone:false,
  canPromptInstall:false,
  updateAvailable:false,
  online:typeof navigator!=='undefined'?navigator.onLine!==false:true,
  netFailed:false,
  registration:null,
  deferredPrompt:null,
  reloading:false
};

function isStandaloneMode(){
  try{
    return !!((window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||window.navigator.standalone===true);
  }catch(e){ return false; }
}
pwaState.standalone=isStandaloneMode();

function isNetworkAvailable(){
  return (typeof navigator==='undefined'||navigator.onLine!==false)&&!pwaState.netFailed;
}

function updateOnlineAvailabilityUI(){
  pwaState.online=isNetworkAvailable();
  var btnOnline=typeof $==='function'?$('btnOnline'):null;
  if(btnOnline){
    btnOnline.classList.toggle('offline-disabled',!pwaState.online);
    btnOnline.setAttribute('aria-disabled',pwaState.online?'false':'true');
    var sm=btnOnline.querySelector('small');
    if(sm){
      if(!sm.dataset.orig) sm.dataset.orig=sm.textContent;
      sm.textContent=pwaState.online?sm.dataset.orig:'Offline · Connect to internet for multiplayer';
    }
  }
  var st=typeof $==='function'?$('onlineStatus'):null;
  if(st&&!pwaState.online&&!st.textContent){
    st.textContent='You are offline. Free Run, Classic Race, Time Trial, Elimination, and Drift Challenge remain available.';
  }
}

function reportMultiplayerNetFailure(){
  pwaState.netFailed=true;
  updateOnlineAvailabilityUI();
}

function refreshInstallUI(){
  pwaState.standalone=isStandaloneMode();
  var btn=typeof $==='function'?$('btnInstallApp'):null;
  var note=typeof $==='function'?$('installGuidance'):null;
  if(btn) btn.hidden=pwaState.standalone;
  if(note) note.hidden=true;
}

function showUpdateBannerIfSafe(){
  var el=typeof $==='function'?$('updateToast'):null;
  if(!el) return;
  var activeRace=typeof state!=='undefined'&&(state==='racing'||state==='countdown'||state==='intro'||(mode==='online'&&state!=='menu'));
  el.hidden=!(pwaState.updateAvailable&&!activeRace);
}

function applySafePwaUpdate(){
  if(!pwaState.registration||!pwaState.registration.waiting) return false;
  try{
    pwaState.registration.waiting.postMessage({type:'SKIP_WAITING'});
    return true;
  }catch(e){ return false; }
}

function triggerInstallApp(){
  if(pwaState.deferredPrompt){
    try{
      pwaState.deferredPrompt.prompt();
      pwaState.deferredPrompt.userChoice.then(function(choice){
        if(choice&&choice.outcome==='accepted') pwaState.canPromptInstall=false;
        pwaState.deferredPrompt=null;
        refreshInstallUI();
      }).catch(function(){});
      return;
    }catch(e){}
  }
  var note=typeof $==='function'?$('installGuidance'):null;
  if(note){
    var isIOS=/iPhone|iPad|iPod/i.test(navigator.userAgent||'');
    note.textContent=isIOS
      ? 'On iOS Safari: tap Share, then select "Add to Home Screen".'
      : 'Use your browser menu ("Install APEXLANE" or "Add to Home screen") to install.';
    note.hidden=false;
  }
}

function initPwa(){
  refreshInstallUI();
  updateOnlineAvailabilityUI();
  if(typeof window!=='undefined'&&window.addEventListener){
    window.addEventListener('beforeinstallprompt',function(e){
      e.preventDefault();
      pwaState.deferredPrompt=e;
      pwaState.canPromptInstall=true;
      refreshInstallUI();
    });
    window.addEventListener('appinstalled',function(){
      pwaState.deferredPrompt=null;
      pwaState.canPromptInstall=false;
      pwaState.standalone=true;
      refreshInstallUI();
    });
    window.addEventListener('online',function(){
      pwaState.netFailed=false;
      updateOnlineAvailabilityUI();
    });
    window.addEventListener('offline',function(){
      updateOnlineAvailabilityUI();
    });
  }
  if(!pwaState.swSupported) return;
  try{
    var isLocal=/^(localhost|127\.0\.0\.1)$/i.test(location.hostname||'');
    if(!window.isSecureContext&&!isLocal) return;
    var hadController=!!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange',function(){
      if(!hadController||pwaState.reloading) return;
      if(typeof state!=='undefined'&&(state==='racing'||state==='countdown'||state==='intro')) return;
      pwaState.reloading=true;
      location.reload();
    });
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(function(reg){
      pwaState.registration=reg;
      if(reg.active) pwaState.offlineReady=true;
      if(reg.waiting&&navigator.serviceWorker.controller){
        pwaState.updateAvailable=true;
        showUpdateBannerIfSafe();
      }
      reg.addEventListener('updatefound',function(){
        var nw=reg.installing;
        if(!nw) return;
        nw.addEventListener('statechange',function(){
          if(nw.state==='installed'){
            if(navigator.serviceWorker.controller){
              pwaState.updateAvailable=true;
              showUpdateBannerIfSafe();
            }else{
              pwaState.offlineReady=true;
            }
          }
        });
      });
    }).catch(function(){});
  }catch(e){}
}
