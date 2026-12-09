'use strict';
/* ====== Lógica de la autoridad: fases, puntajes y simulación de minijuegos ====== */
const WORLD = { W: 160, H: 220 };
const rnd = (a, b) => a + Math.random() * (b - a);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const stat0 = () => ({ hearts: 0, gold: 0, hits: 0, taken: 0, correct: 0, pu: 0, stands: 0, maxCombo: 0, romHearts: 0, dodges: 0, bombs: 0 });

function newRoomState(p) {
  return {
    sv: 2, ep: 1, v: 0, auth: 'h', seen: [], t: now(), pt: now(),
    phase: 'room', level: 0, sub: '', mode: 'normal', fast: false,
    players: { h: p, g: null }, score: { h: 0, g: 0 }, stats: { h: stat0(), g: stat0() }, ready: { h: false, g: false },
    used: { q: [], f: [], r: [] }, intro: null, quiz: null, rom: null, act: null, last: null, hist: [], prize: null, game: 1,
  };
}
// Clave de la "pantalla" actual: las acciones viejas de otra pantalla se ignoran
function phaseKey(s = S) {
  if (!s) return '';
  let k = s.game + ':' + s.phase + ':' + s.level + ':' + s.sub;
  if (s.phase === 'quiz' && s.quiz) k += ':' + s.quiz.step;
  if (s.phase === 'romance' && s.rom) k += ':' + s.rom.round + ':' + s.rom.step;
  if (s.phase === 'intro' && s.intro) k += ':' + (s.intro.go ? 'go' : 'wait');
  return k;
}
function setPhase(p) { S.phase = p; S.pt = now(); S.ready = { h: false, g: false }; }
const cleanTxt = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

