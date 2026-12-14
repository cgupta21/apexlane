/* ---------------- Driver profile, career stats & achievements ---------------- */
var PROFILE_STORAGE_KEY='apexlane.profile.v1';
var PROFILE_MAX_HISTORY=100;
var PROFILE_MAX_RUN_IDS=120;
var profileDisk, profileSaveIssue='';

var ACHIEVEMENTS=[
  {id:'first_finish',title:'First Finish',desc:'Complete a competitive race.',target:1},
  {id:'first_victory',title:'First Victory',desc:'Win a competitive race.',target:1},
  {id:'champion',title:'Champion',desc:'Win 25 competitive races.',target:25},
  {id:'legend_slayer',title:'Legend Slayer',desc:'Defeat Legend AI in Classic Race or Elimination.',target:1},
  {id:'speed_demon',title:'Speed Demon',desc:'Reach 300 km/h.',target:300},
  {id:'boost_master',title:'Boost Master',desc:'Activate nitro 100 times.',target:100},
  {id:'overdrive',title:'Overdrive',desc:'Win a race using Overdrive nitro.',target:1},
  {id:'against_clock',title:'Against the Clock',desc:'Improve an existing Time Trial personal best.',target:1},
  {id:'drift_king',title:'Drift King',desc:'Earn 10,000 drift points in one run.',target:10000},
  {id:'airborne',title:'Airborne',desc:'Complete 50 successful jumps.',target:50},
  {id:'clean_driver',title:'Clean Driver',desc:'Win a race without collision damage.',target:1},
  {id:'survivor',title:'Survivor',desc:'Win an Elimination race.',target:1},
  {id:'explorer',title:'Explorer',desc:'Complete a race on all four tracks.',target:4},
  {id:'collector',title:'Collector',desc:'Complete a race with all ten vehicles.',target:10},
  {id:'road_warrior',title:'Road Warrior',desc:'Drive 500 km total.',target:500},
  {id:'alpine_master',title:'Alpine Master',desc:'Win 5 races on Alpine Edge.',target:5},
  {id:'veteran',title:'Veteran',desc:'Complete 100 races.',target:100},
  {id:'friendly_rival',title:'Friendly Rival',desc:'Complete an online race.',target:1},
  {id:'all_rounder',title:'All-Rounder',desc:'Qualify in all six gameplay modes.',target:6},
  {id:'apex_legend',title:'APEX LEGEND',desc:'Unlock all 19 other achievements.',target:19}
];

function defaultProfile(){
  return {
    version:1,
    recordsMigrated:false,
    stats:{
      racesStarted:0,racesCompleted:0,wins:0,losses:0,
      totalDistM:0,drivingTimeS:0,topSpeedKmh:0,
      nitroActivations:0,jumps:0,collisions:0,cleanRaces:0,onlineCompleted:0,
      bestDriftScore:0,bestDriftCombo:1,alpineWins:0,
      legendWin:false,overdriveWin:false,improvedTT:false,cleanWin:false,elimWin:false,
      perVehicle:{},perTrack:{},perMode:{},
      tracksCompleted:{},vehiclesCompleted:{},modesQualified:{}
    },
    records:{},
    history:[],
    achievements:{},
    recordedRunIds:[]
  };
}

function finiteNum(v,fallback,min){
  var n=Number(v);
  if(!Number.isFinite(n)) return fallback;
  return min!==undefined?Math.max(min,n):n;
}

