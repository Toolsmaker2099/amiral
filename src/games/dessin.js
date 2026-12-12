// Dessiné c'est gagné : l'un dessine un mot en secret, l'autre le devine. À deux, en ligne.
// Les traits sont envoyés en direct (messages « live ») ; le serveur garde le dessin pour qui se reconnecte.
import { dessin as rules } from '../../shared/dessin.js';

const PAL = ['#1b1b1f', '#e63946', '#f4a261', '#f9c74f', '#43aa8b', '#2a9fd6', '#6a4c93', '#8d5a2b', '#ff8fab', '#ffffff'];
const WID = [5, 12, 28];                 // épaisseurs, dans le repère du dessin (1000 × 750)
const NAMES = ['Facile', 'Moyen', 'Difficile'];
const W = 1000, H = 750;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let api = null, el = {}, ctx2 = null;
let cur = null, ui = null, lastV = null, off = 0, strokes = [], drawn = new Map(), roundKey = '';
let color = 0, width = 1, pen = null, sent = {}, lastSend = 0, timer = null;

const serverNow = () => Date.now() + off;
const pt = (e) => { const r = el.cv.getBoundingClientRect(); return [Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * W), Math.round(Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) * H)]; };

/* ---------- Dessin ---------- */
function style(s) {
  ctx2.strokeStyle = ctx2.fillStyle = PAL[s.c] || PAL[0];
  ctx2.lineWidth = WID[s.w] * (s.c === 9 ? 1.5 : 1);
}
function drawStroke(s, from = 0) {
  const p = s.p, n = p.length / 2;
  if (!n) return;
  style(s); ctx2.lineCap = ctx2.lineJoin = 'round';
  if (n === 1 && from === 0) { ctx2.beginPath(); ctx2.arc(p[0], p[1], ctx2.lineWidth / 2, 0, 7); ctx2.fill(); return; }
  ctx2.beginPath();
  const a = Math.max(0, from - 1);
  ctx2.moveTo(p[a * 2], p[a * 2 + 1]);
  for (let i = a + 1; i < n; i++) ctx2.lineTo(p[i * 2], p[i * 2 + 1]);
  ctx2.stroke();
}
function redraw() {
  ctx2.fillStyle = '#fff'; ctx2.fillRect(0, 0, W, H);
  drawn = new Map();
  for (const s of strokes) { drawStroke(s); drawn.set(s.id, s.p.length / 2); }
}
function addPoints(id, c, w, p) {
  let s = strokes.find(k => k.id === id);
  if (!s) { s = { id, c, w, p: [] }; strokes.push(s); }
  const from = s.p.length / 2;
  s.p.push(...p);
  drawStroke(s, from); drawn.set(id, s.p.length / 2);
}

/* ---------- Gestes du dessinateur ---------- */
function canDraw() { return cur && cur.iDraw && cur.phase === 'draw' && lastCtx && !lastCtx.waiting; }
let lastCtx = null, buf = [], flushT = null;
function flush() {
  clearTimeout(flushT); flushT = null;
  if (!pen || !buf.length) return;
  api.send({ t: 'live', m: { k: 's', id: pen.id, c: pen.c, w: pen.w, p: buf } });
  buf = [];
}
function down(e) {
  if (!canDraw() || e.button > 0) return;
  e.preventDefault();
  el.cv.setPointerCapture?.(e.pointerId);
  pen = { id: (Date.now() % 1e9) + strokes.length, c: color, w: width };
  const [x, y] = pt(e);
  buf = [x, y]; addPoints(pen.id, pen.c, pen.w, [x, y]);
  flush();
}
function move(e) {
  if (!pen) return;
  e.preventDefault();
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of evs.length ? evs : [e]) {
    const [x, y] = pt(ev), s = strokes[strokes.length - 1], n = s.p.length;
    if (Math.abs(s.p[n - 2] - x) + Math.abs(s.p[n - 1] - y) < 3) continue;
    addPoints(pen.id, pen.c, pen.w, [x, y]); buf.push(x, y);
  }
  if (buf.length >= 40) flush(); else if (!flushT) flushT = setTimeout(flush, 60);
}
function up() { if (!pen) return; flush(); pen = null; }
function undo() { if (!canDraw() || pen) return; strokes.pop(); redraw(); api.send({ t: 'live', m: { k: 'u' } }); }
function clearAll() { if (!canDraw() || pen) return; strokes = []; redraw(); api.send({ t: 'live', m: { k: 'x' } }); }

/* ---------- Réception en direct (côté devineur) ---------- */
function live(m) {
  if (!m || !el.cv || (cur && cur.iDraw)) return;
  if (m.k === 's') addPoints(m.id, m.c, m.w, m.p);
  else if (m.k === 'u') { strokes.pop(); redraw(); }
  else if (m.k === 'x') { strokes = []; redraw(); }
}

