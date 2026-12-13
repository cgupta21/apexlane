/* ---------------- Online (PeerJS WebRTC) ---------------- */
var remote={connected:false,mesh:null,name:'Friend',carIdx:0,color:0x1450c8,dot:null};
var peer=null,conn=null,isHost=false,roomCodeStr='',sendTimer=0,worldTimer=0;
var remoteHello=null,onlineRace=null,round=0;
var ONLINE_COUNTDOWN=3600, ONLINE_POS_MAX_AGE=750, ONLINE_READY_TIMEOUT=10000;
var ONLINE_WORLD_INTERVAL=0.055; /* ~18 Hz host world snapshots */

function onlineStatus(msg,cls){
  var el=$('onlineStatus'); el.textContent=msg; el.className='status '+(cls||'');
}
function makeCode(){
  var chars='ABCDEFGHJKMNPQRSTUVWXYZ23456789',s='';
  for(var k=0;k<6;k++) s+=chars[Math.floor(Math.random()*chars.length)];
  return s;
}
function updateLobby(){
  var rows='<li>'+escapeHtml(playerName())+' <span>'+(isHost?'Host · You':'You')+'</span></li>';
  if(remoteHello) rows+='<li>'+escapeHtml(remote.name)+' <span>Ready</span></li>';
  else rows+='<li style="color:var(--muted)">Waiting for friend…</li>';
  $('lobbyList').innerHTML=rows;
  $('btnStartOnline').disabled=!isHost||!remoteHello||!!onlineRace;
  $('btnStartOnline').textContent=isHost?'Start race':'Waiting for host…';
}
function showLobby(code){
  $('onlineHome').style.display='none';
  $('onlineLobby').style.display='';
  $('roomCode').textContent=code;
  updateLobby();
}
function sendNet(obj){
  if(!conn||!conn.open) return;
  if((obj.t==='pos'||obj.t==='world')&&conn.dataChannel&&conn.dataChannel.bufferedAmount>65536) return;
  try{ conn.send(obj); }catch(e){}
}
function myHello(){
  var custom=typeof getCarCustom==='function'?getCarCustom(CARS[selCar]):null;
  return {t:'hello',name:playerName(),carIdx:selCar,color:CARS[selCar].colors[selColor],custom:custom};
}
function validDriver(d){
  return !!d&&Number.isInteger(d.carIdx)&&!!CARS[d.carIdx]&&CARS[d.carIdx].colors.includes(d.color);
}

/* Two drivers share row zero. Three bot rows leave room for the full
   footprint of even the longest car. Both lanes are clear of the rails. */
