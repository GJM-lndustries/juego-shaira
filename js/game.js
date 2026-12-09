'use strict';
/* ====== Cliente de minijuegos: movimiento local, dibujo, efectos, HUD y controles ====== */
const K = 3; // resolución del canvas = mundo x3
const GAME = {
  me: { x: 80, y: 190 }, face: 1, moving: false, walkT: 0, stepAcc: 0, jump: { t: 0, cd: 0 }, dash: { t: 0, cd: 0, dx: 0, dy: 0 }, throwT: 0, lt: 0,
  remDisp: { x: 80, y: 30 }, remFace: 1, remJumpT: 0, remPrevF: 0, remWalkT: 0,
  tick: null, tickAt: 0, rid: null, sid: null, kind: null, fx: new FX(), disp: new Map(), trails: [], seenEv: new Set(),
  cv: null, g: null, hitT: { h: 0, g: 0 }, throwP: { h: 0, g: 0 }, squash: { h: 0, g: 0 }, standT: { h: 0, g: 0 }, standA: { h: '', g: '' },
  shout: null, gray: 0, banner: null, lastCd: 99, posAcc: 0, lastFlags: -1, lastPosSent: 0, fireworks: [], flies: [], keys: {}, joy: { x: 0, y: 0 }, lastTickCd: 99,
  attached: false,
};
GAME.myFlags = () => (GAME.face < 0 ? 1 : 0) | (GAME.moving ? 2 : 0) | (GAME.jump.t > 0 ? 4 : 0) | (GAME.dash.t > 0 ? 8 : 0);
GAME.remoteForSim = () => ({ x: NET.rpos.x, y: NET.rpos.y });
const flipView = () => GAME.kind === 'fight' && NET.me === 'g';
const fy = y => flipView() ? WORLD.H - y : y;
const upY = (y, d) => flipView() ? y + d : y - d; // "arriba" en pantalla, en coordenadas del mundo
function ftext(x, y, s, c, sz, o = {}) { GAME.fx.text(x, y, s, c, sz, { ...o, vy: flipView() ? 18 : -18 }); }

function resetPositions(kind) {
  GAME.kind = kind;
  GAME.me = { ...spawnOf(kind, NET.me) };
  const o = spawnOf(kind, other(NET.me)); NET.rpos = { ...NET.rpos, x: o.x, y: o.y, sq: NET.rpos.sq }; GAME.remDisp = { ...o };
  GAME.jump = { t: 0, cd: 0 }; GAME.dash = { t: 0, cd: 0, dx: 0, dy: 0 }; GAME.trails = []; GAME.disp.clear();
}
function onSimStart(rid, kind) { /* autoridad: se resetea al ver el rid nuevo en view */ }
function currentView() {
  if (isAuth() && SIM) { const v = simView(false); v.sid = 'local'; return v; }
  return GAME.tick;
}
on('tick', d => {
  if (!d) { GAME.tick = null; return; }
  GAME.tick = d; GAME.tickAt = performance.now();
  for (const e of d.ev || []) { const k = d.sid + ':' + e[0]; if (GAME.seenEv.has(k)) continue; GAME.seenEv.add(k); onSimEvent(e, false); }
  if (GAME.seenEv.size > 400) GAME.seenEv = new Set([...GAME.seenEv].slice(-200));
});