function handleAct(from, a) {
  const o = other(from);
  const keyOk = a.key == null || a.key === phaseKey();
  switch (a.type) {
    case 'join': {
      if (from !== 'g') return false;
      const p = { name: cleanTxt(a.name, 14) || 'Amor', ch: charById(a.ch).id };
      S.players.g = p; return true;
    }
    case 'char': if (S.phase === 'room' && S.players[from]) { S.players[from].ch = charById(a.ch).id; if (a.name) S.players[from].name = cleanTxt(a.name, 14) || S.players[from].name; S.ready = { h: false, g: false }; } return true;
    case 'mode': if (S.phase === 'room') { if (a.mode === 'stand' || a.mode === 'normal') S.mode = a.mode; if (typeof a.fast === 'boolean') S.fast = a.fast; S.ready = { h: false, g: false }; } return true;
    case 'ready':
      if (!keyOk || !S.players.g) return false;
      if (S.phase === 'intro' && S.intro && S.intro.go) return false;
      S.ready[from] = true;
      if (S.ready.h && S.ready.g) advance();
      return true;
    case 'skip': if (!keyOk) return false; doSkip(from); return true;
    case 'quizAns': case 'quizGuess': {
      if (!keyOk || S.phase !== 'quiz' || !Array.isArray(a.v)) return false;
      const q = S.quiz, step = a.type === 'quizAns' ? 'answer' : 'guess', field = step === 'answer' ? 'ans' : 'guess';
      if (q.step !== step || q[field][from]) return false;
      q[field][from] = q.qs.map((_, i) => cleanTxt(a.v[i], 120) || '🤐');
      if (q[field][o]) { q.step = step === 'answer' ? 'guess' : 'judge'; S.pt = now(); }
      return true;
    }
    case 'quizJudge': {
      if (!keyOk || S.phase !== 'quiz' || !Array.isArray(a.v)) return false;
      const q = S.quiz; if (q.step !== 'judge' || q.judge[from]) return false;
      q.judge[from] = q.qs.map((_, i) => !!a.v[i]);
      if (q.judge[o]) finishQuiz();
      return true;
    }
    case 'romAns': {
      if (!keyOk || S.phase !== 'romance') return false;
      const r = S.rom; if (r.step !== 'answer' || r.ans[from] != null) return false;
      r.ans[from] = cleanTxt(a.v, 300) || '🤐';
      if (r.ans[o] != null) { r.step = 'rate'; S.pt = now(); }
      return true;
    }
    case 'romRate': {
      if (!keyOk || S.phase !== 'romance') return false;
      const r = S.rom; if (r.step !== 'rate' || r.rate[from]) return false;
      r.rate[from] = Math.max(1, Math.min(3, a.v | 0));
      if (r.rate[o]) finishRomRound();
      return true;
    }
    case 'prize':
      if (S.phase !== 'results' || S.prize) return false;
      if (S.last.winner !== from && S.last.winner !== 'tie') return false;
      S.prize = { by: from, text: cleanTxt(a.v, 80) || 'Lo que quieras ✨' }; return true;
    case 'again':
      if (S.phase !== 'results') return false;
      Object.assign(S, { phase: 'room', level: 0, sub: '', score: { h: 0, g: 0 }, stats: { h: stat0(), g: stat0() }, ready: { h: false, g: false }, intro: null, quiz: null, rom: null, act: null, last: null, hist: [], prize: null, pt: now(), game: S.game + 1 });
      stopSim(); return true;
  }
  return false;
}
function doSkip(from) {
  const p = S.phase;
  if (p === 'quiz') {
    const q = S.quiz;
    for (const r of ['h', 'g']) {
      if (q.step === 'answer' && !q.ans[r]) q.ans[r] = q.qs.map(() => '🤐');
      if (q.step === 'guess' && !q.guess[r]) q.guess[r] = q.qs.map(() => '🤐');
      if (q.step === 'judge' && !q.judge[r]) q.judge[r] = q.qs.map(() => false);
    }
    if (q.step === 'answer') { q.step = 'guess'; S.pt = now(); }
    else if (q.step === 'guess') { q.step = 'judge'; S.pt = now(); }
    else if (q.step === 'judge') finishQuiz();
    else advance();
  } else if (p === 'romance') {
    const r = S.rom;
    if (r.step === 'answer') { for (const k of ['h', 'g']) if (r.ans[k] == null) r.ans[k] = '🤐'; r.step = 'rate'; S.pt = now(); }
    else if (r.step === 'rate') { for (const k of ['h', 'g']) if (!r.rate[k]) r.rate[k] = 1; finishRomRound(); }
    else advance();
  } else if (p === 'race' || p === 'fight') { if (SIM) endSim(); }
  else if (p === 'results') { if (!S.prize) S.prize = { by: S.last.winner === 'tie' ? from : S.last.winner, text: 'Lo que quieras ✨' }; }
  else if (p === 'intro' && S.intro && !S.intro.go) { S.intro = { go: true, at: now() }; }
  else advance();
}
function advance() {
  const p = S.phase;
  if (p === 'room') return goIntro(1);
  if (p === 'intro') { S.intro = { go: true, at: now() }; S.ready = { h: false, g: false }; return; }
  if (p === 'quiz') return S.level === 5 ? goResults() : goBoard();
  if (p === 'romance') { if (S.rom.round < S.rom.total) { newRomRound(); return; } return goBoard(); }
  if (p === 'board') {
    if (S.level === 5 && S.sub === 'race') return startQuiz(1, 20, true);
    return goIntro(S.level + 1);
  }
}
function goIntro(n) { setPhase('intro'); S.level = n; S.sub = ''; S.intro = { go: false, at: 0 }; S.last = null; }
function goBoard() { setPhase('board'); S.hist.push({ level: S.level, sub: S.sub, score: { ...S.score } }); }
function startLevel() {
  const n = S.level, f = S.fast;
  if (n === 1) startQuiz(f ? 3 : 5, 10, false);
  else if (n === 2) startSim('race', { dur: f ? 30 : 45, target: f ? 18 : 28, mult: 2, theme: 'race' });
  else if (n === 3) { setPhase('romance'); S.rom = { round: 0, total: f ? 2 : 3, qs: null, step: 'answer', ans: {}, rate: {}, log: [] }; newRomRound(); }
  else if (n === 4) startSim('fight', { bestOf: f ? 1 : 3, dur: 40 });
  else if (n === 5) { S.sub = 'race'; startSim('race', { dur: f ? 20 : 25, target: f ? 14 : 20, mult: 4, theme: 'final' }); }
}
function pickUnused(pool, usedKey, n) {
  let free = pool.map((_, i) => i).filter(i => !S.used[usedKey].includes(i));
  if (free.length < n) { S.used[usedKey] = []; free = pool.map((_, i) => i); }
  const pick = shuffle(free).slice(0, n); S.used[usedKey].push(...pick); return pick;
}
function startQuiz(nq, pts, final) {
  setPhase('quiz'); S.sub = final ? 'final' : '';
  S.quiz = { final, pts, qs: pickUnused(final ? FINALQ : QUIZ, final ? 'f' : 'q', nq), step: 'answer', ans: {}, guess: {}, judge: {} };
}
function finishQuiz() {
  const q = S.quiz; if (q.step === 'done') return;
  const gH = q.judge.g.filter(Boolean).length, gG = q.judge.h.filter(Boolean).length; // judge.h = veredictos de h sobre lo que adivinó g
  S.score.h += gH * q.pts; S.score.g += gG * q.pts; S.stats.h.correct += gH; S.stats.g.correct += gG;
  q.step = 'done'; S.pt = now(); S.ready = { h: false, g: false };
  S.last = { kind: 'quiz', ok: { h: gH, g: gG }, pts: q.pts, n: q.qs.length };
}
function newRomRound() {
  const [a, b] = pickUnused(ROMQ, 'r', 2);
  const r = S.rom; r.round++; r.qs = { h: a, g: b }; r.step = 'answer'; r.ans = {}; r.rate = {}; S.pt = now(); S.ready = { h: false, g: false };
}
function finishRomRound() {
  const r = S.rom;
  S.score.g += r.rate.h * 5; S.score.h += r.rate.g * 5; S.stats.g.romHearts += r.rate.h; S.stats.h.romHearts += r.rate.g;
  r.match = r.rate.h === 3 && r.rate.g === 3; if (r.match) { S.score.h += 5; S.score.g += 5; }
  r.log.push({ h: r.rate.g, g: r.rate.h });
  r.step = 'reveal'; S.pt = now(); S.ready = { h: false, g: false };
  S.last = { kind: 'rom', log: r.log };
}
function goResults() {
  const w = S.score.h > S.score.g ? 'h' : S.score.g > S.score.h ? 'g' : 'tie';
  setPhase('results'); S.last = { kind: 'results', winner: w }; S.prize = null;
}
// Temporizadores de la autoridad (sobreviven a la migración porque viven en S)
setInterval(() => {
  if (!isAuth() || !S) return;
  if (S.phase === 'intro' && S.intro && S.intro.go && now() - S.intro.at > 3300) { startLevel(); commit(); }
}, 200);

