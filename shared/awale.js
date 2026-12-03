// Awalé (règles « abapa » les plus courantes) : 2 rangées de 6 trous, 4 graines par trou, 48 graines.
// On sème les graines d'un de ses trous dans le sens inverse des aiguilles d'une montre. Si la dernière tombe chez
// l'adversaire dans un trou qui contient alors 2 ou 3 graines, on les prend, et on remonte tant que c'est 2 ou 3.
// Trous numérotés 0 à 11 ; le joueur 0 possède 0 à 5, le joueur 1 possède 6 à 11. Un coup est {p} : p de 0 à 5
// est le trou du joueur, compté depuis sa gauche.
export const optionKeys = [];
const WIN = 25;

const own = (seat, i) => i >= seat * 6 && i < seat * 6 + 6;
const sideSum = (pits, seat) => { let n = 0; for (let i = seat * 6; i < seat * 6 + 6; i++) n += pits[i]; return n; };

// Joue un coup sur des tableaux : renvoie le nouvel état partiel et le détail du semis.
function sow(pits0, seat, p) {
  const pits = pits0.slice(), a = seat * 6 + p, path = [];
  let n = pits[a], i = a;
  pits[a] = 0;
  while (n > 0) { i = (i + 1) % 12; if (i === a) continue; pits[i]++; n--; path.push(i); }
  let gain = 0, cap = [];
  if (!own(seat, i)) {
    let j = i;
    while (!own(seat, j) && (pits[j] === 2 || pits[j] === 3)) { gain += pits[j]; cap.push(j); j = (j + 11) % 12; }
    if (gain > 0 && gain === sideSum(pits, 1 - seat)) { gain = 0; cap = []; }      // rafle totale : pas de prise
    else for (const k of cap) pits[k] = 0;
  }
  return { pits, path, cap, gain };
}

export function legalPits(s, seat) {
  const all = [];
  for (let p = 0; p < 6; p++) if (s.pits[seat * 6 + p] > 0) all.push(p);
  if (sideSum(s.pits, 1 - seat) > 0) return all;
  return all.filter(p => sideSum(sow(s.pits, seat, p).pits, 1 - seat) > 0);      // il faut nourrir l'adversaire
}

function finish(n, mover, reason) {
  const store = n.store.slice();
  if (reason !== 'captures') { store[0] += sideSum(n.pits, 0); store[1] += sideSum(n.pits, 1); }   // chacun garde les graines de son côté
  if (reason !== 'captures') n.pits = new Array(12).fill(0);
  n.store = store;
  n.result = { winner: store[0] > store[1] ? 0 : store[1] > store[0] ? 1 : 'draw', reason, score: store };
  return n;
}

export const awale = {
  id: 'awale',
  create(opts = {}, { starter = 0 } = {}) {
    return { pits: new Array(12).fill(4), store: [0, 0], turn: starter, moves: 0, last: null, result: null };
  },
  toMove: s => (s.result ? null : s.turn),
  legalMoves(s) { return s.result ? [] : legalPits(s, s.turn).map(p => ({ p })); },
  apply(s, seat, m) {
    if (s.result || s.turn !== seat || !m || !Number.isInteger(m.p) || m.p < 0 || m.p > 5) return null;
    if (!legalPits(s, seat).includes(m.p)) return null;
    const r = sow(s.pits, seat, m.p);
    const n = { pits: r.pits, store: s.store.slice(), turn: 1 - seat, moves: s.moves + 1, result: null,
      last: { seat, p: m.p, path: r.path, cap: r.cap, gain: r.gain } };
    n.store[seat] += r.gain;
    if (n.store[seat] >= WIN) return finish(n, seat, 'captures');
    if (n.moves >= 400) return finish(n, seat, 'long');
    if (!legalPits(n, 1 - seat).length) return finish(n, seat, 'starved');         // l'adversaire ne peut plus jouer
    return n;
  },
  outcome: s => s.result,
  // Vue du joueur : ses trous sont toujours les numéros 0 à 5, ceux de l'adversaire 6 à 11.
  view(s, seat = 0) {
    const rel = i => (i - seat * 6 + 12) % 12;
    const pits = new Array(12);
    for (let i = 0; i < 12; i++) pits[rel(i)] = s.pits[i];
    return {
      pits, store: seat === 0 ? s.store : [s.store[1], s.store[0]], turn: s.result ? null : s.turn === seat ? 'me' : 'opp',
      can: !s.result && s.turn === seat ? legalPits(s, seat) : [], moves: s.moves,
      last: s.last && { me: s.last.seat === seat, from: rel(s.last.seat * 6 + s.last.p), path: s.last.path.map(rel), cap: s.last.cap.map(rel), gain: s.last.gain },
      result: s.result && { ...s.result, score: seat === 0 ? s.result.score : [s.result.score[1], s.result.score[0]] },
    };
  },
};
