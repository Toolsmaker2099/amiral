// Ramsès II (Ravensburger, règle officielle française), à deux joueurs.
// 48 trous (8 × 6 = 12 cases de 4 trous, un trésor caché dans chaque case), 47 pyramides, un trou vide sans trésor.
// On retourne une carte qui indique le trésor à trouver, puis on pousse une pyramide voisine dans le trou vide : le trou
// qu'elle quitte se découvre. Aucun trésor : on pousse une autre pyramide. Mauvais trésor : le tour est fini et l'adversaire
// cherche la même carte. Bon trésor : on gagne la carte, l'adversaire retourne la suivante.
// Actions spéciales (au dos de certaines cartes) : tempête de sable, scorpion, force surhumaine, duel sans pitié.
// Fin : dès que la dernière carte est gagnée, le plus de points gagne.
export const W = 8, H = 6, N = W * H, TREASURES = 12;
export const optionKeys = [];
const MAX_SLIDES = 40;                                 // garde-fou : un tour ne dure pas éternellement
const POWER_PUSHES = 3;

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const neighbors = i => {
  const r = Math.floor(i / W), c = i % W, out = [];
  if (r > 0) out.push(i - W); if (r < H - 1) out.push(i + W); if (c > 0) out.push(i - 1); if (c < W - 1) out.push(i + 1);
  return out;
};
export const lineCells = i => {                        // force surhumaine : toute la rangée et toute la colonne du trou vide
  const r = Math.floor(i / W), c = i % W, out = [];
  for (let k = 0; k < W; k++) if (k !== c) out.push(r * W + k);
  for (let k = 0; k < H; k++) if (k !== r) out.push(k * W + c);
  return out;
};
export const blockOf = i => Math.floor(Math.floor(i / W) / 2) * (W / 2) + Math.floor((i % W) / 2);

function makeDeck() {
  // 30 cartes, dos « 1 » (12), « 2 » (12) et « 3 » (6) ; valeurs de 1 à 4 ; les actions spéciales n'apparaissent
  // qu'à partir des cartes « 2 ». Pile : les dos « 1 » dessus, puis « 2 », puis « 3 ».
  const all = [...Array(TREASURES).keys()];
  const treasures = shuffle([...all, ...all, ...shuffle(all.slice()).slice(0, 6)]);
  const tier = (vals, sps) => shuffle(vals.map((v, k) => ({ v, sp: sps[k] || null })));
  const t1 = tier([1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2], []);
  const t2 = tier([2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3], ['storm', 'storm', 'scorpion', 'power', 'duel']);
  const t3 = tier([3, 3, 4, 4, 4, 4], ['storm', 'scorpion', 'power', 'duel']);
  return [...t1, ...t2, ...t3].map((c, k) => ({ ...c, t: treasures[k] }));
}

const pointsOf = a => a.reduce((x, c) => x + c.v, 0);
function finish(n) {
  const pts = [pointsOf(n.taken[0]), pointsOf(n.taken[1])];
  n.result = { winner: pts[0] === pts[1] ? 'draw' : pts[0] > pts[1] ? 0 : 1, points: pts, cards: [n.taken[0].length, n.taken[1].length] };
}
function claim(n, seat) {
  n.taken[seat].push(n.deck.shift()); n.slides = 0; n.power = false;
  if (!n.deck.length) finish(n);
}

// Prépare le tour du joueur courant : retourne la carte, applique les actions spéciales, et lui donne la carte
// si son trésor est justement celui qui est visible (règle : il la garde sans pousser de pyramide).
function advance(n, ev) {
  for (let guard = 0; guard < 40 && !n.result && !n.mode; guard++) {
    const c = n.deck[0];
    if (!c) return;
    if (c.sp === 'storm') { n.rot = (n.rot + 1) % 4; n.deck[0] = { ...c, sp: null }; ev.push('storm'); continue; }
    if (c.sp === 'power') { n.power = true; n.deck[0] = { ...c, sp: null }; ev.push('power'); continue; }
    if (c.sp === 'scorpion') { n.mode = 'scorpion'; n.noPush = -1; n.slides = 0; ev.push('scorpion'); return; }
    if (c.sp === 'duel') { if (startDuel(n)) { ev.push('duel'); return; } n.deck[0] = { ...c, sp: null }; continue; }
    if (c.t === n.treasure[n.empty]) { claim(n, n.turn); ev.push('free'); if (n.result) return; n.turn = 1 - n.turn; continue; }
    return;
  }
}

