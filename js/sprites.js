'use strict';
/* ====== Pixel art: personajes animados, objetos, fondos ====== */
const SPR = { cache: new Map() };
const OUTLINE = '#160c2a';
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; }
// Dibuja un arreglo de strings con paleta
function pix(g, rows, pal, x = 0, y = 0) {
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) {
    const col = pal[rows[r][c]]; if (!col) continue; g.fillStyle = col; g.fillRect(x + c, y + r, 1, 1);
  }
}
// Agrega contorno de 1px alrededor de lo pintado
function outlined(src, col = OUTLINE) {
  const [c, g] = mkCanvas(src.width + 2, src.height + 2);
  const [s, sg] = mkCanvas(src.width, src.height);
  sg.drawImage(src, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = col; sg.fillRect(0, 0, s.width, s.height);
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(s, dx, dy);
  g.drawImage(src, 1, 1);
  return c;
}
function tinted(src, col, alpha = 1) {
  const [c, g] = mkCanvas(src.width, src.height);
  g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.globalAlpha = alpha; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  return c;
}

/* ---- Personajes (20x24 + contorno = 22x26) ---- */
// poses: idle0 idle1 blink walk0..3 hit win0 win1 throw jump cast
function paintChar(g, c, pose) {
  const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const walkF = pose.startsWith('walk') ? +pose[4] : -1;
  const bob = (pose === 'idle1' || walkF === 1 || walkF === 3 || pose === 'win1') ? 1 : 0;
  const girl = c.base === 'girl', hero = !!c.hero;
  const skin = c.skin, hand = c.base === 'omni' ? c.top2 : (c.base === 'patria' ? c.top : skin);
  // capa
  if (c.cape) {
    const fl = walkF >= 0 ? (walkF % 2 ? 1 : 0) : 0;
    for (let i = 0; i < 10; i++) {
      const col = c.cape2 && i % 2 ? c.cape2 : c.cape;
      R(5 - (i > 5 ? fl : 0), 11 + bob + i, 10 + (i > 5 ? fl * 2 : 0), 1, col);
    }
  }
  // pelo largo atrás
  if (girl) R(4, 5 + bob, 12, c.goth ? 13 : 11, c.hair);
  if (c.base === 'scary') R(3, 3 + bob, 14, 12, c.hair); // capucha atrás
  // piernas
  const leg = girl ? skin : c.bot;
  const jump = pose === 'jump';
  const L = { h: 4, s: 22 }, Rr = { h: 4, s: 22 };
  if (walkF === 1 || jump) { L.h = 3; L.s = 21; }
  if (walkF === 3 || jump) { Rr.h = 3; Rr.s = 21; }
  R(7, 18, 2, L.h, leg); R(11, 18, 2, Rr.h, leg);
  R(6, L.s, 3, 2, c.shoe); R(11, Rr.s, 3, 2, c.shoe);
  if (girl) { R(7, 18, 2, 1, c.bot); R(11, 18, 2, 1, c.bot); }
  // torso
  const ty = 12 + bob;
  R(6, ty, 8, 6, c.top);
  if (girl) { R(5, ty + 4, 10, 3, c.bot); R(5, ty + 6, 10, 1, c.top2); R(8, ty, 4, 1, c.top2); }
  else if (c.base === 'omni') { R(6, ty + 4, 8, 1, c.top2); R(9, ty + 1, 2, 2, c.top2); }
  else if (c.base === 'patria') { R(6, ty, 2, 1, c.top2); R(12, ty, 2, 1, c.top2); R(9, ty + 1, 2, 2, c.top2); R(6, ty + 4, 8, 1, '#ffd23f'); }
  else if (c.base === 'scary') { R(5, ty + 2, 10, 4, c.top); R(4, ty + 4, 12, 3, c.top); R(4, ty + 6, 12, 1, c.top2); R(9, ty, 2, 4, c.top2); }
  else if (c.emo) { R(6, ty + 2, 8, 1, c.top2); R(6, ty + 4, 8, 1, c.top2); }
  else { R(8, ty, 4, 1, c.top2); R(6, ty + 5, 8, 1, c.top2); }
  // brazos
  const arm = (side, mode) => {
    const x = side < 0 ? 5 : 14;
    if (mode === 'up') { const ax = side < 0 ? 4 : 15; R(ax, ty - 5, 1, 5, c.top); R(ax, ty - 6, 1, 1, hand); }
    else if (mode === 'out') { const ax = side < 0 ? 3 : 15; R(ax, ty + 1, 3, 1, c.top); R(side < 0 ? 2 : 18, ty + 1, 1, 1, hand); }
    else if (mode === 'fwd') { R(x, ty, 1, 2, c.top); R(side < 0 ? 4 : 15, ty - 2, 1, 2, c.top); R(side < 0 ? 4 : 15, ty - 3, 1, 1, hand); }
    else { const sw = mode === 'a' ? -1 : mode === 'b' ? 1 : 0; R(x, ty, 1, 4 + sw, c.top); R(x, ty + 4 + sw, 1, 1, hand); }
  };
  if (pose.startsWith('win') || pose === 'jump') { arm(-1, 'up'); arm(1, 'up'); }
  else if (pose === 'hit') { arm(-1, 'out'); arm(1, 'out'); }
  else if (pose === 'throw' || pose === 'cast') { arm(-1, 'n'); arm(1, 'fwd'); }
  else if (walkF >= 0) { arm(-1, walkF === 0 ? 'a' : walkF === 2 ? 'b' : 'n'); arm(1, walkF === 0 ? 'b' : walkF === 2 ? 'a' : 'n'); }
  else { arm(-1, 'n'); arm(1, 'n'); }
  // cabeza
  const hy = bob;
  R(5, 4 + hy, 10, 8, skin); R(6, 12 + hy, 8, 0, skin);
  if (c.base !== 'scary') {
  // ojos
  const eye = c.base === 'scary' ? '#4b2d8a' : (c.base === 'patria' ? '#2a5cad' : '#1a1030');
  const ey = 7 + hy;
  if (pose === 'hit') { for (const ex of [7, 11]) { R(ex, ey, 1, 1, eye); R(ex + 1, ey + 1, 1, 1, eye); R(ex + 1, ey, 1, 1, eye); R(ex, ey + 1, 1, 1, eye); } }
  else if (pose.startsWith('win')) { for (const ex of [7, 11]) { R(ex, ey + 1, 1, 1, eye); R(ex + 1, ey, 1, 1, eye); } }
  else if (pose === 'blink') { R(7, ey + 1, 2, 1, eye); R(11, ey + 1, 2, 1, eye); }
  else {
    const ec = (pose === 'cast' && c.stand.a === 'laser') ? '#ff2020' : eye;
    R(7, ey, 2, 2, ec); R(11, ey, 2, 2, ec); R(7, ey, 1, 1, '#ffffff'); R(11, ey, 1, 1, '#ffffff');
    if (c.goth || c.base === 'scary') { R(6, ey, 1, 1, eye); R(13, ey, 1, 1, eye); }
  }
  // cachetes y boca
  R(6, 9 + hy, 1, 1, '#ff8fa3'); R(13, 9 + hy, 1, 1, '#ff8fa3');
  const mouth = c.lips || (c.base === 'scary' ? '#9a3b6a' : '#c2185b');
  if (c.base === 'omni') { R(7, 9 + hy, 6, 1, c.hair); R(7, 10 + hy, 1, 1, c.hair); R(12, 10 + hy, 1, 1, c.hair); if (pose.startsWith('win') || pose === 'hit') R(9, 10 + hy, 2, 1, mouth); }
  else if (pose.startsWith('win') || pose === 'hit') R(9, 10 + hy, 2, 2, mouth);
  else if (c.base === 'patria') R(8, 10 + hy, 4, 1, '#ffffff');
  else R(9, 10 + hy, 2, 1, mouth);
  }
  // pelo
  const H = c.hair;
  if (c.base === 'scary') {
    // capucha negra + máscara blanca alargada que grita
    R(4, 1 + hy, 12, 11, H); R(5, 0 + hy, 10, 1, H); R(3, 4 + hy, 1, 8, H); R(16, 4 + hy, 1, 8, H);
    R(7, 2 + hy, 6, 10, skin); R(6, 3 + hy, 8, 7, skin); R(8, 12 + hy, 4, 1, skin);
    const mk = '#0c0c10';
    if (pose === 'hit') { R(7, 5 + hy, 2, 1, mk); R(11, 5 + hy, 2, 1, mk); }
    else { R(7, 5 + hy, 2, 3, mk); R(11, 5 + hy, 2, 3, mk); R(8, 4 + hy, 1, 1, mk); R(11, 4 + hy, 1, 1, mk); }
    R(9, 8 + hy, 2, pose.startsWith('win') || pose === 'cast' ? 4 : 3, mk); R(8, 9 + hy, 1, 1, '#d8d8d4'); R(11, 9 + hy, 1, 1, '#d8d8d4');
  } else if (girl) {
    R(5, 1 + hy, 10, 2, H); R(4, 2 + hy, 12, 3, H);
    if (c.goth) R(5, 4 + hy, 10, 2, H); else { R(5, 4 + hy, 4, 1, H); R(11, 4 + hy, 4, 1, H); }
    R(3, 5 + hy, 2, 10, H); R(15, 5 + hy, 2, 10, H);
    if (c.bow) { R(12, 0 + hy, 4, 2, c.bow); R(13, 0 + hy, 2, 2, '#ff6fa8'); }
    if (c.goth) { R(4, 1 + hy, 2, 1, '#5b2a86'); R(14, 1 + hy, 2, 1, '#5b2a86'); }
  } else if (c.base === 'patria') {
    R(5, 1 + hy, 10, 2, H); R(4, 2 + hy, 12, 2, H); R(5, 4 + hy, 3, 1, H); R(12, 4 + hy, 3, 1, H); R(4, 4 + hy, 1, 3, H); R(15, 4 + hy, 1, 3, H); R(6, 0 + hy, 6, 1, H);
  } else if (c.base === 'omni') {
    R(5, 1 + hy, 10, 2, H); R(4, 2 + hy, 12, 2, H); R(4, 4 + hy, 1, 3, H); R(15, 4 + hy, 1, 3, H);
  } else if (c.emo) {
    R(5, 1 + hy, 10, 2, H); R(4, 2 + hy, 12, 3, H); R(5, 4 + hy, 6, 3, H); R(4, 5 + hy, 1, 4, H); R(15, 5 + hy, 1, 3, H);
  } else {
    R(5, 1 + hy, 10, 2, H); R(4, 2 + hy, 12, 3, H); R(5, 4 + hy, 4, 1, H); R(11, 4 + hy, 3, 1, H); R(4, 5 + hy, 1, 3, H); R(15, 5 + hy, 1, 3, H);
  }
}
const POSES = ['idle0', 'idle1', 'blink', 'walk0', 'walk1', 'walk2', 'walk3', 'hit', 'win0', 'win1', 'throw', 'jump', 'cast'];
function charSprite(id, pose) {
  const k = id + '|' + pose; let s = SPR.cache.get(k);
  if (!s) { const c = charById(id); const [cv, g] = mkCanvas(20, 24); paintChar(g, c, pose); s = outlined(cv); SPR.cache.set(k, s); }
  return s;
}
function charWhite(id, pose) { const k = id + '|' + pose + '|w'; let s = SPR.cache.get(k); if (!s) { s = tinted(charSprite(id, pose), '#ffffff'); SPR.cache.set(k, s); } return s; }
function standSprite(id) {
  const k = id + '|stand'; let s = SPR.cache.get(k);
  if (!s) {
    const c = charById(id); const base = charSprite(id, 'cast');
    const [cv, g] = mkCanvas(base.width, base.height);
    g.globalAlpha = 0.85; g.drawImage(tinted(base, c.stand.c), 0, 0);
    g.globalAlpha = 0.35; g.drawImage(tinted(base, '#ffffff'), 0, 0); g.globalAlpha = 1;
    g.fillStyle = '#ffffff'; g.fillRect(8, 8, 2, 1); g.fillRect(12, 8, 2, 1);
    s = cv; SPR.cache.set(k, s);
  }
  return s;
}
// Retrato para selección (canvas grande)
function portrait(id, scale = 4, pose = 'idle0') {
  const s = charSprite(id, pose); const [c, g] = mkCanvas(s.width * scale, s.height * scale);
  g.drawImage(s, 0, 0, c.width, c.height); return c;
}

/* ---- Objetos ---- */
const ITEM_DEFS = {
  heart: [['.RR.RR.', 'RwRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'], { R: '#ff3d8b', w: '#ffd1e6' }],
  gold: [['.YY.YY.', 'YwYYYYY', 'YYYYYYY', '.YYYYY.', '..YYY..', '...Y...'], { Y: '#ffd23f', w: '#fffbe0' }],
  kiss: [['.R.R.', 'RRRRR', 'RwRRR', '.RRR.'], { R: '#ff2a6a', w: '#ffc2d6' }],
  pheart: [['RR.RR', 'RRRRR', '.RRR.', '..R..'], { R: '#ff6fa8' }],
  pillow: [['.WWWWWWW.', 'WWWWWWWWW', 'WWWPWPWWW', 'WWWWWWWWW', '.WWWWWWW.'], { W: '#ffffff', P: '#ffb3d1' }],
  bomb: [['...k...', '..BBB..', '.BwBBB.', 'BwBBBBB', 'BBBBBBB', '.BBBBB.', '..BBB..'], { B: '#3b8cff', w: '#cfe6ff', k: '#ffffff' }],
  box: [['RRRYRRR', 'RRRYRRR', 'YYYYYYY', 'RRRYRRR', 'RRRYRRR', 'RRRYRRR'], { R: '#ff5a9a', Y: '#ffd23f' }],
  mag: [['ww...ww', 'RR...RR', 'RR...RR', 'RR...RR', 'RRR.RRR', '.RRRRR.', '..RRR..'], { R: '#ff4a4a', w: '#dddddd' }],
  shield: [['BBBBBBB', 'BwwBBBB', 'BwBBBBB', 'BBBBBBB', '.BBBBB.', '..BBB..', '...B...'], { B: '#3fb6ff', w: '#e6f7ff' }],
  speed: [['...YY..', '..YY...', '.YYYYY.', '...YY..', '..YY...', '.YY....', 'Y......'], { Y: '#ffd23f' }],
  freeze: [['...C...', '.C.C.C.', '..CCC..', 'CCCwCCC', '..CCC..', '.C.C.C.', '...C...'], { C: '#8fe9ff', w: '#ffffff' }],
  x2: [['P.P.PPP', '.P....P', 'P.P.PPP', '....P..', '....PPP'], { P: '#ff6fa8' }],
  heal: [['.RR.RR.', 'RRRwRRR', 'RRwwwRR', '.RRwRR.', '..RRR..', '...R...'], { R: '#ff6f9a', w: '#ffffff' }],
  triple: [['Y..Y..Y', 'YY.Y.YY', '.YYYYY.', '...Y...', '...Y...'], { Y: '#ffb800' }],
  phone: [['KKKKK', 'KggGK', 'KgGgK', 'KGggK', 'KKKKK', 'KwKwK', 'KKKKK'], { K: '#1a1a22', g: '#7dfcff', G: '#bff6ff', w: '#888899' }],
  flower: [['.P.', 'PYP', '.P.', '.G.'], { P: '#ff8fcf', Y: '#ffd23f', G: '#3fae5a' }],
};
function item(k) { const key = 'it|' + k; let s = SPR.cache.get(key); if (!s) { const [rows, pal] = ITEM_DEFS[k]; const [c, g] = mkCanvas(rows[0].length, rows.length); pix(g, rows, pal); s = outlined(c); SPR.cache.set(key, s); } return s; }
function puIcon(type) { // caja de regalo con el ícono encima
  const key = 'pu|' + type; let s = SPR.cache.get(key);
  if (!s) {
    const [c, g] = mkCanvas(13, 13);
    g.fillStyle = PU[type].c; g.fillRect(0, 0, 13, 13); g.fillStyle = '#ffffff55'; g.fillRect(1, 1, 11, 2);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 13, 1); g.fillRect(0, 12, 13, 1); g.fillRect(0, 0, 1, 13); g.fillRect(12, 0, 1, 13);
    const ic = item(type); g.drawImage(ic, Math.floor((13 - ic.width) / 2), Math.floor((13 - ic.height) / 2));
    s = outlined(c); SPR.cache.set(key, s);
  }
  return s;
}
function catSprite(f) {
  const key = 'cat|' + f; let s = SPR.cache.get(key);
  if (!s) {
    const rows = f ? ['O.....O........', 'OO...OO........', 'OOOOOOO.......o', 'OkOOOkOOOOOOOOo', 'OOOpOOOOOOOOOO.', '.OOOOOOOOOOOOO.', '.OO.OO...OO.OO.'] :
      ['O.....O........', 'OO...OO......o.', 'OOOOOOO.......o', 'OkOOOkOOOOOOOOo', 'OOOpOOOOOOOOOO.', '.OOOOOOOOOOOOO.', '..OO.OO..OO.OO.'];
    const [c, g] = mkCanvas(15, 7); pix(g, rows, { O: '#ff9a3c', o: '#ff9a3c', k: '#3a2010', p: '#ff6f9a' }); s = outlined(c); SPR.cache.set(key, s);
  }
  return s;
}

