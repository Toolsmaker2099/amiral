// Dés menteurs : on annonce ce qu'il y a sous les gobelets, on surenchérit ou on crie « Menteur ! ».
import { des as rules, START_DICE } from '../../shared/des.js';

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const die = (v, cls = '') => v
  ? `<span class="de-die ${cls}" role="img" aria-label="dé ${v}">${Array.from({ length: 9 }, (_, i) => `<i${PIPS[v].includes(i) ? ' class="on"' : ''}></i>`).join('')}</span>`
  : `<span class="de-die back ${cls}" role="img" aria-label="dé caché"></span>`;
const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
const pAtLeast = (k, m) => { if (k <= 0) return 1; if (k > m) return 0; let p = 0; for (let j = k; j <= m; j++) p += C(m, j) * (1 / 6) ** j * (5 / 6) ** (m - j); return p; };

function aiMove(state, level) {
  if (state.phase === 'reveal') return { ready: true };
  const mine = state.dice[1], m = state.n[0], cnt = f => mine.filter(d => d === f).length;
  const prob = (q, f) => pAtLeast(q - cnt(f), m);
  const noise = { easy: .28, medium: .12, hard: .03 }[level] ?? .12, th = { easy: .3, medium: .36, hard: .42 }[level] ?? .36;
  if (state.bid && prob(state.bid.q, state.bid.f) + (Math.random() - .5) * noise * 2 < th) return { call: true };
  const bids = rules.legalMoves(state).filter(x => x.bid).map(x => x.bid);
  if (!bids.length) return { call: true };
  if (!state.bid) {
    let bf = 1; for (let f = 2; f <= 6; f++) if (cnt(f) > cnt(bf)) bf = f;
    const q = Math.max(1, cnt(bf) + Math.round(m / 6 * (level === 'hard' ? 1 : .5)));
    return { bid: { q: Math.min(q, state.n[0] + state.n[1]), f: bf } };
  }
  const good = bids.filter(b => prob(b.q, b.f) >= .5).sort((a, b) => (a.q * 6 + a.f) - (b.q * 6 + b.f));
  if (good.length) return { bid: good[Math.min(good.length - 1, Math.random() < .35 ? 1 : 0)] };
  // Aucune surenchère sûre : on la tente quand même ou on crie.
  if (state.bid && Math.random() < .5) return { call: true };
  const best = bids.map(b => [prob(b.q, b.f), b]).sort((a, b) => b[0] - a[0])[0][1];
  return { bid: best };
}

let api = null, selQ = 1, selF = 1, lastSig = '';
const valid = (v, q, f) => q >= 1 && q <= v.total && (!v.bid || q > v.bid.q || (q === v.bid.q && f > v.bid.f));
const nextBid = v => !v.bid ? { q: 1, f: 1 } : v.bid.f < 6 ? { q: v.bid.q, f: v.bid.f + 1 } : { q: v.bid.q + 1, f: 1 };

