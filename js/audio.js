'use strict';
/* ====== Sonido: archivos (assets/audio) con respaldo chiptune procedural en WebAudio ====== */
const SND = {
  ctx: null, master: null, musicBus: null, sfxBus: null, unlocked: false,
  raw: {}, buf: {}, manifest: { music: {}, sfx: {} },
  level: 2, levels: [0, 0.3, 0.6, 1], cur: null, curNode: null, seq: null, lastSfx: {},
};
SND.level = (() => { const v = parseInt(localStorage.getItem('nj_vol'), 10); return isNaN(v) ? 2 : Math.max(0, Math.min(3, v)); })();

// Formato: ogg si el navegador lo soporta (loops sin huecos), si no mp3 (iOS viejito)
SND.fmt = (() => { try { const a = document.createElement('audio'); return a.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3'; } catch (e) { return 'mp3'; } })();
SND.loading = {}; SND.fallbackT = null;
// Precarga: manifiesto + efectos (livianos) + música del menú. El resto de música se baja en segundo plano.
async function soundPreload(progress) {
  try { const r = await fetch('assets/audio/manifest.json', { cache: 'no-cache' }); if (r.ok) SND.manifest = await r.json(); } catch (e) { }
  const m = SND.manifest; const list = Object.keys(m.sfx || {}).map(k => 'sfx:' + k);
  if (m.music && m.music.menu) list.push('music:menu');
  let done = 0;
  await Promise.all(list.map(k => fetchSound(k).finally(() => { done++; if (progress) progress(done / list.length); })));
  if (!list.length && progress) progress(1);
}
function soundUrl(key) {
  const [kind, name] = key.split(':'); const m = SND.manifest;
  const f = kind === 'sfx' ? (m.sfx || {})[name] : ((m.music || {})[name] || {}).f;
  return f ? 'assets/audio/' + f + '.' + SND.fmt : null;
}
function fetchSound(key) {
  if (SND.loading[key]) return SND.loading[key];
  const url = soundUrl(key); if (!url) return Promise.resolve();
  SND.loading[key] = fetch(url).then(r => r.ok ? r.arrayBuffer() : null).then(ab => { if (ab) { SND.raw[key] = ab; decodeOne(key); } }).catch(() => { });
  return SND.loading[key];
}
function decodeOne(key) {
  if (!SND.ctx || !SND.raw[key] || SND.buf[key] || SND.raw[key].decoding) return;
  const ab = SND.raw[key]; ab.decoding = true;
  const ok = b => {
    SND.buf[key] = b; delete SND.raw[key];
    const nm = key.slice(6);
    if (key.startsWith('music:') && musicFile(SND.cur) === nm && !SND.curNode) { const c = SND.cur; SND.cur = null; playMusic(c); }
  };
  try { const p = SND.ctx.decodeAudioData(ab.slice(0), ok, () => { }); if (p && p.catch) p.catch(() => { }); } catch (e) { }
}
function prefetchMusic() { for (const k of Object.keys(SND.manifest.music || {})) fetchSound('music:' + k); }
const musicFile = n => n ? ((SND.manifest.alias || {})[n] || n) : n;
function soundUnlock() {
  if (SND.unlocked && SND.ctx && SND.ctx.state === 'running') return;
  try {
    if (!SND.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      SND.ctx = new AC();
      SND.master = SND.ctx.createGain(); SND.master.connect(SND.ctx.destination);
      SND.musicBus = SND.ctx.createGain(); SND.musicBus.gain.value = 0.55; SND.musicBus.connect(SND.master);
      SND.sfxBus = SND.ctx.createGain(); SND.sfxBus.gain.value = 0.85; SND.sfxBus.connect(SND.master);
      applyVolume();
      for (const k of Object.keys(SND.raw)) decodeOne(k);
      setTimeout(prefetchMusic, 1500);
    }
    if (SND.ctx.state !== 'running') SND.ctx.resume().catch(() => { });
    const b = SND.ctx.createBuffer(1, 1, 22050); const s = SND.ctx.createBufferSource(); s.buffer = b; s.connect(SND.ctx.destination); s.start(0);
    SND.unlocked = true;
    if (SND.cur && !SND.curNode && !SND.seq) { const c = SND.cur; SND.cur = null; playMusic(c); }
  } catch (e) { console.warn('audio', e); }
}
function applyVolume() { if (SND.master) SND.master.gain.value = SND.levels[SND.level]; }
function cycleVolume() { SND.level = (SND.level + 3) % 4; localStorage.setItem('nj_vol', SND.level); applyVolume(); return SND.level; }
const volIcon = () => ['🔇', '🔈', '🔉', '🔊'][SND.level];
document.addEventListener('visibilitychange', () => {
  if (!SND.ctx) return;
  if (document.hidden) SND.ctx.suspend().catch(() => { }); else SND.ctx.resume().catch(() => { });
});

/* ---- utilidades de síntesis ---- */
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function osc(type, f0, f1, t, dur, vol, bus, attack = 0.005) {
  const c = SND.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(bus || SND.sfxBus); o.start(t); o.stop(t + dur + 0.02);
}
let NOISE = null;
function noise(t, dur, vol, freq = 3000, type = 'lowpass', f1, bus) {
  const c = SND.ctx;
  if (!NOISE) { NOISE = c.createBuffer(1, c.sampleRate * 1, c.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(); s.buffer = NOISE; const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(bus || SND.sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
const arp = (notes, step, type, vol, t, dur) => notes.forEach((n, i) => osc(type, mtof(n), 0, t + i * step, dur || step * 1.6, vol));

const SFX = {
  click: t => osc('square', 880, 660, t, 0.06, 0.18),
  nav: t => osc('square', 700, 0, t, 0.035, 0.1),
  corazon: t => arp([83, 88], 0.05, 'square', 0.16, t),
  dorado: t => { arp([79, 83, 86, 91], 0.045, 'square', 0.16, t); arp([98, 103], 0.04, 'triangle', 0.12, t + 0.2); },
  golpe: t => { noise(t, 0.16, 0.5, 1800); osc('square', 180, 50, t, 0.18, 0.25); },
  lanzar: t => { noise(t, 0.14, 0.25, 600, 'bandpass', 4000); osc('triangle', 300, 900, t, 0.1, 0.12); },
  correcto: t => arp([72, 76, 79, 84], 0.08, 'square', 0.16, t),
  incorrecto: t => { osc('sawtooth', 220, 180, t, 0.18, 0.14); osc('sawtooth', 170, 110, t + 0.18, 0.3, 0.14); },
  nivel: t => { arp([67, 72, 76, 79], 0.09, 'square', 0.15, t); osc('square', mtof(84), 0, t + 0.36, 0.5, 0.15); arp([55, 60, 64], 0.09, 'triangle', 0.18, t); },
  cuenta: t => osc('square', 660, 0, t, 0.14, 0.18),
  ya: t => { osc('square', 1320, 0, t, 0.35, 0.18); osc('square', 990, 0, t, 0.35, 0.1); },
  paso: t => noise(t, 0.03, 0.06, 1200),
  brinco: t => osc('square', 300, 900, t, 0.13, 0.14),
  aterriza: t => noise(t, 0.06, 0.12, 500),
  dash: t => { noise(t, 0.18, 0.3, 5000, 'highpass', 800); osc('triangle', 900, 300, t, 0.12, 0.08); },
  powerup: t => arp([72, 76, 79, 84, 88, 91], 0.035, 'square', 0.14, t),
  bomba: t => { noise(t, 0.35, 0.45, 900, 'lowpass', 200); osc('sine', 300, 80, t, 0.3, 0.3); },
  escudo: t => { arp([84, 88, 91, 96], 0.03, 'triangle', 0.14, t, 0.3); },
  bloqueo: t => { osc('square', 1500, 1200, t, 0.08, 0.12); noise(t, 0.06, 0.15, 6000, 'highpass'); },
  congelar: t => { arp([100, 96, 91, 88, 84], 0.04, 'triangle', 0.13, t, 0.2); noise(t, 0.4, 0.12, 8000, 'highpass'); },
  laser: t => { osc('sawtooth', 1400, 300, t, 0.55, 0.16); osc('square', 700, 150, t, 0.55, 0.08); },
  ora: t => { for (let i = 0; i < 10; i++) { noise(t + i * 0.07, 0.06, 0.35, 2000); osc('square', 260 + i * 25, 90, t + i * 0.07, 0.06, 0.14); } },
  stand: t => { osc('sawtooth', 55, 110, t, 0.9, 0.2); noise(t, 0.8, 0.25, 300, 'lowpass', 6000); arp([48, 55, 60, 67], 0.12, 'square', 0.12, t + 0.3, 0.5); },
  tornado: t => { noise(t, 0.9, 0.35, 400, 'bandpass', 3000); osc('sawtooth', 80, 160, t, 0.9, 0.08); },
  boo: t => { const c = SND.ctx, o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.linearRampToValueAtTime(90, t + 0.9); l.frequency.value = 7; lg.gain.value = 12; l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 1); o.connect(g); g.connect(SND.sfxBus); o.start(t); l.start(t); o.stop(t + 1.05); l.stop(t + 1.05); noise(t + 0.05, 0.5, 0.2, 2500, 'bandpass', 5000); },
  telefono: t => { for (let i = 0; i < 4; i++) { osc('square', 1200, 0, t + i * 0.12, 0.05, 0.1); osc('square', 1500, 0, t + i * 0.12 + 0.05, 0.05, 0.1); } },
  emoji: t => osc('sine', 600, 1300, t, 0.08, 0.2),
  combo: (t, n = 1) => osc('square', mtof(72 + Math.min(24, n * 2)), 0, t, 0.08, 0.13),
  ticket: t => { for (let i = 0; i < 3; i++) arp([84, 88, 91, 96], 0.05, 'triangle', 0.12, t + i * 0.25); },
  ganar: t => { arp([72, 72, 72, 76, 79, 76, 79, 84], 0.11, 'square', 0.15, t); arp([48, 55, 60, 64], 0.22, 'triangle', 0.2, t); },
  perder: t => arp([67, 63, 60, 55], 0.14, 'triangle', 0.15, t),
  error: t => osc('square', 140, 100, t, 0.2, 0.15),
  conecta: t => arp([76, 83], 0.07, 'triangle', 0.12, t),
  desconecta: t => arp([71, 64], 0.09, 'triangle', 0.12, t),
  congelado: t => osc('triangle', 2000, 1500, t, 0.1, 0.08),
  reflejo: t => arp([91, 96], 0.03, 'square', 0.12, t),
  whoosh: t => noise(t, 0.35, 0.18, 400, 'bandpass', 4000),
  pop: t => osc('sine', 400, 900, t, 0.05, 0.15),
  ticktock: t => osc('square', 1000, 0, t, 0.03, 0.08),
};
function sfx(name, arg) {
  if (!SND.ctx || SND.ctx.state !== 'running' || SND.level === 0) return;
  const now = SND.ctx.currentTime;
  if (SND.lastSfx[name] && now - SND.lastSfx[name] < 0.03) return; // evita apilar el mismo sonido
  SND.lastSfx[name] = now;
  const b = SND.buf['sfx:' + name];
  try {
    if (b) { const s = SND.ctx.createBufferSource(); s.buffer = b; s.connect(SND.sfxBus); s.start(now); return; }
    if (SFX[name]) SFX[name](now + 0.005, arg);
  } catch (e) { }
}

/* ---- Música procedural ---- */
const CH = { C: 48, D: 50, E: 52, F: 53, G: 55, A: 57, B: 59 };
function chordNotes(sym) { const minor = sym.endsWith('m'); const root = CH[sym[0]] + (sym[1] === 'b' ? -1 : sym[1] === '#' ? 1 : 0); return [root, root + (minor ? 3 : 4), root + 7]; }
const SONGS = {
  menu: { bpm: 104, prog: ['C', 'Am', 'F', 'G'], lead: 'square', mask: '1010101110101010', bassMode: 'oct', drums: 1, seed: 3 },
  quiz: { bpm: 96, prog: ['F', 'G', 'Em', 'Am'], lead: 'triangle', mask: '1000101010001010', bassMode: 'root', drums: 0, seed: 7 },
  romance: { bpm: 80, prog: ['C', 'G', 'Am', 'F'], lead: 'triangle', mask: '1000100010001010', bassMode: 'root', drums: 0, seed: 11 },
  carrera: { bpm: 152, prog: ['C', 'F', 'G', 'C'], lead: 'square', mask: '1011101110111011', bassMode: 'oct', drums: 2, seed: 5 },
  batalla: { bpm: 140, prog: ['Am', 'F', 'G', 'Em'], lead: 'square', mask: '1110101011101011', bassMode: 'oct', drums: 2, seed: 13 },
  final: { bpm: 160, prog: ['Dm', 'Bb', 'C', 'A'], lead: 'square', mask: '1111101111111011', bassMode: 'oct', drums: 2, seed: 17 },
  victoria: { bpm: 118, prog: ['C', 'F', 'G', 'C'], lead: 'square', mask: '1010111010101110', bassMode: 'oct', drums: 1, seed: 23 },
};
CH['Bb'] = 58;
function buildSong(def) {
  let s = def.seed; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const bars = def.prog.map(sym => {
    const ch = sym === 'Bb' ? [46, 50, 53] : chordNotes(sym);
    const mel = [];
    let last = 2;
    for (let i = 0; i < 16; i++) {
      if (def.mask[i] !== '1') { mel.push(null); continue; }
      last = Math.max(0, Math.min(5, last + Math.floor(rnd() * 3) - 1));
      const tones = [ch[0], ch[1], ch[2], ch[0] + 12, ch[1] + 12, ch[2] + 12];
      mel.push(tones[last] + 24);
    }
    return { ch, mel };
  });
  return bars;
}
function startSeq(name) {
  const def = SONGS[name] || SONGS.menu; const bars = buildSong(def);
  const c = SND.ctx; const bus = c.createGain(); bus.gain.value = 0; bus.connect(SND.musicBus);
  bus.gain.linearRampToValueAtTime(1, c.currentTime + 0.4);
  const stepDur = 60 / def.bpm / 4; let step = 0, next = c.currentTime + 0.08;
  const seq = { bus, iv: null };
  seq.iv = setInterval(() => {
    if (!SND.ctx || c.state !== 'running') { next = c.currentTime + 0.05; return; }
    while (next < c.currentTime + 0.15) {
      const bar = bars[Math.floor(step / 16) % bars.length], i = step % 16;
      const m = bar.mel[i]; if (m) osc(def.lead, mtof(m), 0, next, stepDur * 1.8, 0.07, bus);
      if (i % 4 === 0 || (def.bassMode === 'oct' && i % 2 === 0)) { const b = bar.ch[0] - 12 + (def.bassMode === 'oct' && i % 4 === 2 ? 12 : 0); osc('triangle', mtof(b), 0, next, stepDur * 1.9, 0.16, bus); }
      if (i % 8 === 4 && !def.drums) osc('triangle', mtof(bar.ch[1] + 12), 0, next, stepDur * 3, 0.05, bus);
      if (def.drums) {
        if (i % 8 === 0 || (def.drums > 1 && i % 8 === 6)) osc('sine', 150, 40, next, 0.12, 0.35, bus);
        if (i % 8 === 4) noise(next, 0.1, 0.18, 2500, 'highpass', null, bus);
        if (def.drums > 1 ? i % 2 === 0 : i % 4 === 2) noise(next, 0.03, 0.06, 8000, 'highpass', null, bus);
      }
      step++; next += stepDur;
    }
  }, 25);
  return seq;
}
function stopMusicNodes() {
  const c = SND.ctx; if (!c) return;
  if (SND.seq) { const s = SND.seq; clearInterval(s.iv); try { s.bus.gain.cancelScheduledValues(c.currentTime); s.bus.gain.setValueAtTime(s.bus.gain.value, c.currentTime); s.bus.gain.linearRampToValueAtTime(0, c.currentTime + 0.3); } catch (e) { } setTimeout(() => { try { s.bus.disconnect(); } catch (e) { } }, 500); SND.seq = null; }
  if (SND.curNode) { const n = SND.curNode; try { n.g.gain.linearRampToValueAtTime(0, c.currentTime + 0.3); n.src.stop(c.currentTime + 0.35); } catch (e) { } SND.curNode = null; }
}
function playMusic(name, onEnd) {
  const prevFile = musicFile(SND.cur);
  if (SND.cur === name && (SND.seq || SND.curNode)) return;
  if (name && prevFile === musicFile(name) && SND.curNode && SND.curNode.loop) { SND.cur = name; return; } // mismo archivo (alias)
  SND.cur = name;
  clearTimeout(SND.fallbackT);
  if (!SND.ctx || !SND.unlocked) return; // sonará al primer toque
  stopMusicNodes();
  if (!name) return;
  const file = musicFile(name), key = 'music:' + file, def = (SND.manifest.music || {})[file];
  const b = SND.buf[key];
  if (b) {
    const c = SND.ctx, src = c.createBufferSource(); src.buffer = b; const g = c.createGain();
    let off = 0;
    if (def && def.loop) {
      const extra = b.duration - def.loop; // relleno de MP3 si el decodificador no lo quitó
      off = extra > 0.002 ? Math.min(extra, 0.0251) : 0;
      src.loop = true; src.loopStart = off; src.loopEnd = Math.min(b.duration, off + def.loop);
    } else if (onEnd) src.onended = () => { if (SND.cur === name) { SND.cur = null; SND.curNode = null; onEnd(); } };
    g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(1, c.currentTime + 0.25);
    src.connect(g); g.connect(SND.musicBus); src.start(c.currentTime, off);
    SND.curNode = { src, g, loop: !!(def && def.loop) };
  } else if (def) {
    fetchSound(key).then(() => decodeOne(key));
    // si el archivo no llega en 4 s, música procedural de respaldo
    SND.fallbackT = setTimeout(() => { if (SND.cur === name && !SND.curNode && !SND.seq) SND.seq = startSeq(name); }, 4000);
  } else SND.seq = startSeq(name);
}
