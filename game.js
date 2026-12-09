'use strict';
/* Nuestro Juego 💘 — juego en línea para 2. Supabase Realtime (broadcast + presence). */
const SB_URL = 'https://ttgebmctkcbqjnpxlngz.supabase.co';
const SB_KEY = 'sb_publishable_YRtWN4cIgITd8gWGa13U1Q_HSK4l7pI'; // llave pública (anon), segura para el frontend
const sb = window.supabase.createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 40 } } });

const LS = 'nuestro_juego_v1';
const W = 120, H = 160; // mundo en pixeles
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const other = r => (r === 'h' ? 'g' : 'h');
const rnd = (a, b) => a + Math.random() * (b - a);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- Pixel art ---------- */
const BOY = [
  '...HHHHHH...', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HSSSSSSSSH.', '.SSESSSSESS.', '.SSESSSSESS.', '.SBSSMMSSBS.', '..SSSSSSSS..',
  '...CCCCCC...', '..CCCCCCCC..', '.SCCCCCCCCS.', '.SCCCCCCCCS.', '...PPPPPP...', '...PP..PP...', '...PP..PP...', '..KKK..KKK..'];
const GIRL = [
  '...HHHHHH...', '..HHHHHHHH..', '.HHHHHHHHHH.', '.HSSSSSSSSH.', 'HHSESSSSESHH', 'HHSESSSSESHH', 'HHBSSMMSSBHH', 'HH.SSSSSS.HH',
  'HH.CCCCCC.HH', 'H.CCCCCCCC.H', '.SCCCCCCCCS.', '..CCCCCCCC..', '.CCCCCCCCCC.', '....SS.SS...', '....SS.SS...', '...KKK.KKK..'];
const HEART = ['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'];
const PILLOW = ['.WWWWWW.', 'WWWWWWWW', 'WWWPPWWW', 'WWWWWWWW', '.WWWWWW.'];
const AVS = [
  { id: 'b1', t: 'boy', n: 'Chico azul', H: '#3b2a1a', C: '#3d7bd9', P: '#2b3a55', S: '#f2c9a0' },
  { id: 'b2', t: 'boy', n: 'Chico rojo', H: '#111111', C: '#e04545', P: '#333333', S: '#d9a47a' },
  { id: 'b3', t: 'boy', n: 'Chico negro', H: '#6b3e1f', C: '#222222', P: '#444444', S: '#f5d0b0' },
  { id: 'g1', t: 'girl', n: 'Chica rosa', H: '#5a3018', C: '#ff6fa8', S: '#f2c9a0' },
  { id: 'g2', t: 'girl', n: 'Gótica', H: '#111111', C: '#5b2a86', S: '#f7e3d8', M: '#3a0030' },
  { id: 'g3', t: 'girl', n: 'Chica roja', H: '#b5442a', C: '#d62839', S: '#d9a47a' },
];
const avById = id => AVS.find(a => a.id === id) || AVS[0];
function drawPix(ctx, rows, pal, x, y, s = 1) {
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) {
    const col = pal[rows[r][c]]; if (!col) continue;
    ctx.fillStyle = col; ctx.fillRect(Math.round(x + c * s), Math.round(y + r * s), s, s);
  }
}
function drawAvatar(ctx, avId, x, y, s = 1) {
  const a = avById(avId);
  drawPix(ctx, a.t === 'boy' ? BOY : GIRL, { H: a.H, S: a.S, C: a.C, P: a.P || '#333', E: '#1a1030', B: '#ff8fa3', M: a.M || '#c2185b', K: '#2a2030' }, x, y, s);
}
function avCanvas(avId, s = 2) {
  const c = document.createElement('canvas'); c.width = 12 * s; c.height = 16 * s;
  const x = c.getContext('2d'); drawAvatar(x, avId, 0, 0, s); return c;
}
const STARS = Array.from({ length: 40 }, () => [Math.floor(Math.random() * W), Math.floor(Math.random() * H * 0.8), Math.random()]);

/* ---------- Contenido ---------- */
const QUIZ = [
  { me: '¿Cuál es tu comida favorita?', guess: '¿Cuál es la comida favorita de {n}?' },
  { me: '¿Cuál es tu color favorito?', guess: '¿Cuál es el color favorito de {n}?' },
  { me: '¿Qué es lo que más te da risa?', guess: '¿Qué es lo que más le da risa a {n}?' },
  { me: '¿Qué canción no te cansas de escuchar?', guess: '¿Qué canción no se cansa de escuchar {n}?' },
  { me: '¿Cuál es un sueño que tienes?', guess: '¿Cuál es un sueño que tiene {n}?' },
  { me: '¿A qué le tienes miedo?', guess: '¿A qué le tiene miedo {n}?' },
  { me: '¿Cuál es tu plan perfecto para un domingo?', guess: '¿Cuál es el plan perfecto de domingo para {n}?' },
  { me: '¿Cuál es tu antojo o dulce favorito?', guess: '¿Cuál es el antojo favorito de {n}?' },
  { me: '¿Cuál es tu serie o película favorita?', guess: '¿Cuál es la serie o peli favorita de {n}?' },
  { me: '¿Qué animal te encanta?', guess: '¿Qué animal le encanta a {n}?' },
];
const FINALQ = [
  { me: 'Si pudieras viajar a cualquier lugar del mundo, ¿a dónde irías?', guess: '¿A dónde viajaría {n} si pudiera ir a cualquier lugar?' },
  { me: '¿Qué superpoder te gustaría tener?', guess: '¿Qué superpoder le gustaría tener a {n}?' },
  { me: '¿Qué es lo que más te gusta de ti?', guess: '¿Qué es lo que más le gusta de sí mism@ a {n}?' },
  { me: '¿Qué harías si te ganaras la lotería?', guess: '¿Qué haría {n} si se ganara la lotería?' },
];
const ROMQ = [
  '¿Qué fue lo primero que te gustó de mí?', '¿Cuál es tu recuerdo favorito conmigo?', 'Descríbeme en 3 palabras',
  '¿Qué canción te hace pensar en mí?', '¿Qué es lo que más te gusta de mi forma de ser?', '¿A dónde te gustaría que nos fuéramos de viaje?',
  '¿Qué cosita pequeña hago que te hace feliz?', 'Termina la frase: "Me encanta cuando tú..."', '¿Cómo sería nuestra cita perfecta?',
  '¿Qué apodo me pondrías y por qué?', '¿Qué es lo que más extrañas de mí cuando no estamos juntos?', 'Si fuéramos personajes de una peli, ¿cuál sería?',
];
const LEVELS = {
  1: { t: '¿Qué tanto me conoces?', d: 'Primero cada uno responde sobre sí mismo, en secreto 🤫. Después adivinan lo que puso el otro, y el dueño de la respuesta dice si le atinaron. +10 por cada acierto.' },
  2: { t: 'Carrera de corazones', d: 'Muévanse con el joystick (o flechas) y agarren los corazones que caen 💖. Los dorados valen x3. Gana el primero en 20 o el que tenga más en 45 segundos.' },
  3: { t: 'Preguntas del corazón', d: 'A cada uno le sale una pregunta romántica sobre el otro. Respondan con todo el corazón, y el otro califica de 1 a 3 corazones. Cada corazón vale 5 puntos 💌' },
  4: { t: 'Guerra de almohadas y besitos', d: 'Cada uno en su mitad. Esquiva y lanza almohadas 🛏️ y besitos 💋 con el botón (o espacio). Cada uno tiene 5 vidas. Al mejor de 3 rounds.' },
  5: { t: 'La gran final', d: 'Carrera rápida de corazones (25 s, valen doble) y luego una última pregunta sobre el otro que vale 20 puntos. ¡El que gane se lleva el boleto dorado! 🎟️' },
};
const PRIZES = ['Un abrazo largo 🤗', 'Una cita 🍕', 'Un masaje 💆', 'Una canción dedicada 🎶', 'Muchos besitos 😘', 'Lo que quieras ✨'];