/* ================= Simulación en tiempo real ================= */
let SIM = null;
const RACE_OBS = { race: [[24, 120, 18, 12], [116, 96, 18, 12], [70, 166, 20, 12]], final: [[30, 110, 16, 14], [112, 140, 16, 14]] };
function spawnOf(kind, r) { return kind === 'fight' ? (r === 'h' ? { x: 80, y: 185 } : { x: 80, y: 35 }) : (r === 'h' ? { x: 50, y: 195 } : { x: 110, y: 195 }); }
function boundsOf(kind, r) { return kind === 'fight' ? (r === 'h' ? [10, 150, 124, 208] : [10, 150, 12, 96]) : [8, 152, 52, 208]; }
function startSim(kind, opt) {
  setPhase(kind);
  S.act = { kind, rid: now(), ...opt, round: 1, wins: { h: 0, g: 0 } };
  runSim();
}
const newFx = () => ({ mag: 0, shield: 0, speed: 0, x2: 0, freeze: 0, stun: 0, triple: 0, inv: 0, reflect: 0, homing: 0, stand: 0 });
function runSim() {
  stopSim(true);
  const a = S.act;
  SIM = {
    kind: a.kind, rid: a.rid, t: 0, dur: a.dur, cd: 3.6, items: [], proj: [], beams: [], nid: 1, eid: 1, ev: [],
    got: { h: 0, g: 0 }, hp: { h: 6, g: 6 }, maxhp: 6, wins: { ...(a.wins || { h: 0, g: 0 }) }, round: a.round || 1,
    fx: { h: newFx(), g: newFx() }, charge: { h: 0, g: 0 }, combo: { h: { n: 0, t: -9 }, g: { n: 0, t: -9 } },
    cool: { h: 0, g: 0 }, barrage: { h: 0, g: 0 }, bt: { h: 0, g: 0 },
    sH: 0.5, sB: 2.5, sP: 4, cat: { x: 80, vx: 22, ff: 0 }, sendAcc: 0, paused: false, sid: uid(), theme: a.theme || a.kind,
    stat: { h: stat0(), g: stat0() }, ended: false, snapAcc: 0,
  };
  if (a.snap && a.snap.rid === a.rid) { const n = a.snap; SIM.t = n.t; SIM.got = n.got; SIM.hp = n.hp; SIM.charge = n.charge; SIM.stat = n.stat; SIM.wins = n.wins; SIM.round = n.round; }
  if (typeof onSimStart === 'function') onSimStart(SIM.rid, SIM.kind);
  let last = performance.now();
  SIM.iv = setInterval(() => { const n = performance.now(); const dt = Math.min(0.1, (n - last) / 1000); last = n; try { stepSim(dt); } catch (e) { console.error(e); } }, 1000 / 60);
}
function stopSim(silent) { if (SIM) { clearInterval(SIM.iv); SIM = null; if (!silent && isAuth()) sendTick(null); } }
function onLostAuth() { stopSim(true); }
function onBecameAuth(was) {
  // retomamos donde iba el juego
  if (!S) return;
  if ((S.phase === 'race' || S.phase === 'fight') && S.act) runSim();
}
function simPos(r) { return r === NET.me ? GAME.me : GAME.remoteForSim(); }
function simFlags(r) { return r === NET.me ? GAME.myFlags() : (NET.rpos.f | 0); }
function ev(...e) { const x = [SIM.eid++, ...e]; SIM.ev.push(x); if (typeof onSimEvent === 'function') onSimEvent(x, true); }
const ch_ = r => charById(S.players[r] ? S.players[r].ch : 'b1');
function addCharge(r, n) { if (S.mode === 'stand') SIM.charge[r] = Math.min(100, SIM.charge[r] + n); }

