'use strict';
/* ====== Red: Supabase Realtime + guardado versionado + migración de anfitrión ====== */
const SB_URL = 'https://ttgebmctkcbqjnpxlngz.supabase.co';
const SB_KEY = 'sb_publishable_YRtWN4cIgITd8gWGa13U1Q_HSK4l7pI'; // llave pública (anon). Segura para el frontend.
const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 60 }, heartbeatIntervalMs: 15000 } });
const LSKEY = 'nuestro_juego_v2';
const other = r => (r === 'h' ? 'g' : 'h');
const now = () => Date.now();
const rank = s => !s ? -1 : (s.ep || 0) * 1e9 + (s.auth === 'h' ? 5e8 : 0) + (s.v || 0);
const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => Math.random().toString(36).slice(2, 8) + now().toString(36).slice(-4);

let S = null; // estado del juego (fuente: autoridad)
const NET = {
  me: null, code: null, ch: null, status: 'off', backoff: 1000, rt: null, chId: 0,
  lastSeen: { h: 0, g: 0 }, lastMsg: 0, pending: new Map(), helloAt: 0, stAt: 0,
  saveT: null, saveFirst: 0, saving: false, saveAgain: false, claiming: false,
  inSeen: [], emoSeen: [], rpos: { x: 80, y: 180, f: 0, t: 0, sq: 0 }, ticks: 0,
  listeners: { state: [], tick: [], status: [], emo: [], ev: [] },
};
const on = (k, f) => NET.listeners[k].push(f);
const emit = (k, ...a) => NET.listeners[k].forEach(f => { try { f(...a); } catch (e) { console.error(e); } });
const isAuth = () => !!S && S.auth === NET.me;
const online = r => r === NET.me ? NET.status === 'ok' : now() - NET.lastSeen[r] < 5000;

function loadLocal() { try { return JSON.parse(localStorage.getItem(LSKEY)) || {}; } catch (e) { return {}; } }
function saveLocal(o) { try { localStorage.setItem(LSKEY, JSON.stringify({ ...loadLocal(), ...o })); } catch (e) { } }
function clearRoomLocal() { const l = loadLocal(); delete l.code; delete l.role; try { localStorage.setItem(LSKEY, JSON.stringify(l)); } catch (e) { } }

function setStatus(s) { if (NET.status !== s) { NET.status = s; emit('status', s); } }
function send(event, payload) {
  if (!NET.ch || NET.status !== 'ok' || NET.leaving) return false;
  // solo por websocket: si el canal no está unido, supabase-js usaría HTTP y eso falla al cerrar la página
  if (NET.ch.state !== 'joined' || (sb.realtime.isConnected && !sb.realtime.isConnected())) return false;
  try { const r = NET.ch.send({ type: 'broadcast', event, payload }); if (r && r.catch) r.catch(() => { }); return true; } catch (e) { return false; }
}