/* ---------- Estado ---------- */
let me = null, code = null, S = null, ch = null, joined = false;
let online = { h: false, g: false };
let myPos = { x: 60, y: 140 }, remPos = { x: 60, y: 20 }, remDraw = { x: 60, y: 20 };
let tick = null, tickAt = 0, lastRid = null;
let A = null; // runtime de acción (solo anfitrión)
let saveT = null;
const keep = {}; // borradores de inputs

function newState() {
  return { v: 0, phase: 'waiting', level: 0, sub: '', players: { h: null, g: null }, score: { h: 0, g: 0 }, ready: { h: false, g: false }, quiz: null, rom: null, act: null, last: null, prize: null };
}
function loadLocal() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } }
function saveLocal(o) { localStorage.setItem(LS, JSON.stringify({ ...loadLocal(), ...o })); }

function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200); }

/* ---------- Red ---------- */
function send(event, payload) { if (ch) ch.send({ type: 'broadcast', event, payload }); }
function commit() {
  S.v++; send('state', S); render();
  clearTimeout(saveT); saveT = setTimeout(() => sb.from('juego_rooms').update({ state: S }).eq('code', code).then(({ error }) => error && console.warn(error)), 400);
}
function act(a) { if (me === 'h') handleAct('h', a); else { if (!online.h) toast('Tu pareja no está conectada 😢'); send('act', a); } }