function stepSim(dt) {
  const s = SIM; if (!s || !S) return;
  const oth = other(NET.me);
  s.paused = !online(oth) || !online(NET.me);
  if (!s.paused) {
    if (s.cd > 0) { s.cd -= dt; }
    else if (s.kind === 'race') stepRace(dt); else stepFight(dt);
  }
  if (!SIM) return;
  s.snapAcc += dt;
  if (s.snapAcc > 2.5 && !s.paused && s.cd <= 0) { s.snapAcc = 0; S.act.snap = { rid: s.rid, t: s.t, got: { ...s.got }, hp: { ...s.hp }, charge: { ...s.charge }, stat: clone(s.stat), wins: { ...s.wins }, round: s.round }; commit(); }
  s.sendAcc += dt;
  if (s.sendAcc >= 1 / 15) { s.sendAcc = 0; sendTick(simView(true)); s.ev = []; }
}
function fxTick(dt) {
  for (const r of ['h', 'g']) { const f = SIM.fx[r]; for (const k in f) if (f[k] > 0) f[k] = Math.max(0, f[k] - dt); }
}
function simView(net) {
  const s = SIM, r1 = x => Math.round(x * 10) / 10;
  const fxs = {}; for (const r of ['h', 'g']) { fxs[r] = {}; for (const [k, v] of Object.entries(s.fx[r])) if (v > 0) fxs[r][k] = r1(v); }
  return {
    rid: s.rid, k: s.kind, cd: r1(s.cd), p: s.paused ? 1 : 0, t: r1(Math.max(0, s.dur - s.t)), got: s.got, hp: { h: r1(s.hp.h), g: r1(s.hp.g) }, mhp: s.maxhp,
    wins: s.wins, round: s.round, ch: { h: Math.floor(s.charge.h), g: Math.floor(s.charge.g) }, fx: fxs, combo: { h: s.combo.h.n, g: s.combo.g.n },
    it: s.items.map(i => [i.id, i.k, r1(i.x), r1(i.y), r1(i.vx || 0), r1(i.vy || 0), i.pu || '']),
    pr: s.proj.map(p => [p.id, p.k, r1(p.x), r1(p.y), r1(p.vx), r1(p.vy), p.o]),
    bm: s.beams.map(b => [b.x, b.o, r1(b.t), b.warm, b.dur, b.col || 0, b.y0 || 0, b.y1 || 0]),
    cat: [r1(s.cat.x), s.cat.vx], ev: net ? s.ev : [], th: s.theme, sid: s.sid,
  };
}

