import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/game/controls/tilt-steering.js',import.meta.url),'utf8');
const context=vm.createContext({isTouch:false,clamp:(x,a,b)=>Math.max(a,Math.min(x,b))});
vm.runInContext(source,context);
const {screenTilt,landscapeSensorAngle,tiltPreferences,createTiltModel}=context;
const defaults=tiltPreferences();
const near=(x,y,margin=1e-7)=>assert.ok(Math.abs(x-y)<margin,x+' was not near '+y);
function modelAtNeutral(angle=7){
  const model=createTiltModel();
  model.sample(angle,0);
  assert.equal(model.ready(139,defaults),false);
  assert.equal(model.ready(140,defaults),true);
  return model;
}
function settle(model,prefs=defaults){
  let normal;
  for(let i=0;i<120;i++) normal=model.step(1/120,prefs);
  return normal;
}

test('projects downward right-edge tilt consistently in both landscape orientations',()=>{
  // With the top of the physical phone pointing left, beta>0 lowers
  // the right edge of the landscape screen. Opposite landscape mirrors beta.
  near(screenTilt(18,-66,90),18);
  near(screenTilt(-18,66,270),18);
  near(screenTilt(-18,-66,90),-18);
  near(screenTilt(18,66,270),-18);
  near(screenTilt(-18,66,-90),18);
  near(screenTilt(0,32,0),32);
  near(screenTilt(0,-32,180),32);
  near(screenTilt(0,-75,90),0);
  assert.equal(screenTilt(null,22,90),null);
  assert.equal(screenTilt(20,91,90),null);
  assert.equal(screenTilt(Infinity,0,90),null);
  assert.equal(screenTilt(15,0,45),null);
});

test('uses standard landscape angles and the legacy iOS angle without guessing portrait',()=>{
  assert.equal(landscapeSensorAngle({type:'landscape-primary',angle:90}),90);
  assert.equal(landscapeSensorAngle({type:'landscape-secondary',angle:270}),270);
  assert.equal(landscapeSensorAngle({type:'landscape-primary',angle:0}),0);
  assert.equal(landscapeSensorAngle({type:'portrait-primary',angle:0},-90),270);
  assert.equal(landscapeSensorAngle(undefined,-90),270);
  assert.equal(landscapeSensorAngle({type:'portrait-primary',angle:0},0),null);
  assert.equal(landscapeSensorAngle(undefined,undefined),null);
});

test('calibrates an offset, ignores movement during settle, and recalibrates',()=>{
  const model=createTiltModel();
  model.sample(6,0);
  model.sample(28,100);
  model.sample(29,140);
  assert.equal(model.ready(200,defaults),false);
  assert.equal(model.ready(240,defaults),true);
  assert.equal(model.step(1/120,defaults),0);
  model.sample(41,250);
  assert.ok(settle(model)>0.3);
  model.clear(true); model.sample(41,350);
  assert.equal(model.ready(490,defaults),true);
  assert.equal(model.step(1/120,defaults),0);
});

test('shapes analog input with sensitivity, dead zone and configurable maximum',()=>{
  const model=modelAtNeutral();
  model.sample(9.9,200);
  assert.equal(settle(model),0);
  model.sample(18,220);
  const normal=settle(model);
  near(normal,8/28);
  near(settle(model,{...defaults,sensitivity:2}),normal*2);
  near(settle(model,{...defaults,deadZone:9}),2/28);
  model.sample(-45,240);
  near(settle(model,{...defaults,limit:0.55}),-0.55);
});

test('smooths a sudden sample in bounded steps and recenters after an override',()=>{
  const model=modelAtNeutral();
  model.sample(80,160);
  const first=model.step(1/120,defaults);
  assert.ok(first>0&&first<=8/120);
  assert.ok(model.step(1/120,defaults)>first);
  const quicker=settle(model,{...defaults,smoothing:20});
  near(quicker,1);
  model.centerOutput();
  assert.ok(model.step(1/120,{...defaults,smoothing:140})<first);
  model.sample(7,260);
  assert.equal(settle(model),0);
});

test('releases invalid or deflected stale samples and requires fresh readings after clearing',()=>{
  const model=modelAtNeutral();
  assert.equal(model.ready(1800,defaults),true);
  model.sample(30,1900);
  assert.equal(model.ready(2549,defaults),true);
  assert.ok(model.step(1/120,defaults)>0);
  assert.equal(model.ready(2551,defaults),false);
  assert.equal(model.step(1/120,defaults),0);
  model.sample(8,2600);
  assert.equal(model.ready(2601,defaults),true);
  assert.equal(model.step(1/120,defaults),0);
  model.sample(28,2700);
  model.sample(null,2710);
  assert.equal(model.ready(2800,defaults),false);
  model.clear(false);
  assert.equal(model.ready(2900,defaults),false);
});

test('validates saved values and keeps Touch as the upgrade and corruption default',()=>{
  assert.equal(tiltPreferences().mode,'touch');
  assert.equal(tiltPreferences({mode:'other',sensitivity:'1.5'}).mode,'touch');
  const saved=tiltPreferences({mode:'hybrid',sensitivity:10,deadZone:-2,smoothing:60,limit:.74});
  assert.equal(saved.mode,'hybrid'); assert.equal(saved.sensitivity,2);
  assert.equal(saved.deadZone,0); assert.equal(saved.smoothing,60); assert.equal(saved.limit,.74);
});

test('gravity fallback agrees with orientation for both landscapes and both accelerometer sign conventions',()=>{
  const {gravityVector,gravityScreenTilt,motionPolarity}=context;
  const b=20*Math.PI/180,g=-60*Math.PI/180;
  const up={x:-Math.cos(b)*Math.sin(g)*9.80665,y:Math.sin(b)*9.80665,z:Math.cos(b)*Math.cos(g)*9.80665};
  const ios={x:-up.x,y:-up.y,z:-up.z};
  const linear={x:3,y:1,z:-2};
  const android=gravityVector({x:up.x+linear.x,y:up.y+linear.y,z:up.z+linear.z},linear);
  near(gravityScreenTilt(android,90,1),screenTilt(20,-60,90));
  near(gravityScreenTilt(android,270,1),screenTilt(20,-60,270));
  near(gravityScreenTilt(gravityVector(ios),90,-1),20);
  near(gravityScreenTilt(gravityVector(ios),270,-1),-20);
  assert.equal(motionPolarity(gravityVector(ios),{beta:20,gamma:-60},1),-1);
  assert.equal(motionPolarity(android,{beta:20,gamma:-60},-1),1);
  assert.equal(gravityVector({x:0,y:0,z:0}),null);
  assert.equal(gravityVector({x:null,y:0,z:9.8}),null);
  assert.equal(gravityVector({x:25,y:0,z:0}),null);
});

test('rejects delayed sensor timestamps while accepting fresh monotonic and legacy epoch readings',()=>{
  const {tiltEventTime}=context;
  const origin=1_760_000_000_000;
  assert.equal(tiltEventTime(2200,2400,origin),2200);
  assert.equal(tiltEventTime(origin+2300,2400,origin),2300);
  assert.equal(tiltEventTime(1600,2400,origin),null);
  assert.equal(tiltEventTime(origin+1600,2400,origin),null);
  assert.equal(tiltEventTime(2500,2400,origin),null);
  assert.equal(tiltEventTime(0,2400,origin),2400);
});
