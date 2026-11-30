// Salon : la conversation et les propositions de jeu entre deux joueurs, pendant toute leur session.
// Un salon naît avec la première partie en ligne (même code) et survit aux changements de jeu.
// Ce module ne connaît aucun jeu : il prévient les jeux par des événements (tc:salon-start, tc:salon-park).
import { serverUrl } from './online.js';
import { showToast, hideToast, buzz, alertRematch, muteOpp } from './notify.js';

const $ = id => document.getElementById(id);
const KEY = 'tc:salon';
const store = {
  get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} },
  clear() { try { localStorage.removeItem(KEY); localStorage.removeItem('tc:salon:seen'); } catch {} },
  seen() { try { return +localStorage.getItem('tc:salon:seen') || 0; } catch { return 0; } },
  setSeen(n) { try { localStorage.setItem('tc:salon:seen', String(n)); } catch {} },
};

let games = [];                 // [{id, name, icon}] proposables
let S = null;                   // { code, token, ws, retry, timer, view, stopped }
let launching = null;           // { game, role, at } : partie lancée par le salon, qui ne doit pas en créer un autre
let handled = new Set();        // propositions déjà traitées (pour ne pas relancer au rechargement)
let baseline = false, lastToast = '', ui = null, panelOpen = false, bubbleTimer = null, picking = false;

const gameName = id => (games.find(g => g.id === id) || {}).name || id;
const send = m => { if (S && S.ws && S.ws.readyState === 1) { S.ws.send(JSON.stringify(m)); return true; } return false; };

export function setGames(list) { games = list; }
export const active = () => !!S;
export const code = () => S?.code || null;

/* ---------- Connexion ---------- */
function open() {
  if (!S) return;
  const ws = new WebSocket(serverUrl().replace(/^http/, 'ws') + '/salon/' + S.code + '/ws');
  S.ws = ws;
  ws.onopen = () => { if (S && S.ws === ws) { S.retry = 0; ws.send(JSON.stringify({ t: 'hello', token: S.token, code: S.code })); } };
  ws.onmessage = e => {
    if (!S || S.ws !== ws) return;
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.t === 'salon') onView(m);
    else if (m.t === 'error') {
      if (m.code === 'gone' || m.code === 'full') close();
      else if (m.code === 'cooldown') showToast({ key: 'salon-note', kind: 'bad', title: m.text, ms: 3000 });
    }
  };
  ws.onclose = e => {
    if (!S || S.ws !== ws || S.stopped) return;
    if (e.code === 4001) { close(); return; }
    if (e.code === 4004) { close(); return; }
    S.timer = setTimeout(open, Math.min(10000, 800 * 2 ** S.retry++));
  };
}
function start(code, token) {
  stop();
  S = { code, token, ws: null, retry: 0, timer: null, view: null, stopped: false };
  baseline = false; handled = new Set();
  store.set({ code, token });
  document.body.classList.add('in-salon');
  ui.root.hidden = false;
  renderAll();
  open();
}
function stop() {
  if (!S) return;
  S.stopped = true; clearTimeout(S.timer);
  try { S.ws && S.ws.close(1000); } catch {}
  S = null;
}
function close() {
  stop(); store.clear();
  document.body.classList.remove('in-salon');
  if (ui) { ui.root.hidden = true; setPanel(false); setPicker(false); }
  hideToast('salon');
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && S && (!S.ws || S.ws.readyState > 1)) { clearTimeout(S.timer); S.retry = 0; open(); }
});
window.addEventListener('online', () => { if (S && (!S.ws || S.ws.readyState > 1)) { clearTimeout(S.timer); S.retry = 0; open(); } });

/* ---------- Appelé par online.js ---------- */
// Une partie en ligne vient de se connecter (création, lien, reprise).
export function attach(gameCode, token, { game, resume = false } = {}) {
  if (!ui) return;
  if (launching && Date.now() - launching.at > 20000) launching = null;
  if (launching && launching.game === game) {
    const l = launching; launching = null;
    if (l.role === 'create' && S?.view?.proposal) send({ t: 'go', id: S.view.proposal.id, code: gameCode });
    return;                                         // partie lancée par le salon : même salon
  }
  if (S && (resume || S.code === gameCode)) return;
  start(gameCode, token);
}
// Une partie en ligne est quittée : un salon où personne n'est venu n'a plus de raison d'exister.
export function gameLeft(gameCode) {
  if (S && S.code === gameCode && S.view && !S.view.peer.present) close();
}
// Refus d'une revanche proposée dans la partie.
export function refuse() { send({ t: 'refuse' }); }