/* ---- Conexión con reintentos ---- */
function connect() {
  clearTimeout(NET.rt); NET.rt = null;
  if (NET.ch) { const old = NET.ch; NET.ch = null; try { sb.removeChannel(old); } catch (e) { } }
  if (!NET.code) return;
  setStatus('connecting');
  const id = ++NET.chId;
  const ch = sb.channel('nj2-' + NET.code, { config: { broadcast: { self: false, ack: false } } });
  NET.ch = ch;
  const mine = () => NET.ch === ch && NET.chId === id;
  const seen = p => { if (p && p.r && p.r !== NET.me) { NET.lastSeen[p.r] = now(); } NET.lastMsg = now(); };
  ch.on('broadcast', { event: 'st' }, ({ payload }) => { if (!mine()) return; seen(payload); onRemoteState(payload.s); });
  ch.on('broadcast', { event: 'act' }, ({ payload }) => { if (!mine()) return; seen(payload); if (isAuth()) authAct(payload.a); });
  ch.on('broadcast', { event: 'hello' }, ({ payload }) => { if (!mine()) return; seen(payload); if (isAuth()) sendState(true); });
  ch.on('broadcast', { event: 'hb' }, ({ payload }) => { if (!mine()) return; seen(payload); onHeartbeat(payload); });
  ch.on('broadcast', { event: 'bye' }, ({ payload }) => { if (!mine()) return; if (payload && payload.r && payload.r !== NET.me) NET.lastSeen[payload.r] = 0; emit('status', NET.status); });
  ch.on('broadcast', { event: 'pos' }, ({ payload }) => {
    if (!mine()) return; seen(payload); if (payload.r === NET.me) return;
    const sq = payload.sq || 0; if (sq <= NET.rpos.sq && sq > NET.rpos.sq - 40 && now() - NET.rpos.t < 600) return; // posición vieja o repetida
    NET.rpos = { x: payload.x, y: payload.y, f: payload.f | 0, t: now(), sq: payload.sq || 0 };
  });
  ch.on('broadcast', { event: 'in' }, ({ payload }) => {
    if (!mine()) return; seen(payload); if (!isAuth() || payload.r === NET.me) return;
    if (NET.inSeen.includes(payload.id)) return; NET.inSeen.push(payload.id); if (NET.inSeen.length > 60) NET.inSeen.shift();
    if (typeof simInput === 'function') simInput(payload.r, payload.k);
  });
  ch.on('broadcast', { event: 'tk' }, ({ payload }) => { if (!mine()) return; seen(payload); if (!isAuth()) emit('tick', payload.d); });
  ch.on('broadcast', { event: 'emo' }, ({ payload }) => {
    if (!mine()) return; seen(payload); if (NET.emoSeen.includes(payload.id)) return;
    NET.emoSeen.push(payload.id); if (NET.emoSeen.length > 40) NET.emoSeen.shift(); emit('emo', payload.r, payload.e);
  });
  ch.subscribe(status => {
    if (!mine()) return;
    if (status === 'SUBSCRIBED') {
      setStatus('ok'); NET.backoff = 1000;
      heartbeat();
      if (isAuth()) sendState(true); else send('hello', { r: NET.me });
      flushPending(true);
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      setStatus('retry'); scheduleReconnect();
    }
  });
}
function scheduleReconnect() {
  if (NET.rt) return;
  const d = NET.backoff + Math.random() * 400; NET.backoff = Math.min(NET.backoff * 2, 12000);
  NET.rt = setTimeout(() => { NET.rt = null; connect(); }, d);
}
addEventListener('online', () => { if (NET.code && NET.status !== 'ok') { NET.backoff = 1000; connect(); } });
addEventListener('offline', () => { if (NET.code) setStatus('retry'); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !NET.code) return;
  // al volver a la app: si hace rato no oímos nada, reconectar y pedir estado
  if (NET.status !== 'ok' || now() - NET.lastMsg > 8000) { NET.backoff = 1000; connect(); resyncFromDb(); }
  else if (!isAuth()) send('hello', { r: NET.me });
});
addEventListener('pagehide', () => { send('bye', { r: NET.me }); NET.leaving = true; });
addEventListener('pageshow', e => { if (e.persisted) { NET.leaving = false; if (NET.code) connect(); } });

/* ---- Latidos y migración ---- */
function heartbeat() { if (S) send('hb', { r: NET.me, k: rank(S), a: S.auth }); }
setInterval(() => {
  if (!NET.code) return;
  heartbeat();
  // si el canal dice ok pero no oímos nada en mucho rato y el otro debería estar, reconectar por si acaso
  if (NET.status === 'ok' && S && S.players && S.players[other(NET.me)] && now() - NET.lastMsg > 20000 && now() - NET.lastConnectAt > 20000) { NET.lastConnectAt = now(); connect(); }
  maybeClaim();
  flushPending(false);
  emit('status', NET.status);
}, 1500);
NET.lastConnectAt = 0;
function onHeartbeat(p) {
  if (!S) { if (now() - NET.helloAt > 800) { NET.helloAt = now(); send('hello', { r: NET.me }); } return; }
  const mine = rank(S);
  if (p.k > mine && isAuth() && Math.floor(p.k / 5e8) === Math.floor(mine / 5e8)) {
    // el otro tiene versiones mías que no alcancé a guardar: salto adelante
    S.v = (S.v || 0) + (p.k - mine) + 1; commit(); return;
  }
  if (p.k > mine && now() - NET.helloAt > 800) { NET.helloAt = now(); send('hello', { r: NET.me }); }
  else if (p.k < mine && isAuth() && now() - NET.stAt > 800) sendState(true);
}
async function maybeClaim() {
  if (!S || isAuth() || NET.claiming || NET.status !== 'ok') return;
  if (!S.players || !S.players[NET.me]) return;
  const a = S.auth; if (now() - NET.lastSeen[a] < 7000) return;
  NET.claiming = true;
  try {
    const db = await fetchRoom(NET.code);
    if (db && rank(db) > rank(S)) adoptState(db);
    if (!S || isAuth() || now() - NET.lastSeen[S.auth] < 7000) return;
    const ns = clone(S); ns.ep = (ns.ep || 1) + 1; ns.auth = NET.me; ns.v = (ns.v || 0) + 1;
    const { data, error } = await sb.rpc('juego_save', { p_code: NET.code, p_state: ns });
    if (error || data !== true) { const d2 = await fetchRoom(NET.code); if (d2) adoptState(d2); return; }
    const was = S; S = ns; NET.lastSaved = rank(ns);
    sendState(true);
    onBecameAuth(was);
    emit('state', S, was);
  } catch (e) { console.warn('claim', e); }
  finally { NET.claiming = false; }
}