function sanitizeProfile(raw){
  var p=defaultProfile();
  if(!raw||typeof raw!=='object'||Array.isArray(raw)) return p;
  p.recordsMigrated=raw.recordsMigrated===true;
  var s=raw.stats&&typeof raw.stats==='object'?raw.stats:{};
  var ps=p.stats;
  ps.racesStarted=Math.round(finiteNum(s.racesStarted,0,0));
  ps.racesCompleted=Math.round(finiteNum(s.racesCompleted,0,0));
  ps.wins=Math.round(finiteNum(s.wins,0,0));
  ps.losses=Math.round(finiteNum(s.losses,0,0));
  ps.totalDistM=finiteNum(s.totalDistM,0,0);
  ps.drivingTimeS=finiteNum(s.drivingTimeS,0,0);
  ps.topSpeedKmh=finiteNum(s.topSpeedKmh,0,0);
  ps.nitroActivations=Math.round(finiteNum(s.nitroActivations,0,0));
  ps.jumps=Math.round(finiteNum(s.jumps,0,0));
  ps.collisions=Math.round(finiteNum(s.collisions,0,0));
  ps.cleanRaces=Math.round(finiteNum(s.cleanRaces,0,0));
  ps.onlineCompleted=Math.round(finiteNum(s.onlineCompleted,0,0));
  ps.bestDriftScore=Math.round(finiteNum(s.bestDriftScore,0,0));
  ps.bestDriftCombo=Math.max(1,finiteNum(s.bestDriftCombo,1,1));
  ps.alpineWins=Math.round(finiteNum(s.alpineWins,0,0));
  ps.legendWin=!!s.legendWin;
  ps.overdriveWin=!!s.overdriveWin;
  ps.improvedTT=!!s.improvedTT;
  ps.cleanWin=!!s.cleanWin;
  ps.elimWin=!!s.elimWin;
  ['perVehicle','perTrack','perMode'].forEach(function(k){
    if(s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])){
      Object.keys(s[k]).forEach(function(id){
        var e=s[k][id];
        if(e&&typeof e==='object'){
          ps[k][id]={
            races:Math.round(finiteNum(e.races,0,0)),
            wins:Math.round(finiteNum(e.wins,0,0)),
            distM:finiteNum(e.distM,0,0),
            topSpeedKmh:finiteNum(e.topSpeedKmh,0,0)
          };
        }
      });
    }
  });
  ['tracksCompleted','vehiclesCompleted','modesQualified'].forEach(function(k){
    if(s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])){
      Object.keys(s[k]).forEach(function(id){ if(s[k][id]) ps[k][id]=true; });
    }
  });
  if(raw.records&&typeof raw.records==='object'&&!Array.isArray(raw.records)){
    Object.keys(raw.records).forEach(function(k){
      var v=Number(raw.records[k]);
      if(Number.isFinite(v)&&v>=0) p.records[k]=v;
    });
  }
  if(Array.isArray(raw.history)){
    p.history=raw.history.slice(0,PROFILE_MAX_HISTORY).filter(function(h){ return h&&typeof h==='object'; }).map(function(h){
      return {
        id:String(h.id||''),ts:finiteNum(h.ts,0,0),mode:String(h.mode||'single'),
        track:String(h.track||'horizon'),road:String(h.road||'straight'),car:String(h.car||'apex'),
        dist:finiteNum(h.dist,0,0),nitro:String(h.nitro||'pro'),difficulty:String(h.difficulty||'pro'),
        pos:Math.round(finiteNum(h.pos,1,1)),total:Math.round(finiteNum(h.total,1,1)),
        status:h.status==='dnf'?'dnf':'finished',
        time:h.status==='dnf'?null:finiteNum(h.time,0,0),score:Math.round(finiteNum(h.score,0,0)),
        speedMax:Math.round(finiteNum(h.speedMax,0,0)),clean:!!h.clean,newRecord:!!h.newRecord
      };
    });
  }
  if(raw.achievements&&typeof raw.achievements==='object'&&!Array.isArray(raw.achievements)){
    ACHIEVEMENTS.forEach(function(a){
      var ts=Number(raw.achievements[a.id]);
      if(Number.isFinite(ts)&&ts>0) p.achievements[a.id]=ts;
    });
  }
  if(Array.isArray(raw.recordedRunIds)){
    p.recordedRunIds=raw.recordedRunIds.slice(-PROFILE_MAX_RUN_IDS).map(String);
  }
  return p;
}

