// Dessiné c'est gagné : l'un dessine un mot en secret, l'autre le devine. Deux joueurs, en ligne seulement.
// Le temps vient du serveur (`ctx.now`) : les joueurs envoient un « tick » quand leur chrono atteint un seuil,
// et le serveur vérifie l'heure avant de dévoiler une lettre ou de clore la manche.
import { MOTS } from './dessin-mots.js';

export const optionKeys = ['quick'];
export const MAX_POINTS = 30000;

// ---- Comparaison des réponses -------------------------------------------------
const ARTICLES = new Set(['le', 'la', 'les', 'l', 'un', 'une', 'des', 'du', 'de', 'd']);
export function clean(s) {
  const t = String(s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  while (t.length > 1 && ARTICLES.has(t[0])) t.shift();
  return t.join('').replace(/s$/, '');
}
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
export function judge(word, guess) {
  const w = clean(word), g = clean(guess);
  if (!g) return 'no';
  if (w === g) return 'yes';
  if (w.length >= 5 && lev(w, g) <= 1) return 'yes';
  if (w.length >= 4 && lev(w, g) <= 2) return 'close';
  return 'no';
}

// ---- Mots ---------------------------------------------------------------------
const rnd = n => Math.floor(Math.random() * n);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function pickWords(used) {
  return MOTS.map(list => {
    const free = list.filter(w => !used.includes(w));
    return (free.length ? free : list)[rnd((free.length ? free : list).length)];
  });
}
const isLetter = c => /[a-z0-9À-ÿœŒ]/i.test(c);
const letterIdx = word => Array.from(word).map((c, i) => (isLetter(c) ? i : -1)).filter(i => i >= 0);

function enterPick(g) {
  g.phase = 'pick'; g.choices = pickWords(g.used); g.word = null; g.ink = []; g.guesses = []; g.hints = 0; g.found = null; g.why = null;
  g.start = 0; g.revealAt = 0; g.gain = [0, 0];
}

export const dessin = {
  create(opts, o) {
    const quick = !!(opts && opts.quick);
    const g = { rounds: quick ? 4 : 6, dur: quick ? 60 : 90, round: 0, drawer: (o && o.starter) || 0, used: [], points: [0, 0], order: [] };
    enterPick(g);
    return g;
  },
  toMove(g) { return g.drawer; },
  legalMoves() { return []; },

  apply(g, seat, m, ctx) {
    const now = (ctx && ctx.now) || Date.now();
    if (!m || typeof m !== 'object') return null;
    const s = { ...g, points: g.points.slice(), used: g.used.slice(), guesses: g.guesses.slice(), gain: g.gain.slice() };

    if (Number.isInteger(m.pick)) {
      if (g.phase !== 'pick' || seat !== g.drawer || m.pick < 0 || m.pick > 2) return null;
      s.word = g.choices[m.pick]; s.used.push(s.word); s.phase = 'draw'; s.start = now; s.hints = 0;
      s.order = shuffle(letterIdx(s.word)); s.ink = []; s.guesses = [];
      return s;
    }
    if (typeof m.guess === 'string') {
      if (g.phase !== 'draw' || seat === g.drawer || now > g.start + g.dur * 1000 + 1500 || s.guesses.length >= 80) return null;
      const text = m.guess.trim().slice(0, 40);
      if (!text) return null;
      const r = judge(g.word, text);
      if (r !== 'yes') { s.guesses.push({ t: text, close: r === 'close' }); return s; }
      const left = Math.max(0, Math.min(1, (g.start + g.dur * 1000 - now) / (g.dur * 1000)));
      const gp = 2 + Math.ceil(8 * left), dp = Math.ceil(gp / 2);
      s.points[seat] += gp; s.points[g.drawer] += dp; s.gain = [0, 0]; s.gain[seat] = gp; s.gain[g.drawer] = dp;
      s.guesses.push({ t: text, ok: true });
      s.phase = 'reveal'; s.found = seat; s.why = 'found'; s.revealAt = now;
      return s;
    }
    if (m.tick) {
      if (g.phase !== 'draw') return null;
      const remaining = g.start + g.dur * 1000 - now;
      if (remaining <= 0) { s.phase = 'reveal'; s.found = null; s.why = 'time'; s.revealAt = now; s.gain = [0, 0]; return s; }
      const max = Math.min(2, Math.floor(g.order.length / 3));
      const n = Math.min(max, remaining <= g.dur * 1000 / 6 ? 2 : remaining <= g.dur * 1000 / 3 ? 1 : 0);
      if (n > g.hints) { s.hints = n; return s; }
      return null;
    }
    if (m.next) {
      if (g.phase !== 'reveal' || now < g.revealAt + 2000) return null;
      s.round = g.round + 1;
      if (s.round >= g.rounds) { s.phase = 'done'; return s; }
      s.drawer = 1 - g.drawer;
      enterPick(s);
      return s;
    }
    return null;
  },

  // Gestes de dessin : relayés à l'autre joueur et gardés pour qui se reconnecte. Renvoie { g, relay } ou null.
  live(g, seat, m) {
    if (!m || g.phase !== 'draw' || seat !== g.drawer) return null;
    const pts = a => Array.isArray(a) && a.length <= 400 && a.every(n => Number.isFinite(n) && n >= 0 && n <= 1000);
    if (m.k === 's') {
      if (!Number.isInteger(m.id) || !pts(m.p) || !(m.c >= 0 && m.c <= 9) || !(m.w >= 0 && m.w <= 3)) return null;
      const total = g.ink.reduce((a, k) => a + k.p.length, 0);
      if (total + m.p.length > MAX_POINTS) return null;
      const last = g.ink[g.ink.length - 1];
      if (last && last.id === m.id) last.p.push(...m.p);
      else g.ink.push({ id: m.id, c: m.c | 0, w: m.w | 0, p: m.p.slice() });
    } else if (m.k === 'u') g.ink.pop();
    else if (m.k === 'x') g.ink.length = 0;
    else return null;
    return { g, relay: m };
  },

  outcome(g) {
    if (g.phase !== 'done') return null;
    const [a, b] = g.points;
    return { winner: a === b ? 'draw' : a > b ? 0 : 1, score: [a, b] };
  },

  view(g, seat, ctx) {
    const me = seat, op = 1 - seat, iDraw = g.drawer === seat;
    const open = g.phase === 'reveal' || g.phase === 'done' || (iDraw && g.phase === 'draw');
    let mask = null;
    if (g.word) {
      const shown = new Set(g.order.slice(0, g.hints));
      mask = Array.from(g.word).map((c, i) => (!isLetter(c) || open || shown.has(i) ? c : '_'));
    }
    return {
      round: g.round, rounds: g.rounds, dur: g.dur, phase: g.phase, iDraw,
      choices: iDraw && g.phase === 'pick' ? g.choices : null,
      word: open ? g.word : null, mask, start: g.start, now: (ctx && ctx.now) || 0,
      guesses: g.guesses, ink: g.ink, points: [g.points[me], g.points[op]], gain: [g.gain[me], g.gain[op]],
      found: g.found == null ? null : g.found === seat ? 'me' : 'opp', why: g.why, revealAt: g.revealAt, hints: g.hints,
    };
  },
};
