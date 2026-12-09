'use strict';
/* ====== Interfaz: pantallas, HUD superior, overlays, emojis ====== */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const UI = { screen: 'boot', flow: 'create', selCh: null, keyNow: '', keyAt: 0, goAt: {}, lastBig: '', jPick: {}, rate: 0, prevScore: { h: 0, g: 0 }, offSince: 0, netBadSince: 0, cdShown: null, joinCode: '', returnTo: null, err: '', lastJoinAt: 0, emoAt: 0 };
const nameOf = r => S && S.players[r] ? S.players[r].name : '';
const pName = r => esc(nameOf(r));
const meR = () => NET.me, otR = () => other(NET.me);

function toast(m, ms = 2400) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), ms); }
// canvas animado de personaje (se redibuja en uiTick)
const av = (ch, anim = 'idle', size = 'm', extra = '') => `<canvas class="pc ${size} ${extra}" width="22" height="26" data-ch="${ch}" data-anim="${anim}"></canvas>`;
function drawAnimCanvases(t) {
  document.querySelectorAll('canvas.pc').forEach(c => {
    const ch = c.dataset.ch, an = c.dataset.anim; let pose = 'idle0';
    const f = Math.floor(t * 6);
    if (an === 'walk') pose = 'walk' + (f % 4);
    else if (an === 'win') pose = 'win' + (Math.floor(t * 4) % 2);
    else if (an === 'cast') pose = 'cast';
    else if (an === 'hit') pose = 'hit';
    else if (an === 'show') pose = ['idle0', 'idle1', 'walk0', 'walk1', 'walk2', 'walk3', 'throw', 'win0', 'win1', 'cast'][Math.floor(t * 3) % 10];
    else { pose = Math.floor(t * 2) % 2 ? 'idle1' : 'idle0'; if ((t + ch.length) % 3.3 < 0.15) pose = 'blink'; }
    if (c._p === pose) return; c._p = pose;
    const g = c.getContext('2d'); g.clearRect(0, 0, 22, 26); g.drawImage(charSprite(ch, pose), 0, 0);
  });
}

/* ---------- Música y cielo según pantalla ---------- */
function ambience() {
  let m = 'menu', sky = 'night';
  if (UI.screen === 'game' && S) {
    const p = S.phase, L = S.level;
    if (p === 'quiz') { m = L === 5 ? 'final' : 'quiz'; sky = L === 5 ? 'final' : 'quiz'; }
    else if (p === 'romance') { m = 'romance'; sky = 'rom'; }
    else if (p === 'race') { m = L === 5 ? 'final' : 'carrera'; sky = L === 5 ? 'final' : 'race'; }
    else if (p === 'fight') { m = 'batalla'; sky = 'fight'; }
    else if (p === 'intro') { m = SND.cur || 'menu'; sky = (LEVELS[L] || {}).th || 'night'; }
    else if (p === 'results') { m = 'victoria'; sky = 'win'; }
  }
  skyTheme(sky);
  document.body.dataset.th = sky;
  if (m === 'victoria') { if (SND.cur !== 'victoria' && SND.cur !== 'menu-after') playMusic('victoria', () => { playMusic('menu'); SND.cur = 'menu'; }); }
  else playMusic(m);
}