function loadProfile(){
  var p=defaultProfile();
  try{
    var raw=profileDisk=localStorage.getItem(PROFILE_STORAGE_KEY);
    if(raw){
      p=sanitizeProfile(JSON.parse(raw));
    }
  }catch(e){ p=defaultProfile(); }
  /* Migrate existing Time Trial & Drift Challenge records */
  if(p.recordsMigrated) return p;
  try{
    var legacyRaw=localStorage.getItem(typeof RECORDS_STORAGE_KEY!=='undefined'?RECORDS_STORAGE_KEY:'apexlane.records.v1');
    p.recordsMigrated=true;
    if(legacyRaw){
      var leg=JSON.parse(legacyRaw);
      if(leg&&typeof leg==='object'&&!Array.isArray(leg)){
        Object.keys(leg).forEach(function(k){
          var val=Number(leg[k]);
          if(!Number.isFinite(val)||val<0) return;
          if(!Object.hasOwn(p.records,k)&&k!=='__proto__') p.records[k]=val;
        });
        saveProfileNow(p);
      }
    }
  }catch(e){}
  return p;
}

function saveProfileNow(p){
  var previousIssue=profileSaveIssue;
  try{
    var next=JSON.stringify(p||profile), stored=localStorage.getItem(PROFILE_STORAGE_KEY);
    if(stored!==profileDisk&&stored!==next&&!(profileDisk===undefined&&stored===null)){
      profileSaveIssue='Career storage changed in another tab or was unavailable when this session opened. Export JSON to keep this session’s progress.';
    }else{
      if(stored!==next) localStorage.setItem(PROFILE_STORAGE_KEY,next);
      profileDisk=next;
      profileSaveIssue='';
    }
  }catch(e){
    profileSaveIssue='Career progress is available in this session only. Retry the save or export JSON.';
  }
  if(typeof refreshProfileSaveUI==='function') refreshProfileSaveUI();
  if(profileSaveIssue&&!previousIssue&&typeof state==='string'&&typeof toast==='function') toast('Career save failed · Retry or export in Driver Profile',4);
  if(profileSaveIssue!==previousIssue&&typeof pwaState!=='undefined'&&pwaState.registration) showUpdateBannerIfSafe();
  return !profileSaveIssue;
}

var profile=loadProfile();
var runSession={id:'',active:false,distStart:0,topSpeedKmh:0,collisions:0,recorded:false};
var _runSeq=0;
var _achQueue=[], _achTimer=0;

function beginProfileRun(m,shared){
  _runSeq++;
  var raceId=shared&&(shared.id||shared.offer&&shared.offer.raceId);
  var rid=raceId?('online:'+raceId):('local:'+_runSeq+':'+Date.now());
  runSession={id:rid,active:true,distStart:0,topSpeedKmh:0,collisions:0,recorded:false};
  profile.stats.racesStarted++;
  saveProfileNow();
}

function profileStepDriving(dt){
  if(state!=='racing') return;
  profile.stats.drivingTimeS+=dt;
  var kmh=P.speed*3.6;
  if(kmh>profile.stats.topSpeedKmh) profile.stats.topSpeedKmh=kmh;
  if(kmh>runSession.topSpeedKmh) runSession.topSpeedKmh=kmh;
  if(kmh>=300&&!profile.achievements.speed_demon) checkAchievements(true);
}

function profileRecordNitro(){
  profile.stats.nitroActivations++;
  if(profile.stats.nitroActivations>=100&&!profile.achievements.boost_master) checkAchievements(true);
}

function profileRecordJump(){
  profile.stats.jumps++;
  if(profile.stats.jumps>=50&&!profile.achievements.airborne) checkAchievements(true);
}

function profileRecordCollision(){
  profile.stats.collisions++;
  runSession.collisions++;
}

