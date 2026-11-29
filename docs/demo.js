// Démo de honeycomb-grid : script classique chargé après honeycomb-grid.standalone.js
// (aucun script en ligne, compatible CSP stricte ; la page s'ouvre aussi en file://)
(() => {
'use strict';
const { HoneycombGrid, dsfrTone, SYMBOLS, TONE_SYMBOL } = window.HoneycombGrid;
const STATUS = {
  passed:  { tone: 'success', label: 'Réussi' },
  failed:  { tone: 'error',   label: 'Échec' },
  flaky:   { tone: 'warning', label: 'Instable' },
  skipped: { tone: 'grey',    label: 'Ignoré' },
};

// générateur pseudo-aléatoire déterministe
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function pick(r) { const x = r(); return x < .74 ? 'passed' : x < .86 ? 'failed' : x < .93 ? 'flaky' : 'skipped'; }
const rA = rng(1842), rB = rng(1843), rD = rng(7);
const RUN_A = Array.from({ length: 300 }, () => pick(rA));
const RUN_B = RUN_A.map((s) => (rB() < .2 ? pick(rB) : s));
const DUR = RUN_A.map(() => [Math.round(200 + rD() * 4000), Math.round(200 + rD() * 4000)]);

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

// Badge DSFR (le ton gris correspond au badge sans modificateur)
function badge(s, { sm = false, tag = 'p' } = {}) {
  const tone = STATUS[s].tone;
  return el(tag, `fr-badge${sm ? ' fr-badge--sm' : ''}${tone === 'grey' ? '' : ` fr-badge--${tone}`}`, STATUS[s].label);
}

const cellsFor = (run, n) => run.slice(0, n).map((s, i) => ({
  label: i + 1, tone: STATUS[s].tone, href: `#test-${i + 1}`,
  title: `Test n° ${i + 1} : ${STATUS[s].label}`, data: { status: s },
}));

function summary(target, run, n) {
  const c = run.slice(0, n).reduce((a, s) => (a[s]++, a), { passed: 0, failed: 0, flaky: 0, skipped: 0 });
  target.replaceChildren(...[['passed', `${c.passed} réussis`], ['failed', `${c.failed} échecs`]].map(([s, t]) => {
    const li = el('li'); const b = badge(s, { sm: true }); b.textContent = t; li.append(b); return li;
  }));
}

const isTouch = () => gridA._lastPointer === 'touch' || gridB._lastPointer === 'touch';
const openHint = () => (gridA._lastPointer === 'keyboard' || gridB._lastPointer === 'keyboard')
  ? 'Entrée pour ouvrir la fiche, Échap pour fermer'
  : isTouch() ? 'Touchez à nouveau pour ouvrir la fiche' : 'Cliquez pour ouvrir la fiche';

// Infobulle : la plateforme survolée en premier, l’autre en dessous
function tipFor(mine, other, mineName, otherName) {
  return (cell, i) => {
    const box = el('div');
    box.append(el('p', 'hc-tip-title', `Test n° ${i + 1}`));
    for (const [name, s] of [[mineName, mine[i]], [otherName, other[i]]]) {
      const row = el('div', 'hc-tip-row');
      row.append(`${name}`, badge(s, { sm: true }));
      box.append(row);
    }
    box.append(el('p', 'hc-tip-hint', openHint()));
    return box;
  };
}

const gridA = new HoneycombGrid('#gridA', { injectStyles: false, ariaLabel: 'Résultats des tests desktop', describedBy: 'grid-desc', tooltipContent: tipFor(RUN_A, RUN_B, 'Desktop', 'Mobile') });
const gridB = new HoneycombGrid('#gridB', { injectStyles: false, ariaLabel: 'Résultats des tests mobile', describedBy: 'grid-desc', tooltipContent: tipFor(RUN_B, RUN_A, 'Mobile', 'Desktop') });
let unsync = HoneycombGrid.sync(gridA, gridB);

const clamp = (v, a, b, d) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);

function apply() {
  const n = clamp(parseInt($('count').value, 10), 1, 300, 96);
  const ratio = clamp(parseFloat($('ratio').value), 0.3, 5, 1.6);
  const cellWidth = clamp(parseInt($('cellW').value, 10), 24, 100, 48);
  const maxC = clamp(parseInt($('maxC').value, 10), 0, 40, 0);
  const maxR = clamp(parseInt($('maxR').value, 10), 0, 30, 0);
  $('wrap').disabled = $('fit').checked || maxC > 0;
  const common = {
    count: n, ratio, cellWidth, maxColumns: maxC || null, maxRows: maxR || null,
    responsive: $('fit').checked, wrapToContainer: $('wrap').checked, borderColor: $('border').value,
  };
  gridA.setOptions({ ...common, cells: cellsFor(RUN_A, n) });
  gridB.setOptions({ ...common, cells: cellsFor(RUN_B, n) });
  summary($('sumA'), RUN_A, n);
  summary($('sumB'), RUN_B, n);
  // alternative textuelle (RGAA) : tableau des résultats
  $('tbody').replaceChildren(...RUN_A.slice(0, n).map((s, i) => {
    const tr = el('tr'); const th = el('th', null); th.scope = 'row';
    const a = el('a', 'fr-link fr-link--sm', `Test n° ${i + 1}`); a.href = `#test-${i + 1}`; th.append(a);
    const td1 = el('td'); td1.append(badge(s, { sm: true }));
    const td2 = el('td'); td2.append(badge(RUN_B[i], { sm: true }));
    tr.append(th, td1, td2); return tr;
  }));
}

// Mise en avant : survol (souris) ou 1er toucher (mobile)
function showDetails(i) {
  if (i === null) return; // on garde la dernière comparaison affichée
  const c = $('callout'); c.replaceChildren();
  c.append(el('h3', 'fr-callout__title', `Test n° ${i + 1}`));
  const p = el('p', 'fr-callout__text');
  p.append('Desktop', badge(RUN_A[i], { sm: true, tag: 'span' }), ' Mobile', badge(RUN_B[i], { sm: true, tag: 'span' }));
  c.append(p);
  const btn = el('a', 'fr-btn fr-btn--sm', 'Ouvrir la fiche'); btn.href = `#test-${i + 1}`;
  c.append(btn);
}
gridA.on('hover', showDetails);
gridB.on('hover', showDetails);

// Fiche de détail (routage sur le hash #test-N)
let lastOpened = null; // { grid, index } pour rendre le focus au retour
gridA.on('open', (i) => { lastOpened = { grid: gridA, index: i }; });
gridB.on('open', (i) => { lastOpened = { grid: gridB, index: i }; });
const BASE_TITLE = 'Nid d’abeille (Honeycomb grid) — Démonstration';

function route() {
  const m = /^#test-(\d+)$/.exec(location.hash);
  const i = m ? +m[1] - 1 : -1;
  if (i < 0 || i >= 300) {
    const wasDetail = document.body.classList.contains('show-detail');
    document.body.classList.remove('show-detail');
    document.title = BASE_TITLE;
    if (wasDetail && lastOpened) lastOpened.grid.focus(lastOpened.index);
    return;
  }
  gridA.clearHighlight(); gridB.clearHighlight();
  const v = $('detail-view'); v.replaceChildren();
  const nav = el('nav', 'fr-breadcrumb'); nav.setAttribute('aria-label', 'vous êtes ici :');
  const ol = el('ol', 'fr-breadcrumb__list');
  const li1 = el('li'); const a1 = el('a', 'fr-breadcrumb__link', 'Nid d’abeille'); a1.href = '#'; li1.append(a1);
  const li2 = el('li'); const a2 = el('a', 'fr-breadcrumb__link', `Test n° ${i + 1}`); a2.setAttribute('aria-current', 'page'); li2.append(a2);
  ol.append(li1, li2); nav.append(ol);
  const h = el('h1', null, `Test n° ${i + 1}`); h.tabIndex = -1;
  const row = el('div', 'fr-grid-row fr-grid-row--gutters');
  [['Tests desktop', RUN_A[i], DUR[i][0]], ['Tests mobile', RUN_B[i], DUR[i][1]]].forEach(([name, s, ms]) => {
    const col = el('div', 'fr-col-12 fr-col-md-6');
    const panel = el('section', 'hc-panel');
    panel.append(el('h2', 'fr-h5', name), badge(s));
    panel.append(el('p', 'fr-mt-2w fr-mb-0', `Durée : ${(ms / 1000).toFixed(2).replace('.', ',')} s`));
    if (s === 'failed') panel.append(el('pre', 'hc-detail-log', `AssertionError: attendu 200, reçu 503\n  at test_${i + 1} (suite/api.spec.js:${40 + i}:7)`));
    col.append(panel); row.append(col);
  });
  const back = el('a', 'fr-btn fr-btn--secondary fr-mt-4w', 'Retour au graphique'); back.href = '#';
  v.append(nav, h, row, back);
  document.body.classList.add('show-detail');
  document.title = `Test n° ${i + 1} — ${BASE_TITLE}`;
  window.scrollTo(0, 0);
  h.focus({ preventScroll: true });
}
window.addEventListener('hashchange', route);

for (const id of ['count', 'ratio', 'cellW', 'maxC', 'maxR', 'border', 'fit', 'wrap']) $(id).addEventListener('change', apply);
for (const id of ['count', 'ratio', 'cellW', 'maxC', 'maxR']) $(id).addEventListener('input', apply);
$('sync').addEventListener('change', (e) => {
  unsync(); unsync = () => {};
  gridA.clearHighlight(); gridB.clearHighlight();
  if (e.target.checked) unsync = HoneycombGrid.sync(gridA, gridB);
});

// Thème clair / sombre DSFR (les alvéoles suivent sans être redessinées)
const root = document.documentElement;
function currentTheme() { return root.getAttribute('data-fr-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); }
function setTheme(t) {
  root.setAttribute('data-fr-scheme', t);
  root.setAttribute('data-fr-theme', t);
  $('themeBtn').textContent = t === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre';
}
$('themeBtn').addEventListener('click', () => setTheme(currentTheme() === 'dark' ? 'light' : 'dark'));
// libellé initial du bouton une fois le thème système appliqué par le DSFR
requestAnimationFrame(() => { $('themeBtn').textContent = currentTheme() === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre'; });

// Légende : la même alvéole (couleur + pictogramme) que dans les grilles
$('legend').append(...Object.keys(STATUS).map((s) => {
  const t = dsfrTone(STATUS[s].tone);
  const li = el('li');
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-12 -13 24 26'); svg.setAttribute('width', '24'); svg.setAttribute('height', '26');
  svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'hc-grid');
  const hex = document.createElementNS(NS, 'polygon');
  hex.setAttribute('points', Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 180 * (60 * k - 90); return `${(12 * Math.cos(a)).toFixed(2)},${(12 * Math.sin(a)).toFixed(2)}`; }).join(' '));
  hex.setAttribute('class', 'hc-hex');
  const sym = document.createElementNS(NS, 'path');
  sym.setAttribute('d', SYMBOLS[TONE_SYMBOL[STATUS[s].tone]]); sym.setAttribute('transform', 'scale(10)'); sym.setAttribute('class', 'hc-symbol');
  svg.style.setProperty('--hc-fill', t.fill); svg.style.setProperty('--hc-text', t.text);
  svg.style.setProperty('--hc-stroke', t.text); svg.style.setProperty('--hc-bw', '1');
  svg.append(hex, sym);
  li.append(svg, STATUS[s].label);
  return li;
}));
apply();
route();
})();
