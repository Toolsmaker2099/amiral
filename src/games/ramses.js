// Ramsès II : des trésors se cachent sous des pyramides. On pousse une pyramide dans le trou vide pour découvrir ce qu'elle cachait.
import { ramses as rules, W, H, N, neighbors, lineCells, blockOf } from '../../shared/ramses.js';

/* ---------- Les 12 trésors, dessinés en SVG (aucun émoji : ils ne s'affichent pas partout) ---------- */
const INK = '#3b2108';
const ART = [
  // 0 jarre
  `<path d="M11 5h10v3c0 1-1 2-2 3 4 2 7 6 7 11 0 4-4 7-10 7S6 26 6 22c0-5 3-9 7-11-1-1-2-2-2-3z" fill="#c8743a" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="M7.5 18h17M7 23h18" stroke="#7a3d12" stroke-width="1.6"/><path d="M10 5h12" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`,
  // 1 couronne
  `<path d="M3 25l2-14 7 7 4-11 4 11 7-7 2 14z" fill="#f2c14e" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><circle cx="5" cy="10" r="2" fill="#d8301f"/><circle cx="16" cy="6" r="2" fill="#2362d6"/><circle cx="27" cy="10" r="2" fill="#d8301f"/><path d="M5 22h22" stroke="#b9851b" stroke-width="1.5"/>`,
  // 2 scarabée
  `<ellipse cx="16" cy="19" rx="8.5" ry="9.5" fill="#2a6f97" stroke="${INK}" stroke-width="1.4"/><circle cx="16" cy="9" r="4.2" fill="#1f4f6e" stroke="${INK}" stroke-width="1.2"/><path d="M16 11v17M9 16l-5-3M8 21l-5 1M9 26l-4 4M23 16l5-3M24 21l5 1M23 26l4 4" stroke="${INK}" stroke-width="1.4" stroke-linecap="round" fill="none"/><circle cx="16" cy="4" r="2.6" fill="#f2c14e" stroke="${INK}" stroke-width="1"/>`,
  // 3 croix de vie (ankh)
  `<ellipse cx="16" cy="9.5" rx="5.2" ry="6.4" fill="none" stroke="${INK}" stroke-width="5.6"/><ellipse cx="16" cy="9.5" rx="5.2" ry="6.4" fill="none" stroke="#f2c14e" stroke-width="3.2"/><path d="M16 16v14M8 21h16" stroke="${INK}" stroke-width="5.6" stroke-linecap="round"/><path d="M16 16v14M8 21h16" stroke="#f2c14e" stroke-width="3.2" stroke-linecap="round"/>`,
  // 4 œil d'Horus
  `<path d="M2 15c5-8 23-8 28 0-5 8-23 8-28 0z" fill="#fffaf0" stroke="${INK}" stroke-width="1.4"/><circle cx="16" cy="15" r="5" fill="#1d4e89"/><circle cx="16" cy="15" r="2.4" fill="#111"/><path d="M4 10c6-6 18-6 24 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M12 21c-1 4-3 6-6 8M17 22v7" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`,
  // 5 papyrus
  `<rect x="7" y="6" width="18" height="20" fill="#f4e6bb" stroke="${INK}" stroke-width="1.3"/><ellipse cx="7" cy="16" rx="3" ry="10" fill="#dcc588" stroke="${INK}" stroke-width="1.3"/><ellipse cx="25" cy="16" rx="3" ry="10" fill="#dcc588" stroke="${INK}" stroke-width="1.3"/><path d="M11 11h10M11 15h10M11 19h6" stroke="#8a3a1c" stroke-width="1.8" stroke-linecap="round"/>`,
  // 6 masque d'or
  `<path d="M6 4h20l1 10c0 9-5 15-11 15S5 23 5 14z" fill="#f2c14e" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="M6 5l4 9M26 5l-4 9M9 5l2 6M23 5l-2 6" stroke="#1d4e89" stroke-width="2.6"/><path d="M9 15h5M18 15h5" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/><path d="M16 17v5M13 25h6" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" fill="none"/>`,
  // 7 coffre au trésor
  `<rect x="4" y="14" width="24" height="14" rx="2" fill="#9a5a2a" stroke="${INK}" stroke-width="1.4"/><path d="M4 14c0-7 24-7 24 0z" fill="#b8733a" stroke="${INK}" stroke-width="1.4"/><path d="M10 14v14M22 14v14" stroke="#6b3a14" stroke-width="1.6"/><rect x="14" y="15" width="4" height="7" rx="1" fill="#f2c14e" stroke="${INK}" stroke-width="1"/><circle cx="12" cy="9" r="2.4" fill="#f2c14e" stroke="${INK}" stroke-width="1"/><circle cx="19" cy="8" r="2.4" fill="#f2c14e" stroke="${INK}" stroke-width="1"/>`,
  // 8 diamant
  `<path d="M8 7h16l6 8-14 15L2 15z" fill="#6ec6ff" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="M2 15h28M11 7l5 8 5-8M16 15v15M11 7l5 23M21 7l-5 23" fill="none" stroke="#2a7bb5" stroke-width="1.1"/>`,
  // 9 chat sacré
  `<ellipse cx="16" cy="23" rx="8" ry="7" fill="#2b2b2b" stroke="${INK}" stroke-width="1"/><circle cx="16" cy="11" r="6.5" fill="#2b2b2b" stroke="${INK}" stroke-width="1"/><path d="M10 7l-1-5 5 3M22 7l1-5-5 3" fill="#2b2b2b" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/><circle cx="13.2" cy="10.5" r="1.7" fill="#f2c14e"/><circle cx="18.8" cy="10.5" r="1.7" fill="#f2c14e"/><path d="M10 16c4 3 8 3 12 0" stroke="#f2c14e" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M24 25c4 0 5-5 3-8" stroke="#2b2b2b" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  // 10 trompette
  `<path d="M2 13h17l11-7v20l-11-7H2z" fill="#f2c14e" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="M19 13v6" stroke="${INK}" stroke-width="1.4"/><ellipse cx="30" cy="16" rx="1.8" ry="10" fill="#d9a232" stroke="${INK}" stroke-width="1.2"/><path d="M8 13v6" stroke="#b9851b" stroke-width="1.6"/>`,
  // 11 cobra
  `<path d="M9 28c-6-3-3-8 4-8 6 0 9-3 6-8" fill="none" stroke="${INK}" stroke-width="7.4" stroke-linecap="round"/><path d="M9 28c-6-3-3-8 4-8 6 0 9-3 6-8" fill="none" stroke="#4f9d3f" stroke-width="5" stroke-linecap="round"/><path d="M15 9c0-5 8-7 11-1 2 4-1 7-5 7" fill="#4f9d3f" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/><circle cx="21" cy="8" r="1.4" fill="#fff"/><circle cx="21.4" cy="8" r=".7" fill="#111"/><path d="M26 11l3 2-3 1" stroke="#d8301f" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
];
const NAMES = ['la jarre', 'la couronne', 'le scarabée', 'la croix de vie', 'l\'œil d\'Horus', 'le papyrus', 'le masque d\'or', 'le coffre', 'le diamant', 'le chat sacré', 'la trompette', 'le cobra'];
const tre = (t, cls = '') => `<svg class="rm-ico ${cls}" viewBox="0 0 32 32" role="img" aria-label="${NAMES[t]}">${ART[t]}</svg>`;