/* ---- Estado ---- */
function sendState(force) { if (!S) return; NET.stAt = now(); send('st', { r: NET.me, s: S }); }
function onRemoteState(ns) {
  if (!ns || ns.sv !== 2) return;
  if (S && rank(ns) <= rank(S)) { if (isAuth() && rank(ns) < rank(S)) sendState(true); return; }
  adoptState(ns);
}
function adoptState(ns) {
  const was = S, wasAuth = isAuth();
  S = ns;
  // acciones pendientes ya procesadas
  for (const aid of NET.pending.keys()) if (S.seen && S.seen.includes(aid)) NET.pending.delete(aid);
  if (wasAuth && !isAuth() && typeof onLostAuth === 'function') onLostAuth();
  if (!wasAuth && isAuth()) onBecameAuth(was);
  emit('state', S, was);
}
async function fetchRoom(code) {
  const { data, error } = await sb.from('juego_rooms').select('state').eq('code', code).maybeSingle();
  if (error) throw error;
  return data ? data.state : null;
}
async function resyncFromDb() {
  if (!NET.code) return;
  try { const db = await fetchRoom(NET.code); if (db && db.sv === 2 && rank(db) > rank(S)) adoptState(db); } catch (e) { }
}
// La autoridad confirma cambios: sube versión, transmite y guarda
function commit() {
  if (!isAuth()) return;
  const was = clone(S);
  S.v++; S.t = now();
  sendState(true);
  scheduleSave();
  emit('state', S, was);
}
function scheduleSave() {
  if (!NET.saveFirst) NET.saveFirst = now();
  clearTimeout(NET.saveT);
  const wait = now() - NET.saveFirst > 1000 ? 0 : 250;
  NET.saveT = setTimeout(doSave, wait);
}
async function doSave() {
  NET.saveFirst = 0;
  if (!S || !isAuth()) return;
  if (NET.saving) { NET.saveAgain = true; return; }
  NET.saving = true;
  const snap = S;
  try {
    const { data, error } = await sb.rpc('juego_save', { p_code: NET.code, p_state: snap });
    if (error) throw error;
    if (data !== true) { // alguien más tiene una versión más nueva: la adoptamos
      const db = await fetchRoom(NET.code); if (db && rank(db) > rank(S)) adoptState(db);
    } else NET.lastSaved = rank(snap);
  } catch (e) { setTimeout(scheduleSave, 700); }
  finally { NET.saving = false; if (NET.saveAgain) { NET.saveAgain = false; scheduleSave(); } }
}

/* ---- Acciones (idempotentes, con reintento) ---- */
function act(a) {
  if (!S) return;
  a = { ...a, aid: uid(), from: NET.me };
  if (isAuth()) { authAct(a); return; }
  NET.pending.set(a.aid, { a, t0: now(), last: now() });
  send('act', { r: NET.me, a });
}
function flushPending(all) {
  for (const [aid, p] of NET.pending) {
    if (S && S.seen && S.seen.includes(aid)) { NET.pending.delete(aid); continue; }
    if (now() - p.t0 > 25000) { NET.pending.delete(aid); continue; }
    if (isAuth()) { NET.pending.delete(aid); authAct(p.a); continue; }
    if (all || now() - p.last > 1200) { p.last = now(); send('act', { r: NET.me, a: p.a }); }
  }
}
function authAct(a) {
  if (!S || !a || !a.aid) return;
  if (S.seen.includes(a.aid)) { if (now() - NET.stAt > 300) sendState(true); return; }
  S.seen.push(a.aid); if (S.seen.length > 50) S.seen.splice(0, S.seen.length - 50);
  let changed = false;
  try { changed = handleAct(a.from, a) !== false; } catch (e) { console.error(e); }
  commit(); // siempre confirmamos para que el otro sepa que llegó
}
function sendInput(k) {
  if (isAuth()) { simInput(NET.me, k); return; }
  const id = uid(); send('in', { r: NET.me, k, id });
  setTimeout(() => send('in', { r: NET.me, k, id }), 120); // repetimos por si acaso (se ignora duplicado)
}
let posSq = 0;
function sendPos(x, y, f) { send('pos', { r: NET.me, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, f, sq: ++posSq }); }
function sendEmoji(e) { const id = uid(); send('emo', { r: NET.me, e, id }); NET.emoSeen.push(id); emit('emo', NET.me, e); }
function sendTick(d) { send('tk', { r: NET.me, d }); }