function startDuel(n) {
  // Chaque duelliste pose une de ses cartes gagnées (la moins précieuse) ; sans carte, il pioche la suivante de la pile.
  const hand = [0, 1].map(s => n.taken[s].map((c, k) => ({ c, k })).sort((a, b) => a.c.v - b.c.v));
  const spare = n.deck.slice(1);
  const need = hand.filter(h => !h.length).length;
  if (spare.length < need) return false;
  const drawn = [null, null]; let d = 0;
  for (let s = 0; s < 2; s++) if (!hand[s].length) drawn[s] = { c: spare[d], k: -1, d: ++d };
  const opts = s => (drawn[s] ? [drawn[s]] : hand[s]);
  let pick = null;
  for (const a of opts(0)) { for (const b of opts(1)) { if (a.c.t !== b.c.t) { pick = [a, b]; break; } } if (pick) break; }
  if (!pick) return false;
  const cards = [pick[0].c, pick[1].c];
  for (let s = 0; s < 2; s++) if (pick[s].k >= 0) n.taken[s] = n.taken[s].filter((_, k) => k !== pick[s].k);
  const used = pick.filter(p => p.d).map(p => p.d);                   // cartes piochées dans la pile (après la carte duel)
  if (used.length) n.deck = [n.deck[0], ...n.deck.slice(1).filter((_, k) => !used.includes(k + 1))];
  n.mode = 'duel'; n.slides = 0;
  n.duel = { cards, tre: [cards[0].t, cards[1].t], searcher: n.turn };
  return true;
}

function legalSlides(s) {
  if (s.result) return [];
  const cells = s.power && !s.mode ? lineCells(s.empty) : neighbors(s.empty);
  return cells.filter(i => s.pyr[i] >= 0 && !(s.mode === 'scorpion' && i === s.noPush));
}

