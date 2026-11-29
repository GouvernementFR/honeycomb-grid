/*! honeycomb-grid | Licence Ouverte Etalab 2.0 (SPDX-License-Identifier: etalab-2.0)
 * Généré par scripts/build.mjs depuis src/honeycomb-grid.js : ne pas modifier à la main. */
/*
 * Version standalone de honeycomb-grid : à charger par une balise <script> classique,
 * fonctionne aussi en file://. Expose window.HoneycombGrid.
 *
 *   <script src="honeycomb-grid.standalone.js"></script>
 *   <script>
 *     const { HoneycombGrid, dsfrTone } = window.HoneycombGrid;
 *     new HoneycombGrid('#zone', { cells: [...] });
 *   </script>
 */
(function (root, factory) {
  'use strict';
  // objets ordinaires uniquement : <form id="module"><input name="exports"> (DOM clobbering) ne doit pas
  // détourner le chargement vers une branche CommonJS qui échoue
  var isPlain = function (o) { return Object.prototype.toString.call(o) === '[object Object]'; };
  if (typeof module === 'object' && isPlain(module) && isPlain(module.exports)) module.exports = factory();
  else root.HoneycombGrid = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
'use strict';
/**
 * honeycomb-grid.js — Matrice d'alvéoles hexagonales en SVG, sans dépendance,
 * compatible avec le Système de design de l'État (DSFR, testé avec la 1.15.4).
 *
 *   import { HoneycombGrid } from './honeycomb-grid.js';
 *
 *   const grid = new HoneycombGrid('#zone', {
 *     count: 120,          // nombre de cellules
 *     ratio: 2,            // largeur/hauteur visuelle souhaitée (>1 = plus large)
 *     maxColumns: 20,      // optionnel
 *     maxRows: null,       // optionnel
 *     cellWidth: 56,       // largeur d'une cellule en px (optionnel)
 *     cells: [{ label: '1', tone: 'success', title: 'Test 1', href: '/tests/1', data: {...} }],
 *   });
 *   grid.setCell(3, { tone: 'error' });
 *   grid.on('hover',  (index, cell) => { ... });        // survol (souris) ou sélection (tactile) ; null en sortie
 *   grid.on('select', (index, cell, event) => { ... }); // 1er toucher sur mobile
 *   grid.on('open',   (index, cell, event) => { ... }); // ouverture : clic souris, 2e toucher, Entrée
 *   const unsync = HoneycombGrid.sync(gridA, gridB);
 *
 * Couleurs DSFR : chaque cellule peut recevoir un `tone` qui pioche dans les jetons du DSFR.
 *   - tons système : 'success', 'error', 'warning', 'info'
 *   - neutre : 'grey'
 *   - tons illustratifs : 'green-menthe', 'blue-ecume', 'purple-glycine', … (voir DSFR_TONES)
 *   Fond = --background-contrast-<ton>, texte et contour = --text-default-<ton> (système)
 *   ou --text-label-<ton> (illustratif). Les couleurs suivent automatiquement le thème
 *   clair/sombre du DSFR (data-fr-scheme / data-fr-theme), sans redessiner.
 *   fill / textColor restent possibles (hex ou var(--…)) et passent avant `tone`.
 *   Sans DSFR chargé, des valeurs de repli (thème clair) s'appliquent.
 *
 * Interaction (option `interaction`) :
 *   'auto'  (défaut) : choisie à chaque geste selon le type de pointeur
 *           souris / stylet → survol = mise en évidence, clic = ouverture
 *           tactile         → 1er toucher = mise en évidence, 2e toucher = ouverture
 *   'hover' : comportement souris partout ;  'tap' : comportement tactile partout
 *
 * Liens : chaque cellule est un vrai lien SVG <a> dès qu'elle a une URL
 * (cell.href ou option href: (cell, index) => url). Ctrl/Cmd-clic, clic molette,
 * « ouvrir dans un nouvel onglet » et appui long fonctionnent nativement.
 * Pour un routeur d'application : grid.on('open', (i, c, e) => { if (c.href) { e.preventDefault(); router.push(c.href); } })
 * (c.href est le lien filtré, absent s'il a été refusé ; getCell(i).href, lui, est la donnée brute).
 *
 * Accessibilité (RGAA 4.1 / WCAG 2.1 AA) :
 *   - couleur jamais seule porteuse d'information : pictogramme par ton (✓ ✕ ! i –) et statut
 *     dans le nom accessible (« 12, échec ») ; contrastes DSFR ≥ 4,5:1 (texte) et ≥ 3:1 (contour) ;
 *   - clavier : une seule tabulation, flèches / Origine / Fin pour se déplacer, Entrée ou Espace
 *     pour ouvrir ; consigne lue par les lecteurs d'écran ; anneau de focus DSFR (#0a76f6) ;
 *   - liens explicites, mention « nouvelle fenêtre » si linkTarget = '_blank' ;
 *   - infobulle conforme au critère 13.9 / WCAG 1.4.13 : survolable, refermable avec Échap,
 *     persistante, reliée par aria-describedby ;
 *   - pas de cellules illisibles : en mode responsive, minCellWidth bloque la réduction et fait
 *     passer à la ligne (redimensionnement et zoom jusqu'à 400 %) ; cibles ≥ 24 px ;
 *   - mode contrastes élevés (forced-colors), prefers-reduced-motion ;
 *   - lecteur d'écran sur mobile : l'activation ouvre directement (pas de double toucher).
 *   À prévoir côté page : une alternative textuelle de l'ensemble (tableau), reliée via describedBy.
 *
 * Sécurité :
 *   - aucun innerHTML / eval : libellés, titres et infobulles texte passent par textContent ;
 *   - URL filtrées (allowedProtocols, http: et https: par défaut, + liens relatifs) :
 *     javascript:, data:, vbscript:, blob:, file: refusés même s'ils sont autorisés par erreur ;
 *     allowedOrigins (['self'] par défaut) bloque les liens vers d'autres domaines (hameçonnage) ;
 *     « self » est l'origine du document, jamais celle d'une balise <base> injectée ; chemins en « // » refusés ;
 *     rel="noopener noreferrer" sur les liens externes ou ouverts dans un autre onglet ;
 *   - couleurs filtrées (hex, rgb/hsl…, nom de couleur, var(--…)) : url(), expression… refusés ;
 *   - options limitées aux clés connues, données de cellule copiées sans prototype
 *     (insensibles à une pollution d'Object.prototype), nombres et textes bornés,
 *     maxCount (plafonné à 20 000) pour éviter un gel du navigateur ; filtres sans ReDoS ;
 *   - résistance au « DOM clobbering » : accès au document par les méthodes natives ;
 *   - un écouteur qui plante n'interrompt ni les autres écouteurs ni la synchronisation ;
 *   - CSP stricte : option cspNonce (ou HoneycombGrid.cspNonce), ou injectStyles: false
 *     avec la feuille honeycomb-grid.css / la constante HONEYCOMB_CSS ;
 *   - tooltipContent peut renvoyer un Node : ne jamais le construire avec innerHTML
 *     à partir de données non maîtrisées.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const SQRT3 = Math.sqrt(3);

const DSFR_SYSTEM_TONES = ['success', 'error', 'warning', 'info'];
const DSFR_ILLUSTRATIVE_TONES = [
  'green-tilleul-verveine', 'green-bourgeon', 'green-emeraude', 'green-menthe', 'green-archipel',
  'blue-ecume', 'blue-cumulus', 'purple-glycine', 'pink-macaron', 'pink-tuile',
  'yellow-tournesol', 'yellow-moutarde', 'orange-terre-battue', 'brown-cafe-creme',
  'brown-caramel', 'brown-opera', 'beige-gris-galet',
];
const DSFR_TONES = [...DSFR_SYSTEM_TONES, 'grey', ...DSFR_ILLUSTRATIVE_TONES];

// Valeurs du thème clair du DSFR 1.15, utilisées si le DSFR n'est pas chargé
const FALLBACK = {
  success: ['#b8fec9', '#46fd89', '#18753c'],
  error: ['#ffe9e9', '#ffc5c5', '#ce0500'],
  warning: ['#ffe9e6', '#ffc6bd', '#b34000'],
  info: ['#e8edff', '#c2d1ff', '#0063cb'],
  grey: ['#eeeeee', '#d2d2d2', '#666666'],
};

// Pictogrammes (repère 1×1 centré, tracés en trait de la couleur du texte)
const SYMBOLS = {
  check: 'M-0.42 0.02 L-0.12 0.32 L0.42 -0.3',
  cross: 'M-0.32 -0.32 L0.32 0.32 M0.32 -0.32 L-0.32 0.32',
  warning: 'M0 -0.42 L0 0.12 M0 0.4 L0 0.41',
  info: 'M0 -0.41 L0 -0.4 M0 -0.08 L0 0.42',
  dash: 'M-0.36 0 L0.36 0',
};
const TONE_SYMBOL = { success: 'check', error: 'cross', warning: 'warning', info: 'info', grey: 'dash' };

/** Jetons DSFR d'un ton : { fill, fillHover, text } sous forme de var(--…). */
function dsfrTone(tone) {
  if (!DSFR_TONES.includes(tone)) return null;
  const [f, fh, t] = FALLBACK[tone] || FALLBACK.grey;
  const text = DSFR_SYSTEM_TONES.includes(tone) ? `--text-default-${tone}`
    : tone === 'grey' ? '--text-mention-grey' : `--text-label-${tone}`;
  return {
    fill: `var(--background-contrast-${tone}, ${f})`,
    fillHover: `var(--background-contrast-${tone}-hover, ${fh})`,
    text: `var(${text}, ${t})`,
  };
}

const DEFAULTS = {
  count: 0,
  ratio: 1,
  maxColumns: null,
  maxRows: null,
  cellRadius: 28,        // rayon centre→sommet, en px à l'échelle 1
  cellWidth: null,       // largeur d'une cellule en px (bord plat à bord plat, hors espacement) ; prioritaire sur cellRadius
  minCellWidth: 40,      // responsive : largeur minimale affichée d'une cellule (au-delà, passage à la ligne)
  gap: 4,                // espace entre deux cellules voisines, en px
  borderColor: 'text',   // 'text' : contour de la couleur du texte (recommandé : contraste ≥ 3:1) ; ou une couleur commune
  borderWidth: 1,
  defaultTone: 'grey',   // ton DSFR des cellules sans tone / fill / textColor
  defaultFill: null,     // remplace le fond du ton par défaut
  defaultTextColor: null,// remplace le texte du ton par défaut
  fontSize: null,        // null = automatique selon la taille et la longueur du texte
  fontFamily: null,      // null = hérite de la page (Marianne avec le DSFR)
  fontWeight: 700,
  responsive: true,      // true = largeur 100 % du conteneur (plafonnée à la taille naturelle)
  wrapToContainer: false, // avec responsive: false et sans maxColumns : limite les colonnes à la largeur
                          // du conteneur (passage à la ligne, pas d'ascenseur horizontal)
  tooltip: true,         // true = infobulle au survol principal (style fr-tooltip), 'native' = <title>, false = aucune
  tooltipContent: null,  // (cell, index) => string | Node ; défaut : cell.tooltip ?? cell.title ?? label
  ariaLabel: 'Matrice de résultats',
  describedBy: null,     // id(s) d'un élément décrivant la matrice (ex. légende du tableau alternatif)
  keyboardHint: 'Utilisez les flèches pour vous déplacer entre les cellules, Entrée pour ouvrir.',
  symbols: true,         // pictogramme par ton (cell.symbol : 'check' | 'cross' | 'warning' | 'info' | 'dash' | 'none')
  toneLabels: { success: 'succès', error: 'échec', warning: 'avertissement', info: 'information' },
                         // statut ajouté au nom accessible quand cell.title n'est pas fourni (cell.status prioritaire)
  interaction: 'auto',   // 'auto' | 'hover' | 'tap'
  href: null,            // (cell, index) => url ; cell.href est prioritaire
  linkTarget: null,      // ex. '_blank'
  allowedProtocols: ['http:', 'https:'], // protocoles autorisés pour les liens (les liens relatifs sont toujours admis)
  allowedOrigins: ['self'], // origines autorisées : 'self' et/ou 'https://ci.exemple.gouv.fr' ; null = toutes
  maxCount: 5000,        // nombre maximal de cellules (protège contre un gel du navigateur)
  cspNonce: null,        // nonce CSP pour la balise <style> injectée (sinon HoneycombGrid.cspNonce)
  injectStyles: true,    // false : la page charge elle-même honeycomb-grid.css (CSP sans nonce)
  highlight: {},
};

/** Effet de survol : la cellule « se soulève » au-dessus des autres. */
const HIGHLIGHT_DEFAULTS = {
  scale: 1.18,           // agrandissement de la cellule survolée
  hoverFill: false,      // true = fond « hover » du ton DSFR (--background-contrast-<ton>-hover)
  brightness: 1,         // éclaircissement du fond (1 = aucun)
  shadow: 'var(--shadow-color, rgba(0, 0, 18, 0.16))', // ombre portée DSFR (false pour aucune)
  borderWidth: null,     // épaisseur de bordure au survol (null = 2 × borderWidth)
  dimOthers: 0.55,       // opacité du fond des autres cellules (texte et contour gardent leur contraste ; false = aucun)
  duration: 140,         // durée de transition en ms
};

// ——— Filtres de sécurité ———

const COLOR_FN = /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[-+0-9.,%\s/a-z]*\)$/i;
const COLOR_HEX = /^#[0-9a-f]{3,8}$/i;
const COLOR_NAME = /^[a-z]{3,30}$/i;
// Valeur de repli capturée en bloc puis validée récursivement (un seul niveau) : pas de quantificateurs
// qui se chevauchent, donc pas de retour arrière exponentiel (ReDoS) ; linéaire en la taille (≤ 200)
// eslint-disable-next-line security/detect-unsafe-regex -- faux positif : mesuré ≤ 3 µs sur entrées hostiles de 200 car. (tests/unit/pure.test.js)
const COLOR_VAR = /^var\(\s*--[a-z0-9_-]{1,80}\s*(?:,([^]{1,120}))?\)$/i;

/** Renvoie la couleur si elle est sûre (aucun url(), expression, ; { }), sinon null. */
function safeColor(value, _depth = 0) {
  if (value == null || value === '') return null;
  let v;
  try { v = String(value).trim(); } catch { return null; } // objet sans prototype, toString hostile
  if (v.length > 200 || /[;{}<>\\]|url\s*\(|expression|image-set|attr\s*\(/i.test(v)) return null;
  if (COLOR_HEX.test(v) || COLOR_NAME.test(v) || COLOR_FN.test(v)) return v;
  const m = _depth === 0 ? COLOR_VAR.exec(v) : null; // var() imbriqué refusé
  if (m) return m[1] === undefined || safeColor(m[1], 1) ? v : null;
  return null;
}

// ——— Accès au document résistant au « DOM clobbering » ———
// (<img name="body">, <form name="baseURI">… peuvent masquer les propriétés de document)
const docCall = (method, ...args) => Document.prototype[method].call(document, ...args);
const docQS = (sel) => docCall('querySelector', sel);
const docListen = (type, fn, opt) => EventTarget.prototype.addEventListener.call(document, type, fn, opt);
const docUnlisten = (type, fn, opt) => EventTarget.prototype.removeEventListener.call(document, type, fn, opt);
const mkEl = (tag) => docCall('createElement', tag);
const pageBase = () => {
  const b = Object.getOwnPropertyDescriptor(Node.prototype, 'baseURI').get.call(document);
  return typeof b === 'string' ? b : window.location.href;
};
// Origine du document : sert à « self » et à « externe ». Jamais celle de document.baseURI, qu'une
// balise <base> injectée (HTML sans script) suffirait à détourner. window.location est infalsifiable.
const selfOrigin = () => new URL(window.location.href).origin;
const own = (obj, key) => (obj != null && (typeof key === 'string') && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined);

/** Copie des propriétés propres d'une cellule dans un objet sans prototype. */
const copyCell = (c) => (c && typeof c === 'object' ? Object.assign(Object.create(null), c) : Object.create(null));

/** Convertit n'importe quelle valeur en texte borné, sans jamais lever d'exception. */
const toText = (v, max = 1000) => {
  if (v == null) return null;
  try { return String(v).slice(0, max); } catch { return typeof v; }
};

// eslint-disable-next-line no-script-url -- liste de protocoles REFUSÉS
const BLOCKED_PROTOCOLS = ['javascript:', 'vbscript:', 'data:', 'blob:', 'file:', 'filesystem:'];
// eslint-disable-next-line no-control-regex -- les caractères de contrôle en tête d'URL sont ignorés par le navigateur
const SCHEME = /^[\s\u0000-\u001f]*[a-z][a-z0-9+.-]*:/i;

/** Normalise une liste de protocoles (minuscules, format valide, sans protocole dangereux). */
function normProtocols(list) {
  const arr = Array.isArray(list) ? list : ['http:', 'https:'];
  return arr.map((p) => toText(p, 30)?.toLowerCase()).filter((p) => p && /^[a-z][a-z0-9+.-]*:$/.test(p) && !BLOCKED_PROTOCOLS.includes(p));
}
/** Normalise une liste d'origines ('self' ou origine complète) ; null = toutes. */
function normOrigins(list) {
  if (list == null) return null;
  const arr = Array.isArray(list) ? list : [list];
  return arr.map((o) => {
    const t = toText(o, 300);
    if (t === 'self') return 'self';
    try { return new URL(t).origin; } catch { return null; }
  }).filter((o) => o && o !== 'null'); // origine opaque (mailto:, data:…) : elle autoriserait toutes les autres
}

/** Analyse un lien : { href, external } s'il est autorisé, sinon null. */
function checkHref(href, allowed, origins) {
  const raw = toText(href, 4096 + 1);
  if (!raw || raw.length > 4096) return null;
  try {
    const base = new URL(pageBase());
    const url = new URL(raw, base); // même normalisation que le navigateur (espaces, tabulations, casse)
    const relative = !SCHEME.test(raw.replace(/[\t\n\r]/g, ''));
    const protoOk = relative
      ? url.protocol === base.protocol
      : allowed.includes(url.protocol) && !BLOCKED_PROTOCOLS.includes(url.protocol);
    if (!protoOk) return null;
    // chemin commençant par « // » (ex. /..//evil.example) : un routeur qui reprendrait le chemin
    // tel quel en ferait une URL vers un autre domaine
    if (url.pathname.startsWith('//')) return null;
    const self = selfOrigin();
    if (origins && !origins.some((o) => (o === 'self' ? url.origin === self : o === url.origin))) return null;
    return { href: raw, external: url.origin !== self };
  } catch { return null; }
}

/**
 * Renvoie l'URL si elle est autorisée, sinon null.
 * Liens relatifs toujours admis (même origine) ; protocoles dangereux toujours refusés.
 */
function safeHref(href, allowed = ['http:', 'https:'], origins = null) {
  return checkHref(href, normProtocols(allowed), normOrigins(origins))?.href ?? null;
}

const num = (v, def, min = -Infinity, max = Infinity) => {
  if (typeof v !== 'number' && typeof v !== 'string') return def; // Symbol, BigInt, objets…
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
const MAX_COUNT_LIMIT = 20000; // plafond absolu de maxCount (au-delà, rendu de plusieurs secondes)
const warned = new Set();
const MAX_WARNINGS = 50; // borne mémoire et console face à des données hostiles
const warnOnce = (msg) => {
  if (warned.has(msg) || warned.size > MAX_WARNINGS) return;
  warned.add(msg);
  console.warn(`HoneycombGrid : ${warned.size > MAX_WARNINGS ? 'trop d’avertissements, les suivants sont masqués.' : msg}`);
};

/**
 * Calcule le nombre de colonnes et de lignes.
 * Si maxColumns et maxRows sont incompatibles, maxColumns est prioritaire.
 */
function computeLayout(count, { ratio = 1, maxColumns = null, maxRows = null } = {}) {
  if (!count || count < 1) return { columns: 0, rows: 0 };
  const r = ratio > 0 ? ratio : 1;
  // largeur ≈ colonnes·√3·R ; hauteur ≈ lignes·1,5·R ; lignes = count / colonnes
  let columns = Math.round(Math.sqrt((count * r * 1.5) / SQRT3));
  if (maxRows) columns = Math.max(columns, Math.ceil(count / maxRows));
  if (maxColumns) columns = Math.min(columns, maxColumns);
  columns = Math.max(1, Math.min(count, columns));
  const rows = Math.ceil(count / columns);
  columns = Math.ceil(count / rows); // remplit au mieux la dernière ligne
  if (maxRows && rows > maxRows) {
    console.warn(`HoneycombGrid : ${count} cellules ne tiennent pas dans ${maxColumns} colonnes × ${maxRows} lignes ; maxColumns est prioritaire.`);
  }
  return { columns, rows };
}

function svgEl(tag, attrs = {}) {
  const node = docCall('createElementNS', SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
  return node;
}

function hexPoints(R) {
  const pts = [];
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 180) * (60 * k - 90);
    pts.push(`${(R * Math.cos(a)).toFixed(2)},${(R * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

const HONEYCOMB_CSS = `
.hc-grid{display:block;overflow:visible;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.hc-cell{cursor:pointer}
.hc-grid .hc-cell:focus,.hc-grid .hc-cell:focus-visible{outline:none}
.hc-inner{transform-box:fill-box;transform-origin:center;
  transition:transform var(--hc-dur) ease,filter var(--hc-dur) ease,opacity var(--hc-dur) ease}
.hc-hex{fill:var(--hc-fill);stroke:var(--hc-stroke,var(--hc-border));stroke-width:var(--hc-bw);stroke-linejoin:round;
  transition:stroke-width var(--hc-dur) ease,fill var(--hc-dur) ease}
.hc-label{fill:var(--hc-text);pointer-events:none}
.hc-symbol{fill:none;stroke:var(--hc-text);stroke-width:.2;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.hc-sr-only{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;
  overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important}
.hc-focus{fill:none;stroke:#0a76f6;stroke-width:2;display:none;pointer-events:none}
.hc-cell:focus-visible .hc-focus{display:inline}
.hc-grid.hc-has-active .hc-cell:not(.hc-active) .hc-hex{fill-opacity:var(--hc-dim)}
.hc-cell.hc-active .hc-inner{transform:scale(var(--hc-scale));
  filter:brightness(var(--hc-bright)) drop-shadow(0 3px 9px var(--hc-shadow))}
.hc-cell.hc-active .hc-hex{stroke-width:var(--hc-bw-active)}
.hc-grid.hc-hover-fill .hc-cell.hc-active .hc-hex{fill:var(--hc-fill-hover,var(--hc-fill))}
.hc-tooltip{position:fixed;left:0;top:0;z-index:10000;box-sizing:border-box;
  max-width:min(24rem,calc(100vw - 12px));padding:.5rem .75rem;
  background:var(--background-overlap-grey,#fff);color:var(--text-default-grey,#3a3a3a);
  border:1px solid var(--border-default-grey,#ddd);filter:drop-shadow(var(--overlap-shadow,0 2px 6px rgba(0,0,18,.16)));
  font-size:.75rem;line-height:1.25rem;text-align:left;
  opacity:0;visibility:hidden;transition:opacity .15s ease,visibility 0s linear .15s}
.hc-tooltip.hc-show{opacity:1;visibility:visible;transition:opacity .15s ease}
.hc-tooltip:not(.hc-show){pointer-events:none}
.hc-tooltip :where(p,ul,ol){font-size:inherit;line-height:inherit}
.hc-tooltip::after{content:"";position:absolute;left:var(--hc-tip-x,50%);width:.5rem;height:.5rem;
  background:inherit;border:inherit;transform:translateX(-50%) rotate(45deg)}
.hc-tooltip[data-side=top]::after{bottom:calc(-.25rem - 1px);border-top:0;border-left:0}
.hc-tooltip[data-side=bottom]::after{top:calc(-.25rem - 1px);border-bottom:0;border-right:0}
@media (prefers-reduced-motion: reduce){.hc-inner,.hc-hex,.hc-tooltip{transition:none}}
@media (forced-colors: active){
  .hc-hex{fill:Canvas;stroke:CanvasText;fill-opacity:1!important}
  .hc-label{fill:CanvasText}.hc-symbol{stroke:CanvasText}
  .hc-cell.hc-active .hc-hex{stroke:Highlight}
  .hc-cell:focus-visible .hc-focus{stroke:Highlight}
  .hc-tooltip{forced-color-adjust:auto;border-color:CanvasText}}`;

let styleEl = null; // référence directe : un élément id="hc-grid-styles" injecté ne peut pas l'usurper
function injectStyles(nonce) {
  if (styleEl && styleEl.isConnected) return;
  styleEl = mkEl('style');
  styleEl.id = 'hc-grid-styles';
  if (nonce) styleEl.nonce = String(nonce);
  styleEl.textContent = HONEYCOMB_CSS;
  (docQS('head') || docQS('html')).appendChild(styleEl);
}

class HoneycombGrid {
  /**
   * @param {string|Element} container  sélecteur CSS ou élément hôte
   * @param {object} options            voir DEFAULTS ; plus cells, onOpen, onSelect, onHover
   */
  constructor(container, options = {}) {
    const host = typeof container === 'string' ? docQS(container) : container;
    if (!(host instanceof Element)) throw new Error('HoneycombGrid : conteneur introuvable.');
    // lecture des seules propriétés propres : une pollution d'Object.prototype ne peut rien injecter
    if (own(options, 'injectStyles') !== false) injectStyles(own(options, 'cspNonce') ?? HoneycombGrid.cspNonce);
    this.container = host;
    this.columns = 0;
    this.rows = 0;
    this._listeners = { hover: new Set(), select: new Set(), open: new Set() };
    this._cells = [];
    this._nodes = [];
    this._active = null;
    this._focusIndex = 0;
    this._clearTimer = null;
    this.options = { ...DEFAULTS, highlight: { ...HIGHLIGHT_DEFAULTS } };

    // tabindex="-1" explicite : certains navigateurs placent sinon le <svg> lui-même dans l'ordre de
    // tabulation, ce qui ajoute un arrêt vide avant la première cellule
    this.svg = svgEl('svg', { class: 'hc-grid', role: 'group', tabindex: '-1', focusable: 'false' });
    this.layer = svgEl('g');
    this.svg.appendChild(this.layer);
    this._hint = mkEl('p');
    this._hint.className = 'hc-sr-only';
    this._hint.id = `hc-hint-${Math.random().toString(36).slice(2, 9)}`;
    host.append(this._hint, this.svg);
    this._bind();
    this._onScroll = () => this._hideTip();
    window.addEventListener('scroll', this._onScroll, true);
    // Échap referme l'infobulle sans déplacer le pointeur ni le focus (WCAG 1.4.13)
    this._onEscape = (e) => {
      if (e.key === 'Escape' && this._tip?.classList.contains('hc-show')) this._hideTip();
    };
    docListen('keydown', this._onEscape);
    // wrapToContainer : recalcule les colonnes quand la largeur du conteneur change
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => {
        if (!this.container.clientWidth) return; // conteneur masqué : on ne touche à rien (le focus est préservé)
        if (this._columnLimit() !== this._fitColumns) this.render();
      });
      this._ro.observe(this.container);
    }

    const { onOpen: _o, onSelect: _s, onHover: _h, ...rest } = options && typeof options === 'object' ? options : {};
    for (const [key, type] of [['onOpen', 'open'], ['onSelect', 'select'], ['onHover', 'hover']]) {
      const fn = own(options, key);
      if (typeof fn === 'function') this.on(type, fn);
    }
    try {
      this.setOptions(rest);
    } catch (err) {
      this.destroy(); // pas d'écouteurs globaux ni de SVG orphelins si les données font échouer le rendu
      throw err;
    }
  }

  get count() { return this.options.count; }
  get activeIndex() { return this._active; }
  /** Largeur d'une cellule en px (à l'échelle 1, avant réduction responsive). */
  get cellWidth() { return SQRT3 * this._drawR; }

  /** Met à jour une ou plusieurs options puis redessine. */
  setOptions(opts = {}) {
    const src = opts && typeof opts === 'object' ? opts : {};
    const { cells: _c, highlight: _hl, onOpen: _o, onSelect: _s, onHover: _h, ...rest } = src;
    const cells = own(src, 'cells');
    const highlight = own(src, 'highlight');
    // seules les clés connues sont prises en compte (pas de __proto__, constructor…)
    for (const k of Object.keys(rest)) {
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, k) && k !== 'highlight') this.options[k] = rest[k];
      else warnOnce(`option inconnue ignorée « ${toText(k, 60)} ».`);
    }
    if (highlight && typeof highlight === 'object') {
      const hl = { ...this.options.highlight };
      for (const k of Object.keys(highlight)) {
        if (Object.prototype.hasOwnProperty.call(HIGHLIGHT_DEFAULTS, k)) hl[k] = highlight[k];
      }
      this.options.highlight = hl;
    }
    if (Array.isArray(cells)) {
      this._cells = cells.slice(0, this._maxCount()).map(copyCell); // rien au-delà de maxCount n'est copié
      if (own(rest, 'count') == null) this.options.count = cells.length;
    }
    this.render();
    return this;
  }

  /** Change le nombre de cellules (redessine le damier). */
  setCount(n) { return this.setOptions({ count: n }); }

  /** Remplace toutes les données de cellules sans changer leur nombre. */
  setCells(cells) {
    this._cells = (Array.isArray(cells) ? cells : []).slice(0, this._maxCount()).map(copyCell);
    this._nodes.forEach((_, i) => this._paint(i));
    return this;
  }

  /** Modifie une cellule : { label, tone, fill, fillHover, textColor, title, tooltip, href, data } */
  setCell(index, patch) {
    index = Number(index);
    if (!Number.isInteger(index) || index < 0 || index >= this.count) return this;
    this._cells[index] = copyCell({ ...(this._cells[index] || {}), ...(patch && typeof patch === 'object' ? patch : {}) });
    this._paint(index);
    return this;
  }

  /**
   * Copie des données d'une cellule telles que fournies (modifier la copie n'affecte pas la grille :
   * utiliser setCell). Attention : href y est brut, même s'il a été refusé ; les écouteurs et
   * tooltipContent reçoivent, eux, le lien filtré (ou undefined).
   */
  getCell(index) { return { ...((Number.isInteger(index) && this._cells[index]) || {}) }; }

  /** Donne le focus clavier à une cellule (ex. au retour d'une page de détail). */
  focus(index) {
    const i = Number(index);
    const node = Number.isInteger(i) ? this._nodes[i] : null; // ni '__proto__', ni 'length', ni 1.5
    if (node) node.g.focus();
    return this;
  }

  /** Applique l'effet de survol par programme (n'émet pas d'événement, pas d'infobulle). */
  highlight(index) { this._setActive(index ?? null, false); return this; }
  clearHighlight() { return this.highlight(null); }

  /** S'abonner à 'hover', 'select' ou 'open'. Retourne une fonction de désabonnement. */
  on(type, fn) {
    if (!own(this._listeners, type)) throw new Error(`HoneycombGrid : événement inconnu « ${toText(type, 30)} ».`);
    if (typeof fn !== 'function') throw new TypeError('HoneycombGrid : l’écouteur doit être une fonction.');
    this._listeners[type].add(fn);
    return () => this._listeners[type].delete(fn);
  }

  /** Synchronise le survol avec d'autres grilles. Retourne une fonction de désynchronisation. */
  syncWith(...others) { return HoneycombGrid.sync(this, ...others); }

  /**
   * Synchronise le survol entre plusieurs grilles : survoler la cellule n°i
   * de l'une met en évidence la cellule n°i des autres. Chaque appel crée un
   * groupe indépendant (ex. sync(g1, g2, g3) et sync(g4, g5)).
   */
  static sync(...grids) {
    const list = grids.flat();
    if (new Set(list.map((g) => g.count)).size > 1) {
      console.warn('HoneycombGrid.sync : les grilles n\'ont pas le même nombre de cellules.');
    }
    const offs = list.map((src) =>
      src.on('hover', (i) => { for (const g of list) if (g !== src) g.highlight(i); })
    );
    return () => offs.forEach((off) => off());
  }

  destroy() {
    clearTimeout(this._clearTimer);
    for (const [type, fn] of this._domHandlers) this.svg.removeEventListener(type, fn);
    docUnlisten('pointerdown', this._onDocPointerDown, true);
    window.removeEventListener('scroll', this._onScroll, true);
    docUnlisten('keydown', this._onEscape);
    clearTimeout(this._leaveTimer);
    if (this._ro) this._ro.disconnect();
    if (this._tip) this._tip.remove();
    this._hint.remove();
    Object.values(this._listeners).forEach((set) => set.clear());
    this.svg.remove();
  }

  render() {
    const o = this.options;
    // bornage de toutes les valeurs numériques (entrées non fiables, NaN, valeurs extrêmes)
    const maxCount = this._maxCount();
    const wanted = Math.floor(num(o.count, 0, 0));
    if (wanted > maxCount) warnOnce(`${wanted} cellules demandées, limitées à maxCount = ${maxCount}.`);
    o.count = Math.min(wanted, maxCount);
    o.ratio = num(o.ratio, 1, 0.05, 50);
    o.maxColumns = o.maxColumns ? Math.floor(num(o.maxColumns, 0, 1, maxCount)) : null;
    o.maxRows = o.maxRows ? Math.floor(num(o.maxRows, 0, 1, maxCount)) : null;
    o.cellRadius = num(o.cellRadius, 28, 4, 400);
    o.cellWidth = o.cellWidth ? num(o.cellWidth, null, 6, 600) : null;
    o.minCellWidth = num(o.minCellWidth, 40, 0, 600);
    o.gap = num(o.gap, 4, 0, 50);
    o.borderWidth = num(o.borderWidth, 1, 0, 20);
    o.fontSize = o.fontSize ? num(o.fontSize, null, 4, 200) : null;
    const hl = o.highlight;
    hl.scale = num(hl.scale, 1.18, 1, 2);
    hl.brightness = num(hl.brightness, 1, 0.5, 2);
    hl.duration = num(hl.duration, 140, 0, 2000);
    hl.borderWidth = hl.borderWidth == null ? null : num(hl.borderWidth, null, 0, 20);
    hl.dimOthers = hl.dimOthers === false ? false : num(hl.dimOthers, 0.55, 0, 1);
    const n = o.count;

    const R = o.cellWidth > 0 ? (o.cellWidth + o.gap) / SQRT3 : o.cellRadius;
    const w = SQRT3 * R;          // largeur d'une cellule
    const dy = 1.5 * R;           // pas vertical
    const pad = R * Math.max(0, hl.scale - 1) + o.borderWidth * 2 + 8;
    this._w = w;
    this._pad = pad;
    this._fitColumns = this._columnLimit();
    const { columns, rows } = computeLayout(n, { ...o, maxColumns: this._fitColumns ?? o.maxColumns });
    this.columns = columns;
    this.rows = rows;

    const width = columns * w + (rows > 1 ? w / 2 : 0) + pad * 2;
    const height = (rows ? 2 * R + (rows - 1) * dy : 0) + pad * 2;
    this._drawR = Math.max(1, R - o.gap / SQRT3);

    const svg = this.svg;
    svg.setAttribute('viewBox', `0 0 ${width.toFixed(1)} ${height.toFixed(1)}`);
    svg.setAttribute('aria-label', toText(o.ariaLabel, 300) || '');
    this._hint.textContent = toText(o.keyboardHint, 500) || '';
    this._allowedProtocols = normProtocols(o.allowedProtocols);
    this._allowedOrigins = normOrigins(o.allowedOrigins);
    const described = [o.keyboardHint ? this._hint.id : null, toText(o.describedBy, 300)].filter(Boolean).join(' ');
    if (described) svg.setAttribute('aria-describedby', described); else svg.removeAttribute('aria-describedby');
    if (o.responsive) {
      svg.removeAttribute('width');
      svg.removeAttribute('height');
      Object.assign(svg.style, { width: '100%', height: 'auto', maxWidth: `${width}px` });
    } else {
      svg.setAttribute('width', width);
      svg.setAttribute('height', height);
      Object.assign(svg.style, { width: '', height: '', maxWidth: '' });
    }
    const base = dsfrTone(o.defaultTone) || dsfrTone('grey');
    const s = svg.style;
    const border = o.borderColor === 'text' ? (safeColor(o.defaultTextColor) ?? base.text) : safeColor(o.borderColor);
    if (o.borderColor !== 'text' && !border) warnOnce(`couleur de contour refusée « ${toText(o.borderColor, 60)} ».`);
    s.setProperty('--hc-border', border ?? base.text);
    s.setProperty('--hc-bw', o.borderWidth);
    s.setProperty('--hc-bw-active', hl.borderWidth ?? o.borderWidth * 2);
    s.setProperty('--hc-scale', hl.scale);
    s.setProperty('--hc-bright', hl.brightness);
    s.setProperty('--hc-shadow', (hl.shadow && safeColor(hl.shadow)) || 'transparent');
    s.setProperty('--hc-dim', hl.dimOthers === false ? 1 : hl.dimOthers);
    s.setProperty('--hc-dur', `${hl.duration}ms`);
    svg.classList.toggle('hc-hover-fill', !!hl.hoverFill);
    if (o.fontFamily) this.layer.setAttribute('font-family', toText(o.fontFamily, 200).replace(/[;{}<>()\\]/g, ''));
    else this.layer.removeAttribute('font-family');
    this.layer.setAttribute('font-weight', num(o.fontWeight, 700, 100, 900));

    const points = hexPoints(this._drawR);
    const focusPoints = hexPoints(this._drawR + o.borderWidth / 2 + 3);
    this.layer.replaceChildren();
    this._nodes = [];
    this._active = null;
    svg.classList.remove('hc-has-active');
    this._hideTip();
    if (this._focusIndex >= n) this._focusIndex = 0;

    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / columns);
      const col = i % columns;
      const cx = pad + w / 2 + col * w + (row % 2 ? w / 2 : 0);
      const cy = pad + R + row * dy;
      const g = svgEl('a', {
        class: 'hc-cell', 'data-index': i,
        tabindex: i === this._focusIndex ? 0 : -1,
        transform: `translate(${cx.toFixed(2)} ${cy.toFixed(2)})`,
      });
      const inner = svgEl('g', { class: 'hc-inner' });
      const hex = svgEl('polygon', { class: 'hc-hex', points });
      const text = svgEl('text', { class: 'hc-label', 'text-anchor': 'middle', 'dominant-baseline': 'central', 'aria-hidden': 'true' });
      const symbol = svgEl('path', { class: 'hc-symbol', 'aria-hidden': 'true' });
      const ring = svgEl('polygon', { class: 'hc-focus', points: focusPoints, 'aria-hidden': 'true' });
      const title = o.tooltip === 'native' ? svgEl('title') : null;
      if (title) g.appendChild(title);
      inner.append(hex, text, symbol, ring);
      g.appendChild(inner);
      this.layer.appendChild(g);
      this._nodes[i] = { g, inner, hex, text, symbol, title };
      this._paint(i);
    }
  }

  // ——— interne ———

  /** maxCount borné : même une option hostile ne peut pas dépasser MAX_COUNT_LIMIT cellules. */
  _maxCount() { return Math.floor(num(this.options.maxCount, 5000, 1, MAX_COUNT_LIMIT)); }

  /**
   * Copie d'une cellule pour le code de l'application (écouteurs, tooltipContent) : propriétés propres
   * uniquement, et href remplacé par le lien réellement posé (filtré), ou undefined s'il a été refusé.
   */
  _publicCell(i) {
    const c = { ...(this._cells[i] || {}) };
    const href = this._nodes[i]?.g.getAttribute('href');
    if (href == null) delete c.href; else c.href = href;
    return c;
  }

  /**
   * Nombre max de colonnes qui tiennent dans le conteneur, sinon null :
   * - responsive : sans réduire les cellules sous minCellWidth ;
   * - non responsive avec wrapToContainer : sans réduire les cellules du tout.
   * Inactif si maxColumns est fixé.
   */
  _columnLimit() {
    const o = this.options;
    if (o.maxColumns || !this._w) return null;
    let scale;
    if (o.responsive) {
      if (!(o.minCellWidth > 0)) return null;
      const drawn = this._w - o.gap;                 // largeur dessinée d'une cellule à l'échelle 1
      scale = Math.min(1, o.minCellWidth / drawn);   // réduction maximale autorisée
    } else if (o.wrapToContainer) {
      scale = 1;
    } else return null;
    const cs = getComputedStyle(this.container);
    const avail = this.container.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (!(avail > 0)) return null; // conteneur masqué : on attendra qu'il soit visible
    return Math.max(1, Math.floor((avail / scale - 2 * this._pad - this._w / 2) / this._w));
  }

  /** Couleurs effectives d'une cellule : fill/textColor > tone > défauts. */
  _colors(c) {
    const o = this.options;
    const base = dsfrTone(o.defaultTone) || dsfrTone('grey');
    const tone = dsfrTone(c.tone);
    if (c.tone != null && !tone) warnOnce(`ton DSFR inconnu « ${toText(c.tone, 40)} ».`);
    const pick = (v, what) => {
      if (v == null) return null;
      const safe = safeColor(v);
      if (!safe) warnOnce(`${what} refusée « ${toText(v, 60)} ».`);
      return safe;
    };
    const cFill = pick(c.fill, 'couleur de fond'), dFill = pick(o.defaultFill, 'couleur de fond');
    const fill = cFill ?? tone?.fill ?? dFill ?? base.fill;
    const fillHover = pick(c.fillHover, 'couleur de survol') ?? (cFill ? null : tone?.fillHover ?? (dFill ? null : base.fillHover));
    const text = pick(c.textColor, 'couleur de texte') ?? tone?.text ?? pick(o.defaultTextColor, 'couleur de texte') ?? base.text;
    return { fill, fillHover, text };
  }

  _paint(i) {
    const node = this._nodes[i];
    if (!node) return;
    const o = this.options;
    const c = this._cells[i] || Object.create(null); // cellule sans données : rien d'hérité d'Object.prototype
    const { fill, fillHover, text } = this._colors(c);
    const st = node.g.style;
    st.setProperty('--hc-fill', fill);
    if (fillHover) st.setProperty('--hc-fill-hover', fillHover); else st.removeProperty('--hc-fill-hover');
    st.setProperty('--hc-text', text);
    if (o.borderColor === 'text') st.setProperty('--hc-stroke', text); else st.removeProperty('--hc-stroke');

    const label = toText(c.label, 40) ?? '';
    const toneKey = typeof c.tone === 'string' ? c.tone : (c.fill ? null : o.defaultTone);
    const symbolName = !o.symbols ? 'none' : (toText(c.symbol, 20) ?? own(TONE_SYMBOL, toneKey) ?? 'none');
    const d = own(SYMBOLS, symbolName);
    const R = this._drawR;
    node.text.textContent = label;
    const base = o.fontSize ?? R * (d ? 0.46 : 0.5);
    const fit = label.length ? (R * 1.45) / (label.length * 0.6) : base;
    node.text.setAttribute('font-size', Math.min(base, fit).toFixed(1));
    node.text.setAttribute('y', d && label ? (-R * 0.16).toFixed(2) : 0);
    if (d) {
      const size = R * (label ? 0.34 : 0.6);
      node.symbol.setAttribute('d', d);
      node.symbol.setAttribute('transform', `translate(0 ${label ? (R * 0.42).toFixed(2) : 0}) scale(${size.toFixed(2)})`);
      node.symbol.style.display = '';
    } else {
      node.symbol.removeAttribute('d');
      node.symbol.style.display = 'none';
    }
    const title = toText(c.title);
    if (node.title) node.title.textContent = title ?? label;
    let rawHref = c.href;
    if (rawHref == null && typeof o.href === 'function') {
      try { rawHref = o.href({ ...c }, i); } catch (err) { console.error('HoneycombGrid : erreur dans l’option href', err); }
    }
    const link = checkHref(rawHref, this._allowedProtocols, this._allowedOrigins);
    const href = link?.href ?? null;
    if (rawHref != null && rawHref !== '' && !href) warnOnce(`lien refusé (protocole ou origine non autorisé) « ${toText(rawHref, 60)} ».`);
    // nom accessible : title, ou « libellé, statut » ; mention de la nouvelle fenêtre
    const status = toText(c.status, 100) ?? toText(own(o.toneLabels, c.tone), 100);
    let name = title ?? [label || `Cellule ${i + 1}`, status].filter(Boolean).join(', ');
    // les noms de cible sont insensibles à la casse : « _BLANK » ouvre aussi une nouvelle fenêtre
    if (href && toText(o.linkTarget, 50)?.toLowerCase() === '_blank') name += ' (nouvelle fenêtre)';
    node.g.setAttribute('aria-label', name);
    if (href) {
      node.g.setAttribute('href', href);
      node.g.removeAttribute('role');
      if (o.linkTarget) node.g.setAttribute('target', toText(o.linkTarget, 50));
      else node.g.removeAttribute('target');
      // pas de fuite du référent ni d'accès à window.opener vers un autre domaine ou onglet
      if (o.linkTarget || link.external) node.g.setAttribute('rel', 'noopener noreferrer');
      else node.g.removeAttribute('rel');
    } else {
      node.g.removeAttribute('href');
      node.g.removeAttribute('target');
      node.g.removeAttribute('rel');
      node.g.setAttribute('role', 'button');
    }
  }

  _indexOf(target) {
    const g = target instanceof Element ? target.closest('.hc-cell') : null;
    return g && this.layer.contains(g) ? Number(g.getAttribute('data-index')) : null;
  }

  /** 'hover' ou 'tap' selon l'option et le type de pointeur du geste. */
  _mode(pointerType) {
    const m = this.options.interaction;
    if (m === 'hover' || m === 'tap') return m;
    return pointerType === 'touch' ? 'tap' : 'hover';
  }

  _bind() {
    const handlers = {
      pointerdown: (e) => {
        this._lastPointer = e.pointerType || 'mouse';
        this._pointerDown = true;
        this._pendingPointer = true;
        const i = this._indexOf(e.target);
        this._tapWasActive = i !== null && i === this._active;
      },
      pointerup: () => setTimeout(() => { this._pointerDown = false; }, 0),
      pointercancel: () => { this._pointerDown = false; },
      pointerover: (e) => {
        if (this._mode(e.pointerType) !== 'hover') return;
        this._lastPointer = e.pointerType || 'mouse';
        const i = this._indexOf(e.target);
        clearTimeout(this._clearTimer);
        clearTimeout(this._leaveTimer);
        if (i === null) {
          // dans un interstice : petit délai pour éviter le clignotement entre deux cellules
          this._clearTimer = setTimeout(() => this._setActive(null, true), 80);
        } else {
          this._setActive(i, true);
        }
      },
      pointerleave: (e) => {
        if (this._mode(e.pointerType) !== 'hover') return;
        clearTimeout(this._clearTimer);
        // délai de grâce pour pouvoir survoler l'infobulle (WCAG 1.4.13)
        if (this._tip?.classList.contains('hc-show')) {
          this._leaveTimer = setTimeout(() => this._setActive(null, true), 300);
        } else {
          this._setActive(null, true);
        }
      },
      click: (e) => {
        const i = this._indexOf(e.target);
        // activation sans pointeur (clavier, lecteur d'écran) : ouverture directe
        const mode = this._pendingPointer ? this._mode(this._lastPointer) : 'hover';
        this._pendingPointer = false;
        if (i === null) {
          if (mode === 'tap') this._setActive(null, true); // toucher dans le vide = désélection
          return;
        }
        if (mode === 'tap' && !this._tapWasActive) {
          e.preventDefault();          // 1er toucher : on sélectionne, on ne suit pas le lien
          this._setActive(i, true);
          this._emit('select', i, e);
          return;
        }
        this._emit('open', i, e);      // un listener peut appeler e.preventDefault()
      },
      keydown: (e) => {
        this._lastPointer = 'keyboard';
        const i = this._indexOf(e.target);
        this._tapWasActive = i !== null && i === this._active;
        this._onKey(e);
      },
      focusin: (e) => {
        const i = this._indexOf(e.target);
        if (i === null) return;
        const prev = this._nodes[this._focusIndex];
        if (prev && prev.g !== e.target) prev.g.setAttribute('tabindex', '-1');
        this._nodes[i].g.setAttribute('tabindex', '0');
        this._focusIndex = i;
        if (!this._pointerDown) this._setActive(i, true); // focus clavier uniquement
      },
      focusout: (e) => {
        if (this._reordering || this._lastPointer !== 'keyboard') return;
        if (!this.svg.contains(e.relatedTarget)) this._setActive(null, true);
      },
    };
    this._domHandlers = Object.entries(handlers);
    for (const [type, fn] of this._domHandlers) this.svg.addEventListener(type, fn);

    // Tactile : toucher en dehors de la grille retire la sélection faite ici
    this._onDocPointerDown = (e) => {
      if (this._active === null || !this._activeFromUser) return;
      if (this._mode(e.pointerType) !== 'tap' || this.svg.contains(e.target)) return;
      this._setActive(null, true);
    };
    docListen('pointerdown', this._onDocPointerDown, true);
  }

  _onKey(e) {
    const i = this._indexOf(e.target);
    if (i === null) return;
    const c = this.columns;
    let next;
    switch (e.key) {
      case 'ArrowRight': next = i + 1; break;
      case 'ArrowLeft': next = i - 1; break;
      case 'ArrowDown': next = i + c; break;
      case 'ArrowUp': next = i - c; break;
      case 'Home': next = 0; break;
      case 'End': next = this.count - 1; break;
      case 'Enter':
      case ' ': {
        // ouverture au clavier : émet 'open' (annulable) puis suit le lien
        e.preventDefault();
        const ev = new MouseEvent('click', { cancelable: true, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey });
        this._emit('open', i, ev);
        // l'attribut href a déjà été filtré ; on revérifie par précaution
        const link = checkHref(this._nodes[i].g.getAttribute('href'), this._allowedProtocols, this._allowedOrigins);
        const href = link?.href;
        if (href && !ev.defaultPrevented) {
          const target = e.ctrlKey || e.metaKey || e.shiftKey ? '_blank' : this.options.linkTarget;
          if (target && target !== '_self') window.open(href, toText(target, 50), 'noopener,noreferrer');
          else location.assign(href);
        }
        return;
      }
      default: return;
    }
    e.preventDefault();
    if (next >= 0 && next < this.count) this._nodes[next].g.focus();
  }

  _setActive(i, fromUser) {
    if (i !== null) {
      i = Number(i); // highlight('__proto__'), highlight('length')… : ignorés
      if (!Number.isInteger(i) || i < 0 || i >= this.count) i = null;
    }
    if (i === this._active) { if (i !== null && fromUser) this._activeFromUser = true; return; }
    this._activeFromUser = fromUser;
    const prev = this._nodes[this._active];
    if (prev) prev.g.classList.remove('hc-active');
    this._active = i;
    const node = i === null ? null : this._nodes[i];
    this.svg.classList.toggle('hc-has-active', !!node);
    // infobulle uniquement sur la grille survolée, jamais sur les grilles synchronisées
    if (node && fromUser && this.options.tooltip === true) this._showTip(i, node.g.getBoundingClientRect());
    else this._hideTip();
    if (node) {
      this._bringToFront(node.g);
      getComputedStyle(node.inner).transform; // force le calcul pour que la transition joue
      node.g.classList.add('hc-active');
    }
    if (fromUser) this._emit('hover', i, null);
  }

  _showTip(i, rect) {
    const o = this.options;
    const c = this._publicCell(i);
    let content;
    try {
      content = typeof o.tooltipContent === 'function' ? o.tooltipContent(c, i) : undefined;
    } catch (err) { console.error('HoneycombGrid : erreur dans tooltipContent', err); }
    content = typeof o.tooltipContent === 'function'
      ? content
      : (own(c, 'tooltip') ?? own(c, 'title') ?? own(c, 'label')); // propriétés propres : pollution sans effet
    // seuls un texte ou un nœud DOM fourni par le code de l'application sont acceptés
    if (content == null || content === '') { this._hideTip(); return; }
    if (!this._tip) {
      this._tip = mkEl('div');
      this._tip.className = 'hc-tooltip';
      this._tip.setAttribute('role', 'tooltip');
      this._tip.id = `hc-tip-${Math.random().toString(36).slice(2, 9)}`;
      // l'infobulle peut être survolée sans disparaître
      this._tip.addEventListener('pointerenter', () => { clearTimeout(this._leaveTimer); clearTimeout(this._clearTimer); });
      this._tip.addEventListener('pointerleave', (e) => {
        if (!this.svg.contains(e.relatedTarget)) this._setActive(null, true);
      });
      (docQS('body') || docQS('html')).appendChild(this._tip);
    }
    const tip = this._tip;
    tip.replaceChildren(content instanceof Node ? content : docCall('createTextNode', toText(content, 500)));
    // place l'infobulle au-dessus de la cellule agrandie (en dessous si pas la place)
    const grow = (rect.height * (o.highlight.scale - 1)) / 2;
    const top = rect.top - grow, bottom = rect.bottom + grow, cx = rect.left + rect.width / 2;
    const tw = tip.offsetWidth, th = tip.offsetHeight, gap = 5, m = 6; // la flèche touche la cellule
    const vw = (docQS('html')?.clientWidth) || window.innerWidth;
    const side = top - th - gap >= m ? 'top' : 'bottom';
    const x = Math.min(Math.max(cx - tw / 2, m), Math.max(m, vw - tw - m));
    const y = side === 'top' ? top - th - gap : bottom + gap;
    tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    tip.style.setProperty('--hc-tip-x', `${Math.round(cx - x)}px`);
    tip.dataset.side = side;
    tip.classList.add('hc-show');
    this._nodes[i].g.setAttribute('aria-describedby', tip.id);
  }

  _hideTip() {
    if (!this._tip) return;
    this._tip.classList.remove('hc-show');
    this.layer.querySelectorAll('[aria-describedby]').forEach((n) => n.removeAttribute('aria-describedby'));
  }

  /** Passe la cellule au premier plan (l'agrandissement chevauche les voisines). */
  _bringToFront(g) {
    if (this.layer.lastChild === g) return;
    this._reordering = true;
    if (g.matches(':focus')) {
      // cellule focalisée : on déplace les cellules suivantes AVANT elle, pour ne jamais la retirer
      // du DOM (sinon le navigateur perd :focus-visible et l'anneau de focus disparaît)
      const frag = docCall('createDocumentFragment');
      while (g.nextSibling) frag.appendChild(g.nextSibling);
      this.layer.insertBefore(frag, g);
    } else {
      this.layer.appendChild(g);
    }
    this._reordering = false;
  }

  _emit(type, i, event) {
    const cell = i === null ? null : this._publicCell(i); // href filtré, jamais le lien refusé
    // chaque écouteur est isolé : une erreur applicative ne bloque ni les autres ni la synchronisation
    for (const fn of this._listeners[type]) {
      try { fn(i, cell === null ? null : { ...cell }, event); } catch (err) { console.error(`HoneycombGrid : erreur dans un écouteur « ${type} »`, err); }
    }
  }
}

/** Nonce CSP global pour la feuille de style injectée (à définir avant la première grille). */
HoneycombGrid.cspNonce = null;

return Object.assign(HoneycombGrid, { HoneycombGrid, DSFR_SYSTEM_TONES, DSFR_ILLUSTRATIVE_TONES, DSFR_TONES, SYMBOLS, TONE_SYMBOL, dsfrTone, safeColor, safeHref, computeLayout, HONEYCOMB_CSS, default: HoneycombGrid });
}));
