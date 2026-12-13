/* ---------------- Cars catalogue ---------------- */
var CARS=[
 {id:'apex', name:'Apex GT', kind:'Supercar · V8', top:82, accel:26, grip:1.0, mass:1380, body:'sport', w:1.92,h:1.18,l:4.55, wing:0.55, colors:[0xff6a00,0xd92323,0xf2f2f2,0x16181c,0xffc400]},
 {id:'vortex', name:'Vortex S', kind:'Hypercar · V12', top:92, accel:30, grip:0.92, mass:1320, body:'hyper', w:2.02,h:1.08,l:4.7, wing:0.85, colors:[0x1450c8,0x101216,0xc0c6ce,0x7a1fa2,0x00a3a3]},
 {id:'muscle', name:'Chevelle 454', kind:'Muscle · Big block V8', top:74, accel:28, grip:0.82, mass:1720, body:'muscle', w:1.95,h:1.32,l:5.0, wing:0, colors:[0xb01e24,0x1c3f7c,0x111111,0xe8e2d4,0x2e6b34]},
 {id:'phantom', name:'Phantom EV', kind:'Electric GT · Dual motor', top:80, accel:34, grip:1.02, mass:1850, body:'ev', w:1.96,h:1.34,l:4.85, wing:0.18, colors:[0xe9ebee,0x2b2f36,0x5b7a99,0x8c2f39,0x3f5a4c]},
 {id:'rally', name:'Rally Hatch R', kind:'Rally hatch · AWD turbo', top:70, accel:27, grip:1.18, mass:1240, body:'hatch', w:1.86,h:1.45,l:4.3, wing:0.7, colors:[0x2e9e4f,0xffd400,0x1450c8,0xf2f2f2,0xd92323]},
 {id:'titan', name:'Titan Pickup', kind:'Pickup · V8 truck', top:66, accel:22, grip:0.86, mass:2450, body:'truck', w:2.05,h:1.78,l:5.3, wing:0, colors:[0x3a4a3a,0x8a8f96,0x1c3f7c,0x111111,0x9c4a1a]},
 {id:'valkyrie', name:'Valkyrie ZR', kind:'Hypercar · Twin-turbo V10', top:94, accel:31, grip:0.98, mass:1290, body:'valkyrie', w:2.04,h:1.06,l:4.78, wing:0.95, colors:[0x00e5ff,0x14161c,0xa855f7,0xf4f4f5,0xd92323]},
 {id:'kuro', name:'Kuro RS', kind:'Sports Coupe · Flat-6', top:77, accel:29, grip:1.15, mass:1190, body:'coupe', w:1.84,h:1.22,l:4.36, wing:0.35, colors:[0xf4f4f5,0x00e5ff,0xd92323,0x16181c,0xffc400]},
 {id:'stratos', name:'Stratos GT3', kind:'Track GT · Aero V8', top:85, accel:28, grip:1.22, mass:1310, body:'gt', w:2.00,h:1.14,l:4.68, wing:1.05, colors:[0xa855f7,0x111218,0x00e5ff,0xf4f4f5,0xff6a00]},
 {id:'hellhound', name:'Hellhound V8', kind:'Super Muscle · Supercharged V8', top:83, accel:32, grip:0.86, mass:1790, body:'hellhound', w:1.98,h:1.30,l:4.96, wing:0.22, colors:[0xd92323,0x101018,0xff6a00,0x00e5ff,0xe8e2d4]}
];
var BOT_NAMES=['Viper','Nova','Kaze','Rogue','Blitz','Echo','Onyx'];
var BOT_COLORS=[0x1450c8,0xd92323,0xffc400,0x2e9e4f,0xe9ebee,0x7a1fa2,0x00a3a3];
var TRAFFIC_COLORS=[0xb8bcc2,0x4a5568,0x7a2e2e,0x2e4a6b,0xd8d3c8,0x33383f,0x6b7a5a,0x9c7a4a];
var LANES=[-5.4,-1.8,1.8,5.4];
var ROAD_HALF=7.6;
/* Bot skill: Legend rivals are genuinely quick, not rubber-banded props. */
var DIFFS={
 rookie:{label:'Rookie',top:0.88,accel:0.85,react:[0.45,0.9],think:0.3,aggr:0.35,nitroUse:0.25,mistake:0.5,lat:7},
 pro:{label:'Pro',top:0.97,accel:1.0,react:[0.18,0.45],think:0.16,aggr:0.7,nitroUse:0.65,mistake:0.14,lat:10.5},
 legend:{label:'Legend',top:1.045,accel:1.14,react:[0.04,0.2],think:0.08,aggr:1.0,nitroUse:1.0,mistake:0.03,lat:13.5}
};
var difficulty='legend';
/* Nitro option: Street is safe, Pro balanced, Overdrive huge but overheats. */
var NITRO_MODES={
 street:{label:'Street',power:1.17,accel:1.45,drain:0.26,start:0.55,heatRate:0},
 pro:{label:'Pro',power:1.29,accel:1.75,drain:0.3,start:0.7,heatRate:0.16},
 overdrive:{label:'Overdrive',power:1.42,accel:2.15,drain:0.36,start:0.9,heatRate:0.34}
};
var nitroMode='pro';
/* Road type: straight expressway, or a snake road that winds left and
   right. All gameplay stays in logical coordinates (dist along the road,
   x = lateral offset from the centreline); the snake centreline is a sine
   wave, and trackPoint() maps logical positions into the player's frame
   so the road, rails, scenery and every car bend together. */
