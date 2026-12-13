/* ---------------- Boot ---------------- */
setPlayerCar();
applyEnv('sunset');
refreshOptNote();
if(typeof initPwa==='function') initPwa();
requestAnimationFrame(frame);
