// La boîte à jeux : l'écran d'accueil qui lance chaque jeu.
import { savedOnline, CODE_RE, normalizeCode } from './online.js';
import { init as salonInit, setGames } from './salon.js';

const $ = id => document.getElementById(id);

// Jeux au tour par tour : un plugin chargé à la demande, joué par le moteur commun (shell.js).
const PLUGINS = {
  c4: () => import('./games/c4.js'),
  dames: () => import('./games/dames.js'),
  mastermind: () => import('./games/mastermind.js'),
  memory: () => import('./games/memory.js'),
  pendu: () => import('./games/pendu.js'),
  des: () => import('./games/des.js'),
  dominos: () => import('./games/dominos.js'),
  awale: () => import('./games/awale.js'),
  ramses: () => import('./games/ramses.js'),
  dessin: () => import('./games/dessin.js'),
};
// Jeux solo sans adversaire : chacun se monte lui-même dans une page à son image.
const SOLO = {
  demineur: () => import('./games/demineur.js'),
  solitaire: () => import('./games/solitaire.js'),
  freecell: () => import('./games/freecell.js'),
  billes: () => import('./games/billes.js'),
  sudoku: () => import('./games/sudoku.js'),
};
const NAMES = { demineur: 'Démineur', solitaire: 'Solitaire', freecell: 'FreeCell', billes: 'Solitaire à billes', sudoku: 'Sudoku', des: 'Dés menteurs', dominos: 'Dominos', awale: 'Awalé', ramses: 'Ramsès', dessin: 'Dessiné c\'est gagné',  hub: 'La boîte à jeux', amiral: 'Touché coulé', morpion: 'Morpion', c4: 'Puissance 4', dames: 'Dames', mastermind: 'Mastermind', memory: 'Memory', pendu: 'Pendu' };
const THEME = { demineur: '#008080', solitaire: '#008080', freecell: '#008080', billes: '#2b1a0e', sudoku: '#f4efe3', des: '#2a0f12', dominos: '#0f3b3a', awale: '#3a2212', ramses: '#5b3516', dessin: '#ffe9a8',  hub: '#15112f', amiral: '#06131f', morpion: '#f7f2e2', c4: '#0c2465', dames: '#2d1c10', mastermind: '#2b180b', memory: '#ffc4d8', pendu: '#1d3a2e' };

