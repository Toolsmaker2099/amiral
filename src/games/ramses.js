// Ramsès : des trésors se cachent sous des pyramides. On glisse une pyramide dans le trou vide pour découvrir ce qu'elle cachait.
import { ramses as rules, W, H, N, neighbors } from '../../shared/ramses.js';

const TRE = ['🏺', '👑', '🐍', '🐪', '💎', '📜', '🔑', '💰', '🦅', '⚱️', '🦂', '🐈'];
const NAMES = ['la jarre', 'la couronne', 'le serpent', 'le chameau', 'le diamant', 'le papyrus', 'la clé', 'le sac d\'or', 'le faucon', 'l\'urne', 'le scorpion', 'le chat sacré'];

/* ---------- Ordinateur : il retient ce qu'il a vu, plus ou moins bien ---------- */
let known = new Map(), cursor = 0;
function observe(v) {
  if (v.log.length < cursor) { known = new Map(); cursor = 0; }
  for (; cursor < v.log.length; cursor++) known.set(v.log[cursor].h, v.log[cursor].t);
}
function path(state, from, goal, target, risky) {
  // Plus court chemin du trou vide jusqu'à `goal`, sans passer par un trou dont on sait qu'il cache un mauvais trésor.
  // Renvoie le premier trou à vider et la longueur du chemin.
  if (goal === from) return null;
  const prev = new Map([[from, -1]]), dist = new Map([[from, 0]]), q = [from];
  while (q.length) {
    const h = q.shift();
    if (h === goal) break;
    for (const nb of neighbors(h)) {
      if (prev.has(nb)) continue;
      const k = known.get(nb);
      if (!risky && nb !== goal && k !== undefined && k >= 0 && k !== target) continue;
      prev.set(nb, h); dist.set(nb, dist.get(h) + 1); q.push(nb);
    }
  }
  if (!prev.has(goal)) return null;
  let h = goal; while (prev.get(h) !== from) h = prev.get(h);
  return { step: h, d: dist.get(goal) };
}
function aiMove(state, level) {
  const lm = rules.legalMoves(state), target = state.deck[0].t;
  const forget = { easy: .5, medium: .2, hard: 0 }[level] ?? .2;
  if (state.slides === 0) for (const k of [...known.keys()]) if (Math.random() < forget) known.delete(k);
  if (level === 'easy' && Math.random() < .3) return lm[Math.floor(Math.random() * lm.length)];
  const best = (goals, risky) => {                        // le but le plus proche (longueur du chemin), le premier pas pour l'atteindre
    let pick = null;
    for (const g of goals) { const r = path(state, state.empty, g, target, risky); if (r && (!pick || r.d < pick.d)) pick = r; }
    return pick;
  };
  const goals = [];
  for (const [h, t] of known) if (t === target && h !== state.empty) goals.push(h);
  const unknown = [...Array(N).keys()].filter(h => !known.has(h));
  let r = best(goals) || best(unknown);                    // trésor repéré, sinon on explore les trous inconnus
  if (!r) r = best(goals, true) || best(unknown, true);    // chemin barré par de mauvais trésors : tant pis, on perd le tour
  if (!r) {
    const safe = lm.filter(m => { const k = known.get(m.slide); return k === undefined || k < 0 || k === target; });
    return (safe.length ? safe : lm)[Math.floor(Math.random() * (safe.length || lm.length))];
  }
  return { slide: r.step };
}

/* ---------- Écran ---------- */
let api = null, prevSig = '';
const pyramid = c => `<i class="rm-pyr c${c}"><u></u></i>`;