/* ---- Controles ---- */
addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const k = e.key.toLowerCase(); GAME.keys[k] = true;
  if (!inAction()) return;
  if (k === ' ' || k === 'j') { e.preventDefault(); primaryAction(); }
  if (k === 'shift' || k === 'k') { e.preventDefault(); secondaryAction(); }
  if (k === 'e' || k === 'q' || k === 'l') { e.preventDefault(); standAction(); }
  if (k.startsWith('arrow')) e.preventDefault();
});
addEventListener('keyup', e => { GAME.keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { GAME.keys = {}; GAME.joy = { x: 0, y: 0 }; });
const inAction = () => S && (S.phase === 'race' || S.phase === 'fight');
function inputVec() {
  let x = GAME.joy.x, y = GAME.joy.y; const k = GAME.keys;
  if (k.arrowleft || k.a) x -= 1; if (k.arrowright || k.d) x += 1; if (k.arrowup || k.w) y -= 1; if (k.arrowdown || k.s) y += 1;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return { x, y };
}
function myFx() { const v = currentView(); return (v && v.fx && v.fx[NET.me]) || {}; }
function canAct() { const v = currentView(); if (!v || v.cd > 0 || v.p) return false; const f = myFx(); return !(f.freeze > 0 || f.stun > 0); }
function primaryAction() { if (!S) return; if (S.phase === 'fight') doThrow(); else doJump(); }
function secondaryAction() { if (S && S.phase === 'fight') doDash(); else doJump(); }
function doThrow() {
  if (!canAct() || GAME.throwT > 0) return;
  const c = charById(S.players[NET.me].ch); GAME.throwT = 0.5 * c.st.cd * 0.9; GAME.throwP[NET.me] = 0.25;
  sfx('lanzar'); sendInput('throw'); haptic(10);
}
function doJump() {
  if (!canAct() || GAME.jump.cd > 0 || GAME.jump.t > 0) return;
  GAME.jump = { t: 0.45, cd: 1.0 }; GAME.squash[NET.me] = -0.12; sfx('brinco'); GAME.fx.dust(GAME.me.x, GAME.me.y + 11, 5); sendMyPos(true); haptic(8);
}
function doDash() {
  if (!canAct() || GAME.dash.cd > 0) return;
  let v = inputVec(); if (Math.hypot(v.x, v.y) < 0.2) v = { x: GAME.face, y: 0 };
  if (flipView()) v.y = -v.y;
  const l = Math.hypot(v.x, v.y) || 1; GAME.dash = { t: 0.22, cd: 1.0, dx: v.x / l, dy: v.y / l };
  sfx('dash'); GAME.fx.ring(GAME.me.x, GAME.me.y, '#ffffff', 10, 0.25); sendMyPos(true); haptic(8);
}
function standAction() {
  if (!S || S.mode !== 'stand') return;
  const v = currentView(); if (!v || !canAct()) return;
  if ((v.ch && v.ch[NET.me]) < 100) { sfx('error'); ftext(GAME.me.x, upY(GAME.me.y, 20), 'CARGANDO...', '#bbbbbb', 0.8, { life: 0.6 }); return; }
  sendInput('stand');
}
const haptic = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } };
function setupJoy(el) {
  const knob = el.querySelector('.knob'); let id = null;
  const move = e => {
    const r = el.getBoundingClientRect(); let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    GAME.joy = { x: Math.abs(dx) < 0.18 ? 0 : dx, y: Math.abs(dy) < 0.18 ? 0 : dy };
    knob.style.transform = `translate(${dx * 38}px,${dy * 38}px)`;
  };
  el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch (x) { } move(e); el.classList.add('on'); });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) { e.preventDefault(); move(e); } });
  const up = e => { if (e.pointerId === id) { id = null; GAME.joy = { x: 0, y: 0 }; knob.style.transform = ''; el.classList.remove('on'); } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
}
function bindHold(el, fn) { if (!el) return; el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('press'); fn(); }); const up = () => el.classList.remove('press'); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up); }
function attachGame() {
  GAME.cv = document.getElementById('cv'); if (!GAME.cv) return;
  GAME.cv.width = WORLD.W * K; GAME.cv.height = WORLD.H * K; GAME.g = GAME.cv.getContext('2d'); GAME.g.imageSmoothingEnabled = false;
  setupJoy(document.querySelector('.joy'));
  bindHold(document.getElementById('bA'), primaryAction); bindHold(document.getElementById('bB'), secondaryAction); bindHold(document.getElementById('bS'), standAction);
  GAME.attached = true; GAME.hudCache = {};
}