/* ---- Carrera ---- */
function stepRace(dt) {
  const s = SIM; s.t += dt; fxTick(dt);
  const fin = s.theme === 'final';
  s.sH -= dt; s.sB -= dt; s.sP -= dt;
  const hearts = s.items.filter(i => i.k === 'heart' || i.k === 'gold').length;
  if (s.sH <= 0 && hearts < 11) { s.sH = rnd(0.22, 0.5); const gold = Math.random() < (fin ? 0.16 : 0.11); s.items.push({ id: s.nid++, k: gold ? 'gold' : 'heart', x: rnd(10, 150), y: 44, vx: 0, vy: gold ? rnd(36, 46) : rnd(16, 30) }); }
  if (s.sB <= 0) { s.sB = fin ? rnd(1.2, 2.2) : rnd(1.8, 3.2); s.items.push({ id: s.nid++, k: 'bomb', x: rnd(10, 150), y: 44, vx: 0, vy: rnd(30, 42) }); }
  if (s.sP <= 0) { s.sP = rnd(5, 8); if (!s.items.some(i => i.k === 'pu')) s.items.push({ id: s.nid++, k: 'pu', pu: RACE_PU[Math.floor(Math.random() * RACE_PU.length)], x: rnd(16, 144), y: 44, vx: 0, vy: 18 }); }
  const P = { h: simPos('h'), g: simPos('g') };
  for (const it of s.items) {
    let pulled = false;
    for (const r of ['h', 'g']) {
      const f = s.fx[r]; if ((f.mag > 0 || f.homing > 0) && (it.k === 'heart' || it.k === 'gold')) {
        const p = P[r], dx = p.x - it.x, dy = p.y - it.y, d = Math.hypot(dx, dy), R = f.homing > 0 ? 400 : 55;
        if (d < R && d > 0.1) { const sp = f.homing > 0 ? 140 : 95; it.x += dx / d * sp * dt; it.y += dy / d * sp * dt; pulled = true; }
      }
    }
    if (!pulled) { it.y += it.vy * dt; it.x += (it.vx || 0) * dt; }
  }
  s.items = s.items.filter(it => {
    if (it.y > WORLD.H + 8) return false;
    for (const r of ['h', 'g']) {
      const p = P[r]; if (Math.abs(p.x - it.x) < 11 && Math.abs(p.y - it.y) < 13) { if (raceTake(r, it)) return false; }
    }
    return true;
  });
  // carga pasiva del stand
  addCharge('h', dt * 2.5); addCharge('g', dt * 2.5);
  if (s.t >= s.dur || s.got.h >= S.act.target || s.got.g >= S.act.target) endSim();
}
function raceTake(r, it) {
  const s = SIM, f = s.fx[r], o = other(r);
  if (it.k === 'heart' || it.k === 'gold') {
    let val = it.k === 'gold' ? 3 : 1; if (f.x2 > 0) val *= 2;
    const c = s.combo[r]; c.n = (s.t - c.t < 1.6) ? c.n + 1 : 1; c.t = s.t;
    s.stat[r].maxCombo = Math.max(s.stat[r].maxCombo, c.n);
    let bonus = 0; if (c.n >= 5 && c.n % 5 === 0) bonus = 2;
    s.got[r] += val + bonus; s.stat[r].hearts += 1; if (it.k === 'gold') s.stat[r].gold++;
    addCharge(r, it.k === 'gold' ? 15 : 6);
    ev('h', r, it.x, it.y, val + bonus, c.n, it.k === 'gold' ? 1 : 0);
    return true;
  }
  if (it.k === 'pu') {
    s.stat[r].pu++;
    if (it.pu === 'freeze') { if (s.fx[o].shield > 0) ev('blk', o, simPos(o).x, simPos(o).y); else s.fx[o].freeze = 2.5; }
    else s.fx[r][it.pu] = it.pu === 'speed' ? 5 : 6;
    ev('pu', r, it.pu, it.x, it.y);
    return true;
  }
  if (it.k === 'bomb') {
    const flags = simFlags(r);
    if (f.shield > 0 || (flags & 4)) { ev('blk', r, it.x, it.y); s.stat[r].dodges++; return true; }
    if (f.stun > 0) return false;
    f.stun = 1.2; s.got[r] = Math.max(0, s.got[r] - 2); s.combo[r].n = 0; s.stat[r].bombs++;
    ev('bomb', r, it.x, it.y);
    return true;
  }
  return false;
}