function achievementProgress(a){
  var s=profile.stats;
  switch(a.id){
    case 'first_finish': return Math.min(1,Object.keys(s.perMode).reduce(function(acc,k){ return (k==='bots'||k==='elimination'||k==='online')?acc+(s.perMode[k].races||0):acc; },0));
    case 'first_victory': return Math.min(1,s.wins);
    case 'champion': return Math.min(25,s.wins);
    case 'legend_slayer': return s.legendWin?1:0;
    case 'speed_demon': return Math.min(300,Math.floor(s.topSpeedKmh));
    case 'boost_master': return Math.min(100,s.nitroActivations);
    case 'overdrive': return s.overdriveWin?1:0;
    case 'against_clock': return s.improvedTT?1:0;
    case 'drift_king': return Math.min(10000,s.bestDriftScore);
    case 'airborne': return Math.min(50,s.jumps);
    case 'clean_driver': return s.cleanWin?1:0;
    case 'survivor': return s.elimWin?1:0;
    case 'explorer': return Math.min(4,Object.keys(s.tracksCompleted).length);
    case 'collector': return Math.min(10,Object.keys(s.vehiclesCompleted).length);
    case 'road_warrior': return Math.min(500,Math.floor(s.totalDistM/1000));
    case 'alpine_master': return Math.min(5,s.alpineWins);
    case 'veteran': return Math.min(100,s.racesCompleted);
    case 'friendly_rival': return Math.min(1,s.onlineCompleted);
    case 'all_rounder': return Math.min(6,Object.keys(s.modesQualified).length);
    case 'apex_legend':
      var count=0;
      ACHIEVEMENTS.forEach(function(item){ if(item.id!=='apex_legend'&&profile.achievements[item.id]) count++; });
      return count;
    default: return 0;
  }
}

function checkAchievements(notify){
  var unlocked=[];
  ACHIEVEMENTS.forEach(function(a){
    if(a.id==='apex_legend'||profile.achievements[a.id]) return;
    if(achievementProgress(a)>=a.target){
      profile.achievements[a.id]=Date.now();
      unlocked.push(a);
    }
  });
  var apex=ACHIEVEMENTS[ACHIEVEMENTS.length-1];
  if(!profile.achievements[apex.id]&&achievementProgress(apex)>=apex.target){
    profile.achievements[apex.id]=Date.now();
    unlocked.push(apex);
  }
  if(unlocked.length){
    saveProfileNow();
    if(notify){
      unlocked.forEach(function(a){ _achQueue.push(a); });
      showNextAchievementBanner();
    }
  }
  return unlocked;
}

function showNextAchievementBanner(){
  if(_achTimer>0||!_achQueue.length) return;
  var a=_achQueue.shift();
  var el=typeof $==='function'?$('achToast'):null;
  if(!el) return;
  var t=$('achTitle'), d=$('achDesc');
  if(t) t.textContent=a.title;
  if(d) d.textContent=a.desc;
  el.hidden=false;
  _achTimer=3.2;
  if(typeof blip==='function'){ blip(880,0.14,'triangle',0.12); setTimeout(function(){ blip(1318,0.22,'triangle',0.12); },110); }
}

function stepAchievementBanner(dt){
  if(_achTimer<=0) return;
  _achTimer-=dt;
  if(_achTimer<=0){
    var el=typeof $==='function'?$('achToast'):null;
    if(el) el.hidden=true;
    if(_achQueue.length) showNextAchievementBanner();
  }
}

