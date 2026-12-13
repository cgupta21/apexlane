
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

