/* Run with Playwright available, or point APEXLANE_PLAYWRIGHT at its index.mjs.
   APEXLANE_ENGINE=webkit runs the same layout and lifecycle checks in WebKit.
   APEXLANE_FUNCTIONAL_LOW=1 uses Low graphics at 30 FPS for compatible functional checks.
   APEXLANE_SCREENSHOTS optionally captures representative views outside Git. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { basename, extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { after, before, test } from 'node:test';
import { createHash } from 'node:crypto';

const playwrightPath = process.env.APEXLANE_PLAYWRIGHT;
const playwright = await import(playwrightPath
  ? pathToFileURL(resolve(playwrightPath)).href : 'playwright');
const engine = process.env.APEXLANE_ENGINE || 'chromium';
const screenshots = process.env.APEXLANE_SCREENSHOTS;
const functionalLow = process.env.APEXLANE_FUNCTIONAL_LOW === '1';
if (screenshots) mkdirSync(screenshots, { recursive: true });

const root = fileURLToPath(new URL('../', import.meta.url));
const screens = [[568,320],[640,360],[740,360],[844,390],[896,414],[932,430],[1024,600]];
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'};
const originalBundle = readFileSync(resolve(root, 'js/game.bundle.js'), 'utf8');
const probeStart = originalBundle.lastIndexOf('},30);');
// Resign the changed fixture script so this harness exercises production SRI on every other resource.
const testBundle = originalBundle.slice(0, probeStart) + [
  '\nwindow.mobileTest={',
  ' inspect:()=>({state,steer:P.steer,keys:{...keys},pointers:[...touchPointers.keys()],',
  ' camera:camera.aspect,elapsed:raceTime,width:renderer.domElement.width,',
  ' height:renderer.domElement.height,dpr:renderer.getPixelRatio(),gl:!!renderer.getContext(),',
  ' calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}),',
  ' sky:()=>{const map=skyMat.map,gl=renderer.getContext(); return {track:trackId,env:envName,',
  ' frame:renderer.info.render.frame,count:renderer.info.memory.textures,id:map.id,',
  ' uploaded:!!renderer.properties.get(map).__webglTexture,',
  ' stops:[0,87,128].map(y=>Array.from(map.image.getContext("2d").getImageData(0,y,1,1).data).slice(0,3)),',
  ' gpu:gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)};},',
  ' race:(kind="bots")=>resetRace(kind), nearFinish:()=>{P.dist=RACE_DIST-0.02;P.speed=20}',
  '};\n',
].join('') + originalBundle.slice(probeStart);
const testIntegrity = 'sha256-' + createHash('sha256').update(testBundle).digest('base64');
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
  if (!file.startsWith(resolve(root) + sep)) return res.writeHead(403).end();
  try {
    let body = readFileSync(file);
    if (basename(file) === 'game.bundle.js') body = testBundle;
    if (basename(file) === 'index.html') body = body.toString()
      .replace(/(src="js\/game\.bundle\.js[^"]*" integrity=")sha256-[^"]+"/, '$1' + testIntegrity + '"');
    res.writeHead(200, {'Content-Type':mime[extname(file)] || 'application/octet-stream'}).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
let browser, url;
before(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  url = 'http://127.0.0.1:' + server.address().port;
  browser = await playwright[engine].launch(engine === 'chromium'
    ? {headless:true, args:['--enable-unsafe-swiftshader'],
      ...(process.env.APEXLANE_CHROME ? {executablePath:process.env.APEXLANE_CHROME} : {})}
    : {headless:true});
});
after(async () => {
  await browser?.close();
  await new Promise(r => server.close(r));
});

async function usingPage(work, {portrait=false, desktop=false, reducedMotion='no-preference', mock, mockOptions, webgl=true, width, height, defaultGraphics=false}={}) {
  const device = playwright.devices[engine === 'webkit' ? 'iPhone 13' : 'Pixel 7'];
  const viewport = width&&height?{width,height}:portrait?{width:320,height:568}:{width:568,height:320};
  const context = await browser.newContext({
    viewport, reducedMotion, deviceScaleFactor:1, serviceWorkers:'block',
    ...(desktop ? {} : {isMobile:true,hasTouch:true,userAgent:device.userAgent}),
  });
  try {
    if(functionalLow&&!defaultGraphics) await context.addInitScript(lowGraphics);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    if (mock) await page.addInitScript(mock,mockOptions);
    if (!webgl) await page.route(url=>url.pathname.endsWith('/libs/three.bundle.js'),route=>route.abort());
    await page.goto(url, {waitUntil:'domcontentloaded'});
    if (webgl) {
      await page.waitForFunction(()=>Boolean(window.mobileTest) || document.querySelector('#errbox').style.display==='block');
      assert.equal(await page.locator('#errbox').isVisible(),false,await page.locator('#errbox').textContent());
    }
    await work(page, context);
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
}
async function shot(page, name) {
  if (screenshots) await page.screenshot({path:resolve(screenshots,engine+'-'+name+'.png'),animations:'disabled'});
}
async function setSize(page, width, height) {
  await page.setViewportSize({width,height});
  await page.waitForFunction(([w,h])=>{
    const r=document.querySelector('#game').getBoundingClientRect();
    if (Math.abs(r.width-w)>1 || Math.abs(r.height-h)>1) return false;
    if (!window.mobileTest) return true;
    const s=mobileTest.inspect();
    return Math.abs(s.camera-r.width/r.height)<.01;
  },[width,height]);
}
const overlaps = (a,b) => Math.min(a.right,b.right)>Math.max(a.left,b.left)+.25 &&
  Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+.25;

test('portrait overlay covers the initial page without WebGL, and honors reduced motion', async () => {
  await usingPage(async page=>{
    await page.locator('#rotateOverlay').waitFor({state:'visible'});
    assert.equal(await page.locator('#rotateOverlay').getAttribute('aria-hidden'),'false');
    assert.equal(await page.locator('#menu').getAttribute('inert'),'');
    assert.equal(await page.locator('.rotate-logo').getAttribute('alt'),'APEXLANE');
    assert.equal(await page.locator('.rotate-phone').evaluate(el=>getComputedStyle(el).animationName),'none');
    assert.equal(await page.evaluate(()=>{
      document.querySelector('#errbox').style.display='block';
      return document.elementFromPoint(5,5).closest('#rotateOverlay')?.id;
    }),'rotateOverlay');
    await shot(page,'14-portrait-with-renderer-startup-failure');
    await setSize(page,568,320);
    await page.locator('#rotateOverlay').waitFor({state:'hidden'});
    await page.locator('#errbox').waitFor({state:'visible'});
  },{portrait:true,webgl:false,reducedMotion:'reduce'});
});

test('a narrow desktop still has desktop controls and no rotation prompt', async () => {
  await usingPage(async page=>{
    assert.equal(await page.locator('#rotateOverlay').isVisible(),false);
    assert.equal(await page.locator('#btnMenuFullscreen').isVisible(),false);
    assert.equal(await page.locator('html').getAttribute('data-mobile'),null);
  },{portrait:true,desktop:true});
});

test('seven mobile landscape/portrait pairs keep the HUD clear and the drawing buffer proportional', async () => {
  await usingPage(async page=>{
    await page.evaluate(()=>{
      for (const [key,value] of Object.entries({top:12,right:34,bottom:18,left:29}))
        document.documentElement.style.setProperty('--safe-'+key,value+'px');
      mobileTest.race();
    });
    let count=0;
    for (const [width,height] of screens) {
      await setSize(page,width,height);
      await page.locator('#rotateOverlay').waitFor({state:'hidden'});
      if(await page.locator('#pauseSheet').isVisible()) await page.locator('#btnResume').click();
      const layout=await page.evaluate(()=>{
        const selectors=['#posPlate','#scorePlate','.hud-btns','#progressWrap','#speedo','.tgroup:first-child','.tgroup:last-child'];
        const read=selector=>document.querySelector(selector).getBoundingClientRect().toJSON();
        return {rects:selectors.map(read),canvas:read('canvas'),touch:[...document.querySelectorAll('.tbtn')]
          .map(button=>button.getBoundingClientRect().toJSON()), state:mobileTest.inspect()};
      });
      for (const [i,rect] of layout.rects.entries()) {
        assert.ok(rect.width>0&&rect.height>0, width+'x'+height+' missing '+i);
        assert.ok(rect.left>=28&&rect.right<=width-33&&rect.top>=11&&rect.bottom<=height-17,
          width+'x'+height+' unsafe bounds '+JSON.stringify(rect));
        for (const [j,other] of layout.rects.slice(i+1).entries()) {
          assert.equal(overlaps(rect,other),false,width+'x'+height+' overlapping '+i+'/'+(i+j+1));
        }
      }
      for (const button of layout.touch) assert.ok(button.width>=44&&button.height>=44);
      const [position,score,buttons,progress,speed,steer,pedals]=layout.rects;
      assert.ok(position.right<buttons.left&&score.left>buttons.right);
      assert.ok(progress.top>=buttons.bottom);
      assert.ok(steer.right<speed.left&&pedals.left>speed.right);
      assert.ok(Math.abs(speed.left+speed.width/2-width/2)<1);
      assert.ok(layout.canvas.width>=width-1&&layout.canvas.height>=height-1);
      assert.ok(Math.abs(layout.state.width/width-layout.state.dpr)<.01);
      assert.ok(Math.abs(layout.state.height/height-layout.state.dpr)<.01);
      assert.equal(layout.state.gl,true);
      await shot(page,'hud-'+width+'x'+height);
      await setSize(page,height,width);
      await page.locator('#rotateOverlay').waitFor({state:'visible'});
      assert.equal(await page.locator('.rotate-phone').evaluate(el=>getComputedStyle(el).animationName),'rotatePhone');
      await shot(page,'portrait-'+height+'x'+width);
      count++;
    }
    assert.equal(count,7);
  },{defaultGraphics:true});
});

test('main menu, race options, garage, settings, room, lobby, countdown, HUD, pause, results and error layouts', async () => {
  await usingPage(async page=>{
    const click = selector => page.locator(selector).first().click();
    const inView = async selector => {
      const r=await page.locator(selector).first().boundingBox();
      assert.ok(r&&r.x>=0&&r.y>=0&&r.x+r.width<=569&&r.y+r.height<=321,selector+' '+JSON.stringify(r));
    };
    assert.equal(await page.locator('#menu').isVisible(),true);
    await inView('[data-go="settings"]'); await shot(page,'01-home');
    await click('.cinema-nav [data-go="play"]'); await inView('#btnBots'); await shot(page,'02-race-selection');
    await click('.cinema-back'); await click('.cinema-nav [data-go="garage"]');
    await inView('#carNext'); await shot(page,'03-garage');
    await click('#carNext'); await inView('.swatch:last-child'); await shot(page,'04-vehicle-selection');
    await click('.cinema-back'); await click('.cinema-nav [data-go="settings"]');
    await inView('#nitroPick');
    const settingsFit=await page.locator('.cinema-detail').evaluate(el=>el.scrollHeight<=el.clientHeight+1);
    assert.equal(settingsFit,true); await shot(page,'05-settings');
    await click('.cinema-back'); await click('.cinema-nav [data-go="multi"]'); await click('#btnOnline');
    await inView('#btnJoin'); await shot(page,'06-room-creation');
    await page.evaluate(()=>{
      document.querySelector('#onlineHome').style.display='none';
      document.querySelector('#onlineLobby').style.display='';
      document.querySelector('#roomCode').textContent='GRID23';
      document.querySelector('#lobbyList').innerHTML='<li>Driver <span>Host · You</span></li><li>Friend <span>Ready</span></li>';
    });
    await inView('#btnLeaveOnline'); await shot(page,'07-lobby-layout');
    await click('#btnLeaveOnline'); await click('#btnOnlineClose');
    await page.evaluate(()=>mobileTest.race()); await shot(page,'08-countdown');
    await page.waitForFunction(()=>mobileTest.inspect().state==='racing');
    await shot(page,'09-gameplay');
    await click('#btnPause'); await inView('#btnRestart'); await shot(page,'10-pause');
    await click('#btnResume');
    await page.evaluate(()=>mobileTest.nearFinish());
    await page.locator('#finishSheet').waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>mobileTest.inspect().state),'finished');
    await inView('#btnFinishMenu');
    const reserved=await page.evaluate(()=>{
      const results=document.querySelector('#resultsScroll').getBoundingClientRect();
      const again=document.querySelector('#btnAgain').getBoundingClientRect();
      return again.top>=results.bottom;
    });
    assert.equal(reserved,true);
    await shot(page,'11-results');
    await setSize(page,320,568); await shot(page,'12-orientation');
    await setSize(page,568,320);
    await page.evaluate(()=>{
      const e=document.querySelector('#errbox'); e.style.display='block';
      e.textContent='WebGL is not available in this browser, so the 3D game cannot start.';
    });
    await inView('#errbox'); await shot(page,'13-error');
  },{mock:()=>{Element.prototype.requestFullscreen=undefined;Element.prototype.webkitRequestFullscreen=undefined;Element.prototype.webkitRequestFullScreen=undefined;}});
});

test('gesture calls fullscreen synchronously, refusal is announced and never retried automatically', async () => {
  await usingPage(async page=>{
    await page.evaluate(()=>{
      Object.defineProperty(document,'fullscreenEnabled',{value:true});
      window.fullscreenCalls=0;
      Object.defineProperty(document.documentElement,'requestFullscreen',{value:function(){
        window.fullscreenCalls++;
        window.gestureDuringRequest=navigator.userActivation?.isActive;
        return Promise.reject(new Error('Test denial'));
      }});
    });
    await page.locator('.cinema-nav [data-go="play"]').click();
    await page.locator('#fullscreenStatus').filter({hasText:'Fullscreen was blocked'}).waitFor({state:'visible',timeout:8000});
    assert.equal(await page.evaluate(()=>window.fullscreenCalls),1);
    if(engine==='chromium') assert.equal(await page.evaluate(()=>window.gestureDuringRequest),true);
    assert.equal(await page.locator('html').getAttribute('data-fullscreen'),null);
    await page.locator('[data-go="home"]').click();
    await page.locator('.cinema-nav [data-go="play"]').click();
    assert.equal(await page.evaluate(()=>window.fullscreenCalls),1);
    await page.locator('#btnMenuFullscreen').click();
    assert.equal(await page.evaluate(()=>window.fullscreenCalls),2);
  });
});

test('prefixed fullscreen updates button state on entry and exit, with one lock attempt', async () => {
  await usingPage(async page=>{
    await page.evaluate(()=>{
      const root=document.documentElement;
      Object.defineProperties(root,{
        requestFullscreen:{value:undefined},
        webkitRequestFullscreen:{value:function(){
          window.prefixedElement=this;
          document.dispatchEvent(new Event('webkitfullscreenchange'));
        }},
      });
      Object.defineProperties(document,{
        fullscreenElement:{value:null},
        webkitFullscreenElement:{get:()=>window.prefixedElement||null},
        webkitExitFullscreen:{value:function(){
          window.prefixedElement=null;
          document.dispatchEvent(new Event('webkitfullscreenchange'));
        }},
      });
      window.locks=[];
      const orientation={lock:kind=>{window.locks.push(kind);return Promise.resolve();}};
      Object.defineProperty(screen,'orientation',{value:orientation});
    });
    await page.locator('#btnMenuFullscreen').click();
    await page.waitForFunction(()=>document.documentElement.hasAttribute('data-fullscreen'),undefined,{timeout:8000});
    assert.equal(await page.locator('#btnMenuFullscreen').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#btnMenuFullscreen').innerText(),'Exit Fullscreen');
    assert.deepEqual(await page.evaluate(()=>window.locks),['landscape']);
    await page.locator('#btnMenuFullscreen').click();
    await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-fullscreen'),undefined,{timeout:8000});
    assert.equal(await page.locator('#btnMenuFullscreen').getAttribute('aria-pressed'),'false');
    assert.equal(await page.locator('#btnMenuFullscreen').innerText(),'Enter Fullscreen');
  });
});

test('Chromium fullscreen API enters from Play and exits via the menu control', {skip:engine!=='chromium'}, async () => {
  await usingPage(async page=>{
    await page.locator('.cinema-nav [data-go="play"]').tap();
    await page.waitForFunction(()=>document.fullscreenElement===document.documentElement&&document.documentElement.hasAttribute('data-fullscreen'));
    assert.equal(await page.locator('#btnMenuFullscreen').getAttribute('aria-pressed'),'true');
    await page.locator('#btnMenuFullscreen').tap();
    await page.waitForFunction(()=>!document.fullscreenElement&&!document.documentElement.hasAttribute('data-fullscreen'));
    assert.equal(await page.locator('#btnMenuFullscreen').getAttribute('aria-pressed'),'false');
    await page.locator('.cinema-back').tap();
    await page.locator('.cinema-nav [data-go="play"]').tap();
    assert.equal(await page.evaluate(()=>Boolean(document.fullscreenElement)),false);
  });
});

test('pointer ownership, cancellation, input cleanup, and offline pause on rotation', async () => {
  await usingPage(async (page,context)=>{
    await page.evaluate(()=>mobileTest.race());
    await page.waitForFunction(()=>mobileTest.inspect().state==='racing');
    const keys=()=>page.evaluate(()=>mobileTest.inspect().keys);
    const inject=(event,action,id)=>page.evaluate(({event,action,id})=>{
      const target=action?document.querySelector('.tbtn[data-k="'+action+'"]'):window;
      target.dispatchEvent(new PointerEvent(event,{bubbles:true,pointerId:id,pointerType:'touch',button:0}));
    },{event,action,id});
    if(engine==='chromium'){
      const cdp=await context.newCDPSession(page);
      const centers=await page.locator('.tbtn[data-k=gas],.tbtn[data-k=left],.tbtn[data-k=nitro]').evaluateAll(els=>els.map((el,id)=>{
        const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,id:id+1};
      }));
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:centers});
      assert.deepEqual(await keys(),{gas:true,brake:false,left:true,right:false,nitro:true,drift:false});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:centers.map((p,i)=>i===0?{...p,y:p.y-90}:p)});
      assert.equal((await keys()).left,true);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
      assert.equal(Object.values(await keys()).some(Boolean),false);
      assert.equal(await page.evaluate(()=>scrollX+scrollY),0);
      await cdp.detach();
    }
    await inject('pointerdown','gas',21); await inject('pointerdown','gas',22);
    await inject('pointerdown','drift',23); await inject('pointerdown','brake',24);
    await inject('pointercancel',null,21);
    assert.deepEqual(await keys(),{gas:true,brake:true,left:false,right:false,nitro:false,drift:true});
    await inject('lostpointercapture','gas',22);
    assert.equal((await keys()).gas,false);
    await inject('pointerdown','gas',26);
    await page.evaluate(()=>window.dispatchEvent(new Event('orientationchange')));
    assert.equal(Object.values(await keys()).some(Boolean),false);
    assert.equal(await page.evaluate(()=>mobileTest.inspect().state),'racing');
    await inject('pointerdown','gas',27);
    await setSize(page,320,568);
    await page.locator('#rotateOverlay').waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>mobileTest.inspect().state),'paused');
    assert.equal(Object.values(await keys()).some(Boolean),false);
    await setSize(page,568,320);
    await page.locator('#btnResume').tap();
    assert.equal(await page.evaluate(()=>mobileTest.inspect().state),'racing');
    await inject('pointerdown','gas',25);
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    });
    assert.equal(await page.evaluate(()=>mobileTest.inspect().state),'paused');
    assert.equal(Object.values(await keys()).some(Boolean),false);
  });
});

test('landscape rendering reports canvas load and animation cadence', async () => {
  await usingPage(async page=>{
    await setSize(page,844,390);
    await page.evaluate(()=>mobileTest.race());
    await page.waitForFunction(()=>mobileTest.inspect().state==='racing');
    const metrics=await page.evaluate(()=>new Promise(resolve=>{
      const start=performance.now();
      let frames=0;
      function tick(now) {
        frames++;
        if(now-start<1500) return requestAnimationFrame(tick);
        const {width,height,calls,triangles}=mobileTest.inspect();
        resolve({frames,ms:Math.round(now-start),width,height,calls,triangles});
      }
      requestAnimationFrame(tick);
    }));
    assert.ok(metrics.frames>0&&metrics.calls>0&&metrics.triangles>0);
    console.log(engine+' local render sample '+JSON.stringify(metrics));
  },{defaultGraphics:true});
});

function mockSteeringSensors(options){
  options=options||{};
  let angle=90, current=null, stream;
  const synthetic=window.DeviceOrientationEvent;
  function request(type){
    window.sensorRequests.push({type,gesture:navigator.userActivation?.isActive});
    if(type==='orientation') window.motionRequests++;
    return window.motionChoice==='reject'?Promise.reject(new Error('Denied by the browser')):
      Promise.resolve(window.motionChoice);
  }
  class OrientationAPI {}
  class MotionAPI {}
  if(!options.browserManaged){
    OrientationAPI.requestPermission=()=>request('orientation');
    MotionAPI.requestPermission=()=>request('motion');
  }
  window.motionChoice='granted';
  window.motionRequests=0;
  window.sensorRequests=[];
  if(options.browserManaged){
    window.browserSensorAccess=options.browserSensorAccess||'granted';
    Object.defineProperty(navigator,'permissions',{value:{
      query:()=>Promise.resolve({state:window.browserSensorAccess}),
    }});
  }
  Object.defineProperty(window,'DeviceOrientationEvent',{value:OrientationAPI,configurable:true});
  Object.defineProperty(window,'DeviceMotionEvent',{value:MotionAPI,configurable:true});
  const mockOrientation=new EventTarget();
  Object.defineProperties(mockOrientation,{
    angle:{get:()=>angle},
    type:{get:()=>angle===90?'landscape-primary':'landscape-secondary'},
  });
  Object.defineProperty(screen,'orientation',{value:mockOrientation,configurable:true});
  window.motionAngle=value=>{
    angle=value;
    mockOrientation.dispatchEvent(new Event('change'));
  };
  window.emitTilt=(beta,gamma=-55)=>{
    let event;
    try{ event=new synthetic('deviceorientation',{beta,gamma}); }
    catch(err){
      event=new Event('deviceorientation');
      Object.defineProperties(event,{beta:{value:beta},gamma:{value:gamma}});
    }
    if(event.beta!==beta||event.gamma!==gamma){
      event=new Event('deviceorientation');
      Object.defineProperties(event,{beta:{value:beta},gamma:{value:gamma}});
    }
    window.dispatchEvent(event);
  };
  window.streamTilt=value=>{
    current=value;
    window.emitTilt(current);
    if(!stream) stream=setInterval(()=>window.emitTilt(current),40);
  };
  window.stopTilt=()=>{ clearInterval(stream); stream=null; };
  let gravityStream, currentGravity;
  window.emitGravity=(beta,delay=0)=>{
    let measured=null;
    if(beta!==null){
      const b=beta*Math.PI/180,g=-55*Math.PI/180;
      const sign=options.ios?-1:1;
      measured={x:sign*(-Math.cos(b)*Math.sin(g))*9.81,y:sign*Math.sin(b)*9.81,z:sign*Math.cos(b)*Math.cos(g)*9.81};
    }
    const event=new Event('devicemotion');
    Object.defineProperties(event,{
      accelerationIncludingGravity:{value:measured},
      timeStamp:{value:performance.now()-delay},
    });
    window.dispatchEvent(event);
  };
  window.startGravity=beta=>{
    currentGravity=beta; emitGravity(beta);
    if(!gravityStream) gravityStream=setInterval(()=>emitGravity(currentGravity),40);
  };
  window.stopGravity=()=>{clearInterval(gravityStream);gravityStream=null;};
  const add=window.addEventListener.bind(window),remove=window.removeEventListener.bind(window);
  const listeners={deviceorientation:new Map(),devicemotion:new Map()};
  window.motionListeners=(type='deviceorientation')=>listeners[type].size;
  window.addEventListener=function(type,listener,...option){
    const registered=listeners[type];
    if(!registered) return add(type,listener,...option);
    if(!registered.has(listener)){
      // Headless Chromium can send a native all-null event. This mock
      // deliberately drives the silent/null/intermittent cases itself.
      registered.set(listener,event=>{if(!event.isTrusted) listener(event);});
    }
    return add(type,registered.get(listener),...option);
  };
  window.removeEventListener=function(type,listener,...option){
    const registered=listeners[type];
    const wrapped=registered?.get(listener)||listener;
    registered?.delete(listener);
    return remove(type,wrapped,...option);
  };
}

async function openSteering(page){
  await page.locator('.cinema-nav [data-go="settings"]').click();
  await page.locator('[data-go="steering"]').click();
  await page.locator('#steeringMode').waitFor({state:'visible'});
}

test('tilt permission rejection and silent sensors retain Touch and the saved preference',async()=>{
  await usingPage(async page=>{
    await openSteering(page);
    const select=page.locator('#steeringMode');
    const enable=page.locator('#steeringEnable');
    assert.equal(await select.inputValue(),'touch');
    await select.selectOption('gyro');
    assert.equal(await page.evaluate(()=>window.motionRequests),0);
    await page.evaluate(()=>{window.motionChoice='reject';});
    await enable.click();
    await page.locator('#steeringStatus').filter({hasText:'Motion access was denied'}).waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>window.motionRequests),1);
    assert.equal(await page.evaluate(()=>window.motionListeners()),0);
    await page.evaluate(()=>{window.motionChoice='granted';});
    await enable.click();
    await page.locator('#steeringStatus').filter({hasText:'No usable motion reading'}).waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>window.motionListeners()),1);
    await page.evaluate(()=>mobileTest.race());
    assert.equal(await page.locator('[data-k="left"]').isVisible(),true);
    assert.equal(await page.locator('[data-k="gas"]').isVisible(),true);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('apexlane.steering.v1')).mode),'gyro');
  },{mock:mockSteeringSensors});
});

test('simulated tilt steers the existing player, recalibrates, falls back and keeps all pedals visible',async()=>{
  await usingPage(async page=>{
    await openSteering(page);
    const select=page.locator('#steeringMode');
    await select.selectOption('gyro');
    await page.locator('#steeringEnable').click();
    await page.evaluate(()=>streamTilt(9));
    await page.locator('#steeringStatus').filter({hasText:'Tilt ready'}).waitFor({state:'visible'});
    await page.locator('#steeringCalibrate').click();
    await page.evaluate(()=>streamTilt(12));
    await page.locator('#steeringStatus').filter({hasText:'Tilt ready'}).waitFor({state:'visible'});
    await page.locator('#tilt-sensitivity').evaluate(el=>{el.value='1.5';el.dispatchEvent(new Event('input'));});
    assert.equal(await page.locator('#tilt-sensitivity-value').textContent(),'1.5×');
    await page.locator('.tilt-advanced summary').click();
    assert.equal(await page.locator('#tilt-limit').isVisible(),true);
    await page.evaluate(()=>mobileTest.race());
    await page.waitForFunction(()=>mobileTest.inspect().state==='racing');
    assert.equal(await page.locator('[data-k="left"]').isVisible(),false);
    for(const k of ['gas','brake','nitro','drift']) assert.equal(await page.locator('[data-k="'+k+'"]').isVisible(),true);
    assert.ok(Math.abs(await page.evaluate(()=>mobileTest.inspect().steer))<0.02);
    await page.evaluate(()=>streamTilt(29));
    await page.waitForFunction(()=>mobileTest.inspect().steer>0.22);
    const layout=await page.evaluate(()=>{
      const r=selector=>document.querySelector(selector).getBoundingClientRect().toJSON();
      return [r('#speedo'),r('.tgroup:last-child'),r('#progressWrap'),r('.hud-btns')];
    });
    assert.equal(overlaps(layout[0],layout[1]),false);
    assert.equal(overlaps(layout[2],layout[3]),false);
    await page.evaluate(()=>{stopTilt();emitTilt(null);});
    await page.locator('[data-k="left"]').waitFor({state:'visible'});
    await page.waitForFunction(()=>Math.abs(mobileTest.inspect().steer)<.05);
    await page.evaluate(()=>streamTilt(29));
    await page.locator('[data-k="left"]').waitFor({state:'hidden'});
    await page.evaluate(()=>motionAngle(270));
    await page.evaluate(()=>streamTilt(-12));
    await page.locator('[data-k="left"]').waitFor({state:'hidden'});
    await page.waitForFunction(()=>Math.abs(mobileTest.inspect().steer)<.05);
    await page.evaluate(()=>streamTilt(-29));
    await page.waitForFunction(()=>mobileTest.inspect().steer>0.22);
    await page.evaluate(()=>stopTilt());
    await page.locator('[data-k="left"]').waitFor({state:'visible'});
    await page.reload();
    await page.waitForFunction(()=>!!window.mobileTest);
    await openSteering(page);
    assert.equal(await select.inputValue(),'gyro');
    assert.equal(await page.locator('#tilt-sensitivity').inputValue(),'1.5');
  },{mock:mockSteeringSensors});
});

test('Hybrid manual override preserves pedals, then releases cleanly across pause and visibility changes',async()=>{
  await usingPage(async page=>{
    await openSteering(page);
    await page.locator('#steeringMode').selectOption('hybrid');
    await page.locator('#steeringEnable').click();
    await page.evaluate(()=>streamTilt(10));
    await page.locator('#steeringStatus').filter({hasText:'Tilt ready'}).waitFor({state:'visible'});
    await page.evaluate(()=>mobileTest.race('single'));
    await page.waitForFunction(()=>mobileTest.inspect().state==='racing');
    await page.evaluate(()=>streamTilt(34));
    await page.waitForFunction(()=>mobileTest.inspect().steer>.25);
    const left=page.locator('[data-k="left"]');
    assert.equal(await left.isVisible(),true);
    await left.dispatchEvent('pointerdown',{pointerId:74,pointerType:'touch',button:0});
    await page.waitForFunction(()=>mobileTest.inspect().steer<-.5);
    await left.dispatchEvent('pointerup',{pointerId:74,pointerType:'touch',button:0});
    await page.waitForFunction(()=>mobileTest.inspect().steer>.25);
    await page.locator('#btnPause').click();
    await page.waitForFunction(()=>window.motionListeners()===0);
    await page.locator('#pauseSteeringCalibrate').click();
    await page.evaluate(()=>streamTilt(34));
    await page.locator('#btnResume').click();
    await page.waitForFunction(()=>window.motionListeners()===1&&Math.abs(mobileTest.inspect().steer)<.05);
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(()=>window.motionListeners()===0);
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
    await page.locator('#btnResume').click();
    await page.waitForFunction(()=>window.motionListeners()===1);
  },{mock:mockSteeringSensors});
});

test('stationary calibration survives race start and same-angle fullscreen without a new reading',async()=>{
  await usingPage(async page=>{
    await openSteering(page);
    await page.locator('#steeringMode').selectOption('gyro');
    await page.locator('#steeringEnable').click();
    await page.evaluate(()=>streamTilt(8));
    await page.locator('#steeringStatus').filter({hasText:'Tilt ready'}).waitFor({state:'visible'});
    if(engine==='chromium'){
      await page.locator('#btnMenuFullscreen').tap();
      await page.waitForFunction(()=>document.fullscreenElement===document.documentElement);
      await page.locator('#btnMenuFullscreen').tap();
      await page.waitForFunction(()=>!document.fullscreenElement);
      await page.locator('#steeringStatus').filter({hasText:'Tilt ready'}).waitFor({state:'visible'});
    }
    const initial=await page.evaluate(()=>{
      stopTilt();
      mobileTest.race();
      dispatchEvent(new Event('apexfullscreenchange'));
      return mobileTest.inspect().state;
    });
    assert.equal(initial,'intro');
    await page.waitForFunction(()=>document.querySelector('#touch').classList.contains('gyro-only'),undefined,{timeout:1500});
    assert.equal(await page.locator('[data-k="left"]').isVisible(),false);
    assert.equal(await page.locator('[data-k="gas"]').isVisible(),true);
    assert.equal(await page.evaluate(()=>motionListeners()),1);
  },{mock:mockSteeringSensors});
});

test('browser-managed motion works without permission APIs, previews tilt, ignores delayed values, and recovers',async()=>{
  await usingPage(async page=>{
    await openSteering(page);
    await page.locator('#steeringMode').selectOption('gyro');
    await page.locator('#steeringEnable').click();
    assert.equal(await page.evaluate(()=>motionRequests),0);
    await page.waitForFunction(()=>motionListeners('devicemotion')===1);
    await page.locator('#steeringStatus').filter({hasText:'No sensor events received'}).waitFor({state:'visible'});
    await page.evaluate(()=>emitGravity(null));
    await page.locator('#tilt-info-fallback').filter({hasText:'null or invalid'}).waitFor({state:'visible'});
    await page.evaluate(()=>emitGravity(23,900));
    await page.locator('#tilt-info-fallback').filter({hasText:'Delayed'}).waitFor({state:'visible'});
    await page.evaluate(()=>startGravity(10));
    await page.locator('#steeringStatus').filter({hasText:'Tilt ready · Motion gravity'}).waitFor({state:'visible'});
    await page.locator('#tilt-info-permission').filter({hasText:/Browser-managed/}).waitFor({state:'visible',timeout:8000});
    await page.locator('#tilt-info-frequency').filter({hasText:/[1-9]\d* Hz motion/}).waitFor({state:'visible',timeout:8000});
    await page.locator('#tilt-info-screen').filter({hasText:/left \(90°\)/}).waitFor({state:'visible',timeout:8000});
    await page.locator('#tilt-info-calibration').filter({hasText:/10\.0° neutral/}).waitFor({state:'visible',timeout:8000});
    await page.evaluate(()=>startGravity(35));
    await page.waitForFunction(()=>Number(document.querySelector('#tilt-indicator').getAttribute('aria-valuenow'))>.45);
    assert.equal(await page.locator('#tilt-info-mode').textContent(),'Gyroscope');
    await page.evaluate(()=>stopGravity());
    await page.locator('#tilt-info-fallback').filter({hasText:'stale'}).waitFor({state:'visible'});
    assert.equal(await page.locator('#tilt-info-mode').textContent(),'Touch');
    await page.evaluate(()=>startGravity(10));
    await page.locator('#steeringStatus').filter({hasText:'Tilt ready'}).waitFor({state:'visible'});
    await page.evaluate(()=>motionAngle(270));
    await page.evaluate(()=>startGravity(-10));
    await page.locator('#tilt-info-screen').filter({hasText:'right (270°)'}).waitFor({state:'visible'});
    await page.locator('#tilt-info-calibration').filter({hasText:'10.0° neutral'}).waitFor({state:'visible'});
    await page.evaluate(()=>startGravity(-35));
    await page.waitForFunction(()=>Number(document.querySelector('#tilt-indicator').getAttribute('aria-valuenow'))>.45);
    await page.locator('#steeringMode').selectOption('touch');
    assert.equal(await page.evaluate(()=>motionListeners('devicemotion')),0);
  },{mock:mockSteeringSensors,mockOptions:{browserManaged:true,ios:engine==='webkit'}});
});

test('one gesture requests both sensor permissions and granted gravity backfills null and intermittent orientation',async()=>{
  await usingPage(async page=>{
    await openSteering(page);
    await page.locator('#steeringMode').selectOption('hybrid');
    assert.deepEqual(await page.evaluate(()=>sensorRequests),[]);
    await page.locator('#steeringEnable').click();
    assert.deepEqual(await page.evaluate(()=>sensorRequests.map(entry=>entry.type)),['orientation','motion']);
    if(engine==='chromium') assert.deepEqual(await page.evaluate(()=>sensorRequests.map(entry=>entry.gesture)),[true,true]);
    await page.evaluate(()=>{startGravity(8);streamTilt(8);});
    await page.locator('#steeringStatus').filter({hasText:'Tilt ready · Orientation'}).waitFor({state:'visible'});
    assert.match(await page.locator('#tilt-info-raw').textContent(),/β 8\.0°/);
    await page.evaluate(()=>{stopTilt();emitTilt(null);});
    await page.locator('#steeringStatus').filter({hasText:'Tilt ready · Motion gravity'}).waitFor({state:'visible'});
    await page.evaluate(()=>mobileTest.race('single'));
    await page.waitForFunction(()=>mobileTest.inspect().state==='racing');
    await page.evaluate(()=>startGravity(34));
    await page.waitForFunction(()=>mobileTest.inspect().steer>.35);
    const left=page.locator('[data-k="left"]');
    await left.dispatchEvent('pointerdown',{pointerId:81,pointerType:'touch',button:0});
    await page.waitForFunction(()=>mobileTest.inspect().steer<-.5);
    await left.dispatchEvent('pointerup',{pointerId:81,pointerType:'touch',button:0});
    await page.waitForFunction(()=>mobileTest.inspect().steer>.35);
    await page.evaluate(()=>{startGravity(8);streamTilt(8);});
    await page.waitForFunction(()=>Math.abs(mobileTest.inspect().steer)<.05);
    assert.equal(await page.evaluate(()=>motionListeners('devicemotion')),1);
    assert.equal(await page.evaluate(()=>motionListeners()),1);
  },{mock:mockSteeringSensors,mockOptions:{ios:engine==='webkit'}});
});

test('reported site sensor block is explicit and rechecking access enables the same selection',async()=>{
  await usingPage(async page=>{
    await openSteering(page);
    await page.locator('#steeringMode').selectOption('gyro');
    await page.locator('#tilt-info-permission').filter({hasText:'accelerometer denied'}).waitFor({state:'visible'});
    await page.locator('#tilt-info-fallback').filter({hasText:'browser reports motion access blocked'}).waitFor({state:'visible'});
    assert.equal(await page.locator('#tilt-info-mode').textContent(),'Touch');
    await page.evaluate(()=>{window.browserSensorAccess='granted';});
    await page.locator('#steeringEnable').click();
    await page.locator('#tilt-info-permission').filter({hasText:'accelerometer granted'}).waitFor({state:'visible'});
    await page.evaluate(()=>streamTilt(10));
    await page.locator('#steeringStatus').filter({hasText:'Tilt ready · Orientation'}).waitFor({state:'visible'});
    await page.evaluate(()=>streamTilt(33));
    await page.waitForFunction(()=>Number(document.querySelector('#tilt-indicator').getAttribute('aria-valuenow'))>.35);
    await page.locator('#tilt-info-fallback').scrollIntoViewIfNeeded();
    await shot(page,'physical-gyro-diagnostics');
  },{mock:mockSteeringSensors,mockOptions:{browserManaged:true,browserSensorAccess:'denied'}});
});

function lowGraphics(){
  localStorage.setItem('apexlane.graphics.v1',JSON.stringify({quality:'low',fpsLimit:30}));
}

test('Phase 21D sky maps reach a texture plateau on all four tracks', {timeout:70000}, async()=>{
  await usingPage(async page=>{
    page.setDefaultTimeout(12000);
    const expected={
      sunset:[[46,58,92],[198,90,58],[242,166,90]],
      day:[[58,123,213],[127,178,224],[207,230,245]],
      night:[[5,7,15],[13,22,38],[28,42,68]],
    };
    const samples=await page.evaluate(async()=>{
      const tracks=['horizon','metro','canyon','alpine'];
      const samples=[];
      const frameAfter=async frame=>{
        const until=performance.now()+4000;
        while(mobileTest.sky().frame<=frame){
          if(performance.now()>until) throw Error('Rendered frame did not advance');
          await new Promise(requestAnimationFrame);
        }
        return mobileTest.sky();
      };
      let last=await frameAfter(mobileTest.sky().frame);
      // Prime the renderer's per-material resources on every track before taking the series.
      for(let cycle=-1;cycle<10;cycle++){
        for(const track of tracks){
          document.querySelector('[data-track="'+track+'"]').click();
          const trackOnly=await frameAfter(last.frame);
          samples.push({cycle,expectedTrack:track,expectedEnv:last.env,previousId:last.id,same:true,...trackOnly});
          last=trackOnly;
          for(const env of ['day','night','sunset']){
            document.querySelector('[data-env="'+env+'"]').click();
            const next=await frameAfter(last.frame);
            samples.push({cycle,expectedTrack:track,expectedEnv:env,previousId:last.id,same:false,...next});
            last=next;
          }
        }
      }
      return samples;
    });
    const counts={};
    for(const sample of samples){
      assert.equal(sample.track,sample.expectedTrack);
      assert.equal(sample.env,sample.expectedEnv);
      assert.equal(sample.id===sample.previousId,sample.same);
      assert.ok(sample.uploaded,sample.track+' / '+sample.env+' rendered its sky');
      assert.ok(sample.stops.flat().every((value,i)=>Math.abs(value-expected[sample.env].flat()[i])<=3));
      if(sample.cycle>=0){
        const key=sample.track+'/'+sample.env+(sample.same?'/track-change':'');
        (counts[key]??=[]).push(sample.count);
      }
    }
    const ranges=Object.fromEntries(Object.entries(counts).map(([key,series])=>[key,[...new Set(series)]]));
    console.log('Phase 21D sky:', JSON.stringify(ranges), samples[0].gpu);
    assert.equal(Object.keys(counts).length,16);
    for(const [key,series] of Object.entries(counts)){
      assert.deepEqual(series,Array(10).fill(series[0]),key);
    }
  },{desktop:true,width:900,height:520,reducedMotion:'reduce',mock:lowGraphics});
});

for(const desktop of [true,false]){
  test('Phase 21D dialog keyboard focus at '+(desktop?'900×520 desktop':'568×320 mobile'), {timeout:65000}, async()=>{
    await usingPage(async page=>{
      page.setDefaultTimeout(12000);
      const focus=async id=>{
        try {
          await page.waitForFunction(id=>document.activeElement.id===id,id);
        } catch(error) {
          const details=await page.evaluate(id=>{
            const target=document.getElementById(id);
            return {expected:id,active:document.activeElement?.id||document.activeElement?.tagName,
              state:mobileTest.inspect().state,portrait:document.documentElement.hasAttribute('data-portrait'),
              overlay:window.ApexDialogs.current()?.id,visible:!!target.getClientRects().length,
              inert:target.closest('[inert]')?.id,documentFocus:document.hasFocus()};
          },id);
          throw new Error('Dialog focus mismatch: '+JSON.stringify(details),{cause:error});
        }
      };
      const press=key=>page.keyboard.press(key);
      const open=async id=>{
        await page.locator('#'+id).focus();
        await press('Enter');
      };
      const wrap=async (sheet,first,last,name)=>{
        await focus(first);
        const dialog=page.getByRole('dialog',{name,exact:true});
        assert.equal(await dialog.getAttribute('id'),sheet);
        assert.equal(await dialog.getAttribute('aria-modal'),'true');
        assert.equal(await page.locator('#menu').getAttribute('inert'),'');
        await press('Shift+Tab');
        await focus(last);
        await press('Tab');
        await focus(first);
        for(let i=0;i<9;i++){
          await press('Tab');
          assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)));
        }
      };
      await page.locator('.cinema-nav [data-go="multi"]').focus();
      await press('Enter');
      await open('btnOnline');
      await wrap('onlineSheet','playerName','btnOnlineClose','Play with Friends');
      await press('Escape');
      await focus('btnOnline');
      assert.equal(await page.locator('#menu').getAttribute('inert'),null);
      await press('Escape');
      await page.locator('.cinema-nav [data-go="play"]').focus();
      await press('Enter');
      await open('btnSingle');
      await page.waitForFunction(()=>mobileTest.inspect().state==='racing');
      // Native fullscreen can reserve Escape for the browser. Verify dialog keys in the page.
      if(await page.evaluate(()=>!!(document.fullscreenElement||document.webkitFullscreenElement))){
        await page.locator('#btnFullscreen').click();
        await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-fullscreen'));
        console.log(engine+' dialog focus fixture exited native fullscreen before testing Escape');
      }
      await page.locator('#btnPause').focus();
      await press('Escape');
      await wrap('pauseSheet','btnResume','btnQuit','Paused');
      await press('ArrowUp');
      await press('KeyW');
      assert.equal(await page.evaluate(()=>mobileTest.inspect().keys.gas),false);
      await press('Escape');
      await focus('btnPause');
      assert.equal(await page.evaluate(()=>mobileTest.inspect().state),'racing');
      await press('Escape');
      await open('btnEndRun');
      await wrap('finishSheet','btnAgain','btnFinishMenu','Run complete');
      await press('Escape');
      assert.equal(await page.locator('#finishSheet').isVisible(),true);
      await open('btnFinishMenu');
      await page.waitForFunction(()=>document.querySelector('.cinema-nav').contains(document.activeElement));
      assert.equal(await page.locator('#menu').getAttribute('inert'),null);
    },{desktop,width:desktop?900:568,height:desktop?520:320,reducedMotion:'reduce',mock:lowGraphics});
  });
}
