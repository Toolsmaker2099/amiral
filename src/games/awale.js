// Awalé : le jeu de semis africain. Touchez un de vos trous pour semer ses graines, de gauche à droite puis chez l'adversaire.
import { awale as rules } from '../../shared/awale.js';

/* ---------- Ordinateur : recherche négamax avec élagage ---------- */
function evalState(s, me) {
  const op = 1 - me, mine = s.pits.slice(me * 6, me * 6 + 6), theirs = s.pits.slice(op * 6, op * 6 + 6);
  let v = (s.store[me] - s.store[op]) * 12;
  v += (mine.reduce((a, b) => a + b, 0) - theirs.reduce((a, b) => a + b, 0)) * 0.6;
  v -= theirs.filter(n => n === 1 || n === 2).length * 1.5;       // trous adverses fragiles = prises possibles
  v += mine.filter(n => n === 1 || n === 2).length * -1.5;
  v += mine.filter(n => n >= 12).length * 2;                       // gros trous : un tour complet de semis
  return v;
}
// Négamax : valeur de l'état `s` du point de vue du joueur à jouer.
function nm(s, depth, alpha, beta) {
  if (s.result) { const w = s.result.winner; return w === 'draw' ? 0 : (w === s.turn ? 1 : -1) * (10000 + depth); }
  if (depth === 0) return evalState(s, s.turn);
  let best = -Infinity;
  for (const m of rules.legalMoves(s)) {
    const sc = -nm(rules.apply(s, s.turn, m), depth - 1, -beta, -alpha);
    if (sc > best) best = sc;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}
function aiMove(state, level) {
  const lm = rules.legalMoves(state);
  if (lm.length === 1) return lm[0];
  if (level === 'easy' && Math.random() < .35) return lm[Math.floor(Math.random() * lm.length)];
  const depth = { easy: 1, medium: 3, hard: 6 }[level] ?? 3;
  let best = -Infinity, pick = [];
  for (const m of lm) {
    const sc = -nm(rules.apply(state, state.turn, m), depth - 1, -Infinity, Infinity);
    if (sc > best + 1e-9) { best = sc; pick = [m]; } else if (Math.abs(sc - best) <= 1e-9) pick.push(m);
  }
  return pick[Math.floor(Math.random() * pick.length)];
}

/* ---------- Écran ---------- */
const STEP = 170;
let api = null, shown = null, busy = false, pending = null, timers = [];
const seedHTML = n => Array.from({ length: Math.min(n, 24) }, (_, i) => `<i style="--k:${i}" class="s${i % 4}"></i>`).join('');
function drawPits(stage, pits, flags = {}) {
  stage.querySelectorAll('.aw-pit').forEach(el => {
    const i = +el.dataset.i, n = pits[i];
    if (el._n !== n) { el.firstChild.innerHTML = seedHTML(n); el.lastChild.textContent = n || ''; el._n = n; }
    el.classList.toggle('from', flags.from === i);
    el.classList.toggle('sown', !!flags.sown && flags.sown.has(i));
    el.classList.toggle('took', !!flags.cap && flags.cap.has(i));
  });
}

export default {
  id: 'awale', theme: 'awale', rules, solo: 'ai',
  title: ['Awalé', ''], tagline: 'Semez, capturez',
  levels: [{ id: 'easy', label: 'Facile' }, { id: 'medium', label: 'Moyen' }, { id: 'hard', label: 'Fort' }], defaultLevel: 'medium',
  aiMove, aiDelay: v => 700 + (v.last ? v.last.path.length * STEP : 0),
  reset() { shown = null; busy = false; pending = null; timers.forEach(clearTimeout); timers = []; },
  mount(stage, a) {
    api = a;
    const row = ids => ids.map(i => `<button type="button" class="aw-pit${i > 5 ? ' op' : ''}" data-i="${i}" aria-label="Trou ${i > 5 ? 'adverse ' + (12 - i) : i + 1}"><span class="aw-seeds"></span><b class="aw-n"></b></button>`).join('');
    stage.innerHTML = `
    <div class="aw-wrap">
      <div class="aw-store op"><span data-r="oppName">Adversaire</span><b data-r="sopp">0</b><small>graines prises</small></div>
      <div class="aw-board" role="group" aria-label="Plateau d'awalé">
        <div class="aw-row">${row([11, 10, 9, 8, 7, 6])}</div>
        <div class="aw-row">${row([0, 1, 2, 3, 4, 5])}</div>
      </div>
      <div class="aw-store me"><span>Vous</span><b data-r="smine">0</b><small>graines prises</small></div>
      <p class="aw-msg" data-r="msg" aria-live="polite"></p>
      <p class="aw-help">Touchez un de vos trous (rangée du bas) : ses graines sont semées une par une vers la droite, puis chez l'adversaire. Si la dernière tombe chez lui dans un trou de 2 ou 3 graines, vous les prenez, et vous remontez tant que c'est 2 ou 3. Premier à 25 graines.</p>
    </div>`;
    stage.addEventListener('click', e => {
      const b = e.target.closest('.aw-pit:not(.op)');
      if (!b || busy || !stage._ctx?.interactive) return;
      const p = +b.dataset.i;
      if (stage._v.can.includes(p)) api.play({ p });
    });
  },
  render(stage, v, ctx) {
    if (busy) { pending = { v, ctx }; return; }
    stage._v = v; stage._ctx = ctx;
    const q = r => stage.querySelector(`[data-r="${r}"]`);
    q('oppName').textContent = ctx.online ? 'Adversaire' : 'Ordinateur';
    const finalDraw = () => {
      drawPits(stage, v.pits, {});
      q('smine').textContent = v.store[0]; q('sopp').textContent = v.store[1];
      stage.querySelectorAll('.aw-pit:not(.op)').forEach(el => { el.disabled = !ctx.interactive || !v.can.includes(+el.dataset.i) || busy; });
      stage.querySelectorAll('.aw-pit.op').forEach(el => { el.disabled = true; });
      const l = v.last;
      q('msg').textContent = l && l.gain ? `${l.me ? 'Vous prenez' : (ctx.online ? 'Votre adversaire prend' : 'L\'ordinateur prend')} ${l.gain} graine${l.gain > 1 ? 's' : ''}.` : '';
      shown = { moves: v.moves, pits: v.pits.slice(), store: v.store.slice() };
    };
    const l = v.last;
    if (shown && l && v.moves === shown.moves + 1 && l.path.length) {
      busy = true;
      const cur = shown.pits.slice(), sown = new Set();
      cur[l.from] = 0;
      drawPits(stage, cur, { from: l.from });
      stage.querySelectorAll('.aw-pit').forEach(el => { el.disabled = true; });
      l.path.forEach((idx, k) => timers.push(setTimeout(() => { cur[idx]++; sown.add(idx); drawPits(stage, cur, { from: l.from, sown }); }, (k + 1) * STEP)));
      timers.push(setTimeout(() => {
        if (l.cap.length) { const cap = new Set(l.cap); l.cap.forEach(i => { cur[i] = 0; }); drawPits(stage, cur, { from: l.from, sown, cap }); }
        timers.push(setTimeout(() => {
          busy = false; finalDraw();
          if (pending) { pending = null; api.rerender(); }
        }, l.cap.length ? 420 : 120));
      }, (l.path.length + 1) * STEP));
      // Les scores se mettent à jour à la fin du semis.
      return;
    }
    finalDraw();
  },
  statusText(v, ctx) {
    if (ctx.over && v.result) {
      const [a, b] = v.result.score, res = ctx.result === 'win' ? 'Victoire' : ctx.result === 'lose' ? 'Défaite' : 'Égalité';
      return `${res} ${a} à ${b}` + (v.result.reason === 'starved' ? ' : plus de coup possible' : v.result.reason === 'long' ? ' : partie interminable' : '');
    }
    if (ctx.interactive && v.can.length === 1) return 'Un seul coup possible';
    return null;
  },
};
