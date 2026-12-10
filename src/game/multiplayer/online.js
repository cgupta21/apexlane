/* ---------------- Online (PeerJS WebRTC) ---------------- */
var remote={connected:false,mesh:null,name:'Friend',dist:6,x:3.6,y:0,ty:0,pitch:0,speed:0,carIdx:0,color:0x1450c8,finished:false,finishTime:0,dot:null,tx:6,txDist:6};
var peer=null,conn=null,isHost=false,roomCodeStr='',sendTimer=0;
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
  if(remote.connected) rows+='<li>'+escapeHtml(remote.name)+' <span>Connected</span></li>';
  else rows+='<li style="color:var(--muted)">Waiting for friend… <span>Bots fill the grid</span></li>';
  $('lobbyList').innerHTML=rows;
  $('btnStartOnline').disabled=!isHost;
  $('btnStartOnline').textContent=isHost?'Start race':'Waiting for host…';
}
function showLobby(code){
  $('onlineHome').style.display='none';
  $('onlineLobby').style.display='';
  $('roomCode').textContent=code;
  updateLobby();
}
function sendNet(obj){
  if(conn&&conn.open){ try{ conn.send(obj); }catch(e){} }
}
function myHello(){
  return {t:'hello',name:playerName(),carIdx:selCar,color:CARS[selCar].colors[selColor],road:roadType};
}
function wireConn(c){
  conn=c;
  c.on('open',function(){
    remote.connected=true;
    onlineStatus('Connected. '+(isHost?'Press Start race when ready.':'Waiting for the host to start.'),'ok');
    sendNet(myHello());
    updateLobby(); blip(880,0.15,'triangle',0.12);
  });
  c.on('data',function(d){
    if(!d||typeof d!=='object') return;
    if(d.t==='hello'){
      remote.name=String(d.name||'Friend').slice(0,14);
      remote.carIdx=clamp(d.carIdx|0,0,CARS.length-1);
      remote.color=d.color|0;
      if(!isHost&&d.road) setRoadType(d.road); /* guest races the host's road */
      updateLobby();
    }else if(d.t==='start'){
      if(d.road) setRoadType(d.road);
      $('onlineSheet').classList.remove('open');
      resetRace('online');
      toast('Race vs '+remote.name,2);
    }else if(d.t==='pos'){
      remote.txDist=+d.dist||0; remote.tx=+d.x||0; remote.ty=+d.y||0; remote.pitch=+d.pitch||0; remote.speed=+d.speed||0;
      if(d.finished&&!remote.finished){ remote.finished=true; remote.finishTime=+d.time||raceTime; }
    }else if(d.t==='bye'){
      remote.connected=false; onlineStatus('Your friend left the room.','err'); updateLobby();
    }
  });
  c.on('close',function(){
    if(remote.connected){ remote.connected=false; onlineStatus('Connection closed. Bots will fill the grid.','err'); updateLobby(); }
  });
  c.on('error',function(){ onlineStatus('Connection problem. Check the code and try again.','err'); });
}
function destroyPeer(){
  sendNet({t:'bye'});
  try{ if(conn) conn.close(); }catch(e){}
  try{ if(peer) peer.destroy(); }catch(e){}
  peer=null; conn=null; remote.connected=false;
}
function hostRoom(){
  initAudio();
  if(typeof Peer==='undefined'){ onlineStatus('Online play could not load. You can still race bots.','err'); return; }
  destroyPeer(); isHost=true; roomCodeStr=makeCode();
  onlineStatus('Creating room…');
  peer=new Peer('nhrx-'+roomCodeStr.toLowerCase());
  peer.on('open',function(){ showLobby(roomCodeStr); onlineStatus('Room ready. Share the code with your friend.','ok'); });
  peer.on('connection',function(c){ wireConn(c); });
  peer.on('error',function(err){
    if(err&&err.type==='unavailable-id'){ hostRoom(); return; }
    onlineStatus('Could not create the room ('+(err&&err.type||'network')+'). Check your connection and retry.','err');
  });
}
function joinRoom(){
  initAudio();
  var code=($('joinCode').value||'').trim().toUpperCase();
  if(code.length!==6){ onlineStatus('Enter the 6-letter room code from your friend.','err'); return; }
  if(typeof Peer==='undefined'){ onlineStatus('Online play could not load. You can still race bots.','err'); return; }
  destroyPeer(); isHost=false; roomCodeStr=code;
  onlineStatus('Joining room '+code+'…');
  peer=new Peer();
  peer.on('open',function(){
    showLobby(code);
    wireConn(peer.connect('nhrx-'+code.toLowerCase(),{reliable:true}));
    setTimeout(function(){
      if(!remote.connected) onlineStatus('Still connecting… make sure your friend created the room and both of you are online.','err');
    },9000);
  });
  peer.on('error',function(err){
    onlineStatus('Could not join ('+(err&&err.type||'network')+'). Check the code and retry.','err');
  });
}
function updateRemote(dt){
  if(!remote.connected) return;
  /* smooth interpolation toward last received position */
  remote.dist=lerp(remote.dist,remote.txDist,1-Math.pow(0.001,dt));
  remote.x=lerp(remote.x,remote.tx,1-Math.pow(0.001,dt));
  remote.y=lerp(remote.y||0,remote.ty||0,1-Math.pow(0.0001,dt));
  if(remote.mesh) placeActor(remote);
  sendTimer-=dt;
  if(sendTimer<=0&&(state==='racing'||state==='countdown')){
    sendTimer=0.08;
    sendNet({t:'pos',dist:P.dist,x:P.x,y:P.y,pitch:P.pitch,speed:P.speed,finished:P.finished,time:P.finishTime});
  }
}

