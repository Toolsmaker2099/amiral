// Ramsès (jeu de base, à deux) : 48 trous (8 × 6), 47 pyramides et un trou vide. 12 trésors sont cachés sous le plateau.
// On retourne une carte qui indique le trésor à trouver, puis on glisse une pyramide voisine dans le trou vide : le trou
// qu'elle quitte se découvre. Aucun trésor : on glisse une autre pyramide. Mauvais trésor : le tour passe (même carte).
// Bon trésor : on gagne la carte, l'adversaire retourne la suivante. Fin : dernière carte gagnée, le plus de points l'emporte.
export const W = 8, H = 6, N = W * H, TREASURES = 12;
export const optionKeys = [];
const MAX_SLIDES = 40;                                 // garde-fou : un tour ne dure pas éternellement

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const neighbors = i => {
  const r = Math.floor(i / W), c = i % W, out = [];
  if (r > 0) out.push(i - W); if (r < H - 1) out.push(i + W); if (c > 0) out.push(i - 1); if (c < W - 1) out.push(i + 1);
  return out;
};

function makeDeck() {
  // 30 cartes de valeur 1 à 3 ; les plus fortes en dessous, comme dans le jeu.
  const tier = (v, n) => shuffle(Array.from({ length: n }, (_, k) => ({ t: (k * 5 + v * 3 + Math.floor(Math.random() * 12)) % TREASURES, v })));
  const t3 = tier(3, 6), t2 = tier(2, 12), t1 = tier(1, 12);
  return [...t1, ...t2, ...t3];                         // l'indice 0 est le dessus
}

export const ramses = {
  id: 'ramses',
  create(opts = {}, { starter = 0 } = {}) {
    const empty = Math.floor(Math.random() * N);
    const holes = shuffle([...Array(N).keys()].filter(i => i !== empty));
    const treasure = new Array(N).fill(-1);
    for (let t = 0; t < TREASURES; t++) treasure[holes[t]] = t;
    const cols = shuffle([...Array(16).fill(0), ...Array(16).fill(1), ...Array(15).fill(2)]);   // or, rouge, bleu
    const pyr = new Array(N).fill(-1);
    [...Array(N).keys()].filter(i => i !== empty).forEach((i, k) => { pyr[i] = cols[k]; });
    const s = { treasure, pyr, empty, deck: makeDeck(), turn: starter, slides: 0, taken: [[], []], log: [{ h: empty, t: -1 }], last: null, result: null };
    return s;
  },
  toMove: s => (s.result ? null : s.turn),
  legalMoves(s) { return s.result ? [] : neighbors(s.empty).filter(i => s.pyr[i] >= 0).map(i => ({ slide: i })); },
  apply(s, seat, m) {
    if (s.result || s.turn !== seat || !m || !Number.isInteger(m.slide)) return null;
    const from = m.slide;
    if (from < 0 || from >= N || s.pyr[from] < 0 || !neighbors(s.empty).includes(from)) return null;
    const n = { ...s, pyr: s.pyr.slice(), taken: [s.taken[0].slice(), s.taken[1].slice()], deck: s.deck.slice(), log: s.log.slice() };
    n.pyr[s.empty] = n.pyr[from]; n.pyr[from] = -1;
    const to = n.empty; n.empty = from; n.slides = s.slides + 1;
    const t = n.treasure[from], card = n.deck[0];
    n.log.push({ h: from, t });
    n.last = { seat, from, to, t, got: false };
    if (t >= 0 && t === card.t) {                       // trésor trouvé : on gagne la carte
      n.taken[seat].push(n.deck.shift()); n.last.got = true; n.slides = 0; n.turn = 1 - seat;
      if (!n.deck.length) {
        const pts = n.taken.map(a => a.reduce((x, c) => x + c.v, 0));
        const w = pts[0] !== pts[1] ? (pts[0] > pts[1] ? 0 : 1) : n.taken[0].length !== n.taken[1].length ? (n.taken[0].length > n.taken[1].length ? 0 : 1) : 'draw';
        n.result = { winner: w, points: pts, cards: [n.taken[0].length, n.taken[1].length] };
      }
    } else if (t >= 0 || n.slides >= MAX_SLIDES) { n.turn = 1 - seat; n.slides = 0; }       // mauvais trésor : le tour passe
    return n;
  },
  outcome: s => s.result,
  view: (s, seat = 0) => ({
    pyr: s.pyr, empty: s.empty, showing: s.treasure[s.empty], card: s.deck[0] || null, left: s.deck.length,
    points: seat === 0 ? s.taken.map(a => a.reduce((x, c) => x + c.v, 0)) : s.taken.map(a => a.reduce((x, c) => x + c.v, 0)).reverse(),
    cards: seat === 0 ? [s.taken[0].length, s.taken[1].length] : [s.taken[1].length, s.taken[0].length],
    mineCards: s.taken[seat], oppCards: s.taken[1 - seat],
    turn: s.result ? null : s.turn === seat ? 'me' : 'opp', slides: s.slides, log: s.log,
    last: s.last && { me: s.last.seat === seat, from: s.last.from, to: s.last.to, t: s.last.t, got: s.last.got },
    result: s.result && { winner: s.result.winner, points: seat === 0 ? s.result.points : s.result.points.slice().reverse(), cards: seat === 0 ? s.result.cards : s.result.cards.slice().reverse() },
  }),
};
