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
  updateRequested:false,
  retryTimer:0,
  reloadPending:false,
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

function pwaRaceProtected(){
  if(typeof profileSaveIssue!=='undefined'&&profileSaveIssue) return true;
  if(typeof onlineRace!=='undefined'&&onlineRace) return true;
  if((typeof conn!=='undefined'&&conn)||(typeof peer!=='undefined'&&peer&&isHost)) return true;
  return state==='intro'||state==='countdown'||state==='racing'||state==='paused'||
    (state==='finished'&&(finishCamT>0||!$('finishSheet').classList.contains('open')));
}

function pwaReloading(){
  return pwaState.reloading;
}

function showUpdateBannerIfSafe(){
  var el=typeof $==='function'?$('updateToast'):null;
  if(!el) return;
  var protectedRace=pwaRaceProtected();
  el.hidden=!(pwaState.updateAvailable&&!protectedRace);
  var status=$('pwaUpdateStatus'), button=$('btnApplyUpdate');
  if(status) status.textContent=pwaState.updateRequested?'Update queued until all tabs are ready':'New version ready';
  if(button) button.disabled=pwaState.updateRequested;
  if(pwaState.reloadPending&&!pwaState.reloading&&!protectedRace){
    pwaState.reloading=true;
    location.reload();
  }
}

function sendPwaUpdateRequest(){
  var waiting=pwaState.registration&&pwaState.registration.waiting;
  if(!pwaState.updateRequested) return;
  if(!waiting){
    pwaState.updateRequested=false;
    pwaState.updateAvailable=false;
    showUpdateBannerIfSafe();
    return;
  }
  try{ waiting.postMessage({type:'APEX_APPLY_UPDATE'}); }catch(e){ /* A replaced worker may have become redundant. */ }
  if(!pwaState.retryTimer){
    pwaState.retryTimer=setTimeout(function(){
      pwaState.retryTimer=0;
      sendPwaUpdateRequest();
    },1200);
  }
}

function applySafePwaUpdate(){
  if(pwaRaceProtected()||!pwaState.registration||!pwaState.registration.waiting) return false;
  pwaState.updateRequested=true;
  sendPwaUpdateRequest();
  showUpdateBannerIfSafe();
  return true;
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
    var service=navigator.serviceWorker, controller=service.controller;
    var revision=document.querySelector('meta[name="apexlane-release"]').content;
    function announceRelease(){
      if(service.controller) service.controller.postMessage({type:'APEX_RELEASE_READY',revision:revision});
    }
    service.addEventListener('message',function(event){
      if(event.data&&event.data.type==='APEX_RELEASE_PROBE'&&event.ports[0]){
        event.ports[0].postMessage({revision:revision,safe:!pwaRaceProtected()});
      }else if(event.data&&event.data.type==='APEX_UPDATE_REQUESTED'&&pwaState.registration?.waiting===event.source){
        if(!pwaState.updateRequested){
          pwaState.updateRequested=true;
          sendPwaUpdateRequest();
          showUpdateBannerIfSafe();
        }
      }
    });
    service.addEventListener('controllerchange',function(){
      var next=service.controller;
      if(!next||next===controller) return;
      if(controller) pwaState.reloadPending=true;
      controller=next;
      pwaState.updateRequested=false;
      pwaState.updateAvailable=false;
      clearTimeout(pwaState.retryTimer); pwaState.retryTimer=0;
      showUpdateBannerIfSafe();
      if(!pwaState.reloading) announceRelease();
    });
    var registration=window.apexReleaseRegistration||service.register('./sw.js',{scope:'./',updateViaCache:'none'});
    registration.then(function(reg){
      if(!reg) return;
      pwaState.registration=reg;
      if(reg.active) pwaState.offlineReady=true;
      function refreshWaitingWorker(){
        pwaState.updateAvailable=!!(reg.waiting&&service.controller);
        if(!pwaState.updateAvailable) pwaState.updateRequested=false;
        showUpdateBannerIfSafe();
      }
      refreshWaitingWorker();
      reg.addEventListener('updatefound',function(){
        var nw=reg.installing;
        if(!nw) return;
        nw.addEventListener('statechange',function(){
          if(nw.state==='activated') pwaState.offlineReady=true;
          if(nw.state==='installed'||nw.state==='redundant') refreshWaitingWorker();
        });
      });
      announceRelease();
      document.addEventListener('visibilitychange',function(){
        if(!document.hidden){ refreshWaitingWorker(); announceRelease(); }
      });
    }).catch(function(){});
  }catch(e){}
}
