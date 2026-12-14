// Serialized into the fixture bundle's closure to observe production race state.
export function observeNativeRace() {
  const rounds = new Map();
  const sentWorld = new Map();
  const prepare = prepareOnlineRace, send = sendNet, drawFrame = frame;
  prepareOnlineRace = function(offer) {
    prepare(offer);
    rounds.set(offer.id, {
      local:{x:P.x,dist:P.dist}, peer:{x:remote.x,dist:remote.dist},
      bots:bots.map(bot=>({x:bot.x,dist:bot.dist})), countdown:[], sent:[],
    });
    sentWorld.clear();
  };
  sendNet = function(packet) {
    const sent=send(packet);
    const round=rounds.get(packet.id);
    if(sent&&round&&['ready','countdown','countdown-ack'].includes(packet.t)) round.sent.push(packet.t);
    if(sent&&packet.t==='world'){
      sentWorld.set(packet.seq,packet);
      if(sentWorld.size>24) sentWorld.delete(sentWorld.keys().next().value);
    }
    return sent;
  };
  frame = function(now) {
    drawFrame(now);
    const round=rounds.get(onlineRace?.id);
    if(!round||round.frameGo) return;
    if(state==='countdown'){
      const text=$('countdown').textContent;
      if(text!==round.countdown.at(-1)) round.countdown.push(text);
    }else if(state==='racing'){
      round.scheduledGo=performance.timeOrigin+onlineRace.goAt;
      round.frameGo=performance.timeOrigin+now;
      round.countdown.push($('countdown').textContent);
    }
  };

  window.releaseFixture.configureNative = ({car,custom,host}) => {
    selCar=car; selColor=0;
    saveCarCustom(CARS[car],custom);
    setPlayerCar();
    if(host){ setTrack('metro',false); setWeatherMode('dynamic'); }
  };
  window.releaseFixture.nativeState = () => {
    const data=conn?.dataChannel;
    return {
      id:onlineRace?.id, grid:onlineRace?.grid, start:rounds.get(onlineRace?.id),
      track:trackId, road:roadType, localCar:selCar, peerCar:remote.carIdx,
      localCustom:getCarCustom(CARS[selCar]), peerCustom:remote.custom, peerMesh:!!remote.mesh,
      weather:{mode:weatherMode,seed:weatherState.seed,schedule:weatherState.schedule.slice(0,3)},
      world:onlineRace?.lastWorld, worldApplied:onlineRace?.worldAppliedElapsed,
      worldSpeeds:bots.map(bot=>bot.speed), weatherElapsed:weatherState.elapsed,
      channel:{native:data instanceof RTCDataChannel,state:data?.readyState,ordered:data?.ordered,id:data?.id},
      hostClock:onlineRace?.clock,
    };
  };
  window.releaseFixture.sentWorld = seq => sentWorld.get(seq);
  window.releaseFixture.transportStats = async () => {
    const stats=await conn.peerConnection.getStats();
    const reports=Array.from(stats.values());
    const transport=reports.find(report=>report.type==='transport'&&report.selectedCandidatePairId);
    const pair=stats.get(transport?.selectedCandidatePairId);
    const data=reports.find(report=>report.type==='data-channel'&&report.state==='open');
    return {
      pair:pair?.state, local:stats.get(pair?.localCandidateId)?.candidateType,
      remote:stats.get(pair?.remoteCandidateId)?.candidateType,
      protocol:stats.get(pair?.localCandidateId)?.protocol,
      bytesSent:data?.bytesSent, bytesReceived:data?.bytesReceived,
      messagesSent:data?.messagesSent, messagesReceived:data?.messagesReceived,
    };
  };
  window.releaseFixture.rendererInfo = () => {
    const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
  };
}