/* ---- Eventos de la simulación (efectos y sonido) ---- */
function onSimEvent(e, local) {
  const [, type] = e; const F = GAME.fx; const meR = NET.me;
  const nm = r => (S && S.players[r] ? S.players[r].name : '');
  switch (type) {
    case 'h': { const [, , r, x, y, val, combo, gold] = e; F.hearts(x, y, gold ? 12 : 7, gold ? ['#ffd23f', '#fff6b0', '#ffffff'] : undefined); ftext(x, upY(y, 6), '+' + val, gold ? '#ffd23f' : '#ff8fcf', gold ? 1.2 : 1, { life: 0.8 });
      sfx(gold ? 'dorado' : 'corazon'); GAME.squash[r] = 0.18;
      if (combo >= 3) { const p = r === meR ? GAME.me : GAME.remDisp; ftext(p.x, upY(p.y, 24), 'COMBO x' + combo, '#7dfcff', 0.9, { life: 0.7 }); sfx('combo', combo); }
      if (combo >= 5 && combo % 5 === 0) { ftext(x, upY(y, 16), '¡BONUS +2!', '#ffffff', 1, { life: 1 }); F.confetti(x, y, 16); }
      if (gold) F.sparkle(x, y, 10); break; }
    case 'pu': { const [, , r, pu, x, y] = e; F.ring(x, y, PU[pu].c, 18, 0.5); F.sparkle(x, y, 12, [PU[pu].c, '#ffffff']); ftext(x, upY(y, 10), PU[pu].n.toUpperCase(), PU[pu].c, 0.8, { life: 1.1 }); sfx('powerup');
      if (pu === 'freeze') { const t = other(r); const p = t === meR ? GAME.me : GAME.remDisp; F.burst(p.x, p.y, 16, ['#bff6ff', '#ffffff', '#6fd8ff'], { spd: 40, grav: 20 }); sfx('congelar'); }
      if (pu === 'shield') sfx('escudo'); break; }
    case 'blk': { const [, , r, x, y] = e; F.ring(x, y, '#7fd6ff', 16, 0.35); ftext(x, upY(y, 10), '¡BLOQUEADO!', '#7fd6ff', 0.8, { life: 0.8 }); sfx('bloqueo'); break; }
    case 'bomb': { const [, , r, x, y] = e; F.burst(x, y, 22, ['#3b8cff', '#9fd0ff', '#ffffff'], { spd: 55, grav: 80, up: 20 }); ftext(x, upY(y, 10), '-2 💦', '#9fd0ff', 1, { life: 0.9 }); sfx('bomba'); F.doShake(r === meR ? 5 : 2); GAME.hitT[r] = 0.25; if (r === meR) haptic(80); break; }
    case 'throw': { const [, , r, x, y] = e; if (r !== meR) { sfx('lanzar'); GAME.throwP[r] = 0.25; } if (S.players[r].ch === 'scary' && Math.random() < 0.2) { sfx('telefono'); ftext(x, upY(y, 24), '📞 ¿PELI DE TERROR FAVORITA?', '#ffffff', 0.55, { life: 1.4 }); } break; }
    case 'hit': { const [, , r, x, y, dmg, combo, k] = e; sfx('golpe'); GAME.hitT[r] = 0.2; F.doShake(r === meR ? 6 : 3);
      const cols = k === 'kiss' || k === 'pheart' ? ['#ff2a6a', '#ff8fcf', '#ffffff'] : k === 'laser' ? ['#ff4040', '#ffd23f', '#ffffff'] : k === 'tornado' ? ['#c07bff', '#ffffff', '#7dfcff'] : ['#ffffff', '#ffe6f0', '#ffd1e6'];
      F.burst(x, y, 16, cols, { spd: 50, grav: 50 }); ftext(x, upY(y, 12), '-' + (Math.round(dmg * 10) / 10), '#ff5a7a', 1, { life: 0.8 });
      if (combo >= 2) { const a = other(r); const p = a === meR ? GAME.me : GAME.remDisp; ftext(p.x, upY(p.y, 24), combo + ' HITS', '#ffd23f', 0.9, { life: 0.8 }); sfx('combo', combo); }
      if (r === meR) { haptic(60); F.doFlash('#ff2a6a', 0.25); } break; }
    case 'dodge': { const [, , r, x, y] = e; ftext(x, upY(y, 14), '¡ESQUIVÓ!', '#7dfcff', 0.8, { life: 0.7 }); F.sparkle(x, y, 8, ['#7dfcff', '#ffffff']); sfx('dash'); break; }
    case 'refl': { const [, , r, x, y] = e; F.ring(x, y, '#7fd6ff', 12, 0.3); sfx('reflejo'); break; }
    case 'cat': { const [, x, y] = e; F.burst(x, y, 10, ['#ff9a3c', '#ffffff'], { spd: 35 }); ftext(x, upY(y, 8), '¡MIAU!', '#ffb36b', 0.8, { life: 0.7 }); sfx('pop'); break; }
    case 'round': { const [, , w, n] = e; GAME.banner = { t: 2.2, txt: w ? (w === meR ? '¡GANASTE EL ROUND!' : '¡ROUND PARA ' + nm(w).toUpperCase() + '!') : '¡EMPATE!', col: w === meR ? '#ffd23f' : '#ff8fcf' }; sfx(w === meR ? 'ganar' : w ? 'perder' : 'nivel'); if (w === meR) F.confetti(80, 100, 50); break; }
    case 'stand': { const [, , r, a, x, y, ox, oy] = e; const c = charById(S.players[r].ch); GAME.standT[r] = 2.6; GAME.standA[r] = a;
      GAME.shout = { t: 1.8, txt: STAND_INFO[a].shout, sub: '「' + c.stand.n + '」', col: c.stand.c, r };
      F.doFlash(c.stand.c, 0.7); F.doShake(7); F.ring(x, y, c.stand.c, 40, 0.6); F.burst(x, y, 30, [c.stand.c, '#ffffff'], { spd: 70, grav: 0, shape: 'star' });
      sfx('stand'); setTimeout(() => sfx({ barrage: 'ora', freeze: 'congelar', shield: 'escudo', homing: 'powerup', laser: 'laser', tornado: 'tornado', boo: 'boo' }[a]), 250);
      if (a === 'boo') { GAME.booT = { t: 1.6, r: other(r) }; F.burst(ox, oy, 20, ['#ffffff', '#c8c8ff'], { spd: 60, grav: 0 }); ftext(ox, upY(oy, 22), '¡QUÉ SUSTO!', '#ffffff', 1, { life: 1.2 }); }
      if (a === 'freeze') GAME.gray = 2.6; haptic(120); break; }
  }
}

