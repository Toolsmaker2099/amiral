// Dominos (double-six, à deux) : on pose un domino dont un côté correspond à un bout de la chaîne.
// Impossible de jouer : on pioche. Plus de pioche : on passe. Le premier sans domino gagne ;
// si le jeu est bloqué, celui qui a le moins de points gagne.
export const optionKeys = [];

const key = t => (t[0] <= t[1] ? t[0] + '-' + t[1] : t[1] + '-' + t[0]);
const pips = h => h.reduce((n, t) => n + t[0] + t[1], 0);
function deal() {
  const all = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) all.push([a, b]);
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all;
}
export const ends = s => (s.chain.length ? [s.chain[0][0], s.chain[s.chain.length - 1][1]] : null);
export function playable(s, hand) {
  const e = ends(s), out = [];
  hand.forEach((t, i) => {
    if (!e) out.push({ i, e: 'R' });
    else {
      if (t[0] === e[0] || t[1] === e[0]) out.push({ i, e: 'L' });
      if (t[0] === e[1] || t[1] === e[1]) out.push({ i, e: 'R' });
    }
  });
  return out;
}

export const dominos = {
  id: 'dominos',
  create(opts = {}, { starter = 0 } = {}) {
    const all = deal();
    return { hands: [all.slice(0, 7), all.slice(7, 14)], stock: all.slice(14), chain: [], turn: starter, passes: 0, result: null, last: null };
  },
  toMove: s => (s.result ? null : s.turn),
  legalMoves(s) {
    if (s.result) return [];
    const h = s.hands[s.turn], pl = playable(s, h);
    if (pl.length) return pl.map(p => ({ p: h[p.i].slice(), e: p.e }));
    return s.stock.length ? [{ draw: true }] : [{ pass: true }];
  },
  apply(s, seat, m) {
    if (s.result || s.turn !== seat || !m) return null;
    const n = { ...s, hands: [s.hands[0].slice(), s.hands[1].slice()], stock: s.stock.slice(), chain: s.chain.slice() };
    const hand = n.hands[seat], pl = playable(s, s.hands[seat]);
    if (m.draw) {
      if (pl.length || !n.stock.length) return null;
      hand.push(n.stock.pop()); n.last = { seat, draw: true };
      if (!playable(n, hand).length && !n.stock.length) { n.turn = 1 - seat; n.passes++; }
    } else if (m.pass) {
      if (pl.length || n.stock.length) return null;
      n.turn = 1 - seat; n.passes++; n.last = { seat, pass: true };
    } else if (Array.isArray(m.p) && (m.e === 'L' || m.e === 'R')) {
      const k = key(m.p), idx = hand.findIndex(t => key(t) === k);
      if (idx < 0) return null;
      const t = hand[idx], e = ends(s);
      let placed;
      if (!e) placed = t.slice();
      else if (m.e === 'L') { if (t[1] === e[0]) placed = t.slice(); else if (t[0] === e[0]) placed = [t[1], t[0]]; }
      else { if (t[0] === e[1]) placed = t.slice(); else if (t[1] === e[1]) placed = [t[1], t[0]]; }
      if (!placed) return null;
      hand.splice(idx, 1);
      if (!e || m.e === 'R') n.chain.push(placed); else n.chain.unshift(placed);
      n.passes = 0; n.turn = 1 - seat; n.last = { seat, tile: placed, e: m.e };
    } else return null;
    if (!hand.length) n.result = { winner: seat, reason: 'out' };
    else if (n.passes >= 2) {
      const a = pips(n.hands[0]), b = pips(n.hands[1]);
      n.result = { winner: a === b ? 'draw' : a < b ? 0 : 1, reason: 'blocked', pips: [a, b] };
    }
    return n;
  },
  outcome: s => s.result,
  view: (s, seat = 0) => ({
    mine: s.hands[seat], oppCount: s.hands[1 - seat].length, opp: s.result ? s.hands[1 - seat] : null, stock: s.stock.length,
    chain: s.chain, ends: ends(s), turn: s.result ? null : s.turn === seat ? 'me' : 'opp', passes: s.passes,
    last: s.last && { me: s.last.seat === seat, tile: s.last.tile || null, draw: !!s.last.draw, pass: !!s.last.pass },
    result: s.result && { ...s.result, pips: s.result.pips && (seat === 0 ? s.result.pips : [s.result.pips[1], s.result.pips[0]]) },
    can: s.turn === seat && !s.result ? playable(s, s.hands[seat]).map(p => ({ i: p.i, e: p.e })) : [],
  }),
};