/* ---------- Chrono et messages au serveur ---------- */
function loop() {
  const v = cur; if (!v || !lastCtx || lastCtx.waiting) return;
  const now = serverNow(), key = v.round + ':' + v.phase;
  if (key !== sent.key) sent = { key };
  if (v.phase === 'draw') {
    const total = v.dur * 1000, rem = v.start + total - now;
    el.bar.style.width = Math.max(0, Math.min(100, rem / total * 100)) + '%';
    el.bar.classList.toggle('low', rem < total / 4);
    el.sec.textContent = Math.max(0, Math.ceil(rem / 1000)) + ' s';
    for (const th of [total / 3, total / 6, 0]) {
      if (rem <= th && (!sent[th] || (th === 0 && now - sent[th] > 2000))) { sent[th] = now; api.send({ t: 'move', m: { tick: 1 } }); }
    }
  } else if (v.phase === 'reveal') {
    const left = v.revealAt + 4500 - now;
    el.sec.textContent = '';
    el.count.textContent = left > 0 ? Math.ceil(left / 1000) : 0;
    if (left <= 0 && (!sent.next || now - sent.next > 1500)) { sent.next = now; api.send({ t: 'move', m: { next: 1 } }); }
  }
}

/* ---------- Construction ---------- */
function mount(stage, a) {
  api = a;
  stage.innerHTML = `
  <div class="dg">
    <div class="dg-head plate">
      <span class="dg-round" data-d="round"></span>
      <span class="dg-pts" data-d="pts"></span>
    </div>
    <div class="dg-timer" aria-hidden="true"><i data-d="bar"></i><b data-d="sec"></b></div>
    <p class="dg-word" data-d="word" aria-live="polite"></p>
    <div class="dg-board">
      <canvas width="${W}" height="${H}" data-d="cv" aria-label="Zone de dessin"></canvas>
      <div class="dg-over" data-d="over" hidden></div>
    </div>
    <div class="dg-tools plate" data-d="tools" hidden>
      <div class="dg-pal" role="radiogroup" aria-label="Couleur">${PAL.map((c, i) => `<button type="button" class="dg-sw${i === 9 ? ' eraser' : ''}" data-c="${i}" style="--c:${c}" aria-label="${i === 9 ? 'Gomme' : 'Couleur ' + (i + 1)}"></button>`).join('')}</div>
      <div class="dg-wid" role="radiogroup" aria-label="Épaisseur">${WID.map((w, i) => `<button type="button" class="dg-w" data-w="${i}" aria-label="Épaisseur ${i + 1}"><i style="--s:${4 + i * 5}px"></i></button>`).join('')}</div>
      <button type="button" class="btn" data-d="undo">Annuler</button>
      <button type="button" class="btn" data-d="clear">Tout effacer</button>
    </div>
    <form class="dg-guess plate" data-d="guess" hidden autocomplete="off">
      <input data-d="gin" maxlength="40" placeholder="Votre réponse…" aria-label="Votre réponse" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="send">
      <button class="btn primary" type="submit">Envoyer</button>
    </form>
    <div class="dg-banner" data-d="banner" hidden><span data-d="btxt"></span><b class="dg-count" data-d="count"></b></div>
    <ul class="dg-list" data-d="list" aria-label="Réponses proposées"></ul>
  </div>`;
  const d = k => stage.querySelector(`[data-d="${k}"]`);
  el = { round: d('round'), pts: d('pts'), bar: d('bar'), sec: d('sec'), word: d('word'), cv: d('cv'), over: d('over'), tools: d('tools'), guess: d('guess'), gin: d('gin'),
    banner: d('banner'), btxt: d('btxt'), count: d('count'), list: d('list') };
  ctx2 = el.cv.getContext('2d'); redraw();
  el.cv.addEventListener('pointerdown', down);
  el.cv.addEventListener('pointermove', move);
  el.cv.addEventListener('pointerup', up);
  el.cv.addEventListener('pointercancel', up);
  stage.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => { color = +b.dataset.c; paintTools(); }));
  stage.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => { width = +b.dataset.w; paintTools(); }));
  d('undo').addEventListener('click', undo);
  d('clear').addEventListener('click', clearAll);
  el.guess.addEventListener('submit', e => {
    e.preventDefault();
    const t = el.gin.value.trim();
    if (!t || !cur || cur.phase !== 'draw') return;
    api.send({ t: 'move', m: { guess: t } });
    el.gin.value = ''; el.gin.focus();
  });
  el.over.addEventListener('click', e => {
    const b = e.target.closest('[data-pick]');
    if (b && cur && cur.phase === 'pick' && cur.iDraw) api.send({ t: 'move', m: { pick: +b.dataset.pick } });
  });
  timer = setInterval(loop, 250);
}
function paintTools() {
  el.tools.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-checked', +b.dataset.c === color));
  el.tools.querySelectorAll('[data-w]').forEach(b => b.setAttribute('aria-checked', +b.dataset.w === width));
}