var TRACKS={
  horizon:{id:'horizon',name:'Horizon Highway',desc:'Coastal expressway & pine hills',defaultRoad:'straight',ground:null,mount:0x5a5468,roadTint:0xffffff,snakeAmp:55,snakeWave:650,rampBoost:1.0},
  metro:{id:'metro',name:'Metro Rush',desc:'Urban expressway · skyscrapers & overpasses',defaultRoad:'straight',ground:0x272b34,mount:0x1b2030,roadTint:0xd8dde8,snakeAmp:48,snakeWave:680,rampBoost:1.0},
  canyon:{id:'canyon',name:'Crimson Canyon',desc:'Desert highway · red rock mesas & jumps',defaultRoad:'straight',ground:0x9c5534,mount:0x7c3420,roadTint:0xf2dfd2,snakeAmp:52,snakeWave:660,rampBoost:1.15},
  alpine:{id:'alpine',name:'Alpine Edge',desc:'Snowy mountain pass · tight hairpins',defaultRoad:'snake',ground:0xcbd6e2,mount:0x8fa2b8,roadTint:0xd6e0ea,snakeAmp:68,snakeWave:560,rampBoost:1.0}
};
var GAME_MODES={
  single:{id:'single',label:'Free Run',bots:0,traffic:true,endless:true,dist:0},
  bots:{id:'bots',label:'Classic Race',bots:7,traffic:false,endless:false,dist:3000},
  timetrial:{id:'timetrial',label:'Time Trial',bots:0,traffic:false,endless:false,distSelectable:true},
  elimination:{id:'elimination',label:'Elimination',bots:7,traffic:false,endless:true,elimInterval:30},
  drift:{id:'drift',label:'Drift Challenge',bots:0,traffic:false,endless:false,distSelectable:true,requireSnake:true},
  online:{id:'online',label:'Play with Friends',bots:6,traffic:false,endless:false,dist:3000}
};
var trialDist=3000;
var trackId='horizon';
var roadType='straight';
var SNAKE_AMP=55,SNAKE_WAVE=650;
function currentTrack(){ return TRACKS[trackId]||TRACKS.horizon; }
function trackPhi(s){ /* heading of the centreline, + = turning right */
  if(roadType!=='snake') return 0;
  var tr=currentTrack(), w=2*Math.PI/tr.snakeWave;
  return Math.atan(tr.snakeAmp*w*Math.cos(w*s));
}
function trackCurv(s){ /* d(heading)/ds, + = right turn, - = left turn */
  if(roadType!=='snake') return 0;
  var tr=currentTrack(), w=2*Math.PI/tr.snakeWave;
  var slope=tr.snakeAmp*w*Math.cos(w*s);
  return -tr.snakeAmp*w*w*Math.sin(w*s)/(1+slope*slope);
}
function trackCenterX(s){
  var tr=currentTrack();
  return roadType==='snake'?tr.snakeAmp*Math.sin(2*Math.PI*s/tr.snakeWave):0;
}
/* Logical (dist, lateral) -> local scene coords relative to the player.
   Origin is the centreline at the player's distance, facing along the
   road, so in straight mode this is exactly (x, -(dist-P.dist)). */
function trackPoint(dist,lat){
  var phi=trackPhi(dist),phip=trackPhi(P.dist);
  var px=trackCenterX(dist)+lat*Math.cos(phi);
  var pz=-dist+lat*Math.sin(phi);
  var dx=px-trackCenterX(P.dist),dz=pz+P.dist;
  var cosP=Math.cos(phip),sinP=Math.sin(phip);
  return {
    x:dx*cosP+dz*sinP,
    z:-(dx*sinP-dz*cosP),
    phi:phi-phip
  };
}
var PERSONALITIES=[
 {trait:'Aggressor',aggr:1.35,nitro:1.10,defend:0.90,brake:0.85,risk:1.25,apex:0.40},
 {trait:'Defender',aggr:0.75,nitro:0.85,defend:1.45,brake:1.00,risk:0.75,apex:0.60},
 {trait:'Strategist',aggr:0.95,nitro:1.15,defend:0.95,brake:1.05,risk:0.85,apex:0.95},
 {trait:'Technician',aggr:0.90,nitro:0.95,defend:0.85,brake:1.15,risk:0.70,apex:1.15},
 {trait:'Risk Taker',aggr:1.25,nitro:1.25,defend:0.70,brake:0.75,risk:1.40,apex:0.50},
 {trait:'Balanced',aggr:1.00,nitro:1.00,defend:1.00,brake:1.00,risk:1.00,apex:0.75},
 {trait:'Opportunist',aggr:1.10,nitro:1.20,defend:0.80,brake:0.95,risk:1.15,apex:0.80}
];

