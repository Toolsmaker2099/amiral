// Sudoku : remplir la grille pour que chaque ligne, colonne et carré 3×3 contienne les chiffres de 1 à 9.
// Les grilles sont tirées au hasard et n'ont toujours qu'une seule solution.
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('tc:' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('tc:' + k, JSON.stringify(v)); } catch {} },
};
const LEVELS = { easy: { label: 'Facile', clues: 40 }, medium: { label: 'Moyen', clues: 32 }, hard: { label: 'Difficile', clues: 26 } };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const peers = i => { const r = Math.floor(i / 9), c = i % 9, out = []; for (let k = 0; k < 81; k++) { const rr = Math.floor(k / 9), cc = k % 9; if (k !== i && (rr === r || cc === c || (Math.floor(rr / 3) === Math.floor(r / 3) && Math.floor(cc / 3) === Math.floor(c / 3)))) out.push(k); } return out; };
const PEERS = Array.from({ length: 81 }, (_, i) => peers(i));

function candidates(g, i) { const used = new Set(PEERS[i].map(p => g[p])); return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(n => !used.has(n)); }
function pick(g) {                      // case vide ayant le moins de possibilités
  let best = -1, bestC = null;
  for (let i = 0; i < 81; i++) if (!g[i]) { const c = candidates(g, i); if (!c.length) return { i, c }; if (!bestC || c.length < bestC.length) { best = i; bestC = c; if (c.length === 1) break; } }
  return { i: best, c: bestC };
}
// Remplit la grille avec une solution au hasard.
function fill(g) {
  const { i, c } = pick(g);
  if (i < 0) return true;
  for (const v of shuffle(c)) { g[i] = v; if (fill(g)) return true; }
  g[i] = 0; return false;
}
// Compte les solutions, jusqu'à `limit`.
function count(g, limit) {
  const { i, c } = pick(g);
  if (i < 0) return 1;
  let n = 0;
  for (const v of c) { g[i] = v; n += count(g, limit - n); if (n >= limit) break; }
  g[i] = 0; return n;
}
function makePuzzle(level) {
  const full = new Array(81).fill(0); fill(full);
  const puzzle = full.slice(), order = shuffle([...Array(81).keys()]);
  let clues = 81;
  for (const i of order) {
    if (clues <= LEVELS[level].clues) break;
    const keep = puzzle[i]; puzzle[i] = 0;
    if (count(puzzle.slice(), 2) !== 1) puzzle[i] = keep; else clues--;
  }
  return { puzzle, solution: full };
}
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default {
  id: 'sudoku', theme: 'sudoku', title: ['Sudoku', ''], tagline: 'Les chiffres de 1 à 9',
  mount(host) {
    host.innerHTML = `
    <div class="sdk-wrap">
      <div class="sdk-bar">
        <div class="seg sdk-seg" role="radiogroup" aria-label="Niveau" data-r="levels">
          ${Object.entries(LEVELS).map(([k, l]) => `<label><input type="radio" name="sdkl" value="${k}"><span>${l.label}</span></label>`).join('')}
        </div>
        <div class="sdk-time" data-r="time" aria-label="Temps">0:00</div>
      </div>
      <div class="sdk-board" data-r="board" role="grid" aria-label="Grille de sudoku"></div>
      <p class="sdk-msg" data-r="msg" aria-live="polite"></p>
      <div class="sdk-pad" data-r="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" class="sdk-num" data-n="${n}">${n}<small data-left="${n}"></small></button>`).join('')}</div>
      <div class="sdk-actions">
        <button type="button" class="btn" data-r="notes" aria-pressed="false">✎ Brouillon</button>
        <button type="button" class="btn" data-r="erase">Effacer</button>
        <button type="button" class="btn" data-r="undo">Annuler</button>
        <button type="button" class="btn" data-r="hint">Indice</button>
        <button type="button" class="btn" data-r="new">Nouvelle grille</button>
      </div>
      <p class="sdk-help">Touchez une case puis un chiffre (ou le clavier). Le brouillon sert à noter les possibilités.</p>
    </div>`;
    const q = r => host.querySelector(`[data-r="${r}"]`);
    const boardEl = q('board'), msg = q('msg');
    let G = null, sel = -1, notesOn = false, timer = null, hints = 0;

    for (let i = 0; i < 81; i++) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'sdk-cell'; b.dataset.i = i; b.setAttribute('role', 'gridcell');
      b.innerHTML = '<span class="sdk-v"></span><span class="sdk-n"></span>';
      boardEl.appendChild(b);
    }
    const cells = [...boardEl.children];

    const save = () => store.set('sudoku:game', G);
    const newGame = level => {
      const { puzzle, solution } = makePuzzle(level);
      G = { level, puzzle, solution, vals: puzzle.slice(), notes: Array.from({ length: 81 }, () => 0), t: 0, done: false, hist: [] };
      sel = -1; hints = 0; store.set('sudoku:level', level); save(); render(); tick();
    };
    function tick() { clearInterval(timer); timer = setInterval(() => { if (!G || G.done || host.closest('[hidden]')) return; G.t++; q('time').textContent = fmt(G.t); if (G.t % 5 === 0) save(); }, 1000); }

    function conflicts() {
      const bad = new Set();
      for (let i = 0; i < 81; i++) if (G.vals[i]) for (const p of PEERS[i]) if (G.vals[p] === G.vals[i]) { bad.add(i); bad.add(p); }
      return bad;
    }
    function render() {
      const bad = conflicts(), sv = sel >= 0 ? G.vals[sel] : 0;
      cells.forEach((el, i) => {
        const v = G.vals[i], given = G.puzzle[i] !== 0;
        el.className = 'sdk-cell' + (given ? ' given' : '') + (i === sel ? ' sel' : '') + (bad.has(i) && !given ? ' bad' : '')
          + (sel >= 0 && i !== sel && (PEERS[sel].includes(i)) ? ' peer' : '') + (sv && v === sv && i !== sel ? ' same' : '');
        el.firstChild.textContent = v || '';
        const n = G.notes[i];
        el.lastChild.innerHTML = !v && n ? [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<i>${n & (1 << k) ? k : ''}</i>`).join('') : '';
        el.setAttribute('aria-label', `Ligne ${Math.floor(i / 9) + 1}, colonne ${i % 9 + 1}${v ? ', ' + v : ', vide'}`);
      });
      const count = new Array(10).fill(0); G.vals.forEach(v => { count[v]++; });
      host.querySelectorAll('[data-left]').forEach(s => { const n = +s.dataset.left, left = 9 - count[n]; s.textContent = left > 0 ? left : '✓'; s.parentElement.classList.toggle('full', left <= 0); });
      host.querySelectorAll('input[name=sdkl]').forEach(r => { r.checked = r.value === G.level; });
      q('time').textContent = fmt(G.t);
      q('notes').setAttribute('aria-pressed', notesOn); q('notes').classList.toggle('on', notesOn);
      q('undo').disabled = !G.hist.length;
      msg.textContent = G.done ? `Bravo ! Grille terminée en ${fmt(G.t)}${hints ? ` avec ${hints} indice${hints > 1 ? 's' : ''}` : ''}.` : bad.size ? 'Un chiffre est en double : les cases en rouge se contredisent.' : '';
      msg.classList.toggle('win', G.done);
    }
    function check() {
      if (G.vals.every((v, i) => v === G.solution[i])) { G.done = true; sel = -1; save(); }
    }
    const push = () => { G.hist.push({ vals: G.vals.slice(), notes: G.notes.slice() }); if (G.hist.length > 200) G.hist.shift(); };
    function put(n) {
      if (!G || G.done || sel < 0 || G.puzzle[sel]) return;
      push();
      if (notesOn && n) {
        if (G.vals[sel]) { G.hist.pop(); return; }
        G.notes[sel] ^= 1 << n;
      } else {
        G.vals[sel] = G.vals[sel] === n ? 0 : n; G.notes[sel] = 0;
        if (G.vals[sel]) for (const p of PEERS[sel]) G.notes[p] &= ~(1 << G.vals[sel]);   // les brouillons voisins se mettent à jour
      }
      check(); save(); render();
    }
    function undo() { const h = G.hist.pop(); if (!h || G.done) return; G.vals = h.vals; G.notes = h.notes; save(); render(); }
    function hint() {
      if (G.done) return;
      let i = sel >= 0 && !G.puzzle[sel] && G.vals[sel] !== G.solution[sel] ? sel : -1;
      if (i < 0) { const open = G.vals.map((v, k) => (v !== G.solution[k] ? k : -1)).filter(k => k >= 0); if (!open.length) return; i = open[Math.floor(Math.random() * open.length)]; }
      push(); G.vals[i] = G.solution[i]; G.notes[i] = 0; sel = i; hints++; check(); save(); render();
    }

    boardEl.addEventListener('click', e => { const c = e.target.closest('.sdk-cell'); if (c) { sel = +c.dataset.i; render(); } });
    q('pad').addEventListener('click', e => { const b = e.target.closest('.sdk-num'); if (b) put(+b.dataset.n); });
    q('erase').addEventListener('click', () => {
      if (!G || G.done || sel < 0 || G.puzzle[sel] || (!G.vals[sel] && !G.notes[sel])) return;
      push(); G.vals[sel] = 0; G.notes[sel] = 0; save(); render();
    });
    q('notes').addEventListener('click', () => { notesOn = !notesOn; render(); });
    q('undo').addEventListener('click', undo);
    q('hint').addEventListener('click', hint);
    q('new').addEventListener('click', () => newGame(G.level));
    q('levels').addEventListener('change', e => { if (e.target.value !== G.level) newGame(e.target.value); });
    document.addEventListener('keydown', e => {
      if (host.closest('[hidden]') || !G || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key)) { put(+e.key); return; }
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { q('erase').click(); return; }
      if (e.key.toLowerCase() === 'n') { notesOn = !notesOn; render(); return; }
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[e.key];
      if (d) { e.preventDefault(); const n = sel < 0 ? 40 : sel + d; if (n >= 0 && n < 81 && !((sel % 9 === 0 && d === -1) || (sel % 9 === 8 && d === 1))) { sel = n; render(); } }
    });

    const saved = store.get('sudoku:game');
    if (saved && Array.isArray(saved.vals) && saved.vals.length === 81 && LEVELS[saved.level]) { G = saved; G.hist = G.hist || []; render(); tick(); }
    else newGame(store.get('sudoku:level') && LEVELS[store.get('sudoku:level')] ? store.get('sudoku:level') : 'medium');
  },
};