// Cartes de l'accueil des jeux ajoutés par le moteur commun.
const CARDS = [
  { id: 'c4', desc: 'Alignez quatre jetons avant votre adversaire.', art: `
    <rect width="240" height="120" fill="#0c2465"/><rect x="40" y="8" width="160" height="112" rx="12" fill="#2358d8"/>
    ${Array.from({ length: 6 }, (_, r) => Array.from({ length: 7 }, (_, c) => {
      const t = ['_______', '_______', '___1___', '__10___', '_0110__', '0101100'][r][c], f = t === '0' ? '#ffd23f' : t === '1' ? '#ff4d4d' : '#0a1c52';
      return `<circle cx="${60 + c * 20}" cy="${22 + r * 17}" r="7" fill="${f}"/>`; }).join('')).join('')}` },
  { id: 'dames', desc: 'Prises obligatoires, pions et dames sur un damier en bois.', art: `
    <rect width="240" height="120" fill="#2d1c10"/>
    ${Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => `<rect x="${56 + c * 16}" y="${r * 15 - 0}" width="16" height="15" fill="${(r + c) % 2 ? '#8a5028' : '#f0d9b0'}"/>`).join('')).join('')}
    <circle cx="104" cy="52" r="6" fill="#f4eacb"/><circle cx="136" cy="67" r="6" fill="#f4eacb"/><circle cx="120" cy="37" r="6" fill="#1b1b1b"/><circle cx="88" cy="82" r="6" fill="#1b1b1b"/><circle cx="152" cy="97" r="6" fill="#f4eacb"/>` },
  { id: 'mastermind', desc: 'Percez le code secret de pions colorés, seul, ou composez-le pour un autre joueur.', art: `
    <rect width="240" height="120" fill="#c2905a"/><rect x="6" y="6" width="228" height="108" rx="10" fill="none" stroke="#5a371c" stroke-width="6"/>
    <rect x="52" y="12" width="136" height="24" rx="6" fill="#3d2411"/><rect x="54" y="14" width="132" height="20" rx="5" fill="#d9b85c"/>
    ${[['#d8301f', '#2362d6', '#f2c200', '#2f9e44'], ['#7d3fb0', '#d8301f', '#f08300', '#2362d6'], ['#2f9e44', '#f2c200', '#d8301f', '#12b5ae']].map((row, r) =>
      row.map((c, i) => `<circle cx="${68 + i * 26}" cy="${96 - r * 24}" r="9" fill="#2b170a"/><circle cx="${68 + i * 26}" cy="${96 - r * 24}" r="8" fill="${c}"/><circle cx="${65 + i * 26}" cy="${93 - r * 24}" r="2.4" fill="#fff" fill-opacity=".6"/>`).join('') + [0, 1, 2, 3].map(k => `<circle cx="${176 + (k % 2) * 10}" cy="${91 - r * 24 + Math.floor(k / 2) * 10}" r="3.4" fill="${[['#111', '#f2ead8', '#111', '#2b170a'], ['#f2ead8', '#2b170a', '#111', '#f2ead8'], ['#111', '#111', '#f2ead8', '#2b170a']][r][k]}"/>`).join('')).join('')}` },
  { id: 'memory', desc: 'Retournez les cartes et retrouvez les paires.', art: `
    <rect width="240" height="120" fill="#ffd6e3"/>
    ${[['🐙', null, '🍩', null], [null, '🦊', null, '🐙'], ['🍩', null, '🦊', null]].map((row, r) => row.map((f, c) => `<rect x="${56 + c * 32}" y="${10 + r * 36}" width="28" height="32" rx="7" fill="${f ? '#fff' : '#ff6f91'}" stroke="#fff" stroke-width="2"/>${f ? `<text x="${70 + c * 32}" y="${33 + r * 36}" font-size="17" text-anchor="middle">${f}</text>` : ''}`).join('')).join('')}` },
  { id: 'pendu', desc: 'Devinez le mot lettre par lettre avant qu\'il soit trop tard.', art: `
    <rect width="240" height="120" fill="#1d3a2e"/>
    <g fill="none" stroke="#f3f1e7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M60 108h50M72 108V14h46v14"/><circle cx="118" cy="38" r="9"/><path d="M118 47v28M118 54l-14 12M118 54l14 12M118 75l-12 20"/></g>
    <g stroke="#f3f1e7" stroke-width="3"><path d="M150 100h14M170 100h14M190 100h14"/></g><text x="177" y="96" font-size="20" fill="#f3f1e7" text-anchor="middle" font-family="sans-serif">A</text>` },

  { id: 'demineur', desc: 'Le classique de Windows : devinez où sont les mines.', art: `
    <rect width="240" height="120" fill="#008080"/><rect x="50" y="8" width="140" height="104" fill="#c0c0c0" stroke="#fff" stroke-width="3"/>
    ${Array.from({ length: 5 }, (_, r) => Array.from({ length: 8 }, (_, c) => { const v = [['', '', '1', 'm', '1', '', '', ''], ['', '', '1', '1', '1', '', '', ''], ['1', '1', '', '', '', '1', '1', '1'], ['f', '2', '1', '', '', '1', 'm', '1'], ['f', 'f', '1', '', '', '1', '1', '1']][r][c]; const x = 58 + c * 16.5, y = 16 + r * 19; const open = v !== '' || (r < 3 && (c < 2 || c > 4)) || (r === 2 || r === 3) && c > 2 && c < 5; return `<rect x="${x}" y="${y}" width="16" height="18" fill="${open ? '#bdbdbd' : '#c0c0c0'}" stroke="${open ? '#808080' : '#fff'}"/>` + (v === 'f' ? `<text x="${x + 8}" y="${y + 13}" font-size="11" text-anchor="middle">🚩</text>` : v === 'm' ? `<text x="${x + 8}" y="${y + 13}" font-size="11" text-anchor="middle">💣</text>` : v ? `<text x="${x + 8}" y="${y + 14}" font-size="13" font-weight="bold" text-anchor="middle" font-family="Arial" fill="${['', '#0000ff', '#008000', '#ff0000'][v]}">${v}</text>` : ''); }).join('')).join('')}` },
  { id: 'solitaire', desc: 'Rangez toutes les cartes par couleur, de l\'As au Roi.', art: `
    <rect width="240" height="120" fill="#008000"/>
    ${[0, 1, 2, 3, 4].map(i => `<rect x="${24 + i * 40}" y="${14 + i * 4}" width="34" height="48" rx="4" fill="#fff" stroke="#000" stroke-opacity=".5"/><text x="${28 + i * 40}" y="${28 + i * 4}" font-size="12" font-weight="bold" font-family="Arial" fill="${i % 2 ? '#d00' : '#111'}">${'A5K93'[i]}${i % 2 ? '♥' : '♠'}</text>`).join('')}
    <rect x="60" y="66" width="34" height="48" rx="4" fill="#1d3fbf" stroke="#fff" stroke-width="2"/><rect x="146" y="66" width="34" height="48" rx="4" fill="#1d3fbf" stroke="#fff" stroke-width="2"/>` },
  { id: 'freecell', desc: 'Toutes les cartes sont visibles : à vous de bien les ranger.', art: `
    <rect width="240" height="120" fill="#008000"/>
    ${[0, 1, 2, 3].map(i => `<rect x="${12 + i * 29}" y="8" width="26" height="36" rx="3" fill="none" stroke="#fff" stroke-opacity=".6"/><rect x="${128 + i * 25}" y="8" width="23" height="36" rx="3" fill="none" stroke="#fff" stroke-opacity=".6"/>`).join('')}
    <rect x="41" y="8" width="26" height="36" rx="3" fill="#fff"/><text x="45" y="24" font-size="12" font-weight="bold" font-family="Arial" fill="#d00">Q♦</text>
    ${Array.from({ length: 8 }, (_, c) => [0, 1, 2].map(r => `<rect x="${10 + c * 28}" y="${56 + r * 14}" width="25" height="${r === 2 ? 36 : 14}" rx="3" fill="#fff" stroke="#000" stroke-opacity=".5"/><text x="${13 + c * 28}" y="${67 + r * 14}" font-size="10" font-weight="bold" font-family="Arial" fill="${(c + r) % 2 ? '#d00' : '#111'}">${'A23456789JQK'[(c * 3 + r) % 12]}${(c + r) % 2 ? '♥' : '♣'}</text>`).join('')).join('')}` },
  { id: 'billes', desc: 'Le jeu de plateau : sautez par-dessus les billes pour n\'en garder qu\'une.', art: `
    <rect width="240" height="120" fill="#3a2412"/><circle cx="120" cy="60" r="56" fill="#6b4220" stroke="#2b1a0e" stroke-width="4"/>
    ${Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => { if (!((r >= 2 && r <= 4) || (c >= 2 && c <= 4))) return ''; const x = 120 + (c - 3) * 15, y = 60 + (r - 3) * 15, empty = (r === 3 && c === 3) || (r === 1 && c === 3); return `<circle cx="${x}" cy="${y}" r="6.5" fill="#2b1a0e"/>` + (empty ? '' : `<circle cx="${x}" cy="${y}" r="5.6" fill="${(r + c) % 3 ? '#3aa8e8' : '#e8403a'}"/><circle cx="${x - 1.8}" cy="${y - 2}" r="1.6" fill="#fff" fill-opacity=".7"/>`); }).join('')).join('')}` },
  { id: 'dessin', desc: 'À deux : l\'un dessine un mot en secret, l\'autre doit le deviner avant la fin du chrono.', art: `
    <rect width="240" height="120" fill="#ffe9a8"/><rect x="26" y="12" width="188" height="96" rx="10" fill="#fff" stroke="#1f2a44" stroke-width="3"/>
    <path d="M52 86c12-34 24-34 36 0s24 34 36 0" fill="none" stroke="#e63946" stroke-width="6" stroke-linecap="round"/>
    <circle cx="160" cy="48" r="16" fill="#f9c74f" stroke="#1f2a44" stroke-width="3"/><path d="M150 50q10 12 20 0" fill="none" stroke="#1f2a44" stroke-width="3" stroke-linecap="round"/>
    <path d="M176 94l30-30 8 8-30 30-12 4z" fill="#2a9fd6" stroke="#1f2a44" stroke-width="3" stroke-linejoin="round"/>` },
  { id: 'ramses', desc: 'Retrouvez les trésors cachés sous les pyramides en les faisant glisser.', art: `
    <rect width="240" height="120" fill="#5b3516"/>
    ${Array.from({ length: 4 }, (_, r) => Array.from({ length: 8 }, (_, c) => { const x = 22 + c * 24, y = 12 + r * 24, hole = r === 1 && c === 3, tre = r === 2 && c === 5; if (hole) return `<rect x="${x}" y="${y}" width="22" height="22" rx="4" fill="#fff4d6"/><circle cx="${x + 11}" cy="${y + 11}" r="6" fill="#e0a928"/>`; if (tre) return `<rect x="${x}" y="${y}" width="22" height="22" rx="4" fill="#2a1606"/>`; return `<rect x="${x}" y="${y}" width="22" height="22" rx="4" fill="#4a2c10"/><path d="M${x + 11} ${y + 3}L${x + 21} ${y + 20}H${x + 1}Z" fill="${['#ffd35a', '#e65a45', '#4f8fe0'][(r + c * 2) % 3]}"/>`; }).join('')).join('')}` },
  { id: 'awale', desc: 'Semez les graines trou après trou et capturez celles de votre adversaire.', art: `
    <rect width="240" height="120" fill="#3a2212"/><rect x="14" y="22" width="212" height="76" rx="14" fill="#9a6232"/>
    ${[0, 1].map(r => Array.from({ length: 6 }, (_, c) => { const cx = 40 + c * 32, cy = 44 + r * 32, n = [[4, 0, 3, 5, 2, 4], [1, 4, 4, 0, 6, 3]][r][c]; return `<ellipse cx="${cx}" cy="${cy}" rx="13" ry="12" fill="#4b2a12"/>` + Array.from({ length: n }, (_, k) => `<circle cx="${cx + [-5, 4, -1, 5, -4, 1][k]}" cy="${cy + [-4, -4, 3, 4, 4, -1][k]}" r="3.2" fill="${['#e9c46a', '#e76f51', '#f4a261', '#8ab17d'][k % 4]}"/>`).join(''); }).join('')).join('')}` },
  { id: 'des', desc: 'Annoncez ce qui se cache sous les gobelets, ou criez « Menteur ! ».', art: `
    <rect width="240" height="120" fill="#3a1518"/>
    ${[[28, 30, 5], [78, 62, 2], [130, 28, 6], [180, 64, 3], [100, 94, 4]].map(([x, y, v], i) => `<g transform="rotate(${[-12, 9, 15, -8, 4][i]} ${x + 22} ${y + 22})"><rect x="${x}" y="${y}" width="44" height="44" rx="9" fill="#fbf4e4" stroke="#00000055"/>${({ 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] })[v].map(k => `<circle cx="${x + 10 + (k % 3) * 12}" cy="${y + 10 + Math.floor(k / 3) * 12}" r="4" fill="${v === 1 ? '#c8202f' : '#1b1b1b'}"/>`).join('')}</g>`).join('')}` },
  { id: 'dominos', desc: 'Prolongez la chaîne en associant les côtés, et videz votre main la première.', art: `
    <rect width="240" height="120" fill="#0f3b3a"/>
    ${[[16, 20, 3, 5], [62, 20, 5, 5], [108, 20, 5, 1], [154, 20, 1, 6], [154, 64, 6, 2], [108, 64, 2, 4], [62, 64, 4, 0]].map(([x, y, a, b]) => `<g><rect x="${x}" y="${y}" width="${a === b ? 36 : 44}" height="30" rx="5" fill="#fbf4e4"/><path d="M${x + (a === b ? 18 : 22)} ${y + 3}v24" stroke="#555"/>${[[a, x + 11], [b, x + (a === b ? 26 : 33)]].map(([n, cx]) => Array.from({ length: n }, (_, k) => `<circle cx="${cx + (k % 2 ? 3 : -3)}" cy="${y + 6 + (k * 4.2) % 18}" r="1.9" fill="#222"/>`).join('')).join('')}</g>`).join('')}` },
  { id: 'sudoku', desc: 'Remplissez la grille avec les chiffres de 1 à 9, sans jamais les répéter.', art: `
    <rect width="240" height="120" fill="#f4efe3"/>
    ${Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => { const v = '530070000600195000098000060800060003400803001700020006060000280000419005000080079'[r * 9 + c]; return v !== '0' ? `<text x="${60 + c * 13.5 + 6.7}" y="${r * 13 + 12}" font-size="10" font-family="Georgia,serif" text-anchor="middle" fill="#1d2a4a" font-weight="700">${v}</text>` : ''; }).join('')).join('')}
    <g stroke="#1d2a4a" fill="none"><rect x="60" y="1" width="121.5" height="117" stroke-width="2"/>${[1, 2].map(i => `<path d="M${60 + i * 40.5} 1V118M60 ${1 + i * 39}H181.5" stroke-width="1.6"/>`).join('')}</g>` },
];
const TAGS = { dessin: ['En ligne'], ramses: ['Solo', 'En ligne'], awale: ['Solo', 'En ligne'], des: ['Solo', 'En ligne'], dominos: ['Solo', 'En ligne'], sudoku: ['Solo'], demineur: ['Solo'], solitaire: ['Solo'], freecell: ['Solo'], billes: ['Solo'],  c4: ['Solo', 'En ligne'], dames: ['Solo', 'En ligne'], mastermind: ['Solo', 'Duel'], memory: ['Solo', 'En ligne'], pendu: ['Solo', 'Duel'] };

