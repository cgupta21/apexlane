/* ---------------- Player & actors ---------------- */
var selCar=0, selColor=0;
var playerCar=null;
var headLight=new THREE.SpotLight(0xffe9b0,0,90,0.46,0.5,1.2);
scene.add(headLight); scene.add(headLight.target);
var headLightPool=[]; var POOL_SIZE=5; var _v3=new THREE.Vector3(); var _cands=[];
function initHeadLightPool(){
  for(var k=0;k<POOL_SIZE;k++){
    var lt=new THREE.SpotLight(0xffe9b0,0,90,0.46,0.5,1.2);
    lt.castShadow=false;
    var tg=new THREE.Object3D(); lt.target=tg; scene.add(tg);
    scene.add(lt); headLightPool.push({light:lt,target:tg});
  }
}
function updateVehicleHeadlights(){
  var base=envName==='night'?260:0;
  _cands.length=0;
  bots.forEach(function(b){ if(b.mesh&&b.mesh.visible) _cands.push(b); });
  traffic.forEach(function(t){ if(t.mesh&&t.mesh.visible) _cands.push(t); });
  if(mode==='online'&&remote.connected&&remote.mesh&&remote.mesh.visible){
    _cands.push({mesh:remote.mesh,dist:remote.dist});
  }
  _cands.sort(function(a,b){ return a.dist-b.dist; });
  var poolMax=typeof gfxRuntime!=='undefined'?gfxRuntime.headlightPool:POOL_SIZE;
  for(var k=0;k<POOL_SIZE;k++){
    var vh=headLightPool[k]; var c=k<poolMax?_cands[k]:null;
    if(c){
      var m=c.mesh; var yaw=m.rotation.y||0;
      _v3.set(-Math.sin(yaw),0,-Math.cos(yaw));
      var h=m.position.y+(m.userData.spec&&m.userData.spec.body==='truck'?0.85:0.66);
      vh.light.position.set(m.position.x,h,m.position.z);
      vh.light.position.addScaledVector(_v3,1.2);
      vh.target.position.copy(vh.light.position).addScaledVector(_v3,40);
      vh.light.intensity=base;
    }else{
      vh.light.intensity=0;
    }
  }
}

function disposeObject(obj){
  if(!obj||typeof obj.traverse!=='function') return;
  var sharedMats=typeof glassMat!=='undefined'?[glassMat,tyreMat,rimMat,darkMat,headMat,tailMat]:[];
  obj.traverse(function(n){
    if(n.geometry) n.geometry.dispose();
    if(n.material){
      var mats=Array.isArray(n.material)?n.material:[n.material];
      mats.forEach(function(mt){
        if(mt&&!sharedMats.includes(mt)){
          if(mt.map) mt.map.dispose();
          mt.dispose();
        }
      });
    }
  });
}
function setPlayerCar(){
  if(playerCar){ scene.remove(playerCar); disposeObject(playerCar); }
  var spec=CARS[selCar];
  var custom=typeof getCarCustom==='function'?getCarCustom(spec):null;
  var col=custom?custom.paintHex:spec.colors[selColor];
  playerCar=buildCar(spec,col,custom);
  scene.add(playerCar);
  updateGarageUI();
  if(typeof refreshCustomUI==='function') refreshCustomUI();
}
function updateGarageUI(){
  var c=CARS[selCar];
  $('carName').textContent=c.name;
  $('carKind').textContent=c.kind+' · Top speed '+Math.round(c.top*3.6)+' km/h';
  function stat(label,v,max){
    return '<span class="stat">'+label+'<span class="bar"><i style="width:'+Math.round(clamp(v/max,0,1)*100)+'%"></i></span></span>';
  }
  $('carStats').innerHTML=stat('Speed',c.top,95)+stat('Accel',c.accel,36)+stat('Grip',c.grip,1.25);
  var sw=$('swatches'); sw.innerHTML='';
  c.colors.forEach(function(hex,idx){
    var b=document.createElement('button');
    b.className='swatch'+(idx===selColor?' on':'');
    b.style.background='#'+hex.toString(16).padStart(6,'0');
    b.setAttribute('aria-label','Paint colour '+(idx+1));
    b.addEventListener('click',function(){
      selColor=idx;
      if(typeof getCarCustom==='function'&&typeof saveCarCustom==='function'){
        var cust=getCarCustom(CARS[selCar]);
        cust.paintHex=CARS[selCar].colors[selColor];
        saveCarCustom(CARS[selCar],cust);
      }
      setPlayerCar(); blip(660,0.05);
    });
    sw.appendChild(b);
  });
  var roster=$('carRoster');
  if(roster){
    roster.innerHTML='';
    CARS.forEach(function(car,idx){
      var rb=document.createElement('button');
      rb.type='button';
      rb.className=idx===selCar?'on':'';
      rb.textContent=car.name;
      rb.addEventListener('click',function(){ selCar=idx; selColor=0; setPlayerCar(); blip(620,0.06); });
      roster.appendChild(rb);
    });
  }
}

