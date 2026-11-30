// Dominos : on prolonge la chaîne avec un domino dont un côté correspond à un bout.
import { dominos as rules, playable } from '../../shared/dominos.js';

const PIPS = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const half = n => `<span class="dm-half">${Array.from({ length: 9 }, (_, i) => `<i${PIPS[n].includes(i) ? ' class="on"' : ''}></i>`).join('')}</span>`;
const tile = (t, cls = '', attrs = '') => `<span class="dm-tile ${cls}${t[0] === t[1] ? ' dbl' : ''}" ${attrs} aria-label="domino ${t[0]}-${t[1]}">${half(t[0])}<b></b>${half(t[1])}</span>`;
const back = () => '<span class="dm-tile back"><b></b></span>';

function aiMove(state, level) {
  const lm = rules.legalMoves(state);
  if (!lm[0].p) return lm[0];
  if (level === 'easy') return lm[Math.floor(Math.random() * lm.length)];
  const h = state.hands[1];
  const sc = m => {
    let s = m.p[0] + m.p[1] + (m.p[0] === m.p[1] ? 3 : 0);
    if (level === 'hard') {
      // Garde de la souplesse : privilégie les bouts que d'autres dominos de la main savent prolonger.
      const t = state.chain.length ? (m.e === 'L' ? [m.p[0] === state.chain[0][0] ? m.p[1] : m.p[0]] : [m.p[1] === state.chain[state.chain.length - 1][1] ? m.p[0] : m.p[1]]) : [m.p[1]];
      s += h.filter(x => x !== h.find(y => y[0] === m.p[0] && y[1] === m.p[1]) && (x[0] === t[0] || x[1] === t[0])).length * 2;
    }
    return s + Math.random();
  };
  return lm.slice().sort((a, b) => sc(b) - sc(a))[0];
}

let api = null, sel = -1, lastHand = '';
export default {
  id: 'dominos', theme: 'dominos', rules, solo: 'ai',
  title: ['Dominos', ''], tagline: 'Prolongez la chaîne',
  levels: [{ id: 'easy', label: 'Facile' }, { id: 'medium', label: 'Moyen' }, { id: 'hard', label: 'Fort' }], defaultLevel: 'medium',
  aiMove, aiDelay: v => 900 + (v.chain.length ? 0 : 400),
  reset() { sel = -1; lastHand = ''; },
  mount(stage, a) {
    api = a;
    stage.innerHTML = `
    <div class="dm-table">
      <div class="dm-opp"><span class="dm-label"><span data-r="oppName">Adversaire</span></span><div class="dm-backs" data-r="opp"></div><span class="dm-stock" data-r="stock"></span></div>
      <div class="dm-chain-wrap"><div class="dm-chain" data-r="chain"></div></div>
      <p class="dm-hint" data-r="hint" aria-live="polite"></p>
      <div class="dm-hand" data-r="hand"></div>
      <div class="dm-actions"><button type="button" class="btn" data-r="draw" hidden>Piocher</button><button type="button" class="btn" data-r="pass" hidden>Passer</button></div>
    </div>`;
    stage.addEventListener('click', e => {
      const v = stage._v; if (!v) return;
      const t = e.target.closest('.dm-tile[data-i]'), end = e.target.closest('.dm-end');
      if (t) {
        const i = +t.dataset.i, opts = v.can.filter(c => c.i === i);
        if (!opts.length) return;
        if (opts.length === 1 || !v.chain.length) api.play({ p: v.mine[i], e: opts[0].e });
        else { sel = sel === i ? -1 : i; api.rerender(); }
      } else if (end && sel >= 0) { const p = v.mine[sel]; sel = -1; api.play({ p, e: end.dataset.e }); }
      else if (e.target.closest('[data-r=draw]')) api.play({ draw: true });
      else if (e.target.closest('[data-r=pass]')) api.play({ pass: true });
    });
  },
  render(stage, v, ctx) {
    stage._v = v;
    const q = r => stage.querySelector(`[data-r="${r}"]`);
    const sig = JSON.stringify(v.mine);
    if (sig !== lastHand) { lastHand = sig; sel = -1; }
    q('oppName').textContent = ctx.online ? 'Adversaire' : 'Ordinateur';
    q('opp').innerHTML = v.opp ? v.opp.map(t => tile(t, 'mini')).join('') : Array.from({ length: v.oppCount }, back).join('');
    q('stock').textContent = v.stock ? `Pioche : ${v.stock}` : 'Pioche vide';
    const ends = sel >= 0 ? v.can.filter(c => c.i === sel).map(c => c.e) : [];
    const endBtn = e => `<button type="button" class="dm-end" data-e="${e}" aria-label="Poser ${e === 'L' ? 'à gauche' : 'à droite'}">${e === 'L' ? '◀' : '▶'}</button>`;
    q('chain').innerHTML = v.chain.length
      ? (ends.includes('L') ? endBtn('L') : '') + v.chain.map((t, k) => tile(t, 'chain' + (v.last && v.last.tile && !v.last.me && false ? '' : ''))).join('') + (ends.includes('R') ? endBtn('R') : '')
      : `<span class="dm-empty">${ctx.interactive ? 'Posez votre premier domino' : 'En attente du premier domino…'}</span>`;
    const can = new Set(v.can.map(c => c.i));
    q('hand').innerHTML = v.mine.map((t, i) => tile(t, 'hand' + (can.has(i) && ctx.interactive ? ' ok' : '') + (i === sel ? ' sel' : ''), `data-i="${i}"`)).join('');
    const noPlay = ctx.interactive && !can.size;
    q('draw').hidden = !(noPlay && v.stock > 0); q('draw').textContent = `Piocher (${v.stock})`;
    q('pass').hidden = !(noPlay && v.stock === 0);
    const lastTxt = v.last && !v.last.me ? (v.last.draw ? `${ctx.online ? 'Votre adversaire' : 'L\'ordinateur'} a pioché.` : v.last.pass ? `${ctx.online ? 'Votre adversaire' : 'L\'ordinateur'} passe.` : '') : '';
    q('hint').textContent = ctx.over ? '' : noPlay ? (v.stock ? 'Aucun domino ne va : piochez.' : 'Aucun domino ne va et la pioche est vide : passez.')
      : ctx.interactive ? (sel >= 0 ? 'Choisissez le bout où poser le domino.' : lastTxt) : lastTxt;
  },
  statusText(v, ctx) {
    if (ctx.over) {
      const r = v.result || {};
      const pts = r.pips ? ` (${r.pips[0]} contre ${r.pips[1]} points)` : '';
      if (r.reason === 'blocked') return (ctx.result === 'win' ? 'Victoire' : ctx.result === 'lose' ? 'Défaite' : 'Égalité') + ' : jeu bloqué' + pts;
      return null;
    }
    if (ctx.interactive) return 'À vous de jouer';
    return null;
  },
};
