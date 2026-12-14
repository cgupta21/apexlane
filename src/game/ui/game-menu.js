/* ---------------- UI wiring ---------------- */
var OPT_NOTES={
 rookie:'<b>Rookie bots</b> make mistakes and rarely touch nitro. Learn the road here.',
 pro:'<b>Pro bots</b> pick clean lines, draft and defend. A real race.',
 legend:'<b>Legend bots</b> hunt your slipstream, defend their line and save nitro for the kill.'
};
var NITRO_NOTES={
 street:' <b>Street nitro</b> is gentle and never overheats.',
 pro:' <b>Pro nitro</b> is balanced, with a stage 2 overdrive.',
 overdrive:' <b>Overdrive nitro</b> is violent, but long burns overheat it.'
};
var ROAD_NOTES={
 straight:'<b>Straight run</b> is the classic expressway. ',
 snake:'<b>Winding road</b> (serpentine) curves left and right in S-bends. Brake or <b>drift the turns</b> (Shift / DRIFT), or the bend throws you at the rail. '
};
function refreshOptNote(){
  $('optNote').innerHTML=ROAD_NOTES[roadType]+OPT_NOTES[difficulty]+NITRO_NOTES[nitroMode];
}
function setTrack(id,keepRoad){
  trackId=Object.hasOwn(TRACKS,id)?id:'horizon';
  document.querySelectorAll('#trackPick button').forEach(function(x){
    x.classList.toggle('on',x.dataset.track===trackId);
  });
  if(!keepRoad) setRoadType(currentTrack().defaultRoad);
  if(typeof setWeatherMode==='function') setWeatherMode(typeof weatherMode!=='undefined'?weatherMode:'clear');
  if(typeof applyEnv==='function') applyEnv(envName);
}
document.querySelectorAll('#weatherPick button').forEach(function(b){
  b.addEventListener('click',function(){
    if(typeof setWeatherMode==='function') setWeatherMode(b.dataset.weather);
    initAudio(); blip(640,0.06,'triangle',0.09);
  });
});
document.querySelectorAll('#trackPick button').forEach(function(b){
  b.addEventListener('click',function(){
    setTrack(b.dataset.track,false);
    initAudio(); blip(680,0.07,'triangle',0.1);
  });
});
function setRoadType(r){
  roadType=(r==='snake')?'snake':'straight';
  document.querySelectorAll('#roadPick button').forEach(function(x){
    var on=x.dataset.road===roadType;
    x.classList.toggle('on',on);
    x.setAttribute('aria-pressed',on?'true':'false');
  });
  refreshOptNote();
}
document.querySelectorAll('#roadPick button').forEach(function(b){
  b.addEventListener('click',function(){
    setRoadType(b.dataset.road);
    initAudio(); blip(roadType==='snake'?760:560,0.07,'triangle',0.1);
  });
});
document.querySelectorAll('#diffPick button').forEach(function(b){
  b.addEventListener('click',function(){
    difficulty=b.dataset.diff;
    document.querySelectorAll('#diffPick button').forEach(function(x){ x.classList.toggle('on',x===b); });
    refreshOptNote(); initAudio(); blip(600,0.06);
  });
});
document.querySelectorAll('#nitroPick button').forEach(function(b){
  b.addEventListener('click',function(){
    nitroMode=b.dataset.nitro;
    document.querySelectorAll('#nitroPick button').forEach(function(x){ x.classList.toggle('on',x===b); });
    refreshOptNote(); initAudio(); whoosh(nitroMode==='overdrive');
  });
});
function refreshGfxUI(){
  document.querySelectorAll('#gfxQualPick button').forEach(function(x){ x.classList.toggle('on',x.dataset.gfxq===gfxSettings.quality); });
  document.querySelectorAll('#gfxFpsPick button').forEach(function(x){ x.classList.toggle('on',+x.dataset.gfxfps===gfxSettings.fpsLimit); });
  document.querySelectorAll('#gfxShowFpsPick button').forEach(function(x){ x.classList.toggle('on',(+x.dataset.gfxsfps===1)===gfxSettings.showFps); });
  if(typeof cinematicMode!=='undefined') document.querySelectorAll('#gfxCinematicPick button').forEach(function(x){ x.classList.toggle('on',x.dataset.cin===cinematicMode); });
  if(typeof lightningFlashesEnabled!=='undefined') document.querySelectorAll('#gfxLightningPick button').forEach(function(x){ x.classList.toggle('on',(+x.dataset.light===1)===lightningFlashesEnabled); });
}
document.querySelectorAll('#gfxQualPick button').forEach(function(b){
  b.addEventListener('click',function(){ setGfxQuality(b.dataset.gfxq); refreshGfxUI(); blip(620,0.06); });
});
document.querySelectorAll('#gfxFpsPick button').forEach(function(b){
  b.addEventListener('click',function(){ gfxSettings.fpsLimit=+b.dataset.gfxfps; saveGfxSettings(); refreshGfxUI(); blip(620,0.06); });
});
document.querySelectorAll('#gfxShowFpsPick button').forEach(function(b){
  b.addEventListener('click',function(){
    gfxSettings.showFps=+b.dataset.gfxsfps===1; saveGfxSettings();
    var fc=$('fpsCounter'); if(fc) fc.hidden=!gfxSettings.showFps;
    refreshGfxUI(); blip(620,0.06);
  });
});
document.querySelectorAll('#gfxCinematicPick button').forEach(function(b){
  b.addEventListener('click',function(){
    if(typeof saveCinematicMode==='function') saveCinematicMode(b.dataset.cin);
    refreshGfxUI(); blip(620,0.06);
  });
});
document.querySelectorAll('#gfxLightningPick button').forEach(function(b){
  b.addEventListener('click',function(){
    if(typeof lightningFlashesEnabled!=='undefined'){
      lightningFlashesEnabled=+b.dataset.light===1;
      if(typeof saveWeatherPrefs==='function') saveWeatherPrefs();
    }
    refreshGfxUI(); blip(620,0.06);
  });
});
if($('btnResetGfx')) $('btnResetGfx').addEventListener('click',function(){
  resetGfxSettings();
  if(typeof saveCinematicMode==='function') saveCinematicMode('full');
  if(typeof lightningFlashesEnabled!=='undefined'){ lightningFlashesEnabled=true; if(typeof saveWeatherPrefs==='function') saveWeatherPrefs(); }
  refreshGfxUI(); blip(540,0.08);
});
refreshGfxUI();
document.querySelectorAll('#settingsTabs button').forEach(function(b){
  b.addEventListener('click',function(){
    var tab=b.dataset.stab;
    document.querySelectorAll('#settingsTabs button').forEach(function(x){
      var on=x===b; x.classList.toggle('on',on); x.setAttribute('aria-selected',on?'true':'false');
    });
    var raceEl=document.querySelector('.cinema-race');
    if(raceEl&&$('menu').dataset.view==='settings') raceEl.hidden=tab!=='gameplay';
    document.querySelectorAll('.settings-pane').forEach(function(p){ p.hidden=p.dataset.spane!==tab; });
    blip(620,0.05);
  });
});
if($('btnSettingsMute')) $('btnSettingsMute').addEventListener('click',function(){
  initAudio(); toggleMute();
});
function refreshAudioUI(){
  if(typeof audioSettings==='undefined') return;
  ['master','engine','sfx','opponent','ambience','ui'].forEach(function(k){
    var inp=$('aud-'+k), out=$('aud-'+k+'-val');
    if(inp) inp.value=Math.round(audioSettings[k]*100);
    if(out) out.textContent=Math.round(audioSettings[k]*100)+'%';
  });
  $('btnSound').textContent=muted?'✕':'♪';
  if($('btnSettingsMute')) $('btnSettingsMute').textContent=muted?'Mute All: On':'Mute All: Off';
}
['master','engine','sfx','opponent','ambience','ui'].forEach(function(k){
  var inp=$('aud-'+k);
  if(inp) inp.addEventListener('input',function(){
    audioSettings[k]=clamp(+inp.value/100,0,1);
    saveAudioSettings(); applyAudioVolumes(); refreshAudioUI();
  });
});
if($('btnResetAudio')) $('btnResetAudio').addEventListener('click',function(){
  resetAudioSettings(); refreshAudioUI(); blip(540,0.08);
});
refreshAudioUI();
function startMode(m){ if(peer) destroyPeer(); initAudio(); blip(720,0.1,'triangle',0.1); resetRace(m); }
$('btnSingle').addEventListener('click',function(){ startMode('single'); });
$('btnBots').addEventListener('click',function(){ startMode('bots'); });
if($('btnTimeTrial')) $('btnTimeTrial').addEventListener('click',function(){ startMode('timetrial'); });
if($('btnElimination')) $('btnElimination').addEventListener('click',function(){ startMode('elimination'); });
if($('btnDriftChallenge')) $('btnDriftChallenge').addEventListener('click',function(){ startMode('drift'); });
document.querySelectorAll('#distPick button').forEach(function(b){
  b.addEventListener('click',function(){
    trialDist=+b.dataset.dist||3000;
    document.querySelectorAll('#distPick button').forEach(function(x){ x.classList.toggle('on',x===b); });
    initAudio(); blip(600,0.06);
  });
});
if($('btnChangeSetup')) $('btnChangeSetup').addEventListener('click',function(){
  if(mode==='online') destroyPeer();
  quitToMenu();
  var playBtn=document.querySelector('.cinema-nav [data-go="play"]');
  if(playBtn) playBtn.click();
});
$('btnOnline').addEventListener('click',function(){
  initAudio();
  $('onlineSheet').classList.add('open');
  if(peer&&roomCodeStr&&(isHost||conn)) showLobby(roomCodeStr);
  else{ $('onlineHome').style.display=''; $('onlineLobby').style.display='none'; }
  onlineStatus('');
});
$('btnOnlineClose').addEventListener('click',function(){ $('onlineSheet').classList.remove('open'); });
$('btnHost').addEventListener('click',hostRoom);
$('btnJoin').addEventListener('click',joinRoom);
$('joinCode').addEventListener('keydown',function(e){ if(e.key==='Enter') joinRoom(); });
$('btnLeaveOnline').addEventListener('click',function(){
  destroyPeer();
  $('onlineHome').style.display=''; $('onlineLobby').style.display='none';
  onlineStatus('Left the room.');
});
$('btnStartOnline').addEventListener('click',startOnlineRace);
$('carPrev').addEventListener('click',function(){ selCar=(selCar+CARS.length-1)%CARS.length; selColor=0; setPlayerCar(); blip(560,0.06); });
$('carNext').addEventListener('click',function(){ selCar=(selCar+1)%CARS.length; selColor=0; setPlayerCar(); blip(640,0.06); });
document.querySelectorAll('#envpick button').forEach(function(b){
  b.addEventListener('click',function(){ applyEnv(b.dataset.env); blip(600,0.06); });
});
$('btnCam').addEventListener('click',function(){ initAudio(); cycleCam(); });
$('btnSound').addEventListener('click',function(){ initAudio(); toggleMute(); });
$('btnPause').addEventListener('click',function(){ togglePause(); });
$('btnResume').addEventListener('click',function(){ togglePause(); });
$('btnEndRun').addEventListener('click',function(){ $('pauseSheet').classList.remove('open'); finishRace(); });
$('btnRestart').addEventListener('click',function(){
  if(mode==='online') requestOnlineRestart();
  else{ $('pauseSheet').classList.remove('open'); resetRace(mode); }
});
$('btnQuit').addEventListener('click',function(){ if(mode==='online') destroyPeer(); quitToMenu(); });
$('btnAgain').addEventListener('click',function(){
  if(mode==='online') requestOnlineRestart();
  else{ $('finishSheet').classList.remove('open'); resetRace(mode); }
});
$('btnFinishMenu').addEventListener('click',function(){ if(mode==='online') destroyPeer(); quitToMenu(); });
var garageYawOffset=0;
function hexCss(n){ return '#'+((n|0)&0xffffff).toString(16).padStart(6,'0'); }
function refreshCustomUI(){
  if(typeof getCarCustom!=='function') return;
  var c=getCarCustom(CARS[selCar]);
  if($('custPaint')) $('custPaint').value=hexCss(c.paintHex);
  if($('custRim')) $('custRim').value=hexCss(c.rimColor);
  if($('custCaliper')) $('custCaliper').value=hexCss(c.caliperColor);
  if($('custFinish')) $('custFinish').value=c.finish;
  if($('custWheels')) $('custWheels').value=c.wheels;
  if($('custSpoiler')) $('custSpoiler').value=c.spoiler;
  if($('custStripe')) $('custStripe').value=c.stripe;
  if($('custGlow')) $('custGlow').value=c.underglow==='none'?'none':String(c.underglow);
  if($('custTint')) $('custTint').value=Math.round(c.tint*100);
}
function applyCustomFromUI(){
  if(typeof getCarCustom!=='function'||typeof saveCarCustom!=='function') return;
  var spec=CARS[selCar];
  var c=getCarCustom(spec);
  if($('custPaint')) c.paintHex=parseInt($('custPaint').value.slice(1),16);
  if($('custRim')) c.rimColor=parseInt($('custRim').value.slice(1),16);
  if($('custCaliper')) c.caliperColor=parseInt($('custCaliper').value.slice(1),16);
  if($('custFinish')) c.finish=$('custFinish').value;
  if($('custWheels')) c.wheels=$('custWheels').value;
  if($('custSpoiler')) c.spoiler=$('custSpoiler').value;
  if($('custStripe')) c.stripe=$('custStripe').value;
  if($('custGlow')) c.underglow=$('custGlow').value==='none'?'none':parseInt($('custGlow').value,10);
  if($('custTint')) c.tint=(+$('custTint').value||0)/100;
  saveCarCustom(spec,c);
  setPlayerCar();
}
['custPaint','custRim','custCaliper','custFinish','custWheels','custSpoiler','custStripe','custGlow','custTint'].forEach(function(id){
  var el=$(id);
  if(el) el.addEventListener('input',applyCustomFromUI);
});
if($('carRotLeft')) $('carRotLeft').addEventListener('click',function(){ garageYawOffset-=0.45; blip(520,0.04); });
if($('carRotRight')) $('carRotRight').addEventListener('click',function(){ garageYawOffset+=0.45; blip(520,0.04); });
if($('btnCustSave')) $('btnCustSave').addEventListener('click',function(){ applyCustomFromUI(); toast('Customization saved',1.1); blip(760,0.08); });
if($('btnCustReset')) $('btnCustReset').addEventListener('click',function(){
  if(typeof restoreFactoryCustom==='function'){
    restoreFactoryCustom(CARS[selCar]);
    selColor=0;
    setPlayerCar();
    toast('Restored factory setup',1.1);
    blip(480,0.08);
  }
});
refreshCustomUI();
document.querySelectorAll('#profileTabs button').forEach(function(b){
  b.addEventListener('click',function(){
    var tab=b.dataset.ptab;
    document.querySelectorAll('#profileTabs button').forEach(function(x){
      var on=x===b; x.classList.toggle('on',on); x.setAttribute('aria-selected',on?'true':'false');
    });
    document.querySelectorAll('.profile-pane').forEach(function(p){ p.hidden=p.dataset.ppane!==tab; });
    blip(620,0.05);
  });
});
window.refreshProfileUI=function(){
  if(typeof profile==='undefined') return;
  var s=profile.stats, comp=s.wins+s.losses, winPct=comp?Math.round((s.wins/comp)*100):0;
  var ov=$('profileOverview');
  if(ov){
    var items=[
      ['Races',s.racesCompleted],['Wins',s.wins],['Losses',s.losses],['Win Rate',winPct+'%'],
      ['Distance',(s.totalDistM/1000).toFixed(1)+' km'],['Drive Time',fmtTime(s.drivingTimeS)],
      ['Top Speed',Math.round(s.topSpeedKmh)+' km/h'],['Nitro Used',s.nitroActivations],
      ['Jumps',s.jumps],['Collisions',s.collisions],['Clean Races',s.cleanRaces],['Online',s.onlineCompleted]
    ];
    ov.innerHTML=items.map(function(it){
      return '<div class="profile-card"><span>'+it[0]+'</span><strong>'+escapeHtml(String(it[1]))+'</strong></div>';
    }).join('');
  }
  var recEl=$('profileRecords');
  if(recEl){
    var keys=Object.keys(profile.records||{});
    if(!keys.length){
      recEl.innerHTML='<p class="profile-empty">No Time Trial or Drift Challenge records yet.</p>';
    }else{
      var rows=keys.map(function(k){
        var p=k.split(':'), kind=p[0]==='tt'?'Time Trial':'Drift', trk=(TRACKS[p[1]]&&TRACKS[p[1]].name)||p[1], rd=p[2]==='snake'?'Winding':'Straight';
        var carObj=CARS.find(function(c){return c.id===p[3];});
        var val=p[0]==='tt'?fmtTime(profile.records[k]):Math.round(profile.records[k]).toLocaleString()+' pts';
        return '<tr><td>'+escapeHtml(trk)+'</td><td>'+kind+' · '+rd+' · '+((+p[4]||3000)/1000)+'km</td><td>'+escapeHtml(carObj?carObj.name:p[3])+'</td><td><b>'+val+'</b></td></tr>';
      }).join('');
      recEl.innerHTML='<table class="profile-table"><thead><tr><th>Track</th><th>Event</th><th>Vehicle</th><th>Best</th></tr></thead><tbody>'+rows+'</tbody></table>';
    }
  }
  var vehEl=$('profileVehicles');
  if(vehEl){
    var vRows=CARS.map(function(c){
      var v=s.perVehicle[c.id]||{races:0,wins:0,distM:0,topSpeedKmh:0};
      return '<tr><td>'+escapeHtml(c.name)+'</td><td>'+v.races+'</td><td>'+v.wins+'</td><td>'+(v.distM/1000).toFixed(1)+' km</td><td>'+Math.round(v.topSpeedKmh)+' km/h</td></tr>';
    }).join('');
    vehEl.innerHTML='<table class="profile-table"><thead><tr><th>Vehicle</th><th>Races</th><th>Wins</th><th>Dist</th><th>Top</th></tr></thead><tbody>'+vRows+'</tbody></table>';
  }
  var histEl=$('profileHistory');
  if(histEl){
    if(!profile.history.length){
      histEl.innerHTML='<p class="profile-empty">No completed races recorded yet.</p>';
    }else{
      var hRows=profile.history.map(function(h){
        var trk=(TRACKS[h.track]&&TRACKS[h.track].name)||h.track;
        var carObj=CARS.find(function(c){return c.id===h.car;});
        var res=(h.mode==='bots'||h.mode==='elimination'||h.mode==='online')?(ordinal(h.pos)+'/'+h.total+' · '+(h.status==='dnf'?'DNF':fmtTime(h.time))):(h.mode==='drift'?h.score.toLocaleString()+' pts':fmtTime(h.time));
        return '<tr><td>'+escapeHtml(trk)+'</td><td>'+escapeHtml(h.mode)+'</td><td>'+escapeHtml(carObj?carObj.name:h.car)+'</td><td>'+res+(h.clean?' · Clean':'')+'</td></tr>';
      }).join('');
      histEl.innerHTML='<table class="profile-table"><thead><tr><th>Track</th><th>Mode</th><th>Vehicle</th><th>Result</th></tr></thead><tbody>'+hRows+'</tbody></table>';
    }
  }
  var achEl=$('profileAchievements');
  if(achEl&&typeof ACHIEVEMENTS!=='undefined'){
    var unlockedCount=0;
    var aHtml=ACHIEVEMENTS.map(function(a){
      var done=!!profile.achievements[a.id]; if(done) unlockedCount++;
      var prog=achievementProgress(a), pct=Math.min(100,Math.round((prog/a.target)*100));
      return '<div class="ach-item'+(done?' unlocked':'')+'"><div class="ach-head"><b>'+escapeHtml(a.title)+'</b><span>'+(done?'UNLOCKED':prog+'/'+a.target)+'</span></div><small>'+escapeHtml(a.desc)+'</small><div class="ach-bar"><i style="width:'+pct+'%"></i></div></div>';
    }).join('');
    achEl.innerHTML='<div class="ach-summary">Unlocked '+unlockedCount+' / '+ACHIEVEMENTS.length+'</div><div class="ach-list">'+aHtml+'</div>';
  }
};
function refreshProfileSaveUI(){
  var status=$('profileSaveStatus'), retry=$('btnProfileRetry');
  if(status){ status.textContent=profileSaveIssue; status.hidden=!profileSaveIssue; }
  if(retry) retry.hidden=!profileSaveIssue;
}
if($('btnProfileRetry')) $('btnProfileRetry').addEventListener('click',function(){
  if(saveProfileNow()){
    $('profileIOStatus').textContent='Career progress saved.';
    if(typeof showUpdateBannerIfSafe==='function') showUpdateBannerIfSafe();
  }
});
if($('btnProfileExport')) $('btnProfileExport').addEventListener('click',function(){
  if(typeof exportProfileJSON!=='function') return;
  var json=exportProfileJSON(), st=$('profileIOStatus');
  try{
    var blob=new Blob([json],{type:'application/json'}), url=URL.createObjectURL(blob);
    var a=document.createElement('a'); a.href=url; a.download='apexlane-profile.json'; a.click();
    setTimeout(function(){ URL.revokeObjectURL(url); },1000);
    if(st) st.textContent='Profile exported to apexlane-profile.json.';
  }catch(e){ if(st) st.textContent='Could not export the profile. Try again.'; }
  blip(700,0.07);
});
if($('btnProfileImport')&&$('profileImportFile')){
  $('btnProfileImport').addEventListener('click',function(){ $('profileImportFile').click(); });
  $('profileImportFile').addEventListener('change',function(e){
    var file=e.target.files&&e.target.files[0]; e.target.value='';
    if(!file) return;
    var r=new FileReader();
    r.onload=function(){
      var res=importProfileJSON(String(r.result||''));
      if($('profileIOStatus')) $('profileIOStatus').textContent=res.ok?(res.persisted?'Profile imported and saved.':'Profile imported for this session.'):res.error;
      blip(res.persisted?760:220,0.09);
    };
    r.readAsText(file);
  });
}
if($('btnProfileReset')) $('btnProfileReset').addEventListener('click',function(){
  if($('profileResetConfirm')) $('profileResetConfirm').hidden=false;
  blip(520,0.06);
});
if($('btnProfileResetNo')) $('btnProfileResetNo').addEventListener('click',function(){
  if($('profileResetConfirm')) $('profileResetConfirm').hidden=true;
});
if($('btnProfileResetYes')) $('btnProfileResetYes').addEventListener('click',function(){
  var saved=typeof resetProfileCareer==='function'&&resetProfileCareer();
  if($('profileResetConfirm')) $('profileResetConfirm').hidden=true;
  if($('profileIOStatus')) $('profileIOStatus').textContent=saved?'Career statistics and achievements reset.':'Career reset for this session.';
  blip(420,0.1);
});
window.refreshProfileUI();
if(typeof profileSaveIssue!=='undefined') refreshProfileSaveUI();
window.refreshGamepadUI=function(){
  if(typeof gamepadSettings==='undefined') return;
  if(typeof refreshGamepadStatusUI==='function') refreshGamepadStatusUI();
  if($('gp-sens')){ $('gp-sens').value=gamepadSettings.sensitivity; $('gp-sens-val').textContent=gamepadSettings.sensitivity.toFixed(1)+'×'; }
  if($('gp-stick-dz')){ var sdz=Math.round(gamepadSettings.stickDeadZone*100); $('gp-stick-dz').value=sdz; $('gp-stick-dz-val').textContent=sdz+'%'; }
  if($('gp-trig-dz')){ var tdz=Math.round(gamepadSettings.triggerDeadZone*100); $('gp-trig-dz').value=tdz; $('gp-trig-dz-val').textContent=tdz+'%'; }
  if($('gp-vib-int')){ var vi=Math.round(gamepadSettings.vibrationIntensity*100); $('gp-vib-int').value=vi; $('gp-vib-int-val').textContent=vi+'%'; }
  document.querySelectorAll('#gpVibPick button').forEach(function(b){ b.classList.toggle('on',(+b.dataset.gpvib===1)===gamepadSettings.vibration); });
  var labels={drift:'Drift',nitro:'Nitro',cam:'Camera',pause:'Pause'};
  Object.keys(labels).forEach(function(act){
    var btn=document.querySelector('[data-gpbind="'+act+'"]');
    if(!btn) return;
    var bName=(typeof GAMEPAD_BUTTON_NAMES!=='undefined'&&GAMEPAD_BUTTON_NAMES[gamepadSettings.bindings[act]])||('Btn '+gamepadSettings.bindings[act]);
    btn.textContent=(typeof gamepadState!=='undefined'&&gamepadState.rebindAction===act)?(labels[act]+': Press button…'):(labels[act]+': '+bName);
  });
};
if($('gp-sens')) $('gp-sens').addEventListener('input',function(){ gamepadSettings.sensitivity=+this.value; saveGamepadSettings(); window.refreshGamepadUI(); });
if($('gp-stick-dz')) $('gp-stick-dz').addEventListener('input',function(){ gamepadSettings.stickDeadZone=+this.value/100; saveGamepadSettings(); window.refreshGamepadUI(); });
if($('gp-trig-dz')) $('gp-trig-dz').addEventListener('input',function(){ gamepadSettings.triggerDeadZone=+this.value/100; saveGamepadSettings(); window.refreshGamepadUI(); });
if($('gp-vib-int')) $('gp-vib-int').addEventListener('input',function(){ gamepadSettings.vibrationIntensity=+this.value/100; saveGamepadSettings(); window.refreshGamepadUI(); });
document.querySelectorAll('#gpVibPick button').forEach(function(b){
  b.addEventListener('click',function(){
    gamepadSettings.vibration=+b.dataset.gpvib===1;
    if(!gamepadSettings.vibration&&typeof stopGamepadHaptics==='function') stopGamepadHaptics();
    saveGamepadSettings(); window.refreshGamepadUI(); blip(620,0.06);
  });
});
document.querySelectorAll('[data-gpbind]').forEach(function(b){
  b.addEventListener('click',function(){
    if(typeof gamepadState!=='undefined'){
      gamepadState.rebindAction=b.dataset.gpbind;
      window.refreshGamepadUI();
      blip(640,0.05);
    }
  });
});
if($('btnResetGamepad')) $('btnResetGamepad').addEventListener('click',function(){
  if(typeof resetGamepadSettings==='function') resetGamepadSettings();
  if(typeof gamepadState!=='undefined') gamepadState.rebindAction=null;
  window.refreshGamepadUI(); blip(540,0.08);
});
window.refreshGamepadUI();
if($('btnInstallApp')) $('btnInstallApp').addEventListener('click',function(){ initAudio(); if(typeof triggerInstallApp==='function') triggerInstallApp(); blip(660,0.06); });
if($('btnApplyUpdate')) $('btnApplyUpdate').addEventListener('click',function(){ initAudio(); if(typeof applySafePwaUpdate==='function') applySafePwaUpdate(); });
document.addEventListener('pointerdown',function(){ initAudio(); },{once:true});