export const ramses = {
  id: 'ramses',
  create(opts = {}, { starter = 0 } = {}) {
    // Un trésor par case de 4 trous, à une place choisie au hasard ; un trou libre sans trésor.
    const treasure = new Array(N).fill(-1), ids = shuffle([...Array(TREASURES).keys()]);
    for (let b = 0; b < TREASURES; b++) {
      const br = Math.floor(b / (W / 2)), bc = b % (W / 2), r = br * 2 + Math.floor(Math.random() * 2), c = bc * 2 + Math.floor(Math.random() * 2);
      treasure[r * W + c] = ids[b];
    }
    const free = [...Array(N).keys()].filter(i => treasure[i] < 0), empty = free[Math.floor(Math.random() * free.length)];
    const cols = shuffle([...Array(16).fill(0), ...Array(16).fill(1), ...Array(15).fill(2)]);    // or, rouge, bleu
    const pyr = new Array(N).fill(-1);
    [...Array(N).keys()].filter(i => i !== empty).forEach((i, k) => { pyr[i] = cols[k]; });
    const s = { treasure, pyr, empty, deck: makeDeck(), turn: starter, slides: 0, taken: [[], []], log: [{ h: empty, t: -1 }], last: null,
      result: null, rot: 0, mode: null, power: false, duel: null, noPush: -1 };
    advance(s, []);
    return s;
  },
  toMove: s => (s.result ? null : s.turn),
  legalMoves(s) { return legalSlides(s).map(i => ({ slide: i })); },
  apply(s, seat, m) {
    if (s.result || s.turn !== seat || !m || !Number.isInteger(m.slide)) return null;
    const from = m.slide;
    if (!legalSlides(s).includes(from)) return null;
    const n = { ...s, pyr: s.pyr.slice(), deck: s.deck.slice(), taken: [s.taken[0].slice(), s.taken[1].slice()], log: s.log.slice(), duel: s.duel && { ...s.duel } };
    const e = s.empty, step = Math.floor(from / W) === Math.floor(e / W) ? (from > e ? 1 : -1) : (from > e ? W : -W), path = [];
    for (let p = e; p !== from; p += step) { n.pyr[p] = s.pyr[p + step]; path.push(p); }
    path.push(from); n.pyr[from] = -1; n.empty = from; n.slides = s.slides + 1;
    const t = n.treasure[from], ev = [];
    n.log.push({ h: from, t });
    n.last = { seat, from, to: e, path, t, got: false, ev };
    const pass = () => { n.turn = 1 - seat; n.slides = 0; };

    if (n.mode === 'scorpion') {
      if (t < 0) { n.turn = 1 - seat; n.noPush = e; return n; }
      // piqué : on donne une de ses cartes gagnées (la moins précieuse) à l'adversaire, ou il prend la carte du scorpion
      ev.push('sting');
      const mine = n.taken[seat].slice().sort((a, b) => a.v - b.v);
      n.mode = null; n.noPush = -1; n.slides = 0;
      if (mine.length) { const g = mine[0]; n.taken[seat] = n.taken[seat].filter(c => c !== g); n.taken[1 - seat].push(g); n.last.gave = g.v; n.deck[0] = { ...n.deck[0], sp: null }; }
      else { claim(n, 1 - seat); ev.push('scorpionCard'); }
      if (!n.result) { n.turn = 1 - seat; advance(n, ev); }
      return n;
    }
    if (n.mode === 'duel') {
      const d = n.duel, other = 1 - seat;
      if (t >= 0 && (t === d.tre[other] || t === d.tre[seat])) {
        const winner = t === d.tre[other] ? seat : other;
        n.taken[winner].push(...d.cards); n.last.duelWinner = winner; ev.push('duelEnd');
        n.mode = null; n.duel = null; n.deck[0] = { ...n.deck[0], sp: null }; n.slides = 0; n.turn = other;
        advance(n, ev);
      } else if (t >= 0 || n.slides >= MAX_SLIDES) { d.searcher = other; n.turn = other; n.slides = 0; }
      return n;
    }
    // Chasse normale (éventuellement avec la force surhumaine)
    const card = n.deck[0];
    if (t >= 0 && t === card.t) {
      n.last.got = true; claim(n, seat);
      if (!n.result) { n.turn = 1 - seat; advance(n, ev); }
    } else if (t >= 0 || n.slides >= MAX_SLIDES || (n.power && n.slides >= POWER_PUSHES)) pass();
    return n;
  },
  outcome: s => s.result,
  view(s, seat = 0) {
    const pts = s.taken.map(pointsOf);
    const flip = a => (seat === 0 ? a : a.slice().reverse());
    const hidden = s.mode === 'scorpion' || s.mode === 'duel', c = s.deck[0];
    return {
      pyr: s.pyr, empty: s.empty, showing: s.treasure[s.empty], rot: s.rot, mode: s.mode, power: s.power, noPush: s.noPush,
      card: c && !hidden ? { t: c.t, v: c.v } : null, hiddenCard: hidden, left: s.deck.length,
      duel: s.duel && { seeker: s.duel.searcher === seat ? 'me' : 'opp', sought: s.duel.tre[1 - s.duel.searcher], danger: s.duel.tre[s.duel.searcher], mine: s.duel.tre[seat], opp: s.duel.tre[1 - seat] },
      points: flip(pts), cards: flip(s.taken.map(a => a.length)),
      turn: s.result ? null : s.turn === seat ? 'me' : 'opp', slides: s.slides, pushesLeft: s.power ? Math.max(0, POWER_PUSHES - s.slides) : null, log: s.log,
      last: s.last && { me: s.last.seat === seat, from: s.last.from, to: s.last.to, path: s.last.path, t: s.last.t, got: s.last.got, ev: s.last.ev, gave: s.last.gave ?? null,
        duelWinner: s.last.duelWinner === undefined ? null : s.last.duelWinner === seat ? 'me' : 'opp' },
      result: s.result && { winner: s.result.winner, points: flip(s.result.points), cards: flip(s.result.cards) },
    };
  },
};