/* ---------- Réception ---------- */
function onView(v) {
  const first = !S.view;
  const prev = S.view; S.view = v;
  const seen = store.seen();
  if (first) {
    for (const m of v.chat) if (m.k === 'msg' && m.who === 'peer' && m.id > seen) S.unread = (S.unread || 0) + 1;
    if (v.proposal && ['accepted', 'started'].includes(v.proposal.state)) handled.add(v.proposal.id + v.proposal.state);
  } else {
    const had = new Set(prev.chat.map(m => m.id));
    for (const m of v.chat) if (!had.has(m.id) && m.k === 'msg' && m.who === 'peer' && !panelOpen) { S.unread = (S.unread || 0) + 1; bubble(m.text); buzz(60); }
  }
  if (panelOpen) markSeen();
  if (!first) onProposal(prev.proposal, v.proposal, prev);
  else if (v.proposal && v.proposal.state === 'pending') onProposal(null, v.proposal, null);
  renderAll();
}
function onProposal(was, p, prev) {
  if (!p) { hideToast('salon'); return; }
  const key = p.id + p.state;
  const g = gameName(p.game);
  if (p.state === 'pending') {
    if (was && was.id === p.id && was.state === 'pending') return;
    if (p.from === 'peer') {
      alertRematch();
      showToast({ key: 'salon', kind: 'call', title: `Votre adversaire propose ${g}`, text: 'Accepter lance la partie dans ce salon, sans nouveau code.',
        actions: [{ label: 'Accepter', primary: true, fn: () => send({ t: 'answer', id: p.id, ok: true }) }, { label: 'Refuser', fn: () => send({ t: 'answer', id: p.id, ok: false }) }] });
    } else {
      showToast({ key: 'salon', kind: 'info', title: `Proposition envoyée : ${g}`, text: 'En attente de la réponse de votre adversaire…',
        actions: [{ label: 'Annuler', fn: () => send({ t: 'cancel', id: p.id }) }] });
    }
    return;
  }
  if (was && was.id === p.id && was.state === p.state) return;
  const mine = p.from === 'me';
  if (p.state === 'accepted') {
    if (handled.has(key)) return; handled.add(key);
    if (mine) launch(p.game, 'create');
    else showToast({ key: 'salon', kind: 'ok', title: `${g} : c'est accepté`, text: 'Lancement de la partie…', ms: 6000 });
  } else if (p.state === 'started') {
    if (handled.has(key)) return; handled.add(key);
    if (!mine && p.go) launch(p.game, 'join', p.go);
    else hideToast('salon');
  } else if (p.state === 'refused') {
    if (mine) showToast({ key: 'salon', kind: 'bad', title: `Votre adversaire a refusé ${g}`, text: 'Vous pouvez proposer autre chose.', ms: 6000 });
    else hideToast('salon');
  } else if (p.state === 'expired') {
    if (mine) showToast({ key: 'salon', kind: 'bad', title: 'Pas de réponse', text: `${g} : votre adversaire n'a pas répondu.`, ms: 6000 });
    else hideToast('salon');
  } else if (p.state === 'cancelled') {
    hideToast('salon');
    if (!mine && prev?.proposal?.state === 'pending') showToast({ key: 'salon-note', kind: 'info', title: 'Proposition annulée', ms: 3500 });
  }
}

// Ferme la partie en cours (sans prévenir l'adversaire comme un abandon : il fait de même), ouvre le nouveau jeu.
async function launch(game, role, gameCode) {
  launching = { game, role, at: Date.now() };
  muteOpp(6000);
  window.dispatchEvent(new CustomEvent('tc:salon-park', { detail: { keep: game } }));
  setPanel(false); setPicker(false);
  window.dispatchEvent(new CustomEvent('tc:open', { detail: game }));
  // Laisse le jeu se monter, puis lui dit de créer ou rejoindre la partie.
  await new Promise(r => setTimeout(r, 250));
  const wait = Date.now() + 4000;
  const fire = () => window.dispatchEvent(new CustomEvent('tc:salon-start', { detail: { game, role, code: gameCode } }));
  const t = setInterval(() => { if (document.body.dataset.game === game || Date.now() > wait) { clearInterval(t); fire(); } }, 60);
}