/* ---- Guerra de almohadas ---- */
function stepFight(dt) {
  const s = SIM; s.t += dt; fxTick(dt);
  s.cool.h -= dt; s.cool.g -= dt;
  const P = { h: simPos('h'), g: simPos('g') };
  // gatito del medio
  s.cat.x += s.cat.vx * dt; if (s.cat.x < 18 || s.cat.x > 142) { s.cat.vx *= -1; s.cat.x = Math.max(18, Math.min(142, s.cat.x)); }
  // ráfagas del stand
  for (const r of ['h', 'g']) {
    if (s.barrage[r] > 0) { s.bt[r] -= dt; if (s.bt[r] <= 0) { s.bt[r] = 0.08; s.barrage[r]--; const p = P[r], o = P[other(r)]; spawnProj(r, 'fist', p.x + rnd(-6, 6), (o.x - p.x) * 0.9 + rnd(-30, 30), 175, 0.5); } }
  }
  // poderes en el piso
  s.sP -= dt;
  if (s.sP <= 0) { s.sP = rnd(6, 9); const side = Math.random() < 0.5 ? 'h' : 'g'; const b = boundsOf('fight', side); if (s.items.filter(i => i.side === side).length < 1) s.items.push({ id: s.nid++, k: 'pu', pu: FIGHT_PU[Math.floor(Math.random() * FIGHT_PU.length)], x: rnd(b[0] + 6, b[1] - 6), y: rnd(b[2] + 6, b[3] - 6), vx: 0, vy: 0, side, life: 9 }); }
  s.items = s.items.filter(it => {
    it.life -= dt; if (it.life <= 0) return false;
    const p = P[it.side]; if (Math.abs(p.x - it.x) < 11 && Math.abs(p.y - it.y) < 13) { fightPU(it.side, it.pu, it.x, it.y); return false; }
    return true;
  });
  // proyectiles
  for (const p of s.proj) {
    if (p.home) { const tgt = P[other(p.o)]; const ax = tgt.x - p.x; p.vx += Math.sign(ax) * Math.min(Math.abs(ax) * 4, 260) * dt; p.vx = Math.max(-90, Math.min(90, p.vx)); }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x < 4 || p.x > 156) { p.vx *= -1; p.x = Math.max(4, Math.min(156, p.x)); }
  }
  s.proj = s.proj.filter(p => {
    if (p.y < -10 || p.y > WORLD.H + 10) return false;
    if (!p.home && p.k !== 'tornado' && p.k !== 'fist' && Math.abs(p.x - s.cat.x) < 9 && Math.abs(p.y - 110) < 5) { ev('cat', p.x, p.y); return false; }
    const r = other(p.o), t = P[r], f = s.fx[r];
    const rad = (p.rad || 6);
    if (Math.abs(t.x - p.x) < rad + 4 && Math.abs(t.y - p.y) < rad + 6) {
      if (p.dodged === r) return true;
      if (simFlags(r) & 8) { p.dodged = r; s.stat[r].dodges++; ev('dodge', r, t.x, t.y); return true; }
      if (f.reflect > 0) { p.o = r; p.vy *= -1; p.vx *= -1; ev('refl', r, p.x, p.y); return true; }
      if (f.shield > 0) { ev('blk', r, p.x, p.y); return false; }
      if (f.inv > 0 && p.k !== 'fist') return false;
      fightHit(p.o, r, p.dmg || 1, p.x, p.y, p.k);
      if (p.k === 'tornado') f.stun = 1.5;
      return p.k === 'tornado' ? false : false;
    }
    if (p.k === 'tornado') { // el tornado se traga otros proyectiles
      for (const q of s.proj) if (q !== p && q.o !== p.o && Math.abs(q.x - p.x) < 12 && Math.abs(q.y - p.y) < 12) q.y = -999;
    }
    return true;
  });
  // rayos láser
  for (const b of s.beams) {
    b.t += dt;
    if (b.t > b.warm && !b.hit) {
      const r = other(b.o), t = P[r];
      if (Math.abs(t.x - b.x) < 10) {
        if (simFlags(r) & 8) { b.hit = true; ev('dodge', r, t.x, t.y); }
        else if (s.fx[r].shield > 0) { b.hit = true; ev('blk', r, t.x, t.y); }
        else { b.hit = true; fightHit(b.o, r, 2, t.x, t.y, 'laser'); }
      }
    }
  }
  s.beams = s.beams.filter(b => b.t < b.dur);
  addCharge('h', dt * 3); addCharge('g', dt * 3);
  // fin de round
  if (s.hp.h <= 0 || s.hp.g <= 0 || s.t >= s.dur) {
    const w = s.hp.h > s.hp.g ? 'h' : s.hp.g > s.hp.h ? 'g' : null;
    if (w) s.wins[w]++;
    const need = Math.ceil((S.act.bestOf || 3) / 2);
    ev('round', w || '', s.round);
    if (s.wins.h >= need || s.wins.g >= need || s.round >= (S.act.bestOf || 3)) return endSim();
    s.round++; s.t = 0; s.hp = { h: s.maxhp, g: s.maxhp }; s.proj = []; s.beams = []; s.items = []; s.cd = 3.2; s.rid = now();
    s.fx = { h: newFx(), g: newFx() }; s.barrage = { h: 0, g: 0 };
    S.act.round = s.round; S.act.wins = { ...s.wins }; S.act.rid = s.rid; commit();
  }
}
function spawnProj(o, k, x, vx, sp, dmg, extra = {}) {
  const r = SIM; const dir = o === 'h' ? -1 : 1; const P = simPos(o);
  r.proj.push({ id: r.nid++, k, x, y: P.y + dir * 10, vx, vy: dir * sp, o, dmg, rad: 6 * (charById(S.players[o].ch).st.pow || 1), ...extra });
}
function fightHit(att, r, dmg, x, y, k) {
  const s = SIM; dmg *= (k === 'pillow' || k === 'kiss') ? 1 : 1;
  s.hp[r] = Math.max(0, s.hp[r] - dmg); s.fx[r].inv = k === 'fist' ? 0 : 0.45;
  const c = s.combo[att]; c.n = (s.t - c.t < 3) ? c.n + 1 : 1; c.t = s.t; s.combo[r].n = 0;
  s.stat[att].hits++; s.stat[r].taken++; s.stat[att].maxCombo = Math.max(s.stat[att].maxCombo, c.n);
  addCharge(att, 12); addCharge(r, 8);
  ev('hit', r, x, y, dmg, c.n, k);
}
function fightPU(r, pu, x, y) {
  const s = SIM, o = other(r); s.stat[r].pu++;
  if (pu === 'heal') s.hp[r] = Math.min(s.maxhp, s.hp[r] + 2);
  else if (pu === 'freeze') { if (s.fx[o].shield > 0) ev('blk', o, simPos(o).x, simPos(o).y); else s.fx[o].freeze = 2; }
  else s.fx[r][pu] = pu === 'triple' ? 6 : 5;
  ev('pu', r, pu, x, y);
}
// Entradas de los jugadores (lanzar / stand)
function simInput(r, k) {
  const s = SIM; if (!s || s.paused || s.cd > 0 || !S.players[r]) return;
  const f = s.fx[r]; if (f.freeze > 0 || f.stun > 0) return;
  const c = ch_(r);
  if (k === 'throw' && s.kind === 'fight') {
    if (s.cool[r] > 0) return;
    s.cool[r] = 0.5 * c.st.cd;
    const P = simPos(r), kind = c.base === 'girl' ? 'kiss' : c.base === 'scary' ? 'phone' : 'pillow';
    if (f.triple > 0) { for (const vx of [-45, 0, 45]) spawnProj(r, kind, P.x, vx, 135, 1); }
    else spawnProj(r, kind, P.x, 0, 135, 1);
    ev('throw', r, P.x, P.y);
  }
  if (k === 'stand' && S.mode === 'stand') {
    if (s.charge[r] < 100) return;
    s.charge[r] = 0; s.stat[r].stands++; f.stand = 2.5;
    const a = c.stand.a, o = other(r), P = simPos(r), O = simPos(o);
    if (s.kind === 'fight') {
      if (a === 'barrage') { s.barrage[r] = 12; s.bt[r] = 0.35; }
      else if (a === 'freeze') s.fx[o].freeze = 2.5;
      else if (a === 'shield') { f.shield = 5; f.reflect = 5; }
      else if (a === 'homing') { for (let i = 0; i < 6; i++) spawnProj(r, 'pheart', P.x + (i - 2.5) * 6, (i - 2.5) * 25, 105, 0.75, { home: 1 }); }
      else if (a === 'laser') s.beams.push({ x: P.x, o: r, t: 0, warm: 0.4, dur: 1.0, hit: false });
      else if (a === 'boo') { if (s.fx[o].shield > 0 && s.fx[o].reflect <= 0) ev('blk', o, O.x, O.y); else { s.fx[o].stun = 2; fightHit(r, o, 1, O.x, O.y, 'boo'); } }
    } else {
      if (a === 'barrage') { for (const it of s.items.slice()) if ((it.k === 'heart' || it.k === 'gold') && Math.hypot(it.x - P.x, it.y - P.y) < 75) { raceTake(r, it); it.y = 9999; } }
      else if (a === 'boo') { s.fx[o].stun = 2; const st = Math.min(3, s.got[o]); s.got[o] -= st; s.got[r] += st; }
      else if (a === 'freeze') s.fx[o].freeze = 3;
      else if (a === 'shield') { f.shield = 6; f.x2 = 6; }
      else if (a === 'homing') f.homing = 4.5;
      else if (a === 'laser') { for (const it of s.items) if (Math.abs(it.x - P.x) < 14) { if (it.k === 'bomb') { it.y = 9999; } else if (it.k !== 'pu') { raceTake(r, it); it.y = 9999; } } s.beams.push({ x: P.x, o: r, t: 0, warm: 0, dur: 0.6, hit: true }); }
    }
    ev('stand', r, a, P.x, P.y, O.x, O.y);
  }
}
function endSim() {
  const s = SIM; if (!s || s.ended) return; s.ended = true;
  for (const r of ['h', 'g']) for (const k in s.stat[r]) { if (k === 'maxCombo') S.stats[r][k] = Math.max(S.stats[r][k], s.stat[r][k]); else S.stats[r][k] += s.stat[r][k]; }
  if (s.kind === 'race') {
    const m = S.act.mult; S.score.h += s.got.h * m; S.score.g += s.got.g * m;
    const w = s.got.h > s.got.g ? 'h' : s.got.g > s.got.h ? 'g' : null; if (w) S.score[w] += 10;
    S.last = { kind: 'race', got: { ...s.got }, mult: m, winner: w, stat: s.stat };
  } else {
    S.score.h += s.wins.h * 10; S.score.g += s.wins.g * 10;
    const w = s.wins.h > s.wins.g ? 'h' : s.wins.g > s.wins.h ? 'g' : null; if (w) S.score[w] += 10;
    S.last = { kind: 'fight', wins: { ...s.wins }, winner: w, stat: s.stat };
  }
  delete S.act.snap; stopSim(); goBoard(); commit();
}