/* ---------- Render principal ---------- */
function render() {
  renderTop(); renderEmoBar();
  const app = $('#app');
  if (UI.screen !== 'game') { renderPre(app); ambience(); return; }
  if (!S) { app.innerHTML = `<div class="center pad"><p class="wait">Conectando con la sala</p><button class="btn ghost small" data-a="leave">Salir</button></div>`; return; }
  ambience();
  const key = phaseKey();
  const big = S.game + ':' + S.phase + ':' + S.level + ':' + S.sub;
  if (key !== UI.keyNow) { UI.keyNow = key; UI.keyAt = performance.now(); }
  if (big !== UI.lastBig) { const first = !UI.lastBig; UI.lastBig = big; if (!first) wipe(); window.scrollTo(0, 0); }
  document.body.classList.toggle('playing', S.phase === 'race' || S.phase === 'fight');
  if (S.phase === 'race' || S.phase === 'fight') {
    const ak = 'act:' + big;
    if (app.dataset.view !== ak || !document.getElementById('cv')) { app.dataset.view = ak; app.innerHTML = viewAction(); GAME.rid = null; attachGame(); }
    return;
  }
  app.dataset.view = key;
  // conservar lo que se está escribiendo
  const keep = {}; document.querySelectorAll('[data-k]').forEach(el => keep[el.dataset.k] = el.value);
  const ae = document.activeElement, af = ae && ae.dataset ? ae.dataset.k : null;
  app.innerHTML = `<div class="screen enter">${view()}</div>`;
  document.querySelectorAll('[data-k]').forEach(el => { if (keep[el.dataset.k] != null) el.value = keep[el.dataset.k]; });
  if (af) { const el = document.querySelector(`[data-k="${af}"]`); if (el) { el.focus({ preventScroll: true }); } }
  app.querySelectorAll('.judge').forEach(d => { const v = UI.jPick[key + ':' + d.dataset.i]; if (v !== undefined) d.querySelector(v ? '.y' : '.n').classList.add('on'); });
  afterRender();
  uiTick();
}
function wipe() { const w = $('#wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); sfx('whoosh'); }
function afterRender() {
  // efectos de entrada por pantalla
  const p = S.phase;
  if (p === 'board' && !UI.boardFx) { UI.boardFx = UI.keyNow; setTimeout(() => { document.querySelectorAll('.sbar i').forEach(i => i.style.width = i.dataset.w); sfx('nivel'); }, 250); }
  if (p !== 'board') UI.boardFx = null;
  if (p === 'results') resultsFx();
  if (p === 'quiz' && S.quiz.step === 'done' && UI.revealed !== UI.keyNow) { UI.revealed = UI.keyNow; revealQuiz(); }
  if (p === 'romance' && S.rom.step === 'reveal' && UI.revealed !== UI.keyNow) { UI.revealed = UI.keyNow; setTimeout(() => { sfx(S.rom.match ? 'ganar' : 'correcto'); burstAtEl($('.bigheart'), S.rom.match ? 'confetti' : 'hearts'); }, 300); }
}
function revealQuiz() {
  const rows = [...document.querySelectorAll('.rv')];
  rows.forEach((r, i) => setTimeout(() => { r.classList.add('show'); const ok = r.dataset.ok === '1'; sfx(ok ? 'correcto' : 'incorrecto'); if (ok) burstAtEl(r, 'sparkle'); }, 500 + i * 650));
  setTimeout(() => { const s = $('.qsum'); if (s) { s.classList.add('show'); burstAtEl(s, 'hearts'); } }, 600 + rows.length * 650);
}

/* ---------- Barra superior ---------- */
function renderTop() {
  const top = $('#top');
  const vol = `<button class="ib" data-a="vol" aria-label="Volumen">${volIcon()}</button>`;
  if (UI.screen !== 'game' || !S) { top.innerHTML = `<div class="bar slim"><span class="logo-s">💘 NUESTRO JUEGO</span>${vol}</div>`; return; }
  const pl = r => { const p = S.players[r]; if (!p) return `<div class="pl empty"><span>...</span></div>`; return `<div class="pl ${r === meR() ? 'me' : ''}">${av(p.ch, 'idle', 's')}<div><div class="nm">${esc(p.name)}<i class="dot" id="dot_${r}"></i></div><div class="sc" id="sc_${r}">${S.score[r]}</div></div></div>`; };
  top.innerHTML = `<div class="bar">${pl(meR())}<div class="mid"><div class="lv">${S.level ? 'NIVEL ' + S.level + '/5' : 'SALA'}</div><div class="code">${esc(NET.code)}</div><div class="net" id="netst"></div></div>${pl(otR())}${vol}</div>`;
  updateTopStatus();
}
function updateTopStatus() {
  const st = $('#netst'); if (!st) return;
  const s = NET.status; st.className = 'net ' + s; st.textContent = s === 'ok' ? '● en línea' : s === 'connecting' ? '● conectando' : '● reconectando';
  for (const r of ['h', 'g']) { const d = document.getElementById('dot_' + r); if (d) d.className = 'dot ' + (online(r) ? 'on' : 'off'); }
}

/* ---------- Pantallas previas (título, menú, selección) ---------- */
function renderPre(app) {
  document.body.classList.remove('playing');
  if (UI.screen === 'title') {
    const parade = ['g2', 'b1', 'omni', 'g1', 'scary', 'patria', 'b3', 'g3', 'b2'];
    app.innerHTML = `<div class="title" data-a="start">
      <div class="logo"><span class="l1">NUESTRO</span><span class="l2">JUEGO</span><span class="heart">💘</span></div>
      <div class="edition">EDICIÓN ARCADE</div>
      <div class="parade">${parade.map((c, i) => `<div class="pw" style="animation-delay:${-i * 1.6}s">${av(c, 'walk', 'm')}</div>`).join('')}</div>
      <div class="press">PRESS START</div>
      <div class="tiny">Toca la pantalla para empezar · v${VERSION}</div></div>`;
    return;
  }
  if (UI.screen === 'menu') {
    const pre = new URLSearchParams(location.search).get('sala') || '';
    app.innerHTML = `<div class="screen enter"><h1 class="glow">¿Qué hacemos? 💫</h1>
      <div class="menu">
        <button class="btn big" data-a="goCreate">💘 Crear sala nueva</button>
        <div class="card"><label>¿Te pasaron un código?</label><input type="text" class="code" id="cdIn" maxlength="5" placeholder="ABCD" value="${esc(pre || UI.joinCode)}" autocomplete="off" autocapitalize="characters">
        <button class="btn alt" data-a="goJoin">🚪 Unirme a la sala</button></div>
        <p class="err">${esc(UI.err)}</p>
        <div class="howto card"><b>¿Cómo se juega?</b><br>Uno crea la sala y le pasa el código al otro. Cada uno juega desde su cel. 5 niveles: preguntas, carrera, preguntas románticas, guerra de almohadas y la gran final. ¡El que gane se lleva el boleto dorado! 🎟️</div>
      </div></div>`;
    return;
  }
  if (UI.screen === 'select') {
    const l = loadLocal(); const sel = UI.selCh || l.ch || 'g2'; UI.selCh = sel; const c = charById(sel);
    const bar = (lbl, v) => `<div class="stat"><span>${lbl}</span><b><i style="width:${Math.round(Math.max(0.1, Math.min(1, v)) * 100)}%"></i></b></div>`;
    const si = STAND_INFO[c.stand.a];
    app.innerHTML = `<div class="screen enter select"><h1 class="glow">ELIGE TU PERSONAJE</h1>
      <div class="sel-top"><div class="preview ${c.hero ? 'hero' : ''}" style="--sc:${c.stand.c}">${av(c.id, 'show', 'xl')}</div>
        <div class="info"><div class="cname">${esc(c.n)}</div><p class="cdesc">${esc(c.d)}</p>
        ${bar('Velocidad', (c.st.spd - 0.85) / 0.3)}${bar('Ataque', (1.25 - c.st.cd) / 0.4)}${bar('Poder', (c.st.pow - 0.85) / 0.55)}
        <div class="standinfo">✦ Stand: <b>${esc(c.stand.n)}</b><br><small>Carrera: ${esc(si.race)}<br>Pelea: ${esc(si.fight)}</small></div></div></div>
      <div class="grid9">${CHARS.map(ch => `<button class="cell ${ch.id === sel ? 'sel' : ''} ${ch.hero ? 'hero' : ''}" data-a="pick" data-ch="${ch.id}">${av(ch.id, ch.id === sel ? 'win' : 'idle', 'm')}<span>${esc(ch.n)}</span></button>`).join('')}</div>
      <div class="card"><label>Tu nombre</label><input type="text" id="nmIn" data-k="nm" maxlength="14" placeholder="Ej: Julián" value="${esc(l.name || '')}" autocomplete="off"></div>
      <button class="btn big gold" data-a="confirmChar">¡ESTE SOY YO! ✔</button>
      <button class="btn ghost small" data-a="back">⬅ Volver</button><p class="err">${esc(UI.err)}</p></div>`;
    return;
  }
  if (UI.screen === 'loading') { app.innerHTML = `<div class="center pad"><p class="wait">${esc(UI.loadingMsg || 'Cargando')}</p><button class="btn ghost small" data-a="leave">Cancelar</button></div>`; }
}

/* ---------- Vistas del juego ---------- */
function readyBtn(label) {
  if (S.ready[meR()]) return waitBox(`Esperando a ${pName(otR())}`);
  return `<button class="btn big" data-a="ready">${label}</button>${S.ready[otR()] ? `<p class="tiny ok">✔ ${pName(otR())} ya está list@</p>` : ''}`;
}
const waitBox = txt => `<div class="waitbox"><p class="wait">${txt}</p><div class="skip" hidden><p class="tiny">¿Se está demorando mucho?</p><button class="btn ghost small" data-a="skip">Saltar espera ⏭️</button></div></div>`;
function view() {
  switch (S.phase) {
    case 'room': return viewRoom();
    case 'intro': return viewIntro();
    case 'quiz': return viewQuiz();
    case 'romance': return viewRom();
    case 'board': return viewBoard();
    case 'results': return viewResults();
  }
  return '<p class="wait">Cargando</p>';
}
function viewRoom() {
  const me = meR(), o = otR(), both = S.players.h && S.players.g;
  const card = r => { const p = S.players[r]; if (!p) return `<div class="pcard empty"><div class="q">?</div><p>Esperando…</p></div>`; const c = charById(p.ch); return `<div class="pcard ${r === me ? 'me' : ''}">${av(p.ch, S.ready[r] ? 'win' : 'idle', 'l')}<div class="pn">${esc(p.name)}</div><div class="pc-sub">${esc(c.n)}</div><div class="pst ${online(r) ? 'on' : ''}">${S.ready[r] ? '✔ LIST@' : online(r) ? 'en línea' : 'desconectad@'}</div></div>`; };
  let h = `<h1 class="glow">Sala ${esc(NET.code)}</h1>`;
  if (!S.players.g) h += `<div class="card center"><p>Pásale este código a tu persona favorita 💌</p><div class="bigcode">${esc(NET.code)}</div><button class="btn alt" data-a="share">📲 Compartir link</button></div>`;
  h += `<div class="vs">${card(me)}<div class="vsx">VS</div>${card(o)}</div>`;
  h += `<div class="card"><label>Modo de juego</label><div class="seg"><button class="${S.mode === 'normal' ? 'on' : ''}" data-a="mode" data-mode="normal">💘 Normal</button><button class="${S.mode === 'stand' ? 'on' : ''}" data-a="mode" data-mode="stand">✦ Modo Stand</button></div>
    <p class="tiny">${S.mode === 'stand' ? 'Cada personaje invoca su stand con un poder especial cuando se llena la barra ✦' : 'El clásico: corazones, poderes y almohadazos.'}</p>
    <label class="chk"><input type="checkbox" data-a="fast" ${S.fast ? 'checked' : ''}> ⚡ Modo rápido (partida más corta)</label></div>`;
  if (both) h += readyBtn('¡A JUGAR! ▶');
  else h += `<p class="wait">Esperando que entre tu pareja</p>`;
  h += `<button class="btn ghost small" data-a="changeChar">🎭 Cambiar personaje</button><button class="linkbtn" data-a="leave">Salir de la sala</button>`;
  return h;
}
function viewIntro() {
  const L = LEVELS[S.level];
  const go = S.intro && S.intro.go;
  let extra = '';
  if (S.mode === 'stand' && (S.level === 2 || S.level === 4 || S.level === 5)) { const c = charById(S.players[meR()].ch); extra = `<div class="card standhint" style="--sc:${c.stand.c}">✦ <b>${esc(c.stand.n)}</b>: ${esc(STAND_INFO[c.stand.a][S.level === 4 ? 'fight' : 'race'])}. Llena la barra y toca <b>STAND</b>.</div>`; }
  const ctr = S.level === 2 || S.level === 5 ? '<p class="tiny">🕹️ Joystick o flechas para moverte · botón BRINCO (o espacio) para saltar bombas</p>' : S.level === 4 ? '<p class="tiny">🕹️ Joystick o flechas · LANZAR (espacio) · ESQUIVAR (shift)</p>' : '';
  return `<div class="lvcard th-${L.th}"><div class="lvn">NIVEL ${S.level}</div><div class="lvi">${L.icon}</div><h1>${esc(L.t)}</h1><p>${esc(L.d)}</p>${ctr}</div>${extra}
    ${go ? `<div class="cdbig" id="cdbig">3</div>` : readyBtn('¡ESTOY LIST@! ▶')}`;
}
function viewQuiz() {
  const q = S.quiz, o = otR(), on = nameOf(o), me = meR(), pool = q.final ? FINALQ : QUIZ;
  const head = `<div class="qhead">${q.final ? '<h2>⭐ PREGUNTA FINAL ⭐</h2><p class="sub">Vale 20 puntos</p>' : '<h2>🧠 ¿Qué tanto me conoces?</h2>'}<div class="steps">${['answer', 'guess', 'judge', 'done'].map((s, i) => `<span class="${q.step === s ? 'on' : ''}">${['Responde', 'Adivina', 'Juzga', 'Resultado'][i]}</span>`).join('')}</div></div>`;
  const k = UI.keyNow;
  if (q.step === 'answer') {
    if (q.ans[me]) return head + `<div class="card center">🤫 Tus respuestas quedaron en secreto</div>` + waitBox(`Esperando a que ${esc(on)} responda`);
    return head + `<p class="sub">Responde sobre ti. ${esc(on)} no las verá todavía 🤫</p><div class="card">${q.qs.map((qi, i) => `<div class="q"><div class="t">${i + 1}. ${esc(pool[qi][0])}</div><input type="text" maxlength="120" data-k="${k}:a${i}" id="qa${i}" placeholder="Tu respuesta" autocomplete="off"></div>`).join('')}
      <button class="btn big" data-a="quizAns">Guardar en secreto 🔒</button></div>`;
  }
  if (q.step === 'guess') {
    if (q.guess[me]) return head + `<div class="card center">🔮 ¡Adivinanzas enviadas!</div>` + waitBox(`Esperando a que ${esc(on)} adivine`);
    return head + `<p class="sub">Ahora adivina lo que puso ${esc(on)} 🔮</p><div class="card">${q.qs.map((qi, i) => `<div class="q"><div class="t">${i + 1}. ${esc(pool[qi][1].replace('{n}', on))}</div><input type="text" maxlength="120" data-k="${k}:g${i}" id="qg${i}" placeholder="Yo creo que…" autocomplete="off"></div>`).join('')}
      <button class="btn big" data-a="quizGuess">Enviar adivinanzas 🔮</button></div>`;
  }
  if (q.step === 'judge') {
    if (q.judge[me]) return head + `<div class="card center">⚖️ ¡Veredicto enviado!</div>` + waitBox(`Esperando el veredicto de ${esc(on)}`);
    return head + `<p class="sub">Tú eres el juez 👩‍⚖️ ¿${esc(on)} le atinó?</p><div class="card">${q.qs.map((qi, i) => `<div class="q"><div class="t">${i + 1}. ${esc(pool[qi][0])}</div>
      <div class="kv"><b>Tú pusiste:</b> ${esc(q.ans[me][i])}</div><div class="kv"><b>${esc(on)} adivinó:</b> ${esc(q.guess[o][i])}</div>
      <div class="judge" data-i="${i}"><button class="y" data-a="judge" data-i="${i}" data-v="1">¡Correcto! ✅</button><button class="n" data-a="judge" data-i="${i}" data-v="0">No 😤</button></div></div>`).join('')}
      <button class="btn big" data-a="quizJudge">Enviar veredicto ⚖️</button></div>`;
  }
  const mine = q.judge[o].filter(Boolean).length, theirs = q.judge[me].filter(Boolean).length;
  return head + `<div class="card">${q.qs.map((qi, i) => `<div class="rv" data-ok="${q.judge[o][i] ? 1 : 0}"><div class="t">${esc(pool[qi][1].replace('{n}', on))}</div><div class="kv"><b>Tú dijiste:</b> ${esc(q.guess[me][i])}</div><div class="kv"><b>Era:</b> ${esc(q.ans[o][i])}</div><div class="stamp">${q.judge[o][i] ? '✅ +' + q.pts : '❌'}</div></div>`).join('')}
    <div class="qsum">Le atinaste a <b>${mine}/${q.qs.length}</b> (+${mine * q.pts})<br>${esc(on)} le atinó a <b>${theirs}/${q.qs.length}</b> (+${theirs * q.pts})</div></div>${readyBtn(q.final ? '¡VER RESULTADOS! 🏆' : 'Siguiente ➜')}`;
}
function viewRom() {
  const r = S.rom, o = otR(), me = meR(), on = nameOf(o);
  const head = `<div class="qhead"><h2>💌 Preguntas del corazón</h2><p class="sub">Ronda ${r.round} de ${r.total}</p></div>`;
  if (r.step === 'answer') {
    if (r.ans[me] != null) return head + `<div class="card center">💌 ¡Respuesta enviada!</div>` + waitBox(`Esperando a que ${esc(on)} responda`);
    return head + `<div class="card letter"><div class="t">${esc(on)} te pregunta:</div><p class="rq">${esc(ROMQ[r.qs[me]])}</p><textarea maxlength="300" data-k="${UI.keyNow}:r" id="ra" placeholder="Escribe desde el corazón…"></textarea><button class="btn big" data-a="romAns">Enviar 💌</button></div>`;
  }
  if (r.step === 'rate') {
    if (r.rate[me]) return head + `<div class="card center">💖 ¡Calificación enviada!</div>` + waitBox(`Esperando a que ${esc(on)} califique`);
    return head + `<div class="card letter"><div class="t">${esc(ROMQ[r.qs[o]])}</div><p class="kv"><b>${esc(on)} respondió:</b></p><p class="ans">“${esc(r.ans[o])}”</p><p class="center">¿Cuántos corazones le das?</p>
      <div class="hearts3">${[1, 2, 3].map(n => `<button data-a="rate" data-v="${n}">${'❤️'.repeat(n)}</button>`).join('')}</div></div>`;
  }
  return head + `<div class="card center"><p>${esc(on)} le dio a tu respuesta:</p><div class="bigheart">${'❤️'.repeat(r.rate[o])}</div><p>(+${r.rate[o] * 5})</p><p class="tiny">Tú le diste: ${'❤️'.repeat(r.rate[me])}</p>${r.match ? '<div class="match">💞 ¡MATCH PERFECTO! +5 a los dos</div>' : ''}</div>${readyBtn(r.round < r.total ? 'Siguiente pregunta ➜' : 'Terminar nivel ➜')}`;
}
function viewAction() {
  const fight = S.phase === 'fight', stand = S.mode === 'stand', me = meR(), o = otR();
  const side = (r, s) => `<div class="hs ${s}">${av(S.players[r].ch, 'idle', 's')}<div class="hsi"><div class="hn">${esc(nameOf(r))}</div><div class="hv" id="hV${s}"></div>${fight ? `<div class="hw" id="hW${s}"></div>` : ''}${stand ? `<div class="chg" id="hCb${s}"><i id="hC${s}"></i></div>` : ''}<div class="hp" id="hP${s}"></div></div></div>`;
  return `<div class="gamewrap">
    <div class="hud">${side(me, 'L')}<div class="htime" id="hT">--</div>${side(o, 'R')}</div>
    <div class="cvwrap"><canvas id="cv"></canvas></div>
    <div class="ctrls"><div class="joy"><div class="knob"></div></div>
      <div class="btns">${stand ? '<button class="abtn stand" id="bS">STAND<br>✦</button>' : ''}
      ${fight ? '<button class="abtn sec" id="bB">ESQUI<br>VAR</button><button class="abtn pri" id="bA">LAN<br>ZAR</button>' : '<button class="abtn pri" id="bB">BRIN<br>CO</button>'}</div></div></div>`;
}
function viewBoard() {
  const me = meR(), o = otR(), L = S.last || {}, mx = Math.max(10, S.score.h, S.score.g);
  let res = '';
  if (L.kind === 'race') res = `<p>💖 ${pName(me)}: <b>${L.got[me]}</b> · ${pName(o)}: <b>${L.got[o]}</b></p>`;
  else if (L.kind === 'fight') res = `<p>🛏️ Rounds: ${pName(me)} <b>${L.wins[me]}</b> - <b>${L.wins[o]}</b> ${pName(o)}</p>`;
  else if (L.kind === 'quiz') res = `<p>🧠 Aciertos: ${pName(me)} <b>${L.ok[me]}</b> · ${pName(o)} <b>${L.ok[o]}</b></p>`;
  else if (L.kind === 'rom') { const t = k => L.log.reduce((a, x) => a + x[k], 0); res = `<p>💌 Corazones: ${pName(me)} <b>${t(me)}</b> · ${pName(o)} <b>${t(o)}</b></p>`; }
  const w = L.winner; let wt = '';
  if (L.kind === 'race' || L.kind === 'fight') wt = w ? (w === me ? '<p class="win">👑 ¡Ganaste este nivel! (+10)</p>' : `<p class="lose">👑 ¡Ganó ${pName(w)}! (+10)</p>`) : '<p>🤝 ¡Empate!</p>';
  const lead = S.score[me] === S.score[o] ? 'Van empatados 👀' : S.score[me] > S.score[o] ? 'Vas ganando 😎' : `Va ganando ${pName(o)} 😏`;
  const sb = r => `<div class="srow">${av(S.players[r].ch, S.score[r] >= S.score[other(r)] ? 'win' : 'idle', 's')}<div class="sname">${pName(r)}</div><div class="sbar"><i data-w="${Math.round(S.score[r] / mx * 100)}%" style="width:${Math.round((UI.prevScore[r] || 0) / mx * 100)}%"></i></div><b>${S.score[r]}</b></div>`;
  const hist = (S.hist || []).map((hh, i) => { const prev = i ? S.hist[i - 1].score : { h: 0, g: 0 }; return `<tr><td>${LEVELS[hh.level].icon} ${hh.sub === 'race' ? 'Final 🏁' : 'Nivel ' + hh.level}</td><td>+${hh.score[me] - prev[me]}</td><td>+${hh.score[o] - prev[o]}</td></tr>`; }).join('');
  UI.prevScore = { ...S.score };
  const title = S.level === 5 && S.sub === 'race' ? '¡Carrera final terminada!' : `¡Nivel ${S.level} completado!`;
  return `<h1 class="glow">${title}</h1><div class="card center">${res}${wt}</div>
    <div class="card"><div class="sboard">${sb(me)}${sb(o)}</div><p class="center lead">${lead}</p>
    <table class="hist"><tr><th></th><th>${pName(me)}</th><th>${pName(o)}</th></tr>${hist}</table></div>
    ${readyBtn(S.level === 5 ? '¡A LA PREGUNTA FINAL! ⭐' : 'SIGUIENTE NIVEL ➜')}`;
}
function viewResults() {
  const w = S.last.winner, me = meR(), o = otR();
  const canPick = !S.prize && (w === me || w === 'tie');
  const st = S.stats, rows = [['💖 Corazones', 'hearts'], ['🌟 Dorados', 'gold'], ['🎯 Golpes dados', 'hits'], ['💨 Esquives', 'dodges'], ['🧠 Aciertos', 'correct'], ['💌 Corazones de amor', 'romHearts'], ['🔥 Mejor combo', 'maxCombo'], ['🎁 Poderes', 'pu']];
  if (S.mode === 'stand') rows.push(['✦ Stands', 'stands']);
  const wn = w === 'tie' ? '¡LOS DOS!' : pName(w).toUpperCase();
  let h = `<h1 class="glow big">¡FIN DEL JUEGO!</h1>
    <div class="podium"><div class="pod ${w === me || w === 'tie' ? 'first' : ''}">${av(S.players[me].ch, w === me || w === 'tie' ? 'win' : 'idle', 'l')}<div>${pName(me)}</div><b>${S.score[me]}</b></div>
    <div class="pod ${w === o || w === 'tie' ? 'first' : ''}">${av(S.players[o].ch, w === o || w === 'tie' ? 'win' : 'idle', 'l')}<div>${pName(o)}</div><b>${S.score[o]}</b></div></div>
    <div class="ticket ${S.prize ? 'claimed' : ''}" id="ticket"><div class="shine"></div><div class="tt">🎟️ BOLETO DORADO 🎟️</div><div class="tw">${wn}</div><div class="ts">${w === 'tie' ? 'Empate: los dos ganan, uno elige el premio 😍' : 'gana el boleto dorado y elige su premio'}</div>
      ${S.prize ? `<div class="tp">${esc(S.prize.text)}</div><div class="tsm">(lo eligió ${pName(S.prize.by)})</div><div class="stampc">¡CANJEABLE!</div>` : ''}</div>`;
  if (canPick) h += `<div class="card"><p class="center">Elige tu premio:</p><div class="chips">${PRIZES.map(p => `<button data-a="prize" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div>
    <label>O escribe otro premio:</label><input type="text" maxlength="80" data-k="prz" id="prz" placeholder="Ej: que me cocines 😋" autocomplete="off"><button class="btn gold" data-a="prizeCustom">¡Ese quiero! 🎁</button></div>`;
  else if (!S.prize) h += waitBox(`${pName(w)} está eligiendo su premio`);
  else h += `<p class="center big2">¡A cumplir se dijo! 😘</p>`;
  h += `<div class="card"><table class="stats"><tr><th></th><th>${pName(me)}</th><th>${pName(o)}</th></tr>${rows.map(([l, k]) => `<tr><td>${l}</td><td>${st[me][k] || 0}</td><td>${st[o][k] || 0}</td></tr>`).join('')}</table></div>
    <button class="btn alt" data-a="again">Jugar otra vez 🔁</button><button class="linkbtn" data-a="leave">Salir de la sala</button>`;
  return h;
}
function resultsFx() {
  if (UI.resFx === S.game + ':' + (S.prize ? 'p' : 'n')) return;
  const first = !UI.resFx || !UI.resFx.startsWith(S.game + ':');
  UI.resFx = S.game + ':' + (S.prize ? 'p' : 'n');
  const t = $('#ticket');
  if (first) { setTimeout(() => { burstAtEl(t, 'confetti'); sfx('ticket'); }, 600); setTimeout(() => burstAtEl(t, 'confetti'), 1400); }
  if (S.prize) setTimeout(() => { burstAtEl(t, 'confetti'); sfx('ganar'); }, 200);
}

/* ---------- Overlays y tick de interfaz ---------- */
function uiTick() {
  updateTopStatus();
  if (UI.screen !== 'game' || !S) { $('#overlay').hidden = true; return; }
  // botones de saltar espera
  const since = performance.now() - UI.keyAt, off = !online(otR());
  document.querySelectorAll('.waitbox .skip').forEach(el => { el.hidden = !(since > 40000 || (off && since > 12000)); });
  // cuenta regresiva de la intro
  const cd = $('#cdbig');
  if (cd && S.phase === 'intro' && S.intro && S.intro.go) {
    const k = UI.keyNow; if (!UI.goAt[k]) UI.goAt[k] = performance.now();
    const e = (performance.now() - UI.goAt[k]) / 1000; const n = 3 - Math.floor(e); const txt = n > 0 ? String(n) : '¡YA!';
    if (cd.textContent !== txt || UI.cdShown !== k + txt) { cd.textContent = txt; UI.cdShown = k + txt; cd.classList.remove('pop'); void cd.offsetWidth; cd.classList.add('pop'); sfx(n > 0 ? 'cuenta' : 'ya'); }
  }
  // overlay: sin conexión propia o el otro desconectado
  const ov = $('#overlay'); const n = performance.now();
  if (NET.status !== 'ok') { if (!UI.netBadSince) UI.netBadSince = n; } else UI.netBadSince = 0;
  const both = S.players.h && S.players.g;
  if (both && off && S.phase !== 'room') { if (!UI.offSince) UI.offSince = n; } else UI.offSince = 0;
  let html = '';
  if (UI.netBadSince && n - UI.netBadSince > 2500) {
    html = `<div class="ovc"><div class="spin">📡</div><h2>Reconectando…</h2><p>Se fue la señal. Apenas vuelva seguimos donde íbamos.</p><button class="btn small" data-a="reconnect">Reintentar ya</button></div>`;
  } else if (UI.offSince && n - UI.offSince > 3500) {
    const secs = Math.floor((n - UI.offSince) / 1000);
    html = `<div class="ovc"><div class="spin">💤</div><h2>Esperando a ${pName(otR())}</h2><p>Se desconectó o cerró la app. El juego está en pausa (${secs}s).</p>${secs > 20 ? `<button class="btn small alt" data-a="skip">Seguir sin esperar ⏭️</button>` : ''}<button class="linkbtn" data-a="leave">Salir de la sala</button></div>`;
  }
  if (html) { if (ov.dataset.h !== html) { ov.innerHTML = html; ov.dataset.h = html; } ov.hidden = false; } else { ov.hidden = true; ov.dataset.h = ''; }
  // re-enviar join si el estado no nos tiene
  if (NET.me === 'g' && S.players && (!S.players.g || S.players.g.name !== loadLocal().name || S.players.g.ch !== loadLocal().ch) && S.phase === 'room' && performance.now() - UI.lastJoinAt > 3000) { UI.lastJoinAt = performance.now(); const l = loadLocal(); if (l.name) act({ type: 'join', name: l.name, ch: l.ch }); }
}

/* ---------- Emojis ---------- */
function renderEmoBar() {
  const bar = $('#emobar'); const show = UI.screen === 'game' && S && S.players && S.players.g;
  bar.hidden = !show; if (!show || bar.dataset.ok) return; bar.dataset.ok = 1;
  bar.innerHTML = EMOJIS.map(e => `<button data-a="emo" data-v="${e}">${e}</button>`).join('');
}
on('emo', (r, e) => {
  const b = document.createElement('div'); b.className = 'bubble ' + (r === meR() ? 'mine' : 'theirs');
  b.innerHTML = `<span class="be">${esc(e)}</span><span class="bn">${pName(r)}</span>`;
  b.style.left = (r === meR() ? 8 + Math.random() * 20 : 62 + Math.random() * 20) + '%';
  $('#bubbles').appendChild(b); setTimeout(() => b.remove(), 2600); sfx('emoji');
  if (r !== meR()) haptic(20);
});

/* ---------- Acciones de la interfaz ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  if (el.tagName === 'INPUT' && el.type === 'checkbox') return; // se maneja en change
  const a = el.dataset.a;
  if (el.classList.contains('busy')) return;
  soundUnlock();
  if (a !== 'start' && a !== 'emo') { sfx('click'); }
  UIACT[a] && UIACT[a](el, e);
});
document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.a === 'fast') { sfx('click'); act({ type: 'mode', fast: el.checked }); } });
const busy = el => { el.classList.add('busy'); el.disabled = true; setTimeout(() => { if (el.isConnected) { el.classList.remove('busy'); el.disabled = false; } }, 2500); };
const vals = (pre, n) => { const v = []; for (let i = 0; i < n; i++) { const x = ($('#' + pre + i) || {}).value || ''; if (!x.trim()) return null; v.push(x.trim()); } return v; };
const UIACT = {
  start: () => { soundUnlock(); sfx('nivel'); UI.screen = 'menu'; burstAtEl($('.logo'), 'confetti'); render(); },
  vol: el => { soundUnlock(); cycleVolume(); el.textContent = volIcon(); toast(['Sonido apagado 🔇', 'Volumen bajito 🔈', 'Volumen medio 🔉', 'Volumen a todo 🔊'][SND.level], 1200); },
  goCreate: () => { UI.flow = 'create'; UI.err = ''; UI.screen = 'select'; render(); },
  goJoin: () => { const c = ($('#cdIn').value || '').trim().toUpperCase(); if (!/^[A-Z0-9]{4,5}$/.test(c)) { sfx('error'); toast('Escribe el código de 4 letras 🙏'); return; } UI.joinCode = c; UI.flow = 'join'; UI.err = ''; UI.screen = 'select'; render(); },
  back: () => { UI.screen = UI.returnTo ? 'game' : 'menu'; UI.returnTo = null; render(); },
  pick: el => { UI.selCh = el.dataset.ch; sfx('nav'); render(); burstAtEl(document.querySelector('.preview'), 'sparkle'); },
  confirmChar: el => {
    const name = ($('#nmIn').value || '').trim().slice(0, 14); if (!name) { sfx('error'); toast('Escribe tu nombre 😊'); $('#nmIn').focus(); return; }
    saveLocal({ name, ch: UI.selCh }); sfx('correcto'); burstAtEl(el, 'confetti'); busy(el);
    if (UI.returnTo) { UI.returnTo = null; UI.screen = 'game'; act({ type: 'char', ch: UI.selCh, name }); render(); return; }
    if (UI.flow === 'create') createRoom({ name, ch: UI.selCh }); else joinRoom(UI.joinCode, { name, ch: UI.selCh });
  },
  changeChar: () => { UI.returnTo = 'room'; UI.screen = 'select'; UI.selCh = S.players[meR()].ch; render(); },
  share: () => { const url = location.origin + location.pathname + '?sala=' + NET.code; const text = `¡Juguemos! 💘 Entra con el código ${NET.code}: ${url}`; if (navigator.share) navigator.share({ title: 'Nuestro Juego 💘', text, url }).catch(() => { }); else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('¡Link copiado! 📋'), () => toast(url)); else toast(url, 5000); },
  mode: el => act({ type: 'mode', mode: el.dataset.mode }),
  ready: el => { busy(el); act({ type: 'ready', key: phaseKey() }); },
  skip: el => { busy(el); act({ type: 'skip', key: phaseKey() }); },
  quizAns: el => { const v = vals('qa', S.quiz.qs.length); if (!v) { sfx('error'); return toast('Llena todas, porfa 🙏'); } busy(el); act({ type: 'quizAns', key: phaseKey(), v }); },
  quizGuess: el => { const v = vals('qg', S.quiz.qs.length); if (!v) { sfx('error'); return toast('Adivina todas 🔮'); } busy(el); act({ type: 'quizGuess', key: phaseKey(), v }); },
  judge: el => { const i = el.dataset.i, v = el.dataset.v === '1'; UI.jPick[UI.keyNow + ':' + i] = v; el.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('on')); el.classList.add('on'); sfx(v ? 'correcto' : 'incorrecto'); },
  quizJudge: el => { const n = S.quiz.qs.length, v = []; for (let i = 0; i < n; i++) { const x = UI.jPick[UI.keyNow + ':' + i]; if (x === undefined) { sfx('error'); return toast('Califica todas, juez 👀'); } v.push(x); } busy(el); act({ type: 'quizJudge', key: phaseKey(), v }); },
  romAns: el => { const x = ($('#ra').value || '').trim(); if (!x) { sfx('error'); return toast('Escribe algo bonito 💕'); } busy(el); act({ type: 'romAns', key: phaseKey(), v: x }); },
  rate: el => { document.querySelectorAll('.hearts3 button').forEach(b => { b.classList.toggle('on', +b.dataset.v <= +el.dataset.v); b.disabled = true; }); burstAtEl(el, 'hearts'); act({ type: 'romRate', key: phaseKey(), v: +el.dataset.v }); },
  prize: el => { busy(el); act({ type: 'prize', v: el.dataset.v }); },
  prizeCustom: el => { const x = ($('#prz').value || '').trim(); if (!x) { sfx('error'); return toast('Escribe tu premio 🎁'); } busy(el); act({ type: 'prize', v: x }); },
  again: el => { busy(el); act({ type: 'again' }); },
  emo: el => { const n = performance.now(); if (n - UI.emoAt < 600) return; UI.emoAt = n; sendEmoji(el.dataset.v); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); },
  reconnect: () => { NET.backoff = 1000; connect(); resyncFromDb(); },
  leave: () => { if (!confirm('¿Seguro que quieres salir de la sala?')) return; send('bye', { r: NET.me }); clearRoomLocal(); location.href = location.pathname; },
};

/* ---------- Crear / unirse / volver ---------- */
async function createRoom(p) {
  UI.screen = 'loading'; UI.loadingMsg = 'Creando la sala'; render();
  const AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let t = 0; t < 8; t++) {
    const code = Array.from({ length: 4 }, () => AL[Math.floor(Math.random() * AL.length)]).join('');
    const st = newRoomState(p);
    try {
      const { error } = await sb.from('juego_rooms').insert({ code, state: st });
      if (!error) { enterRoom(code, 'h', st); return; }
      if (error.code !== '23505') throw error;
    } catch (e) { UI.err = 'No pude crear la sala 😢 Revisa tu internet e intenta otra vez.'; UI.screen = 'select'; render(); return; }
  }
  UI.err = 'No pude crear la sala, intenta otra vez'; UI.screen = 'select'; render();
}
async function joinRoom(code, p) {
  UI.screen = 'loading'; UI.loadingMsg = 'Entrando a la sala ' + code; render();
  try {
    const st = await fetchRoom(code);
    if (!st) { UI.err = 'No encontré la sala ' + code + ' 🤔'; UI.screen = 'menu'; render(); return; }
    if (st.sv !== 2) { UI.err = 'Esa sala es de la versión vieja. Creen una nueva 🙏'; UI.screen = 'menu'; render(); return; }
    enterRoom(code, 'g', st); act({ type: 'join', name: p.name, ch: p.ch });
  } catch (e) { UI.err = 'Error de conexión, intenta otra vez 📶'; UI.screen = 'menu'; render(); }
}
function enterRoom(code, role, st) {
  NET.me = role; NET.code = code; S = st;
  saveLocal({ code, role }); history.replaceState(null, '', location.pathname);
  UI.screen = 'game'; UI.lastBig = ''; render(); connect();
  // al volver como autoridad saltamos la versión para superar cambios transmitidos que no alcanzaron a guardarse
  if (isAuth()) { S.v = (S.v || 0) + 100; onBecameAuth(null); commit(); }
}
async function resumeRoom(l) {
  UI.screen = 'loading'; UI.loadingMsg = 'Volviendo a la sala ' + l.code; render();
  let delay = 800;
  for (let i = 0; i < 6; i++) {
    try {
      const st = await fetchRoom(l.code);
      if (!st || st.sv !== 2 || !st.players || !st.players[l.role] && l.role === 'h') { clearRoomLocal(); UI.err = st ? '' : 'Esa sala ya no existe'; UI.screen = 'menu'; render(); return; }
      enterRoom(l.code, l.role, st); return;
    } catch (e) { await new Promise(r => setTimeout(r, delay)); delay = Math.min(delay * 2, 6000); }
  }
  UI.err = 'No pude conectar 📶 Revisa tu internet.'; UI.screen = 'menu'; render();
}
on('state', (s, was) => {
  if (UI.screen !== 'game') return;
  if (was && s && was.score && (was.score.h !== s.score.h || was.score.g !== s.score.g)) {
    for (const r of ['h', 'g']) if (was.score[r] !== s.score[r]) { const el = document.getElementById('sc_' + r); if (el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } }
  }
  if (was && s && was.phase !== s.phase && s.phase === 'results') { setTimeout(() => sfx('ganar'), 300); }
  if (was && s && was.players && !was.players.g && s.players.g) { sfx('conecta'); toast('💞 ' + s.players.g.name + ' entró a la sala'); }
  render();
});
on('status', () => updateTopStatus());