/* ---------- Interface ---------- */
function build() {
  const root = document.createElement('div');
  root.id = 'salon'; root.className = 'salon'; root.hidden = true;
  root.innerHTML = `
    <div class="salon-bubble" hidden></div>
    <button type="button" class="salon-fab" aria-label="Ouvrir le tchat du salon"><span aria-hidden="true">💬</span><b class="salon-badge" hidden></b></button>
    <section class="salon-panel" role="dialog" aria-label="Salon" hidden>
      <header><div><h2>Salon</h2><small class="salon-peer"></small></div><button type="button" class="salon-x" aria-label="Fermer">✕</button></header>
      <div class="salon-log" aria-live="polite"></div>
      <div class="salon-quick"></div>
      <form class="salon-form"><input type="text" maxlength="500" autocomplete="off" placeholder="Écrire un message…" aria-label="Message"><button class="btn primary" type="submit">Envoyer</button></form>
      <footer><button type="button" class="btn" data-a="propose">Proposer un jeu</button><button type="button" class="btn" data-a="quit">Quitter le salon</button></footer>
    </section>
    <div class="salon-picker" hidden><div class="salon-picker-box"><h3>Proposer un jeu</h3><p>Votre adversaire pourra accepter ou refuser.</p><div class="salon-games"></div><button type="button" class="btn" data-a="cancel">Fermer</button></div></div>`;
  document.body.appendChild(root);
  ui = {
    root, fab: root.querySelector('.salon-fab'), badge: root.querySelector('.salon-badge'), bubble: root.querySelector('.salon-bubble'),
    panel: root.querySelector('.salon-panel'), log: root.querySelector('.salon-log'), peer: root.querySelector('.salon-peer'),
    input: root.querySelector('.salon-form input'), picker: root.querySelector('.salon-picker'), grid: root.querySelector('.salon-games'),
  };
  const quick = root.querySelector('.salon-quick');
  for (const t of ['👍', '😂', '😮', '👏', 'GG', 'Revanche ?']) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = t;
    b.addEventListener('click', () => send({ t: 'chat', text: t }));
    quick.appendChild(b);
  }
  ui.fab.addEventListener('click', () => setPanel(!panelOpen));
  ui.bubble.addEventListener('click', () => setPanel(true));
  root.querySelector('.salon-x').addEventListener('click', () => setPanel(false));
  root.querySelector('.salon-form').addEventListener('submit', e => {
    e.preventDefault();
    const t = ui.input.value.trim(); if (!t) return;
    if (send({ t: 'chat', text: t })) ui.input.value = '';
  });
  root.querySelector('[data-a=propose]').addEventListener('click', () => setPicker(true));
  root.querySelector('[data-a=cancel]').addEventListener('click', () => setPicker(false));
  ui.picker.addEventListener('click', e => { if (e.target === ui.picker) setPicker(false); });
  root.querySelector('[data-a=quit]').addEventListener('click', () => {
    send({ t: 'leave' });
    setTimeout(close, 60);
  });
  // Boutons « Autre jeu » placés par les jeux.
  document.addEventListener('click', e => {
    if (e.target.closest('[data-salon-pick]')) setPicker(true);
    const r = e.target.closest('[data-salon-refuse]');
    if (r) { refuse(); const c = r.closest('.rematch-call'); if (c) c.classList.add('declined'); }
  });
  // La bannière « revanche » refusée reste cachée jusqu'à la prochaine proposition.
  new MutationObserver(ms => { for (const m of ms) if (m.target.hidden) m.target.classList.remove('declined'); })
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (picking) setPicker(false); else if (panelOpen) setPanel(false); } });
}

