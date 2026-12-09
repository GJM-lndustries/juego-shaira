'use strict';
/* ====== Arranque: precarga con barra, bucle principal, protecciones móviles ====== */
(async function boot() {
  const bar = document.querySelector('#boot .fill'), pct = document.querySelector('#boot .pct');
  let pS = 0, pA = 0, pF = 0;
  const upd = () => { const p = Math.round((pS * 0.4 + pA * 0.4 + pF * 0.2) * 100); bar.style.width = p + '%'; pct.textContent = p + '%'; };
  try { skyInit(); screenFxInit(); } catch (e) { console.error(e); }
  // bucle principal (60 fps con delta time)
  let last = performance.now();
  const frame = ts => {
    const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    try { skyDraw(dt); screenFxDraw(dt); gameFrame(dt, ts); drawAnimCanvases(ts / 1000); } catch (e) { console.error(e); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  const fontP = (document.fonts && document.fonts.load ? Promise.race([document.fonts.load('16px "Press Start 2P"'), new Promise(r => setTimeout(r, 3000))]) : Promise.resolve()).then(() => { pF = 1; upd(); });
  await new Promise(r => setTimeout(r, 30));
  preloadSprites(p => { pS = p; }); upd();
  await Promise.all([soundPreload(p => { pA = p; upd(); }), fontP]);
  pS = pA = pF = 1; upd();
  setTimeout(() => {
    document.getElementById('boot').classList.add('done');
    const l = loadLocal(); const pre = new URLSearchParams(location.search).get('sala');
    if (l.code && l.role && (!pre || pre.toUpperCase() === l.code)) resumeRoom(l);
    else { UI.screen = 'title'; render(); }
  }, 250);
  setInterval(() => { try { uiTick(); } catch (e) { console.error(e); } }, 250);
})();
// primer toque = desbloquear audio (reglas de autoplay en móviles)
['pointerdown', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, () => soundUnlock(), { passive: true }));
// sin zoom ni scroll durante el juego
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (document.body.classList.contains('playing') && e.touches.length >= 1 && !e.target.closest('.scrollable')) e.preventDefault(); }, { passive: false });
document.addEventListener('touchstart', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (document.body.classList.contains('playing')) e.preventDefault(); });
window.addEventListener('error', e => console.warn('err', e.message));