/* bots + traffic pools */
var bots=[]; /* trained rivals: personality, nitro, drafting, defence */
var traffic=[]; /* NPC traffic with lane changes and awareness */
var pickups=[]; /* nitro canisters */
var ramps=[]; /* jump tracks: chevron ramps you launch off */
var RAMP_CYCLE=2760;
var RAMP_KINDS={narrow:{w:3.7,len:12,h:1.8},standard:{w:7.4,len:16,h:2.0},wide:{w:15.2,len:18,h:2.3}};
var RAMP_PATTERN=[
 {entry:380,x:-3.6,kind:'standard'},
 {entry:840,x:1.8,kind:'narrow'},
 {entry:1300,x:0,kind:'wide'},
 {entry:1760,x:3.6,kind:'standard'},
 {entry:2220,x:-1.8,kind:'narrow'},
 {entry:2680,x:0,kind:'wide'}
];
function clearActors(){
  bots.forEach(function(b){ scene.remove(b.mesh); disposeObject(b.mesh); }); bots=[];
  traffic.forEach(function(t){ scene.remove(t.mesh); disposeObject(t.mesh); }); traffic=[];
  pickups.forEach(function(p){ scene.remove(p.mesh); disposeObject(p.mesh); }); pickups=[];
  ramps.forEach(function(r){ scene.remove(r.mesh); disposeObject(r.mesh); }); ramps=[];
  if(remote.mesh){ scene.remove(remote.mesh); disposeObject(remote.mesh); remote.mesh=null; }
}
/* Only spawn-time randomness is shared online. The AI still reacts
   to each client's live physics after GO. */
function spawnRange(random,a,b){ return a+random()*(b-a); }
function spawnPick(random,list){ return list[Math.floor(random()*list.length)]; }
function spawnBots(count,slots,random){
  random=random||Math.random;
  var diff=DIFFS[difficulty];
  /* Legend grid is stacked with fast machinery; Rookie grid is gentler. */
  var specPool=difficulty==='legend'?[6,1,8,0,3,9,7]:difficulty==='pro'?[8,0,7,3,6,9,2]:[7,4,2,0,3,5,9];
  /* Shuffle pool deterministically so bots showcase distinct models without duplicates */
  for(var s=specPool.length-1;s>0;s--){
    var j=Math.floor(random()*(s+1));
    var tmp=specPool[s]; specPool[s]=specPool[j]; specPool[j]=tmp;
  }
  var grid=[13,13,5,5,-5,-5,-13]; /* player starts mid-grid, rivals all around */
  for(var k=0;k<count;k++){
    var spec=CARS[specPool[k%specPool.length]];
    var botColor=spec.colors[(k+Math.floor(random()*spec.colors.length))%spec.colors.length];
    var mesh=buildCar(spec,botColor);
    var pers=PERSONALITIES[k%PERSONALITIES.length];
    mesh.add(makeNameplate(BOT_NAMES[k%BOT_NAMES.length],pers.trait,BOT_COLORS[k%BOT_COLORS.length]));
    scene.add(mesh);
    var slot=slots?slots[k]:{dist:grid[k%grid.length],x:k%2?3.6:-3.6};
    bots.push({
      id:k,
      mesh:mesh,name:BOT_NAMES[k%BOT_NAMES.length],trait:pers.trait,pers:pers,
      dist:slot.dist, x:slot.x, vx:0, y:0, vy:0, airborne:false, airTime:0, airStart:0, pitch:0, onRamp:null,
      speed:0, skill:spawnRange(random,0.97,1.03), targetX:slot.x,
      nitro:spawnRange(random,0.45,0.85), boosting:false, boostCd:spawnRange(random,1,4),
      react:spawnRange(random,diff.react[0],diff.react[1]), think:spawnRange(random,0,diff.think),
      mistakeT:0, draft:false, finished:false, finishTime:0, spec:spec
    });
  }
}
function spawnTraffic(random){
  random=random||Math.random;
  var count=14;
  for(var k=0;k<count;k++){
    var spec=spawnPick(random,[CARS[2],CARS[3],CARS[4],CARS[5],CARS[0]]);
    var mesh=buildCar(spec,spawnPick(random,TRAFFIC_COLORS));
    scene.add(mesh);
    var lane=spawnPick(random,LANES);
    var t={mesh:mesh,dist:120+k*85+spawnRange(random,0,40),x:lane,targetX:lane,y:0,vy:0,airborne:false,airTime:0,airStart:0,pitch:0,onRamp:null,
      speed:spawnRange(random,16,25),cruise:spawnRange(random,17,26),passed:false,spec:spec,
      changeT:spawnRange(random,3,11),aware:random()<0.55};
    traffic.push(t);
  }
}
function spawnPickups(random){
  random=random||Math.random;
  for(var k=0;k<8;k++){
    var mesh=makePickup(); scene.add(mesh);
    pickups.push({id:k,mesh:mesh,dist:170+k*230+spawnRange(random,0,70),x:spawnPick(random,LANES),
      taken:false,owner:0,pending:0,spin:spawnRange(random,0,6)});
  }
}
initHeadLightPool();