/* ---------- Affichage ---------- */
function render(stage, v, c) {
  cur = v; lastCtx = c;
  if (v !== lastV) {
    lastV = v;
    if (v.now) off = v.now - Date.now();
    const key = String(v.round) + (v.phase === 'pick' ? 'p' : '');
    if (key !== roundKey) { roundKey = key; if (v.phase === 'pick' || !strokes.length) { strokes = []; redraw(); } }
    // Dessinateur : son dessin local fait foi. Devineur (ou reconnexion) : on reprend celui du serveur.
    if (!v.iDraw || !strokes.length) { strokes = v.ink.map(s => ({ ...s, p: s.p.slice() })); redraw(); }
  }
  const fin = v.phase === 'done';
  el.round.textContent = fin ? 'Partie terminée' : `Manche ${v.round + 1} sur ${v.rounds} · ${v.iDraw ? 'vous dessinez' : 'vous devinez'}`;
  el.pts.innerHTML = `<span>Vous <b>${v.points[0]}</b></span><span>Adversaire <b>${v.points[1]}</b></span>`;
  el.cv.closest('.dg').dataset.phase = v.phase;
  el.cv.style.cursor = canDraw() ? 'crosshair' : 'default';

  // Mot à dessiner / mot à deviner
  let w = '';
  if (v.phase === 'draw' && v.iDraw) w = `Dessinez : <b>${esc(v.word)}</b>`;
  else if (v.phase === 'draw') w = `<span class="dg-mask" aria-label="${v.mask.filter(x => x !== ' ').length} caractères">${v.mask.map(x => (x === ' ' ? '<i class="sp"></i>' : `<i>${esc(x === '_' ? '' : x)}</i>`)).join('')}</span>`;
  else if (v.phase === 'reveal' || fin) w = v.word && v.phase === 'reveal' ? `Le mot était : <b>${esc(v.word)}</b>` : '';
  el.word.innerHTML = w; el.word.hidden = !w;

  // Choix du mot
  const pick = v.phase === 'pick' && !c.waiting;
  el.over.hidden = !pick;
  if (pick) {
    el.over.innerHTML = v.iDraw
      ? `<p>Choisissez le mot que vous allez dessiner</p>${v.choices.map((m, i) => `<button type="button" class="dg-pick" data-pick="${i}"><small>${NAMES[i]}</small>${esc(m)}</button>`).join('')}`
      : '<p>Votre adversaire choisit un mot…</p>';
  }
  el.tools.hidden = !(v.iDraw && v.phase === 'draw');
  paintTools();
  el.guess.hidden = !(!v.iDraw && v.phase === 'draw');
  if (!el.guess.hidden && lastSeen !== v.round + ':' + v.phase) { lastSeen = v.round + ':' + v.phase; setTimeout(() => el.gin.focus({ preventScroll: true }), 50); }
  el.bar.parentNode.hidden = v.phase !== 'draw';

  // Bandeau de fin de manche
  const rv = v.phase === 'reveal';
  el.banner.hidden = !rv;
  if (rv) {
    el.banner.className = 'dg-banner ' + (v.found === 'me' ? 'good' : v.found === 'opp' ? 'good' : 'bad');
    el.btxt.textContent = v.found
      ? (v.iDraw ? `Votre adversaire a trouvé ! +${v.gain[0]} points pour vous.`
        : `Bravo, vous avez trouvé ! +${v.gain[0]} points.`)
      : 'Temps écoulé, personne n\'a trouvé.';
  }

  // Réponses
  el.list.innerHTML = [...v.guesses].reverse().map(g => `<li class="${g.ok ? 'ok' : g.close ? 'close' : ''}">${esc(g.t)}${g.ok ? ' ✔' : g.close ? ' <small>tout proche !</small>' : ''}</li>`).join('');
  loop();
}
let lastSeen = '';

export default {
  id: 'dessin', theme: 'dessin', rules, solo: 'none',
  title: ['Dessiné', 'c\'est gagné'], tagline: 'Un dessine, l\'autre devine',
  options: [{ id: 'quick', label: 'Partie rapide', hint: '4 manches de 60 secondes au lieu de 6 de 90.', where: 'online' }],
  mount, render, live,
  reset() { strokes = []; roundKey = ''; lastV = null; sent = {}; pen = null; buf = []; if (ctx2) redraw(); },
  statusText(v, c) {
    if (c.over) {
      const [a, b] = v.points, res = c.result === 'win' ? 'Victoire' : c.result === 'lose' ? 'Défaite' : 'Égalité';
      return `${res} ${a} à ${b}`;
    }
    if (v.phase === 'pick') return v.iDraw ? 'Choisissez un mot' : 'Votre adversaire choisit un mot…';
    if (v.phase === 'draw') return v.iDraw ? 'Dessinez sans écrire de lettres !' : 'Devinez ce qu\'il dessine';
    if (v.phase === 'reveal') return 'Manche terminée';
    return null;
  },
};