const grid = document.querySelector('.hub-grid'), soon = grid.querySelector('.soon');
for (const c of CARDS) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'game-card'; b.dataset.game = c.id;
  b.innerHTML = `<span class="game-art" aria-hidden="true"><svg viewBox="0 0 240 120" preserveAspectRatio="xMidYMid slice">${c.art}</svg></span>
    <span class="game-name">${NAMES[c.id]}</span><span class="game-desc">${c.desc}</span>
    <span class="game-tags">${TAGS[c.id].map(t => `<i>${t}</i>`).join('')}</span>`;
  grid.insertBefore(b, soon);
}

const instances = {};
async function getSolo(id) {
  if (!instances[id]) {
    const mod = (await SOLO[id]()).default;
    const root = document.createElement('div');
    root.className = `app game-app solo-app theme-${mod.theme || id}`; root.id = 'game-' + id; root.hidden = true;
    root.innerHTML = `<header class="top"><button type="button" class="back-btn" data-r="hub" aria-label="Retour à l'accueil">‹ Jeux</button>
      <div class="brand"><div><h1>${mod.title[0]}${mod.title[1] ? ` <span>${mod.title[1]}</span>` : ''}</h1><small>${mod.tagline}</small></div></div></header>
      <main class="solo-stage"></main>`;
    root.querySelector('.back-btn').addEventListener('click', () => show('hub'));
    document.body.appendChild(root);
    mod.mount(root.querySelector('.solo-stage'));
    instances[id] = { root };
  }
  return instances[id];
}
async function getGame(id) {
  if (!instances[id]) {
    const [{ createGame }, mod] = await Promise.all([import('./shell.js'), PLUGINS[id]()]);
    instances[id] = createGame(mod.default);
  }
  return instances[id];
}