/* ---- Fondos por nivel (pre-renderizados 160x220) ---- */
const WW = 160, WH = 220;
function bgRace() {
  const [c, g] = mkCanvas(WW, WH);
  const sky = g.createLinearGradient(0, 0, 0, 60); sky.addColorStop(0, '#0b0628'); sky.addColorStop(1, '#2a1660');
  g.fillStyle = sky; g.fillRect(0, 0, WW, 60);
  g.fillStyle = '#1d4a35'; g.fillRect(0, 40, WW, WH - 40);
  for (let y = 40; y < WH; y += 8) for (let x = 0; x < WW; x += 8) { g.fillStyle = ((x + y) / 8) % 2 ? '#22573e' : '#1f5039'; g.fillRect(x, y, 8, 8); }
  // colinas
  g.fillStyle = '#163a2a'; for (let x = 0; x < WW; x++) { const h = 6 + Math.round(4 * Math.sin(x / 13) + 3 * Math.sin(x / 5)); g.fillRect(x, 40 - h, 1, h); }
  for (let i = 0; i < 40; i++) { const f = item('flower'); g.drawImage(f, (i * 37) % WW, 48 + ((i * 53) % (WH - 56))); }
  for (let i = 0; i < 30; i++) { g.fillStyle = '#2f7a4a'; g.fillRect((i * 23) % WW, 44 + (i * 41) % (WH - 44), 1, 2); }
  return c;
}
function bgFight() {
  const [c, g] = mkCanvas(WW, WH);
  for (let y = 0; y < WH; y += 6) for (let x = 0; x < WW; x += 6) {
    const top = y < WH / 2; g.fillStyle = ((x + y) / 6) % 2 ? (top ? '#2c3a8a' : '#8a2c6a') : (top ? '#33449c' : '#9c3379'); g.fillRect(x, y, 6, 6);
  }
  // alfombras
  g.fillStyle = '#ffffff22'; g.fillRect(20, 20, 120, 70); g.fillRect(20, 130, 120, 70);
  g.fillStyle = '#ffd23f33'; for (let x = 22; x < 140; x += 8) { g.fillRect(x, 22, 4, 2); g.fillRect(x, 196, 4, 2); }
  g.fillStyle = '#ffffff'; for (let x = 0; x < WW; x += 6) g.fillRect(x, WH / 2 - 1, 3, 2);
  return c;
}
function bgFinal() {
  const [c, g] = mkCanvas(WW, WH);
  const sky = g.createLinearGradient(0, 0, 0, WH); sky.addColorStop(0, '#12051f'); sky.addColorStop(0.35, '#4a1555'); sky.addColorStop(0.6, '#a2306a'); sky.addColorStop(1, '#2a0f3a');
  g.fillStyle = sky; g.fillRect(0, 0, WW, WH);
  // ciudad
  let x = 0; let i = 0;
  while (x < WW) { const w = 10 + (i * 7) % 14, h = 18 + (i * 13) % 30; g.fillStyle = '#1a0a2a'; g.fillRect(x, 62 - h, w, h);
    g.fillStyle = '#ffd86b'; for (let wy = 62 - h + 3; wy < 60; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 3) if ((wx * wy + i) % 5 < 2) g.fillRect(wx, wy, 1, 2);
    x += w + 1; i++; }
  // tarima
  g.fillStyle = '#2a0f3a'; g.fillRect(0, 62, WW, WH - 62);
  for (let yy = 62; yy < WH; yy += 10) for (let xx = 0; xx < WW; xx += 10) { g.fillStyle = ((xx + yy) / 10) % 2 ? '#3a1550' : '#331247'; g.fillRect(xx, yy, 10, 10); }
  g.fillStyle = '#ff6fa8'; g.fillRect(0, 62, WW, 2);
  return c;
}
const BG = {};
function getBg(k) { if (!BG[k]) BG[k] = k === 'fight' ? bgFight() : k === 'final' ? bgFinal() : bgRace(); return BG[k]; }
function preloadSprites(progress) {
  const all = [];
  for (const c of CHARS) for (const p of POSES) all.push(() => charSprite(c.id, p));
  for (const c of CHARS) all.push(() => standSprite(c.id));
  for (const k in ITEM_DEFS) all.push(() => item(k));
  for (const k in PU) all.push(() => puIcon(k));
  all.push(() => catSprite(0), () => catSprite(1), () => getBg('race'), () => getBg('fight'), () => getBg('final'));
  all.forEach((f, i) => { f(); if (progress) progress((i + 1) / all.length); });
}
