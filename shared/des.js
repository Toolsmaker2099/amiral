// Dés menteurs (version à deux) : chacun cache ses dés sous un gobelet et annonce « il y a au moins N dés de face F
// sur la table ». On surenchérit, ou on crie « Menteur ! ». Qui a tort perd un dé. Plus de dé : perdu.
export const START_DICE = 5;
export const optionKeys = [];

const roll = n => Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6)).sort();
const total = s => s.n[0] + s.n[1];

export const des = {
  id: 'des',
  create(opts = {}, { starter = 0 } = {}) {
    return { n: [START_DICE, START_DICE], dice: [roll(START_DICE), roll(START_DICE)], turn: starter, bid: null, bidder: null, phase: 'bid', reveal: null, round: 1, result: null };
  },
  toMove: s => (s.result ? null : s.turn),
  legalMoves(s) {
    if (s.result) return [];
    if (s.phase === 'reveal') return [{ ready: true }];
    const out = [];
    for (let q = 1; q <= total(s); q++) for (let f = 1; f <= 6; f++) if (valid(s, q, f)) out.push({ bid: { q, f } });
    if (s.bid) out.push({ call: true });
    return out;
  },
  apply(s, seat, m) {
    if (s.result || !m) return null;
    if (s.phase === 'reveal') {
      if (!m.ready || s.turn !== seat) return null;
      return { ...s, dice: [roll(s.n[0]), roll(s.n[1])], bid: null, bidder: null, phase: 'bid', reveal: null, round: s.round + 1 };
    }
    if (s.turn !== seat) return null;
    if (m.bid) {
      const q = m.bid.q, f = m.bid.f;
      if (!Number.isInteger(q) || !Number.isInteger(f) || !valid(s, q, f)) return null;
      return { ...s, bid: { q, f }, bidder: seat, turn: 1 - seat };
    }
    if (m.call && s.bid) {
      const { q, f } = s.bid, count = s.dice[0].filter(d => d === f).length + s.dice[1].filter(d => d === f).length;
      const bidderRight = count >= q, loser = bidderRight ? seat : s.bidder;
      const n = s.n.slice(); n[loser]--;
      const reveal = { caller: seat, bid: s.bid, count, loser, dice: [s.dice[0].slice(), s.dice[1].slice()] };
      const next = { ...s, n, phase: 'reveal', reveal, turn: loser };
      if (n[loser] === 0) next.result = { winner: 1 - loser };
      return next;
    }
    return null;
  },
  outcome: s => s.result,
  // Les dés de l'adversaire restent cachés tant que la manche n'est pas dévoilée.
  view: (s, seat = 0) => {
    const shown = s.phase === 'reveal' || !!s.result;
    return {
      mine: s.dice[seat], opp: shown ? s.dice[1 - seat] : null, n: seat === 0 ? s.n : [s.n[1], s.n[0]],
      bid: s.bid, bidder: s.bidder === null ? null : s.bidder === seat ? 'me' : 'opp', turn: s.result ? null : s.turn,
      phase: s.phase, round: s.round, total: total(s), result: s.result,
      reveal: s.reveal && { bid: s.reveal.bid, count: s.reveal.count, caller: s.reveal.caller === seat ? 'me' : 'opp', loser: s.reveal.loser === seat ? 'me' : 'opp', dice: seat === 0 ? s.reveal.dice : [s.reveal.dice[1], s.reveal.dice[0]] },
    };
  },
};

function valid(s, q, f) {
  if (q < 1 || q > total(s) || f < 1 || f > 6) return false;
  if (!s.bid) return true;
  return q > s.bid.q || (q === s.bid.q && f > s.bid.f);
}
