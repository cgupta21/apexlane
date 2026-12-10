
// Presentation-only navigation. Original controls retain their own game listeners.
(function(){
 var menu=document.getElementById('menu'),nav=menu.querySelector('.cinema-nav'),detail=menu.querySelector('.cinema-detail'),heading=document.getElementById('cinemaHeading'),race=menu.querySelector('.cinema-race'),garage=menu.querySelector('.cinema-garage'),settings=menu.querySelector('.cinema-settings'),lastTrigger=null;
 function show(view,focus){
  if(!['home','play','multi','garage','settings'].includes(view))return;
  menu.dataset.view=view; nav.hidden=view!=='home'; detail.hidden=view==='home'; race.hidden=view!=='play'&&view!=='multi'&&view!=='settings'; garage.hidden=view!=='garage'; settings.hidden=view!=='settings';
  heading.textContent={home:'Main menu',play:'Race setup',multi:'Multiplayer',garage:'Garage',settings:'Settings'}[view]; detail.scrollTop=0;
  if(focus){if(view==='home'){(lastTrigger||nav.querySelector('button')).focus();}else heading.focus();}
 }
 menu.addEventListener('click',function(e){var b=e.target.closest('[data-go]');if(!b)return;if(menu.dataset.view==='home')lastTrigger=b;show(b.dataset.go,true);});
 document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menu.style.display!=='none'&&menu.dataset.view!=='home'&&!document.querySelector('.sheet.open'))show('home',true);});
 ['keydown','keyup'].forEach(function(type){menu.addEventListener(type,function(e){if(e.code==='Space'&&e.target.closest('button'))e.stopPropagation();},true);});
 menu.querySelectorAll('.roadcard,.mode').forEach(function(b){var d=b.querySelector('small');if(d)b.title=d.textContent;});
 new MutationObserver(function(){if(menu.style.display==='none')show('home',false);}).observe(menu,{attributes:true,attributeFilter:['style']});
 function syncVehicle(){document.getElementById('cinemaVehicleName').textContent=document.getElementById('carName').textContent;document.getElementById('cinemaVehicleKind').textContent=document.getElementById('carKind').textContent;}
 var obs=new MutationObserver(syncVehicle);['carName','carKind'].forEach(function(id){obs.observe(document.getElementById(id),{childList:true,characterData:true,subtree:true});});syncVehicle();show('home',false);
})();