/* ---- Bucle por frame ---- */
function gameFrame(dt, ts) {
  if (!inAction() || !GAME.cv || !document.body.contains(GAME.cv)) return;
  const v = currentView(), kind = S.phase;
  if (!v) { drawWaiting(); return; }
  if (v.rid !== GAME.rid) { GAME.rid = v.rid; resetPositions(kind); GAME.lastTickCd = 99; }
  GAME.kind = kind;
  const f = (v.fx && v.fx[NET.me]) || {};
  const c = charById(S.players[NET.me].ch);
  // timers locales
  GAME.jump.cd -= dt; GAME.dash.cd -= dt; GAME.throwT -= dt;
  const wasAir = GAME.jump.t > 0; GAME.jump.t = Math.max(0, GAME.jump.t - dt);
  if (wasAir && GAME.jump.t === 0) { sfx('aterriza'); GAME.squash[NET.me] = 0.2; GAME.fx.dust(GAME.me.x, GAME.me.y + 11, 6); }
  GAME.dash.t = Math.max(0, GAME.dash.t - dt);
  for (const r of ['h', 'g']) { GAME.hitT[r] = Math.max(0, GAME.hitT[r] - dt); GAME.throwP[r] = Math.max(0, GAME.throwP[r] - dt); GAME.standT[r] = Math.max(0, GAME.standT[r] - dt); GAME.squash[r] *= Math.max(0, 1 - dt * 10); }
  GAME.gray = Math.max(0, GAME.gray - dt); if (GAME.booT) { GAME.booT.t -= dt; if (GAME.booT.t <= 0) GAME.booT = null; }
  // movimiento propio
  const locked = v.cd > 0 || v.p || f.freeze > 0 || f.stun > 0;
  let iv = inputVec(); if (flipView()) iv = { x: iv.x, y: -iv.y };
  let sp = 60 * (c.st.spd || 1) * (f.speed > 0 ? 1.55 : 1) * (GAME.jump.t > 0 ? 1.2 : 1);
  let mvx = iv.x * sp, mvy = iv.y * sp;
  if (GAME.dash.t > 0) { mvx = GAME.dash.dx * 190; mvy = GAME.dash.dy * 190; if (Math.random() < 0.6) GAME.trails.push({ x: GAME.me.x, y: GAME.me.y, life: 0.25, pose: 'walk1', face: GAME.face, ch: c.id }); }
  if (locked) { mvx = 0; mvy = 0; }
  const ox = GAME.me.x, oy = GAME.me.y;
  moveWithCollision(GAME.me, mvx * dt, mvy * dt, kind);
  const dist = Math.hypot(GAME.me.x - ox, GAME.me.y - oy);
  GAME.moving = dist > 0.05;
  if (Math.abs(mvx) > 1) GAME.face = mvx < 0 ? -1 : 1;
  if (GAME.moving) { GAME.walkT += dt; if (GAME.jump.t === 0 && GAME.dash.t === 0) { GAME.stepAcc += dist; if (GAME.stepAcc > 9) { GAME.stepAcc = 0; GAME.fx.dust(GAME.me.x - GAME.face * 3, GAME.me.y + 11, 2); sfx('paso'); } } }
  if (f.speed > 0 && GAME.moving && Math.random() < 0.4) GAME.trails.push({ x: GAME.me.x, y: GAME.me.y, life: 0.15, pose: 'walk' + (Math.floor(GAME.walkT * 10) % 4), face: GAME.face, ch: c.id });
  sendMyPos(false, dt);
  // remoto: interpolación suave
  const rp = NET.rpos, rd = GAME.remDisp; const a = Math.min(1, dt * 14);
  const rdx = rp.x - rd.x; rd.x += rdx * a; rd.y += (rp.y - rd.y) * a;
  if (Math.abs(rdx) > 0.3) GAME.remFace = rdx < 0 ? -1 : 1; else if (rp.f & 1) GAME.remFace = -1; else if (rp.f & 2) GAME.remFace = 1;
  if ((rp.f & 4) && !(GAME.remPrevF & 4)) { GAME.remJumpT = 0.45; sfx('brinco'); }
  if ((rp.f & 8) && !(GAME.remPrevF & 8)) sfx('dash');
  GAME.remPrevF = rp.f; GAME.remJumpT = Math.max(0, GAME.remJumpT - dt); if (rp.f & 2) GAME.remWalkT += dt;
  if ((rp.f & 8) && Math.random() < 0.6) GAME.trails.push({ x: rd.x, y: rd.y, life: 0.25, pose: 'walk1', face: GAME.remFace, ch: S.players[other(NET.me)].ch });
  // cuenta regresiva
  const cdi = Math.ceil(v.cd);
  if (v.cd > 0 && cdi !== GAME.lastTickCd && cdi <= 3) { sfx('cuenta'); GAME.lastTickCd = cdi; }
  if (v.cd <= 0 && GAME.lastTickCd !== 0 && GAME.lastTickCd !== 99) { sfx('ya'); GAME.lastTickCd = 0; GAME.goT = 0.8; }
  if (GAME.lastTickCd === 99 && v.cd > 0) GAME.lastTickCd = 98;
  GAME.goT = Math.max(0, (GAME.goT || 0) - dt);
  // tiempo acabándose
  if (v.cd <= 0 && v.t <= 5 && v.t > 0 && Math.ceil(v.t) !== GAME.lastT) { GAME.lastT = Math.ceil(v.t); sfx('ticktock'); }
  GAME.fx.update(dt);
  for (const t of GAME.trails) t.life -= dt; GAME.trails = GAME.trails.filter(t => t.life > 0);
  if (GAME.banner) { GAME.banner.t -= dt; if (GAME.banner.t <= 0) GAME.banner = null; }
  if (GAME.shout) { GAME.shout.t -= dt; if (GAME.shout.t <= 0) GAME.shout = null; }
  drawGame(v, dt, ts);
  updateHud(v);
}
function rectHit(x, y, r) { return x > r[0] - 7 && x < r[0] + r[2] + 7 && y > r[1] - 4 && y < r[1] + r[3] + 11; }
function moveWithCollision(p, dx, dy, kind) {
  const b = boundsOf(kind, NET.me); const obs = kind === 'race' ? (RACE_OBS[(S.act && S.act.theme) || 'race'] || []) : [];
  const air = GAME.jump.t > 0.08;
  let nx = Math.max(b[0], Math.min(b[1], p.x + dx));
  if (!air && obs.some(r => rectHit(nx, p.y, r))) nx = p.x;
  let ny = Math.max(b[2], Math.min(b[3], p.y + dy));
  if (!air && obs.some(r => rectHit(nx, ny, r))) ny = p.y;
  // si quedó adentro (aterrizó encima) lo empujamos afuera
  if (!air) for (const r of obs) if (rectHit(nx, ny, r)) { ny = r[1] + r[3] + 11.5 < b[3] ? r[1] + r[3] + 11.5 : r[1] - 4.5; }
  p.x = nx; p.y = ny;
}
function sendMyPos(force, dt = 0) {
  GAME.posAcc += dt; const fl = GAME.myFlags();
  if (force || fl !== GAME.lastFlags || GAME.posAcc > 0.05) {
    const moved = GAME.lastSentX !== GAME.me.x || GAME.lastSentY !== GAME.me.y;
    if (force || fl !== GAME.lastFlags || moved || performance.now() - GAME.lastPosSent > 400) {
      sendPos(GAME.me.x, GAME.me.y, fl); GAME.lastFlags = fl; GAME.lastSentX = GAME.me.x; GAME.lastSentY = GAME.me.y; GAME.lastPosSent = performance.now();
    }
    GAME.posAcc = 0;
  }
}

