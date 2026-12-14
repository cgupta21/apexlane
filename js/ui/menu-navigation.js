
// Presentation-only navigation. Original controls retain their own game listeners.
(function(){
 var menu=document.getElementById('menu'),nav=menu.querySelector('.cinema-nav'),detail=menu.querySelector('.cinema-detail'),heading=document.getElementById('cinemaHeading'),race=menu.querySelector('.cinema-race'),garage=menu.querySelector('.cinema-garage'),profile=menu.querySelector('.cinema-profile'),settings=menu.querySelector('.cinema-settings'),steering=menu.querySelector('.cinema-steering'),back=menu.querySelector('.cinema-back'),lastTrigger=null;
 function show(view,focus){
  if(!['home','play','multi','garage','profile','settings','steering'].includes(view)||view==='steering'&&!document.documentElement.hasAttribute('data-mobile'))return;
  menu.dataset.view=view; nav.hidden=view!=='home'; detail.hidden=view==='home'; race.hidden=view!=='play'&&view!=='multi'&&view!=='settings'; garage.hidden=view!=='garage'; if(profile) profile.hidden=view!=='profile'; settings.hidden=view!=='settings'; steering.hidden=view!=='steering';
  if(view==='profile'&&typeof window.refreshProfileUI==='function') window.refreshProfileUI();
  if(view==='settings'){
    var activeTab=settings.querySelector('#settingsTabs button.on');
    var tab=activeTab?activeTab.dataset.stab:'gameplay';
    race.hidden=tab!=='gameplay';
    settings.querySelectorAll('.settings-pane').forEach(function(p){ p.hidden=p.dataset.spane!==tab; });
  }
  back.dataset.go=view==='steering'?'settings':'home';
  back.textContent=view==='steering'?'‹   SETTINGS':'‹   MAIN MENU';
  heading.textContent={home:'Main menu',play:'Race setup',multi:'Multiplayer',garage:'Garage',profile:'Driver profile',settings:'Settings',steering:'Mobile steering'}[view]; detail.scrollTop=0;
  if(focus){if(view==='home'){(lastTrigger||nav.querySelector('button')).focus();}else heading.focus();}
 }
 menu.addEventListener('click',function(e){var b=e.target.closest('[data-go]');if(!b)return;if(menu.dataset.view==='home')lastTrigger=b;show(b.dataset.go,true);});
 document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menu.style.display!=='none'&&menu.dataset.view!=='home'&&!document.querySelector('.sheet.open'))show(menu.dataset.view==='steering'?'settings':'home',true);});
 ['keydown','keyup'].forEach(function(type){menu.addEventListener(type,function(e){if(e.code==='Space'&&e.target.closest('button'))e.stopPropagation();},true);});
 menu.querySelectorAll('.roadcard,.mode').forEach(function(b){var d=b.querySelector('small');if(d)b.title=d.textContent;});
 new MutationObserver(function(){if(menu.style.display==='none')show('home',false);}).observe(menu,{attributes:true,attributeFilter:['style']});
 function syncVehicle(){document.getElementById('cinemaVehicleName').textContent=document.getElementById('carName').textContent;document.getElementById('cinemaVehicleKind').textContent=document.getElementById('carKind').textContent;}
 var obs=new MutationObserver(syncVehicle);['carName','carKind'].forEach(function(id){obs.observe(document.getElementById(id),{childList:true,characterData:true,subtree:true});});syncVehicle();show('home',false);
})();

// Keep focus and background interactivity aligned with the game-owned sheet classes.
(function(){
  var byId=function(id){ return document.getElementById(id); };
  var sheets=['finishSheet','pauseSheet','onlineSheet'].map(byId);
  var background=['menu','hud','touch','updateToast'].map(byId).concat(sheets);
  var active=null, opener=null;
  function portrait(){ return document.documentElement.hasAttribute('data-portrait'); }
  function current(){
    return portrait()?null:sheets.find(function(sheet){ return sheet.classList.contains('open'); });
  }
  function canFocus(el){
    return el&&el!==document.body&&el.isConnected&&!el.disabled&&!el.closest('[inert]')&&
      el.getClientRects().length&&getComputedStyle(el).visibility==='visible';
  }
  function controls(sheet){
    return Array.from(sheet.querySelectorAll('button,input,select,textarea,a[href],[tabindex]'))
      .filter(function(el){ return el.tabIndex>=0&&canFocus(el); });
  }
  function focusFirst(sheet){
    var first=controls(sheet)[0];
    (first||sheet).focus();
  }
  function sync(){
    var next=current();
    if(next!==active){
      if(next&&!active) opener=document.activeElement;
      active=next;
      background.forEach(function(el){
        var blocked=!!active&&el!==active;
        el.toggleAttribute('data-dialog-background',blocked);
        el.toggleAttribute('inert',blocked||(portrait()&&el.id!=='updateToast'));
      });
      if(active) focusFirst(active);
      else if(!portrait()){
        var fallback=[opener,byId('btnPause'),byId('cinemaHeading'),document.querySelector('#menu .cinema-nav button')].find(canFocus);
        if(fallback) fallback.focus();
        opener=null;
      }
    }else if(active&&(!active.contains(document.activeElement)||!canFocus(document.activeElement))){
      focusFirst(active);
    }
  }
  function dismiss(sheet){
    if(sheet===byId('pauseSheet')) byId('btnResume').click();
    if(sheet===byId('onlineSheet')){
      var back=byId('btnOnlineClose');
      (canFocus(back)?back:byId('btnLeaveOnline')).click();
    }
  }
  var observer=new MutationObserver(sync);
  sheets.forEach(function(sheet){
    observer.observe(sheet,{attributes:true,attributeFilter:['class','style','hidden','disabled'],subtree:true});
  });
  window.addEventListener('apexorientationchange',sync);
  document.addEventListener('focusin',function(e){
    var sheet=current();
    if(sheet&&!sheet.contains(e.target)) focusFirst(sheet);
  });
  document.addEventListener('keydown',function(e){
    var sheet=current();
    if(!sheet) return;
    if(e.key==='Escape'||(e.code==='KeyP'&&sheet.id==='pauseSheet')){
      e.preventDefault();
      e.stopPropagation();
      if(!e.repeat) dismiss(sheet);
    }else if(e.key==='Tab'){
      var items=controls(sheet), index=items.indexOf(document.activeElement);
      if(index<0||index===(e.shiftKey?0:items.length-1)){
        e.preventDefault();
        (items[e.shiftKey?items.length-1:0]||sheet).focus();
      }
    }
  },true);
  window.ApexDialogs={current:current,dismiss:dismiss};
})();