/* ---------- Plateau pivotant (tempête de sable) ---------- */
// Quart de tour dans le sens des aiguilles d'une montre : (ligne, colonne) devient (colonne, hauteur - 1 - ligne).
function disp(rot, i) {
  let r = Math.floor(i / W), c = i % W, h = H, w = W;
  for (let k = 0; k < rot; k++) { [r, c] = [c, h - 1 - r]; [h, w] = [w, h]; }
  return { r, c, w, h };
}

/* ---------- Ordinateur : il retient ce qu'il a vu, plus ou moins bien ---------- */
let known = new Map(), cursor = 0, seenRot = 0, aiLevel = 'medium';
function observe(v) {
  if (v.log.length < cursor) { known = new Map(); cursor = 0; seenRot = 0; }
  for (; cursor < v.log.length; cursor++) known.set(v.log[cursor].h, v.log[cursor].t);
  if (v.rot !== seenRot) {                              // tempête de sable : le plateau a tourné, on s'y perd un peu
    seenRot = v.rot;
    const p = { easy: .5, medium: .35, hard: .15 }[aiLevel] ?? .35;
    for (const k of [...known.keys()]) if (Math.random() < p) known.delete(k);
  }
}
// Chaque case de 4 trous cache exactement un trésor : une fois trouvé, ses trois autres trous sont vides.
function kn(h) {
  const k = known.get(h);
  if (k !== undefined) return k;
  const b = blockOf(h);
  for (const [o, t] of known) if (t >= 0 && blockOf(o) === b) return -1;
  return undefined;
}
function path(state, from, goal, ok, risky, hard) {
  // Plus court chemin du trou vide jusqu'à `goal` sans passer par un trou qui cacherait un autre trésor (sauf `risky`).
  if (goal === from) return null;
  const adj = state.power && !state.mode ? lineCells : neighbors;
  const prev = new Map([[from, -1]]), dist = new Map([[from, 0]]), q = [from];
  while (q.length) {
    const h = q.shift();
    if (h === goal) break;
    for (const nb of adj(h)) {
      if (prev.has(nb)) continue;
      const k = kn(nb);
      if (nb !== goal && k !== undefined && k >= 0 && (hard(k) || (!risky && k !== ok))) continue;
      prev.set(nb, h); dist.set(nb, dist.get(h) + 1); q.push(nb);
    }
  }
  if (!prev.has(goal)) return null;
  let h = goal; while (prev.get(h) !== from) h = prev.get(h);
  return { step: h, d: dist.get(goal) };
}
function aiMove(state, level) {
  aiLevel = level;
  const lm = rules.legalMoves(state), legal = new Set(lm.map(m => m.slide));
  const forget = { easy: .5, medium: .2, hard: 0 }[level] ?? .2;
  if (state.slides === 0) for (const k of [...known.keys()]) if (Math.random() < forget) known.delete(k);
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  if (level === 'easy' && Math.random() < .3) return rnd(lm);

  if (state.mode === 'scorpion') {                        // piège : le premier qui découvre un trésor est piqué
    const blank = lm.filter(m => kn(m.slide) === -1), maybe = lm.filter(m => kn(m.slide) === undefined);
    return rnd(blank.length ? blank : maybe.length ? maybe : lm);
  }
  const duel = state.mode === 'duel' ? state.duel : null, seat = state.turn;
  const target = duel ? duel.tre[1 - seat] : state.deck[0].t;
  const danger = duel ? duel.tre[seat] : -2;              // jamais découvrir son propre trésor pendant un duel
  const hard = k => k === danger;
  const best = (goals, risky) => {
    let pick = null;
    for (const g of goals) { const r = path(state, state.empty, g, target, risky, hard); if (r && legal.has(r.step) && (!pick || r.d < pick.d)) pick = r; }
    return pick;
  };
  const goals = [];
  for (const [h, t] of known) if (t === target && h !== state.empty) goals.push(h);
  const unknown = [...Array(N).keys()].filter(h => kn(h) === undefined);
  let r = best(goals) || best(unknown);                    // trésor repéré, sinon on explore les trous inconnus
  if (!r) r = best(goals, true) || best(unknown, true);    // chemin barré par de mauvais trésors : tant pis, on perd le tour
  if (!r) {
    const safe = lm.filter(m => { const k = kn(m.slide); return k === undefined || k < 0 || k === target; });
    return rnd(safe.length ? safe : lm);
  }
  return { slide: r.step };
}

