/* The rotation and fullscreen UI must work even before WebGL starts. */
(function(){
  'use strict';
  var root=document.documentElement;
  var ua=navigator.userAgent;
  var touch=navigator.maxTouchPoints>0;
  var coarse=matchMedia('(pointer: coarse) and (hover: none)');
  var mobile=/Android|iPhone|iPad|iPod/i.test(ua)||
    (touch&&coarse.matches&&Math.min(screen.width,screen.height)<=1024);
  var orientation=matchMedia('(orientation: portrait)');
  var viewport=window.visualViewport;
  var portrait=false,fullscreen=false,pending=0,requestId=0,autoAttempted=false;
  var scheduled=false,lastViewport='',statusTimer=0;
  var byId=function(id){ return document.getElementById(id); };
  var fullscreenButtons=['btnFullscreen','btnMenuFullscreen','btnEnterFs'];
  root.toggleAttribute('data-mobile',mobile);

  function activeFullscreen(){
    return !!(document.fullscreenElement||document.webkitFullscreenElement||document.webkitCurrentFullScreenElement);
  }
  function fullscreenStatus(message){
    clearTimeout(statusTimer);
    root.toggleAttribute('data-fullscreen-notice',Boolean(message));
    ['fullscreenStatus','rotateStatus'].forEach(function(id){
      var el=byId(id);
      if(el){ el.textContent=message; el.hidden=!message; }
    });
    if(message) statusTimer=setTimeout(function(){ fullscreenStatus(''); },7000);
  }
  function updateFullscreen(){
    var active=activeFullscreen();
    root.toggleAttribute('data-fullscreen',active);
    fullscreenButtons.forEach(function(id){
      var btn=byId(id); if(!btn) return;
      var label=active?'Exit Fullscreen':'Enter Fullscreen';
      btn.setAttribute('aria-label',label);
      btn.setAttribute('aria-pressed',String(active));
      if(id!=='btnFullscreen') btn.textContent=label;
    });
    if(active===fullscreen) return;
    fullscreen=active; pending=0;
    fullscreenStatus('');
    window.dispatchEvent(new Event('apexfullscreenchange'));
    if(active&&mobile&&screen.orientation&&typeof screen.orientation.lock==='function'){
      try{
        Promise.resolve(screen.orientation.lock('landscape')).catch(function(){
          if(portrait&&activeFullscreen()) fullscreenStatus('Landscape lock is unavailable. Rotate your phone to continue.');
        });
      }catch(e){
        if(portrait) fullscreenStatus('Landscape lock is unavailable. Rotate your phone to continue.');
      }
    }
  }
  function denied(id,message){
    if(pending!==id||activeFullscreen()) return;
    pending=0;
    fullscreenStatus(message);
  }
  function toggleFullscreen(){
    var el=root;
    if(activeFullscreen()){
      var prefixedExit=document.webkitExitFullscreen||document.webkitCancelFullScreen;
      var exit=document.fullscreenElement?(document.exitFullscreen||prefixedExit):(prefixedExit||document.exitFullscreen);
      if(!exit){ fullscreenStatus('Exit fullscreen using your browser controls.'); return; }
      try{
        Promise.resolve(exit.call(document)).then(updateFullscreen,function(){
          fullscreenStatus('Exit fullscreen using your browser controls.');
        });
      }catch(e){ fullscreenStatus('Exit fullscreen using your browser controls.'); }
      return;
    }
    if(pending) return;
    var request=el.requestFullscreen||el.webkitRequestFullscreen||el.webkitRequestFullScreen;
    if(!request||document.fullscreenEnabled===false&&!el.webkitRequestFullscreen&&!el.webkitRequestFullScreen){
      fullscreenStatus('Fullscreen unavailable. You can still play in the browser.');
      return;
    }
    var id=++requestId;
    pending=id;
    try{
      /* Call the browser API in the click handler, before any async work. */
      Promise.resolve(request.call(el)).then(updateFullscreen,function(){
        denied(id,'Fullscreen was blocked. Try Enter Fullscreen again.');
      });
      setTimeout(function(){
        denied(id,'Fullscreen did not open. Play here or try Enter Fullscreen again.');
      },1500);
    }catch(e){ denied(id,'Fullscreen was blocked. Try Enter Fullscreen again.'); }
  }
  function updateViewport(){
    scheduled=false;
    var previous=portrait;
    portrait=mobile&&orientation.matches;
    root.toggleAttribute('data-portrait',portrait);
    var overlay=byId('rotateOverlay');
    if(overlay) overlay.setAttribute('aria-hidden',String(!portrait));
    ['menu','hud','touch','onlineSheet','pauseSheet','finishSheet'].forEach(function(id){
      var el=byId(id);
      if(el) el.toggleAttribute('inert',portrait||el.hasAttribute('data-dialog-background'));
    });
    if(mobile){
      /* During pinch zoom the layout stays at its original size. Browser
         bars and the keyboard still resize it at the normal scale. */
      var useVisual=viewport&&Math.abs(viewport.scale-1)<0.01;
      var dims=useVisual?[viewport.width,viewport.height,viewport.offsetLeft,viewport.offsetTop]
        :[window.innerWidth,window.innerHeight,0,0];
      if(dims[0]>0&&dims[1]>0&&dims.join(',')!==lastViewport){
        lastViewport=dims.join(',');
        ['width','height','left','top'].forEach(function(key,i){
          root.style.setProperty('--mobile-'+key,dims[i]+'px');
        });
      }
    }
    if(portrait!==previous) window.dispatchEvent(new Event('apexorientationchange'));
  }
  function scheduleViewport(){
    if(!scheduled){ scheduled=true; requestAnimationFrame(updateViewport); }
  }
  function fullscreenChanged(){
    updateFullscreen();
    updateViewport();
  }
  ['fullscreenchange','webkitfullscreenchange'].forEach(function(event){
    document.addEventListener(event,fullscreenChanged);
  });
  ['fullscreenerror','webkitfullscreenerror'].forEach(function(event){
    document.addEventListener(event,function(){
      denied(pending,'Fullscreen was blocked. Try Enter Fullscreen again.');
    });
  });
  document.addEventListener('click',function(e){
    var button=e.target.closest('button');
    if(!button) return;
    if(fullscreenButtons.includes(button.id)){
      autoAttempted=true; toggleFullscreen();
    }else if(mobile&&!autoAttempted&&(button.matches('[data-go="play"]')||button.id==='btnSingle'||button.id==='btnBots')){
      autoAttempted=true;
      if(!activeFullscreen()) toggleFullscreen();
    }else if(root.hasAttribute('data-fullscreen-notice')) fullscreenStatus('');
  },true);
  window.addEventListener('resize',scheduleViewport);
  window.addEventListener('orientationchange',scheduleViewport);
  window.addEventListener('pageshow',fullscreenChanged);
  if(orientation.addEventListener) orientation.addEventListener('change',updateViewport);
  else orientation.addListener(updateViewport);
  if(viewport){
    viewport.addEventListener('resize',scheduleViewport);
    viewport.addEventListener('scroll',scheduleViewport);
  }
  document.addEventListener('DOMContentLoaded',fullscreenChanged);
  window.ApexMobile={isMobile:mobile,isPortrait:function(){ return portrait; }};
  updateViewport();
})();