function markSeen() {
  const v = S?.view; if (!v) return;
  const max = v.chat.reduce((n, m) => Math.max(n, m.id), 0);
  store.setSeen(max); S.unread = 0;
}
function setPanel(on) {
  if (!ui) return;
  panelOpen = on && !!S; ui.panel.hidden = !panelOpen;
  if (panelOpen) { ui.bubble.hidden = true; markSeen(); renderAll(); ui.log.scrollTop = ui.log.scrollHeight; setTimeout(() => ui.input.focus({ preventScroll: true }), 50); }
}
function setPicker(on) {
  if (!ui) return;
  picking = on && !!S;
  ui.picker.hidden = !picking;
  if (picking) {
    const cur = document.body.dataset.game, v = S.view, ok = v && v.peer.present && !v.peer.left;
    ui.grid.innerHTML = '';
    for (const g of games) {
      if (g.id === cur) continue;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'salon-game'; b.disabled = !ok;
      b.innerHTML = `<span aria-hidden="true">${g.icon}</span><b></b>`; b.querySelector('b').textContent = g.name;
      b.addEventListener('click', () => { setPicker(false); send({ t: 'propose', game: g.id }); });
      ui.grid.appendChild(b);
    }
    if (!ok) { const p = document.createElement('p'); p.className = 'salon-none'; p.textContent = 'Votre adversaire n\'est pas (ou plus) dans le salon.'; ui.grid.appendChild(p); }
  }
}
function bubble(text) {
  ui.bubble.textContent = text.length > 80 ? text.slice(0, 80) + '…' : text;
  ui.bubble.hidden = false;
  clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => { ui.bubble.hidden = true; }, 5000);
}
const SYS = {
  joined: (w, g) => w === 'me' ? 'Vous avez rejoint le salon' : 'Votre adversaire a rejoint le salon',
  left: w => w === 'me' ? 'Vous avez quitté le salon' : 'Votre adversaire a quitté le salon',
  accepted: (w, g) => `${w === 'me' ? 'Vous avez accepté' : 'Votre adversaire a accepté'} ${gameName(g)}`,
  refused: (w, g) => `${w === 'me' ? 'Vous avez refusé' : 'Votre adversaire a refusé'} ${g === 'rematch' ? 'la revanche' : gameName(g)}`,
  expired: (w, g) => `Pas de réponse pour ${gameName(g)}`,
  cancelled: (w, g) => `${w === 'me' ? 'Vous avez annulé' : 'Votre adversaire a annulé'} la proposition ${gameName(g)}`,
  started: (w, g) => `Partie de ${gameName(g)} lancée`,
};
function renderAll() {
  if (!ui || !S) return;
  const v = S.view, n = S.unread || 0;
  ui.badge.hidden = !n || panelOpen; ui.badge.textContent = n > 9 ? '9+' : String(n);
  ui.fab.classList.toggle('has-new', !!n && !panelOpen);
  if (!v) { ui.peer.textContent = 'Connexion…'; return; }
  ui.peer.textContent = !v.peer.present ? 'En attente de votre adversaire…' : v.peer.left ? 'Votre adversaire a quitté le salon'
    : v.peer.connected ? 'Votre adversaire est là' : 'Votre adversaire est hors ligne';
  ui.peer.dataset.s = !v.peer.present || v.peer.left ? 'off' : v.peer.connected ? 'on' : 'away';
  if (!panelOpen) return;
  const stick = ui.log.scrollHeight - ui.log.scrollTop - ui.log.clientHeight < 40;
  ui.log.innerHTML = '';
  if (!v.chat.length) { const p = document.createElement('p'); p.className = 'salon-empty'; p.textContent = 'Le tchat reste ouvert pendant toute votre session, d\'un jeu à l\'autre.'; ui.log.appendChild(p); }
  for (const m of v.chat) {
    const d = document.createElement('div');
    if (m.k === 'sys') { d.className = 'salon-sys'; d.textContent = (SYS[m.ev] || (() => m.ev))(m.who, m.game); }
    else { d.className = 'salon-msg ' + m.who; d.textContent = m.text; }
    ui.log.appendChild(d);
  }
  if (stick) ui.log.scrollTop = ui.log.scrollHeight;
}

/* ---------- Démarrage ---------- */
export function init() {
  if (ui) return;
  build();
  const s = store.get();
  if (s && s.code && s.token) start(s.code, s.token);
}