function recordRaceFinish(info){
  if(!runSession.id||runSession.recorded||profile.recordedRunIds.indexOf(runSession.id)>=0) return false;
  if(info.mode==='online'&&runSession.id!=='online:'+info.raceId) return false;
  runSession.recorded=true;
  profile.recordedRunIds.push(runSession.id);
  if(profile.recordedRunIds.length>PROFILE_MAX_RUN_IDS) profile.recordedRunIds.shift();

  var s=profile.stats;
  var m=info.mode||mode;
  var carId=(CARS[selCar]&&CARS[selCar].id)||'apex';
  var tId=typeof trackId!=='undefined'?trackId:'horizon';
  var distM=Math.max(0,info.distM||P.dist||0);
  var competitive=(m==='bots'||m==='elimination'||m==='online');
  var dnf=info.status==='dnf';
  var won=competitive&&!dnf&&(info.pos===1)&&!info.eliminated;
  var clean=(runSession.collisions===0)&&(!P.dmg||P.dmg.total===0);

  if(!dnf) s.racesCompleted++;
  s.totalDistM+=distM;
  if(competitive){
    if(won) s.wins++; else s.losses++;
  }
  if(m==='online'&&!dnf) s.onlineCompleted++;
  if(!dnf&&clean&&(competitive||m==='timetrial'||m==='drift')) s.cleanRaces++;
  if(won&&tId==='alpine') s.alpineWins++;
  if(won&&(m==='bots'||m==='elimination')&&difficulty==='legend') s.legendWin=true;
  if(won&&nitroMode==='overdrive') s.overdriveWin=true;
  if(won&&clean) s.cleanWin=true;
  if(won&&m==='elimination') s.elimWin=true;
  if(info.improvedTT) s.improvedTT=true;
  if(m==='drift'){
    var ds=Math.round(info.score||P.driftScore||0);
    if(ds>s.bestDriftScore) s.bestDriftScore=ds;
    if((P.driftCombo||1)>s.bestDriftCombo) s.bestDriftCombo=P.driftCombo||1;
  }

  if(!dnf){
    s.tracksCompleted[tId]=true;
    s.vehiclesCompleted[carId]=true;
    if(m!=='single'||distM>=500||raceTime>=15) s.modesQualified[m]=true;
  }

  function bumpMap(map,key){
    if(!map[key]) map[key]={races:0,wins:0,distM:0,topSpeedKmh:0};
    map[key].races++;
    if(won) map[key].wins++;
    map[key].distM+=distM;
    if(runSession.topSpeedKmh>map[key].topSpeedKmh) map[key].topSpeedKmh=runSession.topSpeedKmh;
  }
  if(!dnf){
    bumpMap(s.perVehicle,carId);
    bumpMap(s.perTrack,tId);
    bumpMap(s.perMode,m);
  }

  profile.history.unshift({
    id:runSession.id,ts:Date.now(),mode:m,track:tId,road:roadType,car:carId,
    dist:Math.round(distM),nitro:nitroMode,difficulty:difficulty,
    pos:info.pos||1,total:info.total||1,status:dnf?'dnf':'finished',time:dnf?null:+(info.time||raceTime||0).toFixed(2),
    score:Math.round(info.score||P.score||0),speedMax:Math.round(runSession.topSpeedKmh),
    clean:clean,newRecord:!!info.newRecord
  });
  if(profile.history.length>PROFILE_MAX_HISTORY) profile.history.length=PROFILE_MAX_HISTORY;

  checkAchievements(true);
  saveProfileNow();
  if(typeof window!=='undefined'&&typeof window.refreshProfileUI==='function') window.refreshProfileUI();
  return true;
}

function flushPartialDistanceOnQuit(){
  if(!runSession.active||runSession.recorded) return;
  runSession.active=false;
  if(state==='racing'&&P.dist>0){
    profile.stats.totalDistM+=P.dist;
    if(mode==='single'&&(P.dist>=500||raceTime>=15)) profile.stats.modesQualified.single=true;
    checkAchievements(false);
    saveProfileNow();
  }
}

function exportProfileJSON(){
  return JSON.stringify(profile,null,2);
}

function importProfileJSON(text){
  var next;
  try{
    var parsed=JSON.parse(text);
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)||parsed.version!==1||!parsed.stats){
      return {ok:false,error:'Invalid APEXLANE profile JSON.'};
    }
    next=sanitizeProfile(parsed);
  }catch(e){
    return {ok:false,error:'Could not parse profile JSON.'};
  }
  next.recordsMigrated=true;
  profile=next;
  checkAchievements(false);
  var persisted=saveProfileNow();
  if(typeof window!=='undefined'&&typeof window.refreshProfileUI==='function') window.refreshProfileUI();
  return {ok:true,persisted:persisted};
}

function resetProfileCareer(){
  profile=defaultProfile();
  profile.recordsMigrated=true;
  var persisted=saveProfileNow();
  if(typeof window!=='undefined'&&typeof window.refreshProfileUI==='function') window.refreshProfileUI();
  return persisted;
}