async function show(game, opts) {
  let target;
  if (SOLO[game]) target = (await getSolo(game)).root;
  else if (PLUGINS[game]) { const g = await getGame(game); g.open(opts); target = g.root; }
  else if (game === 'amiral') { await import('./ui.js'); target = $('gameAmiral'); }
  else if (game === 'morpion') { (await import('./morpion.js')).open(opts); target = $('gameMorpion'); }
  else target = $('hub');
  document.querySelectorAll('.app').forEach(el => { el.hidden = el !== target; });
  document.title = game === 'hub' ? NAMES.hub : `${NAMES[game]} · ${NAMES.hub}`;
  document.body.dataset.game = game;
  $('themeColor').setAttribute('content', THEME[game]);
  window.scrollTo(0, 0);
}

document.addEventListener('click', e => { const b = e.target.closest('.game-card[data-game]'); if (b) show(b.dataset.game); });
window.addEventListener('tc:open', e => show(e.detail));
setGames([['amiral', '⚓'], ['morpion', '❌'], ['c4', '🔴'], ['dames', '♟️'], ['mastermind', '🎯'], ['memory', '🧠'], ['pendu', '🔤'], ['des', '🎲'], ['dominos', '🁣'], ['awale', '🌰'], ['ramses', '🔺'], ['dessin', '✏️']].map(([id, icon]) => ({ id, icon, name: NAMES[id] })));
salonInit();

// Lien d'invitation (?partie=CODE&jeu=...), partie en ligne à reprendre, sinon l'accueil.
const params = new URLSearchParams(location.search);
const invited = normalizeCode(params.get('partie')), game = params.get('jeu') || 'amiral';
if (CODE_RE.test(invited) && (game === 'morpion' || PLUGINS[game])) { history.replaceState(null, '', location.pathname + location.hash); show(game, { invite: invited }); }
else if (CODE_RE.test(invited)) show('amiral');                 // Amiral lit lui-même le lien
else {
  const resume = ['amiral', 'morpion', ...Object.keys(PLUGINS)].find(g => savedOnline(g));
  if (resume === 'amiral') show('amiral');
  else if (resume) show(resume, { resume: true });
  else show('hub');
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => reg.update()).catch(() => {});
  });
}
