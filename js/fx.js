'use strict';
/* ====== Efectos: partículas, textos flotantes, sacudidas, cielo de fondo ====== */
class FX {
  constructor() { this.p = []; this.t = []; this.shake = 0; this.flash = 0; this.flashCol = '#ffffff'; this.rings = []; }
  burst(x, y, n, colors, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = o.angle != null ? o.angle + (Math.random() - 0.5) * (o.spread || 1) : Math.random() * Math.PI * 2;
      const sp = (o.spd || 40) * (0.4 + Math.random() * 0.8);
      this.p.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), life: (o.life || 0.6) * (0.6 + Math.random() * 0.6), max: 0, g: o.grav ?? 60, s: o.size || 1 + Math.floor(Math.random() * 2), c: colors[i % colors.length], sh: o.shape || 'sq', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, drag: o.drag ?? 1.5 });
      this.p[this.p.length - 1].max = this.p[this.p.length - 1].life;
    }
    if (this.p.length > 600) this.p.splice(0, this.p.length - 600);
  }
  hearts(x, y, n = 8, c = ['#ff3d8b', '#ff8fcf', '#ffffff']) { this.burst(x, y, n, c, { spd: 45, life: 0.7, shape: 'heart', size: 1, grav: 30 }); }
  sparkle(x, y, n = 6, c = ['#ffffff', '#ffd23f']) { this.burst(x, y, n, c, { spd: 30, life: 0.5, shape: 'star', grav: 0 }); }
  dust(x, y, n = 3) { this.burst(x, y, n, ['#ffffffaa', '#d8d0ffaa'], { spd: 12, life: 0.35, grav: -10, size: 1, up: 4 }); }
  confetti(x, y, n = 40) { this.burst(x, y, n, ['#ff3d8b', '#ffd23f', '#5ad1ff', '#7dff9a', '#c07bff', '#ffffff'], { spd: 90, life: 1.6, grav: 70, size: 2, shape: 'conf', up: 40, drag: 1.2 }); }
  ring(x, y, c = '#ffffff', r = 20, life = 0.4) { this.rings.push({ x, y, c, r, life, max: life }); }
  text(x, y, s, c = '#ffd23f', size = 1, o = {}) { this.t.push({ x, y, s, c, size, life: o.life || 1, max: o.life || 1, vy: o.vy ?? -18, pop: 0 }); if (this.t.length > 40) this.t.shift(); }
  doShake(a) { this.shake = Math.max(this.shake, a); }
  doFlash(c = '#ffffff', a = 0.6) { this.flash = a; this.flashCol = c; }
  update(dt) {
    for (const p of this.p) { p.vy += p.g * dt; p.vx *= Math.max(0, 1 - p.drag * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; p.rot += p.vr * dt; }
    this.p = this.p.filter(p => p.life > 0);
    for (const t of this.t) { t.y += t.vy * dt; t.vy *= 0.94; t.life -= dt; t.pop = Math.min(1, t.pop + dt * 8); }
    this.t = this.t.filter(t => t.life > 0);
    for (const r of this.rings) r.life -= dt; this.rings = this.rings.filter(r => r.life > 0);
    this.shake = Math.max(0, this.shake - dt * 30); this.flash = Math.max(0, this.flash - dt * 2.5);
  }
  draw(g, textScale = 1) {
    for (const r of this.rings) { const k = 1 - r.life / r.max; g.globalAlpha = r.life / r.max; g.strokeStyle = r.c; g.lineWidth = 1.5 * textScale / textScale; g.beginPath(); g.arc(r.x, r.y, r.r * (0.3 + k), 0, Math.PI * 2); g.stroke(); }
    g.globalAlpha = 1;
    for (const p of this.p) {
      g.globalAlpha = Math.min(1, p.life / p.max * 1.5); g.fillStyle = p.c;
      const x = p.x, y = p.y, s = p.s;
      if (p.sh === 'heart') { g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x - 1.5, y + 0.5, 4, 1); g.fillRect(x - 0.5, y + 1.5, 2, 1); }
      else if (p.sh === 'star') { g.fillRect(x - 1.5, y, 3, 0.7); g.fillRect(x - 0.35, y - 1.2, 0.7, 3); }
      else if (p.sh === 'conf') { const w = Math.abs(Math.cos(p.rot)) * s + 0.3; g.fillRect(x - w / 2, y - s / 2, w, s * 0.6); }
      else g.fillRect(x - s / 2, y - s / 2, s, s);
    }
    g.globalAlpha = 1;
    for (const t of this.t) {
      const sc = (t.pop < 1 ? 1.6 - 0.6 * t.pop : 1) * t.size;
      g.globalAlpha = Math.min(1, t.life / t.max * 2);
      g.font = `${(8 * sc / textScale).toFixed(2)}px "Press Start 2P", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#1a0a2a'; g.fillText(t.s, t.x + 1 / textScale * 1.5, t.y + 1 / textScale * 1.5);
      g.fillStyle = t.c; g.fillText(t.s, t.x, t.y);
    }
    g.globalAlpha = 1;
  }
}

/* ---- Cielo de fondo con paralaje (canvas de baja resolución a pantalla completa) ---- */
const SKY = { cv: null, g: null, w: 0, h: 0, stars: [], clouds: [], shoot: [], theme: 'night', t: 0, nextShoot: 2 };
const SKY_THEMES = {
  night: ['#07031f', '#1f0f52', '#52246e', '#a83f78'],
  quiz: ['#1a0b2e', '#3d1a4f', '#7a3a5a', '#d97a5a'],
  race: ['#04101f', '#0d2a4a', '#1d4a5a', '#2f6a5a'],
  rom: ['#2a0a2a', '#6a1a4a', '#c24a6a', '#ffb07a'],
  fight: ['#0a0628', '#24135e', '#4a1f7a', '#8a2c6a'],
  final: ['#12051f', '#3a0f4a', '#8a2a6a', '#ff7a5a'],
  win: ['#1a0a00', '#5a2a00', '#c27a1a', '#ffd23f'],
};
function skyInit() {
  SKY.cv = document.getElementById('sky'); SKY.g = SKY.cv.getContext('2d');
  const rs = () => { SKY.w = Math.ceil(innerWidth / 3); SKY.h = Math.ceil(innerHeight / 3); SKY.cv.width = SKY.w; SKY.cv.height = SKY.h; SKY.g.imageSmoothingEnabled = false; };
  rs(); addEventListener('resize', rs);
  for (let i = 0; i < 120; i++) SKY.stars.push({ x: Math.random(), y: Math.random() * 0.85, z: 1 + Math.floor(Math.random() * 3), p: Math.random() * 6 });
  for (let i = 0; i < 6; i++) SKY.clouds.push({ x: Math.random(), y: 0.1 + Math.random() * 0.7, s: 0.6 + Math.random(), v: 0.004 + Math.random() * 0.01 });
}
function skyTheme(t) { SKY.theme = SKY_THEMES[t] ? t : 'night'; }
function skyDraw(dt) {
  if (!SKY.g) return;
  SKY.t += dt; const g = SKY.g, w = SKY.w, h = SKY.h, cols = SKY_THEMES[SKY.theme];
  const grd = g.createLinearGradient(0, 0, 0, h); cols.forEach((c, i) => grd.addColorStop(i / (cols.length - 1), c));
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  for (const s of SKY.stars) {
    const tw = Math.sin(SKY.t * (1 + s.z) + s.p); if (tw < -0.6) continue;
    const x = ((s.x * w - SKY.t * s.z * 0.8) % w + w) % w;
    g.fillStyle = tw > 0.7 ? '#ffffff' : s.z === 3 ? '#ffd1e6' : '#b9a8ff'; g.fillRect(Math.floor(x), Math.floor(s.y * h), s.z === 3 && tw > 0.8 ? 2 : 1, 1);
  }
  // luna
  g.fillStyle = '#fff6c9'; const mx = Math.floor(w * 0.82), my = Math.floor(h * 0.1); g.fillRect(mx, my, 8, 8); g.fillRect(mx - 1, my + 1, 10, 6); g.fillRect(mx + 1, my - 1, 6, 10);
  g.fillStyle = '#e8dca0'; g.fillRect(mx + 2, my + 2, 2, 2); g.fillRect(mx + 5, my + 5, 1, 1);
  // estrellas fugaces
  SKY.nextShoot -= dt;
  if (SKY.nextShoot <= 0) { SKY.nextShoot = 2.5 + Math.random() * 5; SKY.shoot.push({ x: Math.random() * w, y: Math.random() * h * 0.4, l: 0 }); }
  for (const s of SKY.shoot) { s.l += dt; s.x += 90 * dt; s.y += 40 * dt; for (let i = 0; i < 8; i++) { g.globalAlpha = (1 - i / 8) * Math.max(0, 1 - s.l / 1.2); g.fillStyle = '#fff'; g.fillRect(Math.floor(s.x - i * 2), Math.floor(s.y - i), 1, 1); } }
  g.globalAlpha = 1; SKY.shoot = SKY.shoot.filter(s => s.l < 1.2);
  // nubes
  for (const c of SKY.clouds) {
    c.x += c.v * dt; if (c.x > 1.3) c.x = -0.3;
    const x = Math.floor(c.x * w), y = Math.floor(c.y * h), s = c.s;
    g.fillStyle = '#ffffff18'; g.fillRect(x, y, Math.floor(30 * s), Math.floor(6 * s)); g.fillRect(x + Math.floor(6 * s), y - Math.floor(4 * s), Math.floor(14 * s), Math.floor(4 * s)); g.fillRect(x + Math.floor(16 * s), y - Math.floor(2 * s), Math.floor(10 * s), Math.floor(2 * s));
  }
}

/* ---- FX de pantalla (overlay) ---- */
const SFXL = { cv: null, g: null, fx: new FX(), dpr: 1 };
function screenFxInit() {
  SFXL.cv = document.getElementById('fxl'); SFXL.g = SFXL.cv.getContext('2d');
  const rs = () => { SFXL.dpr = Math.min(2, devicePixelRatio || 1); SFXL.cv.width = innerWidth * SFXL.dpr; SFXL.cv.height = innerHeight * SFXL.dpr; };
  rs(); addEventListener('resize', rs);
}
function screenFxDraw(dt) {
  const f = SFXL.fx; f.update(dt);
  const g = SFXL.g; if (!g) return;
  if (!f.p.length && !f.t.length && !f.rings.length && !SFXL.dirty) return;
  SFXL.dirty = f.p.length || f.t.length || f.rings.length;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, SFXL.cv.width, SFXL.cv.height);
  g.setTransform(SFXL.dpr * 3, 0, 0, SFXL.dpr * 3, 0, 0); // unidades de 3px CSS
  f.draw(g, 3);
}
// coordenadas CSS -> unidades del overlay
const sfxAt = (x, y) => [x / 3, y / 3];
function burstAtEl(el, kind = 'hearts') {
  if (!el || !el.getBoundingClientRect) return; const r = el.getBoundingClientRect(); const [x, y] = sfxAt(r.left + r.width / 2, r.top + r.height / 2);
  if (kind === 'confetti') SFXL.fx.confetti(x, y, 60); else if (kind === 'sparkle') SFXL.fx.sparkle(x, y, 10); else SFXL.fx.hearts(x, y, 10);
}