function connect() {
  if (ch) sb.removeChannel(ch);
  ch = sb.channel('juego-' + code, { config: { broadcast: { self: false }, presence: { key: me } } });
  ch.on('broadcast', { event: 'state' }, ({ payload }) => { if (me === 'g') setState(payload); });
  ch.on('broadcast', { event: 'act' }, ({ payload }) => { if (me === 'h') handleAct('g', payload); });
  ch.on('broadcast', { event: 'hello' }, () => { if (me === 'h' && S) send('state', S); });
  ch.on('broadcast', { event: 'pos' }, ({ payload }) => { if (payload.id !== me) { remPos.x = payload.x; remPos.y = payload.y; } });
  ch.on('broadcast', { event: 'tick' }, ({ payload }) => { if (me === 'g') { tick = payload && payload.hs ? payload : null; tickAt = performance.now(); } });
  ch.on('presence', { event: 'sync' }, () => {
    const st = ch.presenceState(); const was = { ...online };
    online = { h: !!st.h, g: !!st.g };
    if (me === 'h' && online.g && !was.g && S) send('state', S);
    if (online[other(me)] && !was[other(me)] && was.h !== undefined) toast('💞 ' + (nameOf(other(me)) || 'Tu persona') + ' está conectad@');
    renderTop(); if (S && S.phase === 'waiting') render();
  });
  ch.subscribe(async status => {
    if (status === 'SUBSCRIBED') {
      await ch.track({ role: me, at: Date.now() });
      if (me === 'g') { send('hello', {}); sendJoin(); } else send('state', S);
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { toast('Se cayó la conexión, reintentando…'); setTimeout(connect, 2000); }
  });
}
function sendJoin() { const l = loadLocal(); send('act', { type: 'join', name: l.name, av: l.av }); }
function setState(ns) {
  const prevPhase = S && S.phase;
  S = ns;
  if (me === 'g') {
    const l = loadLocal();
    if (!S.players.g || S.players.g.name !== l.name || S.players.g.av !== l.av) sendJoin();
  }
  if (prevPhase !== S.phase) window.scrollTo(0, 0);
  render();
}
const nameOf = r => S && S.players[r] ? S.players[r].name : '';

/* ---------- Lógica del anfitrión ---------- */
function handleAct(from, a) {
  if (!S) return;
  const o = other(from);
  switch (a.type) {
    case 'join':
      if (from !== 'g') return;
      S.players.g = { name: String(a.name || 'Amor').slice(0, 16), av: avById(a.av).id }; commit(); break;
    case 'ready':
      if (!S.players.g) return;
      S.ready[from] = true;
      if (S.ready.h && S.ready.g) { S.ready = { h: false, g: false }; advance(); } else commit();
      break;
    case 'quizAns': if (Array.isArray(a.v) && S.phase === 'quiz' && S.quiz.step === 'answer') { S.quiz.ans[from] = a.v.map(x => String(x).slice(0, 120)); if (S.quiz.ans[o]) S.quiz.step = 'guess'; commit(); } break;
    case 'quizGuess': if (Array.isArray(a.v) && S.phase === 'quiz' && S.quiz.step === 'guess') { S.quiz.guess[from] = a.v.map(x => String(x).slice(0, 120)); if (S.quiz.guess[o]) S.quiz.step = 'judge'; commit(); } break;
    case 'quizJudge':
      if (Array.isArray(a.v) && S.phase === 'quiz' && S.quiz.step === 'judge') {
        S.quiz.judge[from] = a.v.map(Boolean);
        if (S.quiz.judge[o]) {
          const pts = S.quiz.pts;
          // judge.h = veredictos de h sobre lo que adivinó g
          S.score.g += S.quiz.judge.h.filter(Boolean).length * pts;
          S.score.h += S.quiz.judge.g.filter(Boolean).length * pts;
          S.quiz.step = 'done';
        }
        commit();
      } break;
    case 'romAns': if (S.phase === 'romance' && S.rom.step === 'answer') { S.rom.ans[from] = String(a.v).slice(0, 300); if (S.rom.ans[o] != null) S.rom.step = 'rate'; commit(); } break;
    case 'romRate':
      if (S.phase === 'romance' && S.rom.step === 'rate') {
        S.rom.rate[from] = Math.max(1, Math.min(3, a.v | 0));
        if (S.rom.rate[o]) { S.score.g += S.rom.rate.h * 5; S.score.h += S.rom.rate.g * 5; S.rom.step = 'reveal'; }
        commit();
      } break;
    case 'throw': if (A && A.kind === 'fight') throwP(from); break;
    case 'prize':
      if (S.phase === 'results' && !S.prize && (S.last.winner === from || S.last.winner === 'tie')) { S.prize = { by: from, text: String(a.v).slice(0, 80) }; commit(); }
      break;
    case 'again':
      S = { ...newState(), v: S.v, players: S.players, phase: 'waiting' }; A = null; commit(); break;
  }
}
function advance() {
  const p = S.phase;
  if (p === 'waiting') return intro(1);
  if (p === 'intro') return startLevel(S.level);
  if (p === 'quiz') return S.level === 5 ? results() : lvlEnd();
  if (p === 'romance') {
    if (S.rom.round < S.rom.total) { newRomRound(); return commit(); }
    return lvlEnd();
  }
  if (p === 'lvlend') {
    if (S.level === 5 && S.sub === 'race') return startQuiz(1, 20, true);
    return intro(S.level + 1);
  }
}
function intro(n) { S.phase = 'intro'; S.level = n; S.sub = ''; S.last = null; commit(); }
function lvlEnd() { S.phase = 'lvlend'; commit(); }
function startLevel(n) {
  if (n === 1) startQuiz(5, 10, false);
  else if (n === 2) startAction('race', { dur: 45, target: 20, mult: 2 });
  else if (n === 3) { S.rom = { round: 0, total: 3, used: [], qs: null, step: 'answer', ans: {}, rate: {} }; S.phase = 'romance'; newRomRound(); commit(); }
  else if (n === 4) startAction('fight', {});
  else if (n === 5) { S.sub = 'race'; startAction('race', { dur: 25, target: 14, mult: 4 }); }
}
function startQuiz(nq, pts, final) {
  const pool = final ? FINALQ : QUIZ;
  const idx = shuffle(pool.map((_, i) => i)).slice(0, nq);
  S.phase = 'quiz'; S.sub = final ? 'final' : '';
  S.quiz = { final, pts, qs: idx, step: 'answer', ans: {}, guess: {}, judge: {} };
  commit();
}
function newRomRound() {
  const free = ROMQ.map((_, i) => i).filter(i => !S.rom.used.includes(i));
  const [a, b] = shuffle(free);
  S.rom.used.push(a, b); S.rom.round++;
  S.rom.qs = { h: a, g: b }; S.rom.step = 'answer'; S.rom.ans = {}; S.rom.rate = {};
}
function results() {
  const w = S.score.h > S.score.g ? 'h' : S.score.g > S.score.h ? 'g' : 'tie';
  S.phase = 'results'; S.last = { winner: w }; S.prize = null; commit();
}

/* ---------- Mini juegos en tiempo real (simulados por el anfitrión) ---------- */
const SPAWN = {
  race: { h: { x: 40, y: 140 }, g: { x: 80, y: 140 } },
  fight: { h: { x: 60, y: 140 }, g: { x: 60, y: 20 } },
};
function bounds(kind, role) {
  if (kind === 'fight') return role === 'h' ? [8, 112, 92, 152] : [8, 112, 8, 68];
  return [6, 114, 10, 152];
}
function startAction(kind, opt) {
  S.phase = kind; S.act = { kind, rid: Date.now(), ...opt };
  if (kind === 'fight') S.act.wins = { h: 0, g: 0 };
  commit();
  runAction();
}
function runAction() {
  const k = S.act.kind;
  A = { kind: k, rid: S.act.rid, t: 0, dur: k === 'race' ? S.act.dur : 30, hearts: [], proj: [], got: { h: 0, g: 0 }, hp: { h: 5, g: 5 }, round: 1, wins: S.act.wins || { h: 0, g: 0 }, spawn: 0, cd: { h: 0, g: 0 }, pause: 1.5, nid: 1, sendAcc: 0, msg: '¡Listos!' };
  myPos = { ...SPAWN[k][me] };
  clearInterval(runAction.iv);
  let last = performance.now();
  runAction.iv = setInterval(() => { const n = performance.now(); const dt = Math.min(0.2, (n - last) / 1000); last = n; stepAction(dt); }, 40);
}
function hostPos(r) { return r === me ? myPos : remPos; }
function stepAction(dt) {
  if (!A) return;
  if (A.pause > 0) { A.pause -= dt; if (A.pause <= 0) A.msg = ''; sendTick(dt); return; }
  A.t += dt;
  if (A.kind === 'race') {
    A.spawn -= dt;
    if (A.spawn <= 0 && A.hearts.length < 7) {
      A.spawn = rnd(0.35, 0.8);
      const gold = Math.random() < 0.12;
      A.hearts.push({ id: A.nid++, x: rnd(8, 112), y: -6, vy: gold ? rnd(35, 45) : rnd(14, 26), g: gold ? 1 : 0 });
    }
    for (const ht of A.hearts) ht.y += ht.vy * dt;
    A.hearts = A.hearts.filter(ht => {
      if (ht.y > H + 6) return false;
      for (const r of ['h', 'g']) {
        const p = hostPos(r);
        if (Math.abs(p.x - ht.x) < 9 && Math.abs(p.y - (ht.y + 3)) < 11) { A.got[r] += ht.g ? 3 : 1; return false; }
      }
      return true;
    });
    if (A.t >= A.dur || A.got.h >= S.act.target || A.got.g >= S.act.target) return endRace();
  } else {
    A.cd.h -= dt; A.cd.g -= dt;
    for (const p of A.proj) p.y += p.vy * dt;
    A.proj = A.proj.filter(p => {
      if (p.y < -8 || p.y > H + 8) return false;
      const tgt = other(p.o), tp = hostPos(tgt);
      if (Math.abs(tp.x - p.x) < 8 && Math.abs(tp.y - p.y) < 9) { A.hp[tgt] = Math.max(0, A.hp[tgt] - 1); return false; }
      return true;
    });
    if (A.hp.h <= 0 || A.hp.g <= 0 || A.t >= A.dur) {
      const w = A.hp.h > A.hp.g ? 'h' : A.hp.g > A.hp.h ? 'g' : null;
      if (w) A.wins[w]++;
      if (A.wins.h >= 2 || A.wins.g >= 2 || A.round >= 3) return endFight();
      A.round++; A.t = 0; A.hp = { h: 5, g: 5 }; A.proj = []; A.pause = 2; A.rid = Date.now();
      A.msg = w ? `¡Round para ${nameOf(w)}!` : '¡Empate!';
      myPos = { ...SPAWN.fight[me] };
    }
  }
  sendTick(dt);
}
function throwP(r) {
  if (!A || A.pause > 0 || A.cd[r] > 0) return;
  A.cd[r] = 0.55;
  const p = hostPos(r);
  A.proj.push({ x: p.x, y: p.y + (r === 'h' ? -8 : 8), vy: r === 'h' ? -110 : 110, o: r });
}
function sendTick(dt) {
  A.sendAcc += dt;
  if (A.sendAcc < 0.066) return; A.sendAcc = 0;
  send('tick', { k: A.kind, rid: A.rid, t: Math.max(0, A.dur - A.t), got: A.got, hp: A.hp, wins: A.wins, round: A.round, msg: A.msg,
    hs: A.hearts.map(h => [Math.round(h.x), Math.round(h.y), h.vy, h.g]), ps: A.proj.map(p => [Math.round(p.x), Math.round(p.y), p.vy, p.o]) });
}
function hostTickView() {
  return { k: A.kind, rid: A.rid, t: Math.max(0, A.dur - A.t), got: A.got, hp: A.hp, wins: A.wins, round: A.round, msg: A.msg,
    hs: A.hearts.map(h => [h.x, h.y, 0, h.g]), ps: A.proj.map(p => [p.x, p.y, 0, p.o]) };
}
function stopAction() { clearInterval(runAction.iv); A = null; send('tick', null); }
function endRace() {
  const g = A.got, m = S.act.mult;
  S.score.h += g.h * m; S.score.g += g.g * m;
  const w = g.h > g.g ? 'h' : g.g > g.h ? 'g' : null;
  if (w) S.score[w] += 10;
  S.last = { kind: 'race', got: { ...g }, mult: m, winner: w };
  stopAction(); lvlEnd();
}
function endFight() {
  const wn = A.wins;
  S.score.h += wn.h * 10; S.score.g += wn.g * 10;
  const w = wn.h > wn.g ? 'h' : wn.g > wn.h ? 'g' : null;
  if (w) S.score[w] += 10;
  S.last = { kind: 'fight', wins: { ...wn }, winner: w };
  stopAction(); lvlEnd();
}

/* ---------- Controles ---------- */
const keys = {};
let joy = { x: 0, y: 0 };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  keys[e.key.toLowerCase()] = true;
  if (e.key === ' ' && S && S.phase === 'fight') { e.preventDefault(); act({ type: 'throw' }); }
  if (e.key.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
function inputVec() {
  let x = joy.x, y = joy.y;
  if (keys.arrowleft || keys.a) x -= 1; if (keys.arrowright || keys.d) x += 1;
  if (keys.arrowup || keys.w) y -= 1; if (keys.arrowdown || keys.s) y += 1;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  return { x, y };
}
function setupJoy(el) {
  const knob = el.querySelector('.knob'); let id = null;
  const move = e => {
    const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    joy = { x: Math.abs(dx) < 0.15 ? 0 : dx, y: Math.abs(dy) < 0.15 ? 0 : dy };
    knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`;
  };
  el.addEventListener('pointerdown', e => { id = e.pointerId; el.setPointerCapture(id); move(e); e.preventDefault(); });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  const up = e => { if (e.pointerId === id) { id = null; joy = { x: 0, y: 0 }; knob.style.transform = ''; } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

/* ---------- Bucle de dibujo ---------- */
let loopOn = false, lastF = 0, posAcc = 0, lastSent = '';
function loop(ts) {
  try { frame(ts); } catch (e) { console.error(e); }
  if (loopOn) requestAnimationFrame(loop);
}
function frame(ts) {
  if (!S || (S.phase !== 'race' && S.phase !== 'fight')) { loopOn = false; return; }
  const dt = Math.min(0.1, (ts - (lastF || ts)) / 1000); lastF = ts;
  const cv = $('#cv'); if (!cv) return;
  const ctx = cv.getContext('2d');
  const kind = S.phase; const flip = kind === 'fight' && me === 'g';
  const tv = me === 'h' ? (A ? hostTickView() : null) : tick;
  const age = me === 'h' ? 0 : (performance.now() - tickAt) / 1000;
  if (tv && tv.rid !== lastRid) { lastRid = tv.rid; myPos = { ...SPAWN[kind][me] }; remPos = { ...SPAWN[kind][other(me)] }; remDraw = { ...remPos }; }
  const paused = !tv || !!tv.msg;
  // mover
  if (!paused) {
    const v = inputVec(); const sp = 62;
    myPos.x += v.x * sp * dt; myPos.y += (flip ? -v.y : v.y) * sp * dt;
    const [x0, x1, y0, y1] = bounds(kind, me);
    myPos.x = Math.max(x0, Math.min(x1, myPos.x)); myPos.y = Math.max(y0, Math.min(y1, myPos.y));
  }
  posAcc += dt;
  if (posAcc > 0.075) { posAcc = 0; const s = Math.round(myPos.x * 10) + ',' + Math.round(myPos.y * 10); if (s !== lastSent || Math.random() < 0.1) { lastSent = s; send('pos', { id: me, x: +myPos.x.toFixed(1), y: +myPos.y.toFixed(1) }); } }
  remDraw.x += (remPos.x - remDraw.x) * Math.min(1, dt * 12); remDraw.y += (remPos.y - remDraw.y) * Math.min(1, dt * 12);
  // dibujar
  const fy = y => (flip ? H - y : y);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b0628'); g.addColorStop(0.7, '#2a1660'); g.addColorStop(1, '#6b2f7d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const [x, y, b] of STARS) { ctx.fillStyle = (Math.sin(ts / 500 + b * 10) > 0) ? '#ffffff' : '#9d8fd9'; ctx.fillRect(x, y, 1, 1); }
  // luna
  ctx.fillStyle = '#fff6c9'; ctx.fillRect(98, 8, 10, 10); ctx.fillRect(97, 10, 12, 6); ctx.fillStyle = '#e8dca0'; ctx.fillRect(101, 11, 2, 2);
  if (kind === 'race') { ctx.fillStyle = '#2f7a4a'; ctx.fillRect(0, 156, W, 4); ctx.fillStyle = '#48b36b'; for (let x = 0; x < W; x += 4) ctx.fillRect(x, 155, 2, 1); }
  else { ctx.fillStyle = '#ff6fa855'; for (let x = 0; x < W; x += 6) ctx.fillRect(x, 79, 3, 2); }
  if (tv) {
    for (const [x, y, vy, gold] of tv.hs) drawPix(ctx, HEART, { R: gold ? '#ffd23f' : '#ff3d8b' }, Math.round(x - 3), Math.round(fy(y + vy * age) - 3), 1);
    for (const [x, y, vy, o] of tv.ps) {
      const yy = fy(y + vy * age);
      if (o === 'h') drawPix(ctx, HEART, { R: '#ff6fa8' }, Math.round(x - 3), Math.round(yy - 3), 1);
      else drawPix(ctx, PILLOW, { W: '#ffffff', P: '#ffb3d1' }, Math.round(x - 4), Math.round(yy - 2), 1);
    }
  }
  const oth = other(me);
  if (S.players[oth]) drawAvatar(ctx, S.players[oth].av, Math.round(remDraw.x - 6), Math.round(fy(remDraw.y) - 8), 1);
  drawAvatar(ctx, S.players[me].av, Math.round(myPos.x - 6), Math.round(fy(myPos.y) - 8), 1);
  ctx.fillStyle = '#ffd23f'; const mx = Math.round(myPos.x), my = Math.round(fy(myPos.y) - 12);
  ctx.fillRect(mx - 2, my, 5, 1); ctx.fillRect(mx - 1, my + 1, 3, 1); ctx.fillRect(mx, my + 2, 1, 1);
  if (tv && tv.msg) { ctx.fillStyle = '#0b0628cc'; ctx.fillRect(0, 66, W, 26); }
  // HUD
  const hud = $('#hud');
  if (hud && tv) {
    const nm = r => esc(nameOf(r));
    if (kind === 'race') hud.innerHTML = `<span>💖 ${nm(me)}: ${tv.got[me]}</span><span class="tm">⏱ ${Math.ceil(tv.t)}</span><span>${nm(oth)}: ${tv.got[oth]}</span>`;
    else hud.innerHTML = `<span>${nm(me)}<span class="hp"><i style="width:${tv.hp[me] * 20}%"></i></span></span><span class="tm">R${tv.round} ⏱${Math.ceil(tv.t)}<br>${tv.wins[me]}-${tv.wins[oth]}</span><span><span class="hp"><i style="width:${tv.hp[oth] * 20}%"></i></span> ${nm(oth)}</span>`;
    const ms = $('#msg'); if (ms) ms.textContent = tv.msg || '';
  } else if (hud && !tv) hud.innerHTML = '<span class="wait">Esperando la señal</span>';
}
function ensureLoop() { if (!loopOn) { loopOn = true; lastF = 0; requestAnimationFrame(loop); } }

/* ---------- Render ---------- */
function renderTop() {
  const top = $('#top');
  if (!S || !S.players.h) { top.innerHTML = ''; return; }
  const pl = r => {
    const p = S.players[r]; if (!p) return `<div class="pl"><span class="nm">…</span></div>`;
    return `<div class="pl" data-av="${p.av}"><span class="cvs"></span><div><div class="nm">${esc(p.name)}${r === me ? ' (tú)' : ''}<span class="dot ${online[r] ? 'on' : ''}"></span></div><div class="sc">${S.score[r]}</div></div></div>`;
  };
  top.innerHTML = `<div class="bar">${pl(me)}<div class="lv">${S.level ? 'Nivel ' + S.level + '/5' : '💘'}<br>${esc(code)}</div>${pl(other(me))}</div>`;
  top.querySelectorAll('.pl[data-av]').forEach(d => d.querySelector('.cvs').replaceWith(avCanvas(d.dataset.av, 2)));
}
function captureInputs() { document.querySelectorAll('[data-k]').forEach(el => { keep[el.dataset.k] = el.value; }); }
function restoreInputs() { document.querySelectorAll('[data-k]').forEach(el => { if (keep[el.dataset.k] != null) el.value = keep[el.dataset.k]; }); }
let lastView = '';
function render() {
  renderTop();
  const app = $('#app');
  if (!S) return;
  if (S.phase === 'race' || S.phase === 'fight') {
    const key = S.phase + S.act.rid;
    if (lastView !== key) { lastView = key; app.innerHTML = viewAction(); setupJoy($('.joy')); const tb = $('.throw'); if (tb) tb.addEventListener('pointerdown', e => { e.preventDefault(); act({ type: 'throw' }); }); }
    ensureLoop(); return;
  }
  lastView = '';
  if (S.phase === 'waiting') for (const k in keep) delete keep[k];
  const ae = document.activeElement, af = ae && ae.dataset && ae.dataset.k;
  captureInputs();
  app.innerHTML = view();
  restoreInputs();
  if (af) { const el = document.querySelector(`[data-k="${af}"]`); if (el) el.focus(); }
  app.querySelectorAll('[data-av]').forEach(d => { if (!d.querySelector('canvas')) d.prepend(avCanvas(d.dataset.av, 4)); });
  app.querySelectorAll('.judge').forEach(d => { const v = jPick[d.dataset.i]; if (v !== undefined) d.querySelector(v ? '.y' : '.n').classList.add('on'); });
}
const pName = r => esc(nameOf(r));
const readyBtn = (label = '¡Listo!') => S.ready[me]
  ? `<p class="wait">Esperando a ${pName(other(me))}</p>`
  : `<button class="btn" onclick="act({type:'ready'})">${label}</button>`;

function view() {
  const o = other(me);
  switch (S.phase) {
    case 'waiting': {
      const both = S.players.h && S.players.g;
      let h = `<h1>Nuestro Juego 💘</h1>`;
      if (!both || !online.g || !online.h) {
        if (me === 'h' && !S.players.g) {
          h += `<div class="card center"><p>Tu código de sala es:</p><div class="bigcode">${esc(code)}</div><p class="sub">Compártelo con tu persona favorita para que entre 💌</p><button class="btn alt" onclick="shareCode()">Compartir link</button></div><p class="wait">Esperando que entre</p>`;
        } else h += `<p class="wait">Esperando a que ${pName(o) || 'tu persona'} se conecte</p>`;
      }
      if (both) h += `<div class="vs"><div class="p" data-av="${S.players.h.av}">${pName('h')}</div><div class="heartbeat">💖</div><div class="p" data-av="${S.players.g.av}">${pName('g')}</div></div>
        <div class="card"><p class="center">5 niveles, preguntas, carreras y guerra de almohadas. El que gane se lleva un boleto dorado 🎟️</p>${readyBtn('¡A jugar!')}</div>`;
      return h + `<button class="linkbtn" onclick="leave()">Salir de la sala</button>`;
    }
    case 'intro': {
      const L = LEVELS[S.level];
      return `<h2>Nivel ${S.level}</h2><h1>${L.t}</h1><div class="card"><p>${L.d}</p></div>${readyBtn('¡Estoy list@!')}`;
    }
    case 'quiz': return viewQuiz();
    case 'romance': return viewRom();
    case 'lvlend': return viewLvlEnd();
    case 'results': return viewResults();
  }
  return '';
}
function viewQuiz() {
  const q = S.quiz, o = other(me), on = nameOf(o);
  const pool = q.final ? FINALQ : QUIZ;
  const title = q.final ? '<h2>Pregunta final ⭐</h2>' : `<h2>¿Qué tanto me conoces?</h2>`;
  if (q.step === 'answer') {
    if (q.ans[me]) return title + `<div class="card center">¡Listo! Tus respuestas están guardadas en secreto 🤫</div><p class="wait">Esperando a que ${pName(o)} responda</p>`;
    return title + `<p class="sub">Responde sobre ti mism@. ${esc(on)} no las va a ver todavía 🤫</p><div class="card">${q.qs.map((qi, i) => `<div class="q"><div class="t">${i + 1}. ${esc(pool[qi].me)}</div><input type="text" maxlength="120" data-k="qa${q.final ? 'f' : ''}${i}" id="qa${i}" placeholder="Tu respuesta"></div>`).join('')}
      <button class="btn" onclick="submitList('quizAns','qa',${q.qs.length})">Guardar mis respuestas</button></div>`;
  }
  if (q.step === 'guess') {
    if (q.guess[me]) return title + `<div class="card center">¡Adivinanzas enviadas! 🔮</div><p class="wait">Esperando a que ${pName(o)} adivine</p>`;
    return title + `<p class="sub">Ahora adivina lo que respondió ${esc(on)} 🔮</p><div class="card">${q.qs.map((qi, i) => `<div class="q"><div class="t">${i + 1}. ${esc(pool[qi].guess.replace('{n}', on))}</div><input type="text" maxlength="120" data-k="qg${q.final ? 'f' : ''}${i}" id="qg${i}" placeholder="Yo creo que…"></div>`).join('')}
      <button class="btn" onclick="submitList('quizGuess','qg',${q.qs.length})">Enviar adivinanzas</button></div>`;
  }
  if (q.step === 'judge') {
    if (q.judge[me]) return title + `<div class="card center">¡Veredictos enviados! ⚖️</div><p class="wait">Esperando el veredicto de ${pName(o)}</p>`;
    return title + `<p class="sub">Tú eres el juez 👩‍⚖️ ¿${esc(on)} le atinó?</p><div class="card">${q.qs.map((qi, i) => `<div class="q"><div class="t">${i + 1}. ${esc(pool[qi].me)}</div>
      <div class="kv"><b>Tú pusiste:</b> ${esc(q.ans[me][i])}</div><div class="kv"><b>${esc(on)} adivinó:</b> ${esc(q.guess[o][i])}</div>
      <div class="judge" data-i="${i}"><button class="y" onclick="pickJ(${i},true,this)">¡Correcto! ✅</button><button class="n" onclick="pickJ(${i},false,this)">No 😤</button></div></div>`).join('')}
      <button class="btn" onclick="submitJudge(${q.qs.length})">Enviar veredicto</button></div>`;
  }
  // done
  const mine = q.judge[o].filter(Boolean).length, theirs = q.judge[me].filter(Boolean).length;
  return title + `<div class="card"><p class="center">Le atinaste a <b>${mine}/${q.qs.length}</b> (+${mine * q.pts})<br>${esc(on)} le atinó a <b>${theirs}/${q.qs.length}</b> (+${theirs * q.pts})</p>
    ${q.qs.map((qi, i) => `<div class="q"><div class="t">${esc(pool[qi].guess.replace('{n}', on))}</div><div class="kv"><b>Tú dijiste:</b> ${esc(q.guess[me][i])} ${q.judge[o][i] ? '✅' : '❌'}</div><div class="kv"><b>Era:</b> ${esc(q.ans[o][i])}</div></div>`).join('')}</div>${readyBtn('Siguiente ➜')}`;
}
function viewRom() {
  const r = S.rom, o = other(me), on = nameOf(o);
  const title = `<h2>Preguntas del corazón 💌</h2><p class="sub">Ronda ${r.round} de ${r.total}</p>`;
  if (r.step === 'answer') {
    if (r.ans[me] != null) return title + `<div class="card center">¡Respuesta enviada! 💌</div><p class="wait">Esperando a que ${pName(o)} responda</p>`;
    return title + `<div class="card"><div class="q"><div class="t">${esc(on)} te pregunta:</div><p>${esc(ROMQ[r.qs[me]])}</p></div><textarea maxlength="300" data-k="ra${r.round}" id="ra" placeholder="Escribe desde el corazón…"></textarea>
      <button class="btn" onclick="submitRom()">Enviar 💌</button></div>`;
  }
  if (r.step === 'rate') {
    if (r.rate[me]) return title + `<div class="card center">¡Calificación enviada! 💖</div><p class="wait">Esperando a que ${pName(o)} califique</p>`;
    return title + `<div class="card"><div class="t" style="color:#ffd23f;font-size:10px">${esc(ROMQ[r.qs[o]])}</div><p class="kv"><b>${esc(on)} respondió:</b></p><p>“${esc(r.ans[o])}”</p>
      <p class="center">¿Cuántos corazones le das?</p><div class="hearts3">${[1, 2, 3].map(n => `<button onclick="act({type:'romRate',v:${n}})">${'❤️'.repeat(n)}</button>`).join('')}</div></div>`;
  }
  return title + `<div class="card"><p class="center">${esc(on)} le dio a tu respuesta:<br><span style="font-size:22px">${'❤️'.repeat(r.rate[o])}</span> (+${r.rate[o] * 5})</p>
    <p class="center">Tú le diste: ${'❤️'.repeat(r.rate[me])} (+${r.rate[me] * 5})</p></div>${readyBtn(r.round < r.total ? 'Siguiente pregunta ➜' : 'Terminar nivel ➜')}`;
}
function viewAction() {
  const fight = S.phase === 'fight';
  return `<div class="gamewrap"><h2 style="margin:4px 0">${fight ? 'Guerra de almohadas 🛏️💋' : (S.level === 5 ? 'Carrera final 💖x2' : 'Carrera de corazones 💖')}</h2>
    <div class="hud" id="hud"></div><canvas id="cv" width="${W}" height="${H}"></canvas><p id="msg" class="center" style="min-height:18px;margin:4px 0;color:#ffd23f"></p>
    <div class="ctrls"><div class="joy"><div class="knob"></div></div>${fight ? '<button class="throw">¡LANZAR!<br>💋</button>' : '<p class="tiny" style="flex:1">Muévete con el joystick o las flechas ⬅️➡️</p>'}</div></div>`;
}
function viewLvlEnd() {
  const L = S.last, o = other(me);
  let body = '';
  if (L && L.kind === 'race') body = `<p>💖 ${pName(me)}: ${L.got[me]} corazones (+${L.got[me] * L.mult})<br>💖 ${pName(o)}: ${L.got[o]} corazones (+${L.got[o] * L.mult})</p>`;
  else if (L && L.kind === 'fight') body = `<p>Rounds: ${pName(me)} ${L.wins[me]} - ${L.wins[o]} ${pName(o)}</p>`;
  if (L && L.kind) body += `<p>${L.winner ? (L.winner === me ? '¡Ganaste este nivel! 🏆 (+10)' : `¡Ganó ${pName(L.winner)}! (+10) 😤`) : '¡Empate! 🤝'}</p>`;
  const lead = S.score[me] === S.score[o] ? 'Van empatados 👀' : S.score[me] > S.score[o] ? 'Vas ganando 😎' : `Va ganando ${pName(o)} 😏`;
  const next = S.level === 5 ? 'Ir a la pregunta final ⭐' : 'Siguiente nivel ➜';
  return `<h2>¡Nivel ${S.level} terminado!</h2><div class="card center">${body}<p>Puntos: ${pName(me)} <b>${S.score[me]}</b> · ${pName(o)} <b>${S.score[o]}</b></p><p>${lead}</p></div>${readyBtn(next)}`;
}
function viewResults() {
  const w = S.last.winner, o = other(me);
  const canPick = !S.prize && (w === me || w === 'tie');
  let h = `<h1>¡Fin del juego! 🎉</h1><div class="vs"><div class="p" data-av="${S.players[me].av}">${pName(me)}<br>${S.score[me]}</div><div class="heartbeat">💘</div><div class="p" data-av="${S.players[o].av}">${pName(o)}<br>${S.score[o]}</div></div>`;
  const wn = w === 'tie' ? 'Los dos' : pName(w);
  h += `<div class="ticket"><div>🎟️ BOLETO DORADO 🎟️</div><div class="big">${wn}</div><div>${w === 'tie' ? '¡Empate! Los dos ganan, alguno elige el premio 😍' : 'gana el boleto dorado y elige su premio'}</div>${S.prize ? `<div class="big">${esc(S.prize.text)}</div><div>(lo eligió ${pName(S.prize.by)})</div>` : ''}</div>`;
  if (canPick) h += `<div class="card"><p class="center">Elige tu premio:</p><div class="chips">${PRIZES.map(p => `<button onclick="act({type:'prize',v:this.textContent})">${p}</button>`).join('')}</div>
    <label>O escribe otro premio:</label><input type="text" maxlength="80" data-k="prz" id="prz" placeholder="Ej: que me cocines 😋"><button class="btn gold" onclick="customPrize()">Ese quiero 🎁</button></div>`;
  else if (!S.prize) h += `<p class="wait">${pName(w)} está eligiendo su premio</p>`;
  else h += `<p class="center">¡A cumplir se dijo! 😘</p>`;
  h += `<button class="btn alt" onclick="act({type:'again'})">Jugar otra vez 🔁</button><button class="linkbtn" onclick="leave()">Salir de la sala</button>`;
  return h;
}

/* ---------- Acciones de UI ---------- */
function submitList(type, pre, n) {
  const v = []; for (let i = 0; i < n; i++) { const x = ($('#' + pre + i).value || '').trim(); if (!x) return toast('Llena todas, porfa 🙏'); v.push(x); }
  act({ type, v });
}
const jPick = {};
function pickJ(i, val, btn) { jPick[i] = val; btn.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('on')); btn.classList.add('on'); }
function submitJudge(n) {
  const v = []; for (let i = 0; i < n; i++) { if (jPick[i] === undefined) return toast('Califica todas, juez 👀'); v.push(jPick[i]); }
  for (const k in jPick) delete jPick[k];
  act({ type: 'quizJudge', v });
}
function submitRom() { const x = ($('#ra').value || '').trim(); if (!x) return toast('Escribe algo bonito 💕'); act({ type: 'romAns', v: x }); }
function customPrize() { const x = ($('#prz').value || '').trim(); if (!x) return toast('Escribe tu premio 🎁'); act({ type: 'prize', v: x }); }
function shareCode() {
  const url = location.origin + location.pathname + '?sala=' + code;
  const text = `¡Juguemos! 💘 Entra con el código ${code}: ${url}`;
  if (navigator.share) navigator.share({ title: 'Nuestro Juego 💘', text, url }).catch(() => {});
  else navigator.clipboard.writeText(text).then(() => toast('¡Link copiado! 📋'), () => toast(url));
}
function leave() { if (!confirm('¿Seguro que quieres salir de la sala?')) return; localStorage.removeItem(LS); location.href = location.pathname; }

/* ---------- Lobby ---------- */
let selAv = null;
function lobby(err = '') {
  const l = loadLocal(); selAv = selAv || l.av || 'g2';
  const pre = new URLSearchParams(location.search).get('sala') || '';
  $('#top').innerHTML = '';
  $('#app').innerHTML = `<h1>Nuestro Juego 💘</h1><p class="sub">Un juego para dos, cada uno desde su cel ✨</p>
    <div class="card"><label>Tu nombre</label><input type="text" id="nm" maxlength="16" placeholder="Ej: Julián" value="${esc(l.name || '')}">
    <label>Elige tu muñequito</label><div class="avs">${AVS.map(a => `<div class="av ${a.id === selAv ? 'sel' : ''}" data-id="${a.id}"><span>${a.n}</span></div>`).join('')}</div></div>
    <div class="card"><button class="btn" id="mk">Crear sala nueva 💘</button><p class="center tiny">— o —</p>
    <label>Código de sala</label><input type="text" class="code" id="cd" maxlength="5" placeholder="ABCD" value="${esc(pre)}"><button class="btn alt" id="jn">Unirme a la sala</button><p class="err">${esc(err)}</p></div>`;
  document.querySelectorAll('.av').forEach(d => {
    d.prepend(avCanvas(d.dataset.id, 4));
    d.onclick = () => { selAv = d.dataset.id; document.querySelectorAll('.av').forEach(x => x.classList.toggle('sel', x === d)); };
  });
  $('#mk').onclick = createRoom; $('#jn').onclick = joinRoom;
}
function getNameAv() { const name = $('#nm').value.trim(); if (!name) { toast('Escribe tu nombre 😊'); return null; } return { name: name.slice(0, 16), av: selAv }; }
async function createRoom() {
  const p = getNameAv(); if (!p) return;
  $('#mk').disabled = true;
  const AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let t = 0; t < 6; t++) {
    const c = Array.from({ length: 4 }, () => AL[Math.floor(Math.random() * AL.length)]).join('');
    const st = newState(); st.players.h = p;
    const { error } = await sb.from('juego_rooms').insert({ code: c, state: st });
    if (!error) { me = 'h'; code = c; S = st; saveLocal({ ...p, code: c, role: 'h' }); history.replaceState(null, '', location.pathname); render(); connect(); return; }
    if (error.code !== '23505') { $('#mk').disabled = false; return lobby('No pude crear la sala 😢 ' + error.message); }
  }
  lobby('No pude crear la sala, intenta otra vez');
}
async function joinRoom() {
  const p = getNameAv(); if (!p) return;
  const c = $('#cd').value.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,5}$/.test(c)) return toast('Escribe el código de 4 letras');
  $('#jn').disabled = true;
  const { data, error } = await sb.from('juego_rooms').select('code,state').eq('code', c).maybeSingle();
  if (error || !data) { selAv = p.av; return lobby(error ? 'Error: ' + error.message : 'No encontré esa sala 🤔'); }
  me = 'g'; code = c; S = data.state; saveLocal({ ...p, code: c, role: 'g' }); history.replaceState(null, '', location.pathname);
  $('#app').innerHTML = '<p class="wait">Entrando a la sala</p>'; renderTop(); connect();
}
async function resume(l) {
  me = l.role; code = l.code;
  $('#app').innerHTML = '<p class="wait">Volviendo a la sala</p>';
  const { data, error } = await sb.from('juego_rooms').select('code,state').eq('code', code).maybeSingle();
  if (error || !data) { localStorage.removeItem(LS); return lobby(error ? 'Error de conexión, intenta de nuevo' : 'Esa sala ya no existe'); }
  S = data.state;
  if (me === 'h') {
    S.ready = { h: false, g: false };
    if (S.phase === 'race' || S.phase === 'fight') { render(); runAction(); } else render();
  } else render();
  connect();
}

(function init() {
  const l = loadLocal();
  const pre = new URLSearchParams(location.search).get('sala');
  if (l.code && l.role && (!pre || pre.toUpperCase() === l.code)) resume(l); else lobby();
})();