function onlineGrid(){
  var width=Math.max.apply(null,CARS.map(function(c){ return c.w; }));
  var length=Math.max.apply(null,CARS.map(function(c){ return c.l; }));
  var lane=width/2+1.2,row=length+3;
  return Array.from({length:8},function(_,i){
    return {x:i%2?lane:-lane,dist:Math.floor(i/2)*row};
  });
}
function raceRandom(seed){
  return function(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
function validOffer(d){
  return Number.isSafeInteger(d.round)&&d.round>round&&typeof d.id==='string'&&d.id.length<=64&&d.id.length>0
    &&(d.track===undefined||(typeof d.track==='string'&&Object.hasOwn(TRACKS,d.track)))
    &&(d.road==='straight'||d.road==='snake')&&typeof d.difficulty==='string'&&Object.hasOwn(DIFFS,d.difficulty)
    &&typeof d.nitro==='string'&&Object.hasOwn(NITRO_MODES,d.nitro)&&Number.isInteger(d.seed)&&d.seed>=0&&d.seed<=0xffffffff
    &&Number.isFinite(d.sentAt)&&validDriver(d.host)&&validDriver(d.guest);
}
function resetRemoteRace(slot){
  Object.assign(remote,{dist:slot.dist,txDist:slot.dist,x:slot.x,tx:slot.x,y:0,ty:0,
    pitch:0,tPitch:0,roll:0,tRoll:0,leanY:0,tYaw:0,steerAngle:0,tSteer:0,
    vx:0,speed:0,boosting:false,airborne:false,finished:false,finishTime:0,dmg:makeDamageState()});
}
function prepareOnlineRace(offer){
  if(onlineRace) clearTimeout(onlineRace.timeout);
  round=offer.round;
  onlineRace={id:offer.id,offer:offer,grid:onlineGrid(),goAt:null,seq:0,lastSeq:0,
    worldSeq:0,lastWorldSeq:0,lastWorld:null,worldTracking:false,worldAppliedAt:0,
    lastPosition:null,tracking:false,timeout:null};
  worldTimer=0;
  var localDriver=isHost?offer.host:offer.guest;
  var friend=isHost?offer.guest:offer.host;
  remote.carIdx=friend.carIdx; remote.color=friend.color;
  remote.custom=typeof normalizeCustom==='function'?normalizeCustom(CARS[friend.carIdx],friend.custom):null;
  var color=CARS[localDriver.carIdx].colors.indexOf(localDriver.color);
  if(selCar!==localDriver.carIdx||selColor!==color){
    selCar=localDriver.carIdx; selColor=color; setPlayerCar();
  }
  difficulty=offer.difficulty; nitroMode=offer.nitro;
  if(offer.track&&typeof setTrack==='function') setTrack(offer.track,true);
  if(offer.weather&&typeof setWeatherMode==='function') setWeatherMode(offer.weather);
  setRoadType(offer.road);
  ['diff','nitro'].forEach(function(option){
    document.querySelectorAll('#'+option+'Pick button').forEach(function(button){
      button.classList.toggle('on',button.dataset[option]===(option==='diff'?difficulty:nitroMode));
    });
  });
  resetRace('online',onlineRace);
  $('onlineSheet').classList.remove('open');
  $('pauseSheet').classList.remove('open');
  $('finishSheet').classList.remove('open');
  var active=onlineRace;
  active.timeout=setTimeout(function(){
    if(onlineRace===active&&active.goAt===null){
      sendNet({t:'cancel',id:active.id});
      returnToOnlineLobby('Race setup timed out. Start again when both players are ready.');
    }
  },ONLINE_READY_TIMEOUT);
}
function startOnlineRace(){
  if(!isHost||!remoteHello||!conn||!conn.open) return false;
  if(onlineRace&&state==='countdown') return false;
  var values=crypto.getRandomValues(new Uint32Array(3));
  var offer={t:'start',round:round+1,id:values[0].toString(36)+'-'+values[1].toString(36)+'-'+(round+1),
    seed:values[2],track:trackId,road:roadType,difficulty:difficulty,nitro:nitroMode,
    weather:typeof weatherMode!=='undefined'?weatherMode:'clear',weatherSeed:(values[2]^0x517cc1b7)>>>0,
    host:myHello(),guest:remoteHello};
  prepareOnlineRace(offer);
  offer.sentAt=performance.now();
  sendNet(offer);
  return true;
}
function requestOnlineRestart(){
  if(isHost) startOnlineRace();
  else if(onlineRace&&conn&&conn.open){
    sendNet({t:'restart',id:onlineRace.id});
    toast('Restart requested. Waiting for the host.',2);
  }
}
function localGridSlot(){ return onlineRace.grid[isHost?0:1]; }
function peerGridSlot(){ return onlineRace.grid[isHost?1:0]; }
function matchesSlot(d,slot){ return d.dist===slot.dist&&d.x===slot.x; }
function armOnlineCountdown(goAt){
  onlineRace.goAt=goAt;
  clearTimeout(onlineRace.timeout);
  sendTimer=0;
}
function sampleOnlineClock(active,sentAt,receivedAt,readyAt,now){
  if(!Number.isFinite(receivedAt)||!Number.isFinite(readyAt)||readyAt<receivedAt) return;
  var rtt=Math.max(0,now-sentAt-(readyAt-receivedAt));
  var offset=((receivedAt-sentAt)+(readyAt-now))/2;
  if(!active.clock||rtt<active.clock.rtt) active.clock={rtt:rtt,offset:offset};
  active.samples=(active.samples||0)+1;
  /* Prefer the least delayed sample so a slow render or queued callback
     is less likely to be mistaken for a difference between clocks. */
  if(active.samples<4&&now-active.offer.sentAt<ONLINE_READY_TIMEOUT/2){
    active.probeAt=performance.now();
    sendNet({t:'clock',id:active.id,probe:active.samples});
    return;
  }
  var startAt=now+Math.max(200,active.clock.rtt*1.5)+ONLINE_COUNTDOWN;
  armOnlineCountdown(startAt);
  active.awaitingAck=true;
  active.timeout=setTimeout(function(){
    if(onlineRace!==active) return;
    sendNet({t:'cancel',id:active.id});
    returnToOnlineLobby('Your friend did not confirm the countdown. Start again when ready.');
  },startAt-now-250);
  sendNet({t:'countdown',id:active.id,goAt:startAt+active.clock.offset});
}
function returnToOnlineLobby(message){
  if(onlineRace) clearTimeout(onlineRace.timeout);
  onlineRace=null; sendTimer=0;
  quitToMenu();
  if(typeof clearAllInputs==='function') clearAllInputs();
  $('onlineSheet').classList.add('open');
  if(isHost||remoteHello) showLobby(roomCodeStr);
  else{
    $('onlineHome').style.display='';
    $('onlineLobby').style.display='none';
    $('joinCode').value=roomCodeStr;
  }
  onlineStatus(message,'err');
}
function lostConnection(c,message){
  if(conn!==c) return;
  conn=null; remote.connected=false; remoteHello=null;
  try{ c.close(); }catch(e){}
  if(onlineRace) returnToOnlineLobby(message);
  else{
    if(!isHost){
      $('onlineHome').style.display='';
      $('onlineLobby').style.display='none';
    }
    onlineStatus(message,'err'); updateLobby();
  }
}
function receivePosition(d,now){
  if(!onlineRace||d.id!==onlineRace.id||!Number.isSafeInteger(d.seq)||d.seq<=onlineRace.lastSeq) return;
  if(d.phase==='grid'){
    if(!matchesSlot(d,peerGridSlot())||onlineRace.lastPosition) return;
    onlineRace.lastSeq=d.seq;
    return; /* The approved grid already supplies the exact render/physics position. */
  }
  if(d.phase!=='race'||onlineRace.goAt===null||!Number.isFinite(d.elapsed)
    ||d.elapsed<0||now-onlineRace.goAt-d.elapsed>ONLINE_POS_MAX_AGE
    ||d.elapsed-(now-onlineRace.goAt)>ONLINE_POS_MAX_AGE) return;
  var fields=['dist','x','y','yaw','pitch','roll','steer','vx','speed','time'];
  if(!fields.every(function(key){ return Number.isFinite(d[key]); })
    ||d.speed<0||d.speed>200||Math.abs(d.x)>ROAD_HALF+3||Math.abs(d.y)>200
    ||d.dist< -30||d.dist>RACE_DIST+500||Math.abs(d.yaw)>Math.PI
    ||Math.abs(d.pitch)>Math.PI||Math.abs(d.roll)>Math.PI||Math.abs(d.steer)>1
    ||Math.abs(d.vx)>250||d.time<0) return;
  onlineRace.lastSeq=d.seq;
  onlineRace.lastPosition=d;
}
function handleOnlineData(d){
  if(!d||typeof d!=='object') return;
  if(d.t==='hello'&&validDriver(d)&&!remoteHello){
    remoteHello={carIdx:d.carIdx,color:d.color,custom:typeof normalizeCustom==='function'?normalizeCustom(CARS[d.carIdx],d.custom):null};
    remote.name=(typeof d.name==='string'&&d.name.trim()||'Friend').slice(0,14);
    onlineStatus(isHost?'Both drivers ready. Start when ready.':'Ready. Waiting for the host.','ok');
    updateLobby();
    return;
  }
  if(!remoteHello) return;
  if(d.t==='start'&&!isHost&&validOffer(d)){
    var receivedAt=performance.now();
    prepareOnlineRace(d);
    var slot=localGridSlot();
    sendNet({t:'ready',id:d.id,dist:slot.dist,x:slot.x,receivedAt:receivedAt,readyAt:performance.now()});
    return;
  }
  if(!onlineRace||d.id!==onlineRace.id) return;
  var active=onlineRace,now=performance.now();
  if(d.t==='ready'&&isHost&&active.goAt===null&&!active.samples&&matchesSlot(d,peerGridSlot())){
    sampleOnlineClock(active,active.offer.sentAt,d.receivedAt,d.readyAt,now);
  }else if(d.t==='clock'&&!isHost&&active.goAt===null&&Number.isInteger(d.probe)&&d.probe>=1&&d.probe<=3){
    sendNet({t:'clock-reply',id:active.id,probe:d.probe,receivedAt:now,readyAt:performance.now()});
  }else if(d.t==='clock-reply'&&isHost&&active.goAt===null&&active.samples&&d.probe===active.samples){
    sampleOnlineClock(active,active.probeAt,d.receivedAt,d.readyAt,now);
  }else if(d.t==='countdown-ack'&&isHost&&active.awaitingAck){
    active.awaitingAck=false;
    clearTimeout(active.timeout);
  }else if(d.t==='countdown'&&!isHost&&active.goAt===null&&Number.isFinite(d.goAt)
    &&d.goAt>now&&d.goAt-now<ONLINE_READY_TIMEOUT){
    armOnlineCountdown(d.goAt);
    sendNet({t:'countdown-ack',id:active.id});
  }else if(d.t==='pos'){
    receivePosition(d,now);
  }else if(d.t==='world'){
    receiveWorldSnapshot(d,now);
  }else if(d.t==='bot-hit'&&isHost){
    receiveBotHit(d);
  }else if(d.t==='pickup'&&isHost){
    receiveOnlinePickup(d);
  }else if(d.t==='cancel'&&state==='countdown'){
    returnToOnlineLobby('Race setup canceled. The host can start again.');
  }else if(d.t==='restart'&&isHost&&state!=='countdown'){
    toast(remote.name+' requested a restart. Use Restart or Race again.',3);
  }
}
function wireConn(c){
  if(conn){ c.on('open',function(){ c.close(); }); if(c.open) c.close(); return; }
  conn=c;
  var openTimer=setTimeout(function(){
    if(conn===c&&!remoteHello) lostConnection(c,'Connection timed out. Check the code and try again.');
  },ONLINE_READY_TIMEOUT);
  c.on('open',function(){
    if(conn!==c) return;
    remote.connected=true;
    onlineStatus('Connected. Waiting for driver details…');
    sendNet(myHello());
    blip(880,0.15,'triangle',0.12);
  });
  c.on('data',function(d){
    if(conn!==c) return;
    if(d&&d.t==='bye'){ lostConnection(c,'Your friend left the room.'); return; }
    handleOnlineData(d);
    if(remoteHello) clearTimeout(openTimer);
  });
  c.on('close',function(){ clearTimeout(openTimer); lostConnection(c,'Connection closed. Rejoin the room to start again.'); });
  c.on('error',function(){ clearTimeout(openTimer); lostConnection(c,'Connection problem. Check the code and try again.'); });
}
function destroyPeer(){
  sendNet({t:'bye'});
  var oldConn=conn,oldPeer=peer;
  peer=null; conn=null; remote.connected=false; remoteHello=null; round=0; sendTimer=0;
  if(onlineRace) clearTimeout(onlineRace.timeout);
  onlineRace=null;
  try{ if(oldConn) oldConn.close(); }catch(e){}
  try{ if(oldPeer) oldPeer.destroy(); }catch(e){}
}
function watchSignaling(p){
  p.on('disconnected',function(){
    if(peer!==p||p.destroyed) return;
    if(typeof isNetworkAvailable==='function'&&!isNetworkAvailable()) return;
    try{ p.reconnect(); }catch(e){}
  });
}
function hostRoom(retries){
  initAudio();
  if(typeof isNetworkAvailable==='function'&&!isNetworkAvailable()){ onlineStatus('You are offline. Connect to the internet to create a multiplayer room.','err'); return; }
  if(typeof Peer==='undefined'){ onlineStatus('Online play could not load. You can still race bots.','err'); return; }
  destroyPeer(); isHost=true; roomCodeStr=makeCode();
  onlineStatus('Creating room…');
  var p=peer=new Peer('nhrx-'+roomCodeStr.toLowerCase());
  watchSignaling(p);
  p.on('open',function(){
    if(peer!==p) return;
    if(typeof pwaState!=='undefined'){ pwaState.netFailed=false; if(typeof updateOnlineAvailabilityUI==='function') updateOnlineAvailabilityUI(); }
    showLobby(roomCodeStr);
    if(!conn) onlineStatus('Room ready. Share the code with your friend.','ok');
  });
  p.on('connection',function(c){ if(peer===p) wireConn(c); else c.close(); });
  p.on('error',function(err){
    if(peer!==p) return;
    if(err&&err.type==='unavailable-id'&&(retries||0)<3){ hostRoom((retries||0)+1); return; }
    if(err&&(err.type==='network'||err.type==='server-error'||err.type==='socket-error'||err.type==='socket-closed')&&typeof reportMultiplayerNetFailure==='function') reportMultiplayerNetFailure();
    onlineStatus('Could not create the room ('+(err&&err.type||'network')+'). Check your connection and retry.','err');
  });
}
function joinRoom(){
  initAudio();
  if(typeof isNetworkAvailable==='function'&&!isNetworkAvailable()){ onlineStatus('You are offline. Connect to the internet to join a multiplayer room.','err'); return; }
  var code=($('joinCode').value||'').trim().toUpperCase();
  if(!/^[A-Z2-9]{6}$/.test(code)){ onlineStatus('Enter the 6-character room code from your friend.','err'); return; }
  if(typeof Peer==='undefined'){ onlineStatus('Online play could not load. You can still race bots.','err'); return; }
  destroyPeer(); isHost=false; roomCodeStr=code;
  onlineStatus('Joining room '+code+'…');
  var p=peer=new Peer(), opened=false;
  watchSignaling(p);
  p.on('open',function(){
    if(peer!==p||opened) return;
    opened=true;
    if(typeof pwaState!=='undefined'){ pwaState.netFailed=false; if(typeof updateOnlineAvailabilityUI==='function') updateOnlineAvailabilityUI(); }
    showLobby(code);
    wireConn(p.connect('nhrx-'+code.toLowerCase(),{reliable:true}));
  });
  p.on('error',function(err){
    if(peer!==p) return;
    if(err&&(err.type==='network'||err.type==='server-error'||err.type==='socket-error'||err.type==='socket-closed')&&typeof reportMultiplayerNetFailure==='function') reportMultiplayerNetFailure();
    if(conn&&!remoteHello) lostConnection(conn,'Could not join. Check the code and retry.');
    onlineStatus('Could not join ('+(err&&err.type||'network')+'). Check the code and retry.','err');
  });
}
function sendOnlinePosition(now){
  if(!onlineRace||!remote.connected) return;
  var msg={t:'pos',id:onlineRace.id,seq:++onlineRace.seq};
  if(state==='countdown'){
    var slot=localGridSlot();
    Object.assign(msg,{phase:'grid',dist:slot.dist,x:slot.x});
  }else{
    Object.assign(msg,{phase:'race',elapsed:Math.max(0,now-onlineRace.goAt),
      dist:P.dist,x:P.x,y:P.y+(P.suspY||0),pitch:P.pitch,roll:P.roll,
      yaw:-(P.heading+P.slip),steer:P.steerAngle,vx:P.speed*Math.sin(P.heading+P.slip*0.45)+P.kbX,
      speed:P.speed,boosting:P.boosting,airborne:P.airborne,finished:P.finished,time:P.finishTime,
      dmg:P.dmg?[P.dmg.front,P.dmg.rear,P.dmg.left,P.dmg.right]:[0,0,0,0]});
  }
  sendNet(msg);
}
function remoteRaceLive(now){
  if(!remote.connected||!onlineRace||!onlineRace.lastPosition) return false;
  var sample=onlineRace.lastPosition;
  return onlineRace.tracking&&now-onlineRace.goAt-sample.elapsed<=ONLINE_POS_MAX_AGE;
}
function sendOnlinePickup(idx){
  if(onlineRace&&remote.connected&&Number.isInteger(idx)&&idx>=0&&idx<pickups.length){
    sendNet({t:'pickup',id:onlineRace.id,idx:idx});
  }
}
function receiveOnlinePickup(d){
  if(!onlineRace||!Number.isInteger(d.idx)||d.idx<0||d.idx>=pickups.length) return;
  var p=pickups[d.idx];
  if(!p.taken&&Math.abs(p.dist-remote.dist)<14&&Math.abs(p.x-remote.x)<5) p.taken=true;
}
function sendBotHit(botId,dvZ,dvX,angVel){
  if(!onlineRace||!remote.connected||!Number.isInteger(botId)) return;
  var now=performance.now();
  if(onlineRace.lastHitAt&&now-onlineRace.lastHitAt<80) return;
  onlineRace.lastHitAt=now;
  sendNet({t:'bot-hit',id:onlineRace.id,botId:botId,dvZ:+dvZ.toFixed(2),dvX:+dvX.toFixed(2),angVel:+angVel.toFixed(3)});
}
function receiveBotHit(d){
  if(!onlineRace||!Number.isInteger(d.botId)||d.botId<0||d.botId>=bots.length) return;
  if(!Number.isFinite(d.dvZ)||!Number.isFinite(d.dvX)||!Number.isFinite(d.angVel)) return;
  var b=bots[d.botId];
  if(Math.abs(b.dist-remote.dist)>18||Math.abs(b.x-remote.x)>5.5) return;
  b.speed=clamp(b.speed+clamp(d.dvZ,-45,45),0,(b.spec.top||70)*1.3);
  b.vx=clamp((b.vx||0)+clamp(d.dvX,-22,22),-25,25);
  b.angVel=clamp((b.angVel||0)+clamp(d.angVel,-4,4),-4.5,4.5);
  b.impactTimer=Math.max(b.impactTimer||0,0.65);
}
function sendWorldSnapshot(now){
  if(!onlineRace||!remote.connected||!isHost) return;
  var msg={
    t:'world',id:onlineRace.id,seq:++onlineRace.worldSeq,
    elapsed:Math.max(0,now-onlineRace.goAt),
    w:typeof weatherState!=='undefined'?[weatherState.current,weatherState.target,+weatherState.blend.toFixed(2),+weatherState.elapsed.toFixed(2)]:null,
    pickups:pickups.map(function(p){ return p.taken?1:0; }),
    bots:bots.map(function(b){
      return [+b.dist.toFixed(2),+b.x.toFixed(2),+(b.y||0).toFixed(2),
        +(b.vx||0).toFixed(2),+b.speed.toFixed(2),+(b.leanY||0).toFixed(3),
        +(b.pitch||0).toFixed(3),+(b.roll||0).toFixed(3),+(b.angYaw||0).toFixed(3),
        b.boosting?1:0,b.airborne?1:0,b.finished?1:0,+(b.finishTime||0).toFixed(3)];
    })
  };
  sendNet(msg);
}
function receiveWorldSnapshot(d,now){
  if(!onlineRace||isHost||d.id!==onlineRace.id||!Number.isSafeInteger(d.seq)||d.seq<=onlineRace.lastWorldSeq) return;
  if(onlineRace.goAt===null||!Number.isFinite(d.elapsed)||d.elapsed<0
    ||now-onlineRace.goAt-d.elapsed>ONLINE_POS_MAX_AGE||d.elapsed-(now-onlineRace.goAt)>ONLINE_POS_MAX_AGE) return;
  if(!Array.isArray(d.bots)||d.bots.length!==bots.length) return;
  for(var i=0;i<d.bots.length;i++){
    var row=d.bots[i];
    if(!Array.isArray(row)||row.length<13) return;
    for(var j=0;j<13;j++) if(!Number.isFinite(row[j])) return;
    if(row[4]<0||row[4]>200||Math.abs(row[1])>ROAD_HALF+3||Math.abs(row[2])>200
      ||row[0]<-30||row[0]>RACE_DIST+500||Math.abs(row[3])>250||row[12]<0) return;
  }
  onlineRace.lastWorldSeq=d.seq;
  onlineRace.lastWorld=d;
  onlineRace.worldReceivedAt=now;
  if(Array.isArray(d.pickups)&&d.pickups.length===pickups.length){
    for(var pi=0;pi<pickups.length;pi++) pickups[pi].taken=!!d.pickups[pi];
  }
  if(Array.isArray(d.w)&&d.w.length>=4&&typeof weatherState!=='undefined'){
    if(typeof WEATHER_MODES!=='undefined'&&WEATHER_MODES[d.w[0]]&&WEATHER_MODES[d.w[1]]&&Number.isFinite(d.w[2])&&Number.isFinite(d.w[3])){
      weatherState.current=d.w[0];
      weatherState.target=d.w[1];
      weatherState.blend=clamp(d.w[2],0,1);
      weatherState.elapsed=Math.max(0,d.w[3]);
    }
  }
}
function applyRemoteWorld(dt,now){
  if(isHost||!onlineRace||!onlineRace.lastWorld) return;
  var w=onlineRace.lastWorld;
  var age=Math.min(0.25,Math.max(0,(now-onlineRace.worldReceivedAt)/1000));
  var snapAll=!onlineRace.worldTracking||(w.elapsed-(onlineRace.worldAppliedElapsed||0)>ONLINE_POS_MAX_AGE);
  var t=snapAll?1:1-Math.pow(0.001,dt);
  for(var i=0;i<bots.length;i++){
    var b=bots[i], row=w.bots[i];
    var txDist=row[0]+row[4]*age;
    if(Math.abs(b.dist-txDist)>22) b.dist=txDist;
    else b.dist=lerp(b.dist,txDist,t);
    b.x=lerp(b.x,row[1],t); b.y=lerp(b.y||0,row[2],t);
    b.vx=row[3]; b.speed=row[4];
    b.leanY=lerp(b.leanY||0,row[5],t); b.pitch=lerp(b.pitch||0,row[6],t);
    b.roll=lerp(b.roll||0,row[7],t); b.angYaw=lerp(b.angYaw||0,row[8],t);
    b.boosting=!!row[9]; b.airborne=!!row[10];
    if(row[11]){ b.finished=true; b.finishTime=row[12]; }
    placeActor(b);
  }
  onlineRace.worldAppliedElapsed=w.elapsed;
  onlineRace.worldTracking=true;
}
function updateRemote(dt,now){
  if(mode!=='online'||!remote.connected||!onlineRace) return;
  if(state==='racing'||state==='finished'){
    applyRemoteWorld(dt,now);
    var sample=onlineRace.lastPosition;
    if(sample&&now-onlineRace.goAt-sample.elapsed<=ONLINE_POS_MAX_AGE){
      var d=sample;
      /* Snap the first fresh sample (also after a gap) to avoid sweeping
         a collider across the track from an abandoned render position. */
      var t=onlineRace.tracking&&d.elapsed-onlineRace.appliedElapsed<=ONLINE_POS_MAX_AGE?1-Math.pow(0.001,dt):1;
      remote.txDist=d.dist; remote.tx=d.x; remote.ty=d.y;
      remote.tPitch=d.pitch; remote.tRoll=d.roll; remote.tYaw=d.yaw; remote.tSteer=d.steer;
      remote.dist=lerp(remote.dist,remote.txDist,t); remote.x=lerp(remote.x,remote.tx,t);
      remote.y=lerp(remote.y,remote.ty,t); remote.pitch=lerp(remote.pitch,remote.tPitch,t);
      remote.roll=lerp(remote.roll,remote.tRoll,t); remote.leanY=lerp(remote.leanY,remote.tYaw,t);
      remote.steerAngle=lerp(remote.steerAngle,remote.tSteer,t);
      remote.speed=d.speed; remote.vx=d.vx;
      remote.boosting=d.boosting===true; remote.airborne=d.airborne===true;
      if(Array.isArray(d.dmg)&&d.dmg.length===4&&d.dmg.every(function(v){return Number.isFinite(v)&&v>=0&&v<=100;})){
        if(!remote.dmg) remote.dmg=makeDamageState();
        remote.dmg.front=d.dmg[0]; remote.dmg.rear=d.dmg[1]; remote.dmg.left=d.dmg[2]; remote.dmg.right=d.dmg[3];
        remote.dmg.total=Math.min(100,Math.round((d.dmg[0]+d.dmg[1]+d.dmg[2]+d.dmg[3])*0.45));
        if(remote.mesh&&typeof updateCarDamageVisuals==='function') updateCarDamageVisuals(remote.mesh,remote.dmg);
      }
      if(d.finished===true){ remote.finished=true; remote.finishTime=d.time; }
      onlineRace.appliedElapsed=d.elapsed;
      onlineRace.tracking=true;
    }else onlineRace.tracking=false;
  }
  if(remote.mesh) placeActor(remote);
  sendTimer-=dt;
  if(sendTimer<=0&&(state==='countdown'||state==='racing'||(state==='finished'&&P.finished))){
    sendTimer=0.08;
    sendOnlinePosition(now);
  }
  if(isHost){
    worldTimer-=dt;
    if(worldTimer<=0&&(state==='racing'||state==='finished')){
      worldTimer=ONLINE_WORLD_INTERVAL;
      sendWorldSnapshot(now);
    }
  }
}