/* ---- Dibujo ---- */
function rr(x) { return Math.round(x * K) / K; }
function drawGame(v, dt, ts) {
  const g = GAME.g, F = GAME.fx, kind = S.phase, th = v.th || kind;
  g.setTransform(K, 0, 0, K, 0, 0);
  const sh = F.shake; if (sh > 0) g.translate(rr((Math.random() - 0.5) * sh), rr((Math.random() - 0.5) * sh));
  // fondo
  if (flipView()) { g.save(); g.translate(0, WORLD.H); g.scale(1, -1); g.drawImage(getBg(th), 0, 0); g.restore(); } else g.drawImage(getBg(th), 0, 0);
  const t = ts / 1000;
  if (th === 'race') drawFireflies(g, dt, t);
  if (th === 'final') drawFireworks(g, dt);
  if (th === 'fight') { g.globalAlpha = 0.12 + 0.05 * Math.sin(t * 2); g.fillStyle = '#ffd86b'; g.beginPath(); g.arc(80, 110, 70, 0, 7); g.fill(); g.globalAlpha = 1; }
  // obstáculos
  if (kind === 'race') for (const o of (RACE_OBS[th] || [])) drawObstacle(g, o, th);
  // gatito
  if (kind === 'fight' && v.cat) { const age = isAuth() ? 0 : Math.min(0.2, (performance.now() - GAME.tickAt) / 1000); const cx = v.cat[0] + v.cat[1] * age; const cs = catSprite(Math.floor(t * 3) % 2); g.save(); g.translate(rr(cx), rr(fy(110))); if (v.cat[1] < 0) g.scale(-1, 1); g.drawImage(cs, -8, -4); g.restore(); g.font = `${8 / K}px "Press Start 2P"`; g.fillStyle = '#ffffffaa'; g.textAlign = 'center'; if (Math.floor(t) % 4 === 0) g.fillText('z', cx + 6, fy(110) - 7 - (t % 1) * 3); }
  // objetos
  const age = isAuth() ? 0 : Math.min(0.25, (performance.now() - GAME.tickAt) / 1000);
  const seen = new Set();
  for (const it of v.it || []) {
    const [id, k, x, y, vx, vy, pu] = it; seen.add('i' + id);
    const tx = x + vx * age, ty = y + vy * age; const d = smooth('i' + id, tx, ty, dt);
    const yy = fy(d.y);
    if (k === 'pu') { const s = puIcon(pu); const bob = Math.sin(t * 6 + id) * 1.5; g.globalAlpha = 0.35; g.fillStyle = PU[pu].c; g.beginPath(); g.arc(rr(d.x), rr(yy + bob), 9 + Math.sin(t * 8) * 1, 0, 7); g.fill(); g.globalAlpha = 1; g.drawImage(s, rr(d.x - s.width / 2), rr(yy - s.height / 2 + bob)); }
    else { const s = item(k === 'gold' ? 'gold' : k === 'bomb' ? 'bomb' : 'heart'); const pulse = k === 'gold' ? 1 + Math.sin(t * 10) * 0.08 : 1; g.save(); g.translate(rr(d.x), rr(yy)); g.scale(pulse, pulse); g.drawImage(s, -s.width / 2, -s.height / 2); g.restore(); if (k === 'gold' && Math.random() < 0.15) F.sparkle(d.x + rnd(-4, 4), d.y + rnd(-4, 4), 1); }
  }
  // rayos
  for (const b of v.bm || []) { const [x, o, bt, warm, dur] = b; const on = bt > warm; g.globalAlpha = on ? 0.9 : 0.3 + 0.3 * Math.sin(t * 40); const w = on ? 8 + Math.sin(t * 50) * 2 : 2; g.fillStyle = '#ff2a2a'; g.fillRect(rr(x - w / 2), 0, w, WORLD.H); if (on) { g.fillStyle = '#ffffff'; g.fillRect(rr(x - w / 6), 0, w / 3, WORLD.H); } g.globalAlpha = 1; }
  // jugadores ordenados por y
  const players = [
    { r: NET.me, x: GAME.me.x, y: GAME.me.y, face: GAME.face, moving: GAME.moving, walkT: GAME.walkT, air: GAME.jump.t, dash: GAME.dash.t > 0 },
    { r: other(NET.me), x: GAME.remDisp.x, y: GAME.remDisp.y, face: GAME.remFace, moving: !!(NET.rpos.f & 2), walkT: GAME.remWalkT, air: GAME.remJumpT, dash: !!(NET.rpos.f & 8) },
  ].sort((a, b) => fy(a.y) - fy(b.y));
  for (const tr of GAME.trails) { g.globalAlpha = tr.life * 2; const s = tinted(charSprite(tr.ch, tr.pose), '#7dfcff'); g.save(); g.translate(rr(tr.x), rr(fy(tr.y))); g.scale(tr.face, 1); g.drawImage(s, -11, -13); g.restore(); }
  g.globalAlpha = 1;
  for (const p of players) drawPlayer(g, p, v, t);
  // proyectiles
  for (const pr of v.pr || []) {
    const [id, k, x, y, vx, vy, o] = pr; seen.add('p' + id);
    const d = smooth('p' + id, x + vx * age, y + vy * age, dt); const yy = fy(d.y);
    if (k === 'tornado') { drawTornado(g, d.x, yy, t); if (Math.random() < 0.5) F.burst(d.x, d.y, 1, ['#c07bff', '#ffffff'], { spd: 30, grav: 0, life: 0.3 }); continue; }
    const s = item(k === 'kiss' ? 'kiss' : k === 'pheart' ? 'pheart' : k === 'fist' ? 'heart' : k === 'phone' ? 'phone' : 'pillow');
    g.save(); g.translate(rr(d.x), rr(yy)); if (k === 'pillow' || k === 'phone') g.rotate(Math.sin(t * 12 + id) * 0.4); if (k === 'fist') g.scale(0.8, 0.8);
    g.drawImage(s, -s.width / 2, -s.height / 2); g.restore();
    if (Math.random() < 0.3) F.burst(d.x, d.y, 1, k === 'kiss' || k === 'pheart' ? ['#ff8fcf'] : ['#ffffff'], { spd: 6, grav: 0, life: 0.25 });
  }
  for (const k of GAME.disp.keys()) if (!seen.has(k)) GAME.disp.delete(k);
  // partículas
  drawFxFlipped(g, F);
  // filtros
  if (GAME.gray > 0) { g.globalAlpha = Math.min(0.55, GAME.gray); g.fillStyle = '#20183a'; g.fillRect(0, 0, WORLD.W, WORLD.H); g.globalAlpha = 1; }
  if (F.flash > 0) { g.globalAlpha = F.flash; g.fillStyle = F.flashCol; g.fillRect(0, 0, WORLD.W, WORLD.H); g.globalAlpha = 1; }
  g.setTransform(K, 0, 0, K, 0, 0);
  // textos grandes
  if (v.cd > 0) { const n = Math.ceil(v.cd); if (n <= 3) bigText(g, String(n), 80, 100, 3.2 - (v.cd % 1) * 0.8, '#ffd23f'); else bigText(g, '¡LISTOS!', 80, 100, 1.4, '#ff8fcf'); if (v.round > 1 || kind === 'fight') smallText(g, kind === 'fight' ? 'ROUND ' + v.round : '', 80, 70, '#ffffff'); }
  else if (GAME.goT > 0) bigText(g, '¡YA!', 80, 100, 2 + GAME.goT, '#7dff9a');
  if (GAME.banner) bigText(g, GAME.banner.txt, 80, 96, 0.9, GAME.banner.col);
  if (GAME.shout) { const s = GAME.shout; const k = Math.min(1, (1.8 - s.t) * 6); g.globalAlpha = Math.min(1, s.t * 3); g.fillStyle = '#000000aa'; g.fillRect(0, 80, WORLD.W, 36); bigText(g, s.txt, 80 + (1 - k) * 60, 94, 0.85, s.col); smallText(g, s.sub, 80, 108, '#ffffff'); g.globalAlpha = 1; }
  if (v.p) { g.fillStyle = '#000000aa'; g.fillRect(0, 90, WORLD.W, 30); smallText(g, 'PAUSA: ESPERANDO SEÑAL...', 80, 105, '#ffffff'); }
}
function drawFxFlipped(g, F) {
  if (!flipView()) { F.draw(g, K); return; }
  // reflejamos solo posiciones (no los textos)
  const P = F.p, T = F.t, Rg = F.rings;
  const sp = P.map(p => p.y), st = T.map(x => x.y), sr = Rg.map(x => x.y);
  P.forEach(p => p.y = WORLD.H - p.y); T.forEach(x => x.y = WORLD.H - x.y); Rg.forEach(x => x.y = WORLD.H - x.y);
  F.draw(g, K);
  P.forEach((p, i) => p.y = sp[i]); T.forEach((x, i) => x.y = st[i]); Rg.forEach((x, i) => x.y = sr[i]);
}
function smooth(key, x, y, dt) { let d = GAME.disp.get(key); if (!d || Math.hypot(d.x - x, d.y - y) > 40) { d = { x, y }; GAME.disp.set(key, d); } else { const a = Math.min(1, dt * 18); d.x += (x - d.x) * a; d.y += (y - d.y) * a; } return d; }
function bigText(g, s, x, y, sc, col) { g.font = `${(16 * sc / K).toFixed(2)}px "Press Start 2P", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1a0a2a'; g.fillText(s, x + 1, y + 1); g.fillText(s, x - 0.4, y + 1); g.fillStyle = col; g.fillText(s, x, y); }
function smallText(g, s, x, y, col) { g.font = `${(8 / K).toFixed(2)}px "Press Start 2P", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1a0a2a'; g.fillText(s, x + 0.6, y + 0.6); g.fillStyle = col; g.fillText(s, x, y); }
function drawPlayer(g, p, v, t) {
  const pl = S.players[p.r]; if (!pl) return; const c = charById(pl.ch); const f = (v.fx && v.fx[p.r]) || {};
  const y0 = fy(p.y); const hop = p.air > 0 ? Math.sin(Math.PI * (1 - p.air / 0.45)) * 11 : 0;
  // sombra
  g.globalAlpha = 0.35; g.fillStyle = '#000'; g.beginPath(); g.ellipse(rr(p.x), rr(y0 + 11), 7 - hop * 0.2, 2.2, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  // stand detrás
  if (GAME.standT[p.r] > 0 || f.stand > 0) {
    const st = standSprite(c.id), k = GAME.standT[p.r]; const appear = Math.min(1, (2.6 - k) * 4);
    g.globalAlpha = 0.75 * Math.min(1, k * 2 + 0.2); const sc = 1.6 * appear; g.save(); g.translate(rr(p.x - p.face * 6), rr(y0 - 10 + Math.sin(t * 4) * 1.5)); g.scale(sc * p.face, sc); g.drawImage(st, -11, -13); g.restore(); g.globalAlpha = 1;
    g.font = `${(10 / K).toFixed(2)}px sans-serif`; g.fillStyle = c.stand.c; g.textAlign = 'center';
    for (let i = 0; i < 3; i++) g.fillText('ゴ', rr(p.x + 14 + i * 3), rr(y0 - 18 + i * 6 - (t * 8 % 4)));
  }
  // pose
  let pose;
  const hit = GAME.hitT[p.r] > 0 || f.stun > 0;
  if (hit) pose = 'hit';
  else if (GAME.standT[p.r] > 1.6) pose = 'cast';
  else if (GAME.throwP[p.r] > 0) pose = 'throw';
  else if (p.air > 0) pose = 'jump';
  else if (v.cd > 0 && GAME.banner) pose = 'win' + (Math.floor(t * 4) % 2);
  else if (p.moving && !(f.freeze > 0)) pose = 'walk' + (Math.floor(p.walkT * 10) % 4);
  else pose = (Math.floor(t * 2) % 2 ? 'idle1' : 'idle0');
  if (pose.startsWith('idle') && (t + (p.r === 'h' ? 0 : 1.3)) % 3.2 < 0.12) pose = 'blink';
  let spr = charSprite(c.id, pose);
  if (GAME.hitT[p.r] > 0 && Math.floor(t * 30) % 2) spr = charWhite(c.id, pose);
  if (f.inv > 0 && Math.floor(t * 20) % 2) g.globalAlpha = 0.5;
  const sq = GAME.squash[p.r]; const sx = 1 + sq * 0.8, sy = 1 - sq; // squash & stretch
  g.save(); g.translate(rr(p.x), rr(y0 + 13 - hop)); g.scale(p.face * sx, sy); g.drawImage(spr, -11, -26); g.restore(); g.globalAlpha = 1;
  const cy = y0 - hop;
  // efectos encima
  if (f.freeze > 0) { g.globalAlpha = 0.55; g.fillStyle = '#9fe9ff'; g.fillRect(rr(p.x - 10), rr(cy - 13), 20, 26); g.globalAlpha = 0.9; g.fillStyle = '#ffffff'; g.fillRect(rr(p.x - 8), rr(cy - 11), 2, 8); g.globalAlpha = 1; }
  if (f.shield > 0) { g.globalAlpha = 0.35 + 0.15 * Math.sin(t * 10); g.strokeStyle = '#7fd6ff'; g.lineWidth = 1.2; g.beginPath(); g.arc(rr(p.x), rr(cy), 15, 0, 7); g.stroke(); g.fillStyle = '#7fd6ff'; g.globalAlpha *= 0.4; g.fill(); g.globalAlpha = 1; }
  if (f.stun > 0) { for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; drawStar(g, p.x + Math.cos(a) * 8, cy - 16 + Math.sin(a) * 2); } }
  if (f.mag > 0 || f.homing > 0) { g.globalAlpha = 0.25; g.strokeStyle = '#ff5a5a'; g.beginPath(); g.arc(rr(p.x), rr(cy), 20 + (t * 30 % 10), 0, 7); g.stroke(); g.globalAlpha = 1; }
  if (f.x2 > 0) smallText(g, 'x2', p.x + 12, cy - 14, '#ff6fa8');
  if (f.triple > 0) smallText(g, 'x3', p.x + 12, cy - 14, '#ffb800');
  if (f.speed > 0 && p.moving) { g.fillStyle = '#ffd23f'; for (let i = 0; i < 3; i++) g.fillRect(rr(p.x - p.face * (12 + i * 3)), rr(cy - 4 + i * 4), 4, 0.7); }
  if (GAME.booT && GAME.booT.r === p.r && GAME.booT.t > 0) { const k = GAME.booT.t; const sc = 1.2 + (1.6 - k) * 0.6; g.globalAlpha = Math.min(1, k * 1.5) * 0.85; const ms = charSprite('scary', 'cast'); g.save(); g.translate(rr(p.x + 10), rr(cy - 6 + Math.sin(t * 30) * 0.6)); g.scale(sc, sc); g.drawImage(ms, -11, -13); g.restore(); g.globalAlpha = 1; }
  // marcador "tú"
  if (p.r === NET.me) { const ay = cy - 19 + Math.sin(t * 5) * 1; g.fillStyle = '#ffd23f'; g.fillRect(rr(p.x - 2), rr(ay), 5, 1); g.fillRect(rr(p.x - 1), rr(ay + 1), 3, 1); g.fillRect(rr(p.x), rr(ay + 2), 1, 1); }
  else { smallText(g, (pl.name || '').slice(0, 8), p.x, cy - 19, '#ffd1e6'); }
}
function drawStar(g, x, y) { g.fillStyle = '#ffd23f'; g.fillRect(rr(x - 1.5), rr(y), 3, 1); g.fillRect(rr(x - 0.5), rr(y - 1), 1, 3); }
function drawTornado(g, x, y, t) {
  for (let i = 0; i < 7; i++) { const w = 4 + i * 2.2, yy = y + 8 - i * 3; g.globalAlpha = 0.8; g.fillStyle = i % 2 ? '#c07bff' : '#e6d0ff'; g.fillRect(rr(x - w / 2 + Math.sin(t * 15 + i) * 2), rr(yy), w, 2); }
  g.globalAlpha = 1; if (Math.floor(t * 20) % 3 === 0) { g.fillStyle = '#7dfcff'; g.fillRect(rr(x + rnd(-8, 8)), rr(y + rnd(-8, 8)), 1, 4); }
}
function drawObstacle(g, o, th) {
  const [x, y0, w, h] = o; const y = flipView() ? WORLD.H - y0 - h : y0;
  if (th === 'final') { g.fillStyle = '#ff5a9a'; g.fillRect(x, y, w, h); g.fillStyle = '#ffd23f'; g.fillRect(x + w / 2 - 1, y, 2, h); g.fillRect(x, y + h / 2 - 1, w, 2); g.fillStyle = '#ffffff55'; g.fillRect(x, y, w, 2); g.strokeStyle = OUTLINE; g.lineWidth = 0.6; g.strokeRect(x, y, w, h); }
  else { g.fillStyle = '#b5623a'; g.fillRect(x + 2, y + 4, w - 4, h - 4); g.fillStyle = '#8a4526'; g.fillRect(x + 1, y + 3, w - 2, 2); g.fillStyle = '#3fae5a'; g.fillRect(x, y - 3, w, 6); g.fillStyle = '#5fd47a'; for (let i = 0; i < w; i += 4) g.fillRect(x + i, y - 4, 2, 2); g.fillStyle = '#ff8fcf'; g.fillRect(x + 3, y - 5, 2, 2); g.fillRect(x + w - 6, y - 4, 2, 2); g.strokeStyle = OUTLINE; g.lineWidth = 0.6; g.strokeRect(x + 2, y + 4, w - 4, h - 4); }
}
function drawFireflies(g, dt, t) {
  if (GAME.flies.length < 14) GAME.flies.push({ x: Math.random() * 160, y: 50 + Math.random() * 160, p: Math.random() * 6 });
  for (const f of GAME.flies) { f.x += Math.sin(t + f.p) * 6 * dt; f.y += Math.cos(t * 0.7 + f.p) * 5 * dt; const a = 0.5 + 0.5 * Math.sin(t * 3 + f.p); g.globalAlpha = a; g.fillStyle = '#eaff7a'; g.fillRect(rr(f.x), rr(fy(f.y)), 1, 1); g.globalAlpha = a * 0.3; g.fillRect(rr(f.x - 1), rr(fy(f.y) - 1), 3, 3); }
  g.globalAlpha = 1;
}
function drawFireworks(g, dt) {
  if (Math.random() < dt * 1.2) { const x = 20 + Math.random() * 120, y = 10 + Math.random() * 40, c = ['#ff3d8b', '#ffd23f', '#5ad1ff', '#7dff9a', '#c07bff'][Math.floor(Math.random() * 5)]; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; GAME.fireworks.push({ x, y, vx: Math.cos(a) * 22, vy: Math.sin(a) * 22, life: 1, c }); } }
  for (const p of GAME.fireworks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 12 * dt; p.vx *= 0.98; p.life -= dt; g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.c; g.fillRect(rr(p.x), rr(p.y), 1, 1); }
  g.globalAlpha = 1; GAME.fireworks = GAME.fireworks.filter(p => p.life > 0);
}
function drawWaiting() {
  const g = GAME.g; if (!g) return; g.setTransform(K, 0, 0, K, 0, 0); g.fillStyle = '#0b0628'; g.fillRect(0, 0, WORLD.W, WORLD.H);
  smallText(g, 'CONECTANDO...', 80, 110, '#ffd1e6');
}