export default {
  id: 'des', theme: 'des', rules, solo: 'ai',
  title: ['Dés', 'menteurs'], tagline: 'Bluffez sous le gobelet',
  levels: [{ id: 'easy', label: 'Facile' }, { id: 'medium', label: 'Moyen' }, { id: 'hard', label: 'Fort' }], defaultLevel: 'medium',
  aiMove, aiDelay: v => (v.phase === 'reveal' ? 2800 : 1100),
  reset() { lastSig = ''; },
  mount(stage, a) {
    api = a;
    stage.innerHTML = `
    <div class="de-table">
      <div class="de-side"><div class="de-label"><span data-r="oppName">Adversaire</span> · <b data-r="oppN">5</b> dés</div><div class="de-dice" data-r="oppDice"></div></div>
      <div class="de-mid">
        <div class="de-bid" data-r="bid" aria-live="polite"></div>
        <div class="de-reveal" data-r="reveal" hidden></div>
        <button type="button" class="btn primary de-next" data-r="next" hidden>Manche suivante</button>
      </div>
      <div class="de-side"><div class="de-dice" data-r="myDice"></div><div class="de-label">Vos dés · <b data-r="myN">5</b></div></div>
      <div class="de-ctl" data-r="ctl">
        <div class="de-row"><span>Quantité</span>
          <button type="button" class="de-step" data-r="qm" aria-label="Moins">−</button><b class="de-q" data-r="q">1</b><button type="button" class="de-step" data-r="qp" aria-label="Plus">+</button></div>
        <div class="de-faces" data-r="faces">${[1, 2, 3, 4, 5, 6].map(f => `<button type="button" class="de-face" data-f="${f}" aria-label="Face ${f}">${die(f)}</button>`).join('')}</div>
        <div class="de-row"><button type="button" class="btn primary" data-r="bidBtn">Annoncer</button><button type="button" class="btn de-liar" data-r="liar">Menteur !</button></div>
      </div>
    </div>`;
    const q = r => stage.querySelector(`[data-r="${r}"]`);
    stage.addEventListener('click', e => {
      const v = stage._v; if (!v) return;
      if (e.target.closest('[data-r=qm]')) { selQ = Math.max(1, selQ - 1); sync(v); }
      else if (e.target.closest('[data-r=qp]')) { selQ = Math.min(v.total, selQ + 1); sync(v); }
      else if (e.target.closest('.de-face')) { selF = +e.target.closest('.de-face').dataset.f; sync(v); }
      else if (e.target.closest('[data-r=bidBtn]')) { if (valid(v, selQ, selF)) api.play({ bid: { q: selQ, f: selF } }); }
      else if (e.target.closest('[data-r=liar]')) api.play({ call: true });
      else if (e.target.closest('[data-r=next]')) api.play({ ready: true });
    });
    function sync(v) {
      q('q').textContent = selQ;
      stage.querySelectorAll('.de-face').forEach(b => b.classList.toggle('sel', +b.dataset.f === selF));
      q('bidBtn').disabled = !valid(v, selQ, selF);
      q('bidBtn').textContent = `Annoncer ${selQ} × ${selF}`;
    }
    stage._sync = sync;
  },
  render(stage, v, ctx) {
    stage._v = v;
    const q = r => stage.querySelector(`[data-r="${r}"]`);
    q('oppName').textContent = ctx.online ? 'Adversaire' : 'Ordinateur';
    q('oppN').textContent = v.n[1]; q('myN').textContent = v.n[0];
    const hitF = v.phase === 'reveal' && v.reveal ? v.reveal.bid.f : 0;
    const showOpp = v.opp || [];
    q('oppDice').innerHTML = v.opp ? showOpp.map(d => die(d, d === hitF ? 'hit' : '')).join('') : Array.from({ length: v.n[1] }, () => die(0)).join('');
    q('myDice').innerHTML = v.mine.map(d => die(d, d === hitF ? 'hit' : '')).join('');
    const who = s => (s === 'me' ? 'Vous' : ctx.online ? 'Votre adversaire' : 'L\'ordinateur');
    q('bid').innerHTML = v.bid && v.phase === 'bid'
      ? `<small>${v.bidder === 'me' ? 'Votre annonce' : who(v.bidder) + ' annonce'}</small><b>${v.bid.q} × ${die(v.bid.f, 'mini')}</b>` : v.phase === 'bid' ? '<small>Aucune annonce</small>' : '';
    const rv = q('reveal');
    if (v.phase === 'reveal' && v.reveal) {
      const r = v.reveal;
      rv.hidden = false;
      rv.innerHTML = `<b>${r.caller === 'me' ? 'Vous criez' : who('opp') + ' crie'} « Menteur ! »</b><span>Annonce : ${r.bid.q} × ${die(r.bid.f, 'mini')}. Sur la table : <b>${r.count}</b>.</span><span class="de-lost">${r.loser === 'me' ? 'Vous perdez' : who('opp') + ' perd'} un dé.</span>`;
    } else rv.hidden = true;
    const myBid = ctx.interactive && v.phase === 'bid';
    q('ctl').hidden = !myBid;
    q('next').hidden = !(v.phase === 'reveal' && ctx.interactive && !ctx.over);
    q('liar').hidden = !v.bid;
    const sig = v.round + ':' + (v.bid ? v.bid.q + '-' + v.bid.f : '');
    if (sig !== lastSig) { lastSig = sig; const n = nextBid(v); selQ = Math.min(n.q, v.total); selF = n.f; if (!valid(v, selQ, selF)) { selQ = Math.min(v.total, selQ); } }
    stage._sync(v);
  },
  statusText(v, ctx) {
    if (ctx.over) return v.n[0] === 0 ? 'Défaite : plus aucun dé' : v.n[1] === 0 ? 'Victoire : l\'adversaire n\'a plus de dé !' : null;
    if (v.phase === 'reveal') return ctx.interactive ? 'Les gobelets sont levés' : 'Les gobelets sont levés…';
    if (ctx.interactive) return v.bid ? 'Surenchérissez ou criez « Menteur ! »' : 'À vous d\'annoncer';
    return null;
  },
};
export { START_DICE };