/* ---------- Écran ---------- */
let api = null, prevSig = '', prevRot = 0;
const pyramid = c => `<i class="rm-pyr c${c}"><u></u></i>`;
const stars = n => '★'.repeat(n);
const SPECIAL = {
  scorpion: ['Scorpion', 'Chacun pousse une pyramide à tour de rôle, sans rejouer la pyramide qui vient de bouger. Le premier qui découvre un trésor est piqué : il donne une carte.'],
  duel: ['Duel sans pitié', 'Chacun cherche le trésor de l\'autre. Celui dont le trésor apparaît en premier perd le duel, même s\'il le découvre lui-même.'],
};

export default {
  id: 'ramses', theme: 'ramses', rules, solo: 'ai',
  title: ['Ramsès', 'II'], tagline: 'Où sont cachés les trésors ?',
  levels: [{ id: 'easy', label: 'Facile' }, { id: 'medium', label: 'Moyen' }, { id: 'hard', label: 'Fort' }], defaultLevel: 'medium',
  aiMove, observe, // Laisse le temps de mémoriser : 3 s après le coup du joueur, puis 2 s entre deux glissements de l'ordinateur.
  aiDelay: v => (v.last && v.last.me ? 3000 : 2000),
  reset() { known = new Map(); cursor = 0; seenRot = 0; prevSig = ''; prevRot = 0; },
  mount(stage, a) {
    api = a;
    stage.innerHTML = `
    <div class="rm-wrap">
      <div class="rm-top">
        <div class="rm-score"><span data-r="meName">Vous</span><b data-r="pme">0</b><small data-r="cme">0 carte</small></div>
        <div class="rm-card" data-r="card" aria-live="polite"></div>
        <div class="rm-score op"><span data-r="opName">Adversaire</span><b data-r="pop">0</b><small data-r="cop">0 carte</small></div>
      </div>
      <p class="rm-special" data-r="special" hidden></p>
      <div class="rm-board" data-r="board" role="group" aria-label="Plateau de Ramsès">
        ${Array.from({ length: N }, (_, i) => `<button type="button" class="rm-cell" data-i="${i}" aria-label="Pyramide ${i + 1}"></button>`).join('')}
      </div>
      <p class="rm-msg" data-r="msg" aria-live="polite"></p>
      <details class="rm-rules"><summary>Règles du jeu</summary>
        <p><b>But :</b> retrouver le plus de trésors du pharaon et gagner ainsi les meilleures cartes (de 1 à 4 points). La partie s'arrête dès que la dernière carte est gagnée.</p>
        <p><b>Un tour :</b> on retourne la carte du dessus (le trésor cherché), puis on pousse une pyramide voisine du trou vide : elle glisse dedans et découvre le trou qu'elle quitte. Il y a un seul trésor caché dans chaque case de 4 trous.</p>
        <p>• Aucun trésor : on peut pousser une autre pyramide.<br>• Un autre trésor : le tour est fini, l'adversaire cherche le même.<br>• Le bon trésor : on gagne la carte, l'adversaire retourne la suivante.<br>• Si la carte retournée montre le trésor déjà visible, on la garde sans pousser de pyramide.</p>
        <p><b>Actions spéciales</b> (à partir des cartes « 2 »)<br>• <b>Tempête de sable</b> : le plateau tourne d'un quart de tour.<br>• <b>Scorpion</b> : chacun pousse une pyramide à tour de rôle ; le premier qui découvre un trésor est piqué et donne une carte à l'autre (ou l'autre prend la carte du scorpion s'il n'en a pas encore).<br>• <b>Force surhumaine</b> : on peut pousser une rangée de 1 à 7 pyramides d'un coup, jusqu'à 3 fois par tour, jusqu'à ce que le trésor soit trouvé.<br>• <b>Duel sans pitié</b> : chacun pose une carte gagnée ; on cherche le trésor de l'autre et celui dont le trésor apparaît en premier perd les deux cartes.</p>
      </details>
    </div>`;
    stage.addEventListener('click', e => {
      const b = e.target.closest('.rm-cell');
      if (b && !b.disabled) api.play({ slide: +b.dataset.i });
    });
  },
  render(stage, v, ctx) {
    stage._v = v;
    const q = r => stage.querySelector(`[data-r="${r}"]`);
    const cells = stage.querySelectorAll('.rm-cell'), board = q('board');
    // Cases jouables : voisines du trou vide, ou toute la rangée et colonne avec la force surhumaine.
    const adj = new Set((v.power && !v.mode ? lineCells(v.empty) : neighbors(v.empty)).filter(i => v.pyr[i] >= 0 && !(v.mode === 'scorpion' && i === v.noPush)));
    const sig = v.log.length + ':' + v.empty, anim = sig !== prevSig && v.last && v.log.length > 1; prevSig = sig;
    const dims = disp(v.rot, 0);
    board.style.gridTemplateColumns = `repeat(${dims.w}, 1fr)`;
    board.classList.toggle('tall', dims.w < dims.h);
    if (v.rot !== prevRot) { board.classList.remove('spin'); void board.offsetWidth; board.classList.add('spin'); prevRot = v.rot; }
    const moved = new Map();
    if (anim && v.last) v.last.path.forEach((c, k) => { if (k < v.last.path.length - 1) moved.set(c, v.last.path[k + 1]); });
    cells.forEach((el, i) => {
      const c = v.pyr[i], p = disp(v.rot, i);
      el.style.gridRow = p.r + 1; el.style.gridColumn = p.c + 1;
      let html, cls = 'rm-cell';
      if (c >= 0) { html = pyramid(c); if (adj.has(i) && ctx.interactive) cls += ' can'; }
      else { html = v.showing >= 0 ? `<span class="rm-tre">${tre(v.showing)}</span>` : '<span class="rm-blank"></span>'; cls += ' hole' + (v.showing >= 0 ? ' tre' : ''); }
      if (el._h !== html) { el._h = html; el.innerHTML = html; }
      el.className = cls;
      if (moved.has(i)) {
        const f = disp(v.rot, moved.get(i));
        el.style.setProperty('--dx', f.c - p.c); el.style.setProperty('--dy', f.r - p.r);
        void el.offsetWidth; el.classList.add('slid');
      }
      el.disabled = !(c >= 0 && adj.has(i) && ctx.interactive);
    });

    // Carte du dessus, ou action spéciale en cours
    const card = v.card, name = ctx.online ? 'Votre adversaire' : 'L\'ordinateur';
    if (v.duel) {
      const dd = v.duel;
      q('card').innerHTML = `<small>Duel sans pitié</small><span class="rm-want">${tre(dd.sought)}</span><b>${dd.seeker === 'me' ? 'Vous cherchez' : name + ' cherche'} ${NAMES[dd.sought]}</b><em class="bad">Danger : ${NAMES[dd.danger]}</em>`;
    } else if (v.hiddenCard) {
      q('card').innerHTML = `<small>${v.left} cartes restantes</small><span class="rm-back rm-${v.mode}"></span><b>Carte face cachée</b><em>${SPECIAL[v.mode][0]}</em>`;
    } else if (card) {
      q('card').innerHTML = `<small>${v.left} carte${v.left > 1 ? 's' : ''} restante${v.left > 1 ? 's' : ''}</small><span class="rm-want">${tre(card.t)}</span><b>${NAMES[card.t]}</b><em>${stars(card.v)}</em>`;
    } else q('card').innerHTML = '<small>Plus de carte</small>';
    q('opName').textContent = ctx.online ? 'Adversaire' : 'Ordinateur';
    q('pme').textContent = v.points[0]; q('pop').textContent = v.points[1];
    q('cme').textContent = `${v.cards[0]} carte${v.cards[0] > 1 ? 's' : ''}`; q('cop').textContent = `${v.cards[1]} carte${v.cards[1] > 1 ? 's' : ''}`;

    // Bandeau de l'action spéciale en cours
    const sp = q('special');
    if (v.mode) { sp.hidden = false; sp.className = 'rm-special ' + v.mode; sp.innerHTML = `<b>${SPECIAL[v.mode][0]}</b> ${SPECIAL[v.mode][1]}`; }
    else if (v.power) { sp.hidden = false; sp.className = 'rm-special power'; sp.innerHTML = `<b>Force surhumaine</b> Poussez une rangée de 1 à 7 pyramides d'un coup (3 fois au plus par tour)${v.turn === 'me' && v.pushesLeft != null ? ` : encore ${v.pushesLeft}` : ''}.`; }
    else sp.hidden = true;

    // Ce qui vient de se passer
    const who = s => (s ? 'Vous' : name), l = v.last, ev = (l && l.ev) || [], out = [];
    if (l) {
      if (l.got) out.push(`${who(l.me)} ${l.me ? 'trouvez' : 'trouve'} ${NAMES[l.t]} et ${l.me ? 'gagnez' : 'gagne'} la carte.`);
      else if (l.t >= 0 && !ev.includes('sting') && !ev.includes('duelEnd')) out.push(`${who(l.me)} ${l.me ? 'découvrez' : 'découvre'} ${NAMES[l.t]} : ce n'est pas le bon.`);
      if (ev.includes('sting')) out.push(`${who(l.me)} ${l.me ? 'êtes piqué' : 'est piqué'} par le scorpion${l.gave ? ` et ${l.me ? 'donnez' : 'donne'} une carte de ${l.gave} point${l.gave > 1 ? 's' : ''}` : ` : ${l.me ? 'l\'adversaire prend' : 'vous prenez'} la carte du scorpion`}.`);
      if (ev.includes('duelEnd')) out.push(l.duelWinner === 'me' ? 'Vous remportez le duel et les deux cartes.' : `${name} remporte le duel et les deux cartes.`);
      if (ev.includes('free')) out.push('Le trésor de la carte était déjà visible : carte gagnée sans pousser de pyramide.');
      if (ev.includes('storm')) out.push('Tempête de sable : le plateau tourne d\'un quart de tour !');
    }
    q('msg').textContent = out.join(' ');
  },
  statusText(v, ctx) {
    if (ctx.over && v.result) {
      const [a, b] = v.result.points, res = ctx.result === 'win' ? 'Victoire' : ctx.result === 'lose' ? 'Défaite' : 'Égalité';
      return `${res} ${a} à ${b} points`;
    }
    if (ctx.interactive) {
      if (v.mode === 'scorpion') return 'Scorpion : poussez une pyramide sans découvrir de trésor';
      if (v.mode === 'duel') return v.duel.seeker === 'me' ? `Duel : cherchez ${NAMES[v.duel.sought]}` : null;
      return v.slides ? 'Poussez une autre pyramide' : 'À vous de chercher le trésor';
    }
    return null;
  },
};