/* ---- HUD ---- */
function updateHud(v) {
  const hc = GAME.hudCache || (GAME.hudCache = {});
  const set = (id, prop, val) => { const k = id + prop; if (hc[k] === val) return; hc[k] = val; const el = document.getElementById(id); if (!el) return; if (prop === 'text') el.textContent = val; else if (prop === 'w') el.style.width = val; else if (prop === 'cls') el.className = val; else if (prop === 'html') el.innerHTML = val; };
  const me = NET.me, o = other(me);
  set('hT', 'text', v.cd > 0 ? '--' : String(Math.ceil(v.t)));
  set('hT', 'cls', 'htime' + (v.t <= 5 && v.cd <= 0 ? ' warn' : ''));
  for (const [r, side] of [[me, 'L'], [o, 'R']]) {
    if (S.phase === 'race') { set('hV' + side, 'text', '💖 ' + v.got[r]); }
    else { set('hV' + side, 'html', '<span class="hpb"><i style="width:' + Math.max(0, v.hp[r] / v.mhp * 100) + '%"></i></span>'); set('hW' + side, 'text', '★'.repeat(v.wins[r]) + '☆'.repeat(Math.max(0, Math.ceil((S.act.bestOf || 3) / 2) - v.wins[r]))); }
    if (S.mode === 'stand') { const chg = v.ch[r] || 0; set('hC' + side, 'w', chg + '%'); set('hCb' + side, 'cls', 'chg' + (chg >= 100 ? ' full' : '')); }
    const fx = (v.fx && v.fx[r]) || {}; const icons = Object.keys(fx).filter(k => PU[k] && fx[k] > 0).map(k => PU[k].i).join('') + (fx.stun > 0 ? '💫' : '');
    set('hP' + side, 'text', icons);
  }
  if (S.mode === 'stand') { const full = (v.ch[me] || 0) >= 100; set('bS', 'cls', 'abtn stand' + (full ? ' ready' : '')); }
  const fx = (v.fx && v.fx[me]) || {};
  set('bB', 'cls', 'abtn sec' + ((S.phase === 'fight' ? GAME.dash.cd : GAME.jump.cd) > 0 ? ' cool' : ''));
}