export default {
  id: 'ramses', theme: 'ramses', rules, solo: 'ai',
  title: ['Ramsès', ''], tagline: 'Retrouvez les trésors',
  levels: [{ id: 'easy', label: 'Facile' }, { id: 'medium', label: 'Moyen' }, { id: 'hard', label: 'Fort' }], defaultLevel: 'medium',
  aiMove, observe, aiDelay: () => 750,
  reset() { known = new Map(); cursor = 0; prevSig = ''; },
  mount(stage, a) {
    api = a;
    stage.innerHTML = `
    <div class="rm-wrap">
      <div class="rm-top">
        <div class="rm-score"><span data-r="meName">Vous</span><b data-r="pme">0</b><small data-r="cme">0 carte</small></div>
        <div class="rm-card" data-r="card" aria-live="polite"></div>
        <div class="rm-score op"><span data-r="opName">Adversaire</span><b data-r="pop">0</b><small data-r="cop">0 carte</small></div>
      </div>
      <div class="rm-board" data-r="board" role="group" aria-label="Plateau de Ramsès">
        ${Array.from({ length: N }, (_, i) => `<button type="button" class="rm-cell" data-i="${i}" aria-label="Case ${Math.floor(i / W) + 1}, ${i % W + 1}"></button>`).join('')}
      </div>
      <p class="rm-msg" data-r="msg" aria-live="polite"></p>
      <p class="rm-help">Touchez une pyramide à côté du trou vide : elle glisse dedans et découvre le trou qu'elle quitte. Si un trésor apparaît, c'est le bon (vous gagnez la carte) ou le mauvais (le tour passe). Retenez ce que vous voyez : les trésors ne bougent pas, seules les pyramides les recouvrent.</p>
    </div>`;
    stage.addEventListener('click', e => {
      const b = e.target.closest('.rm-cell');
      if (b && !b.disabled) api.play({ slide: +b.dataset.i });
    });
  },
  render(stage, v, ctx) {
    stage._v = v;
    const q = r => stage.querySelector(`[data-r="${r}"]`);
    const cells = stage.querySelectorAll('.rm-cell'), near = new Set(neighbors(v.empty));
    const sig = v.log.length + ':' + v.empty;
    const anim = sig !== prevSig && v.last && v.log.length > 1; prevSig = sig;
    cells.forEach((el, i) => {
      const c = v.pyr[i];
      let html, cls = 'rm-cell';
      if (c >= 0) { html = pyramid(c); if (near.has(i) && ctx.interactive) cls += ' can'; }
      else { html = v.showing >= 0 ? `<span class="rm-tre" title="${NAMES[v.showing]}">${TRE[v.showing]}</span>` : '<span class="rm-blank"></span>'; cls += ' hole' + (v.showing >= 0 ? ' tre' : ''); }
      if (anim && v.last && i === v.last.to) cls += ' slid';
      if (el._h !== html || el.className !== cls) {
        el._h = html; el.innerHTML = html; el.className = cls;
        if (anim && v.last && i === v.last.to) {
          const dx = (v.last.from % W) - (i % W), dy = Math.floor(v.last.from / W) - Math.floor(i / W);
          el.style.setProperty('--dx', dx); el.style.setProperty('--dy', dy);
        }
      }
      el.disabled = !(c >= 0 && near.has(i) && ctx.interactive);
    });
    const card = v.card;
    q('card').innerHTML = card ? `<small>${v.left} carte${v.left > 1 ? 's' : ''} restante${v.left > 1 ? 's' : ''}</small><span class="rm-want">${TRE[card.t]}</span><b>${NAMES[card.t]}</b><em>${'★'.repeat(card.v)}</em>` : '<small>Plus de carte</small>';
    q('opName').textContent = ctx.online ? 'Adversaire' : 'Ordinateur';
    q('pme').textContent = v.points[0]; q('pop').textContent = v.points[1];
    q('cme').textContent = `${v.cards[0]} carte${v.cards[0] > 1 ? 's' : ''}`; q('cop').textContent = `${v.cards[1]} carte${v.cards[1] > 1 ? 's' : ''}`;
    const who = s => (s ? 'Vous' : ctx.online ? 'Votre adversaire' : 'L\'ordinateur');
    const l = v.last;
    q('msg').textContent = !l ? '' : l.got ? `${who(l.me)} trouve ${NAMES[l.t]} et gagne la carte.`
      : l.t >= 0 ? `${who(l.me)} découvre ${NAMES[l.t]} : ce n'est pas le bon.` : '';
  },
  statusText(v, ctx) {
    if (ctx.over && v.result) {
      const [a, b] = v.result.points, res = ctx.result === 'win' ? 'Victoire' : ctx.result === 'lose' ? 'Défaite' : 'Égalité';
      return `${res} ${a} à ${b} points`;
    }
    if (ctx.interactive) return v.slides ? 'Glissez une autre pyramide' : 'À vous de chercher le trésor';
    return null;
  },
};
