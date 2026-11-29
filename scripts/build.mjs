#!/usr/bin/env node
// Génère dist/ à partir de src/, puis recopie dans docs/ les fichiers utilisés par la démo.
//
//   node scripts/build.mjs          écrit dist/ et docs/
//   node scripts/build.mjs --check  vérifie que dist/ et docs/ sont à jour (code de sortie 1 sinon)
//
// Aucune dépendance : Node.js 18 ou plus suffit.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

const GLOBAL = 'HoneycombGrid';
const BANNER = (from) => `/*! honeycomb-grid | Licence Ouverte Etalab 2.0 (SPDX-License-Identifier: etalab-2.0)\n * Généré par scripts/build.mjs depuis ${from} : ne pas modifier à la main. */\n`;

// --- Version standalone (UMD) : script classique, sans import/export ---------------------------
function standalone(esm) {
  if (/^\s*(import\s|export\s*\{|export\s*\*)/m.test(esm)) {
    throw new Error('src/honeycomb-grid.js : seuls « export const|function|class » et « export default » sont pris en charge.');
  }
  const names = [...esm.matchAll(/^export\s+(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
  if (!names.includes(GLOBAL)) throw new Error(`src/honeycomb-grid.js n'exporte pas ${GLOBAL}.`);
  const body = esm
    .replace(/^export\s+default\s+[\w$]+;\s*$/m, '')
    .replace(/^export\s+(?=(?:const|let|function|class)\s)/gm, '');
  const others = names.filter((n) => n !== GLOBAL);
  // La classe sert d'espace de noms : window.HoneycombGrid est la classe, et porte aussi les autres exports
  // (HoneycombGrid.dsfrTone, HoneycombGrid.SYMBOLS…). HoneycombGrid.HoneycombGrid permet la déstructuration.
  return `${BANNER('src/honeycomb-grid.js')}/*
 * Version standalone de honeycomb-grid : à charger par une balise <script> classique,
 * fonctionne aussi en file://. Expose window.${GLOBAL}.
 *
 *   <script src="honeycomb-grid.standalone.js"></script>
 *   <script>
 *     const { ${GLOBAL}, dsfrTone } = window.${GLOBAL};
 *     new ${GLOBAL}('#zone', { cells: [...] });
 *   </script>
 */
(function (root, factory) {
  'use strict';
  // objets ordinaires uniquement : <form id="module"><input name="exports"> (DOM clobbering) ne doit pas
  // détourner le chargement vers une branche CommonJS qui échoue
  var isPlain = function (o) { return Object.prototype.toString.call(o) === '[object Object]'; };
  if (typeof module === 'object' && isPlain(module) && isPlain(module.exports)) module.exports = factory();
  else root.${GLOBAL} = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
'use strict';
${body.trimEnd()}

return Object.assign(${GLOBAL}, { ${[GLOBAL, ...others].join(', ')}, default: ${GLOBAL} });
}));
`;
}

const esm = read('src/honeycomb-grid.js');
const css = read('src/honeycomb-grid.css');
const dts = read('src/honeycomb-grid.d.ts');

const outputs = {
  'dist/honeycomb-grid.js': BANNER('src/honeycomb-grid.js') + esm,
  'dist/honeycomb-grid.standalone.js': standalone(esm),
  'dist/honeycomb-grid.d.ts': BANNER('src/honeycomb-grid.d.ts') + dts,
  'dist/honeycomb-grid.css': BANNER('src/honeycomb-grid.css') + css,
};
// La démo (GitHub Pages ne sert que docs/) utilise la version standalone pour s'ouvrir aussi en file://
outputs['docs/honeycomb-grid.standalone.js'] = outputs['dist/honeycomb-grid.standalone.js'];
outputs['docs/honeycomb-grid.css'] = outputs['dist/honeycomb-grid.css'];

let stale = 0;
for (const [path, content] of Object.entries(outputs)) {
  const abs = join(ROOT, path);
  const current = existsSync(abs) ? readFileSync(abs, 'utf8') : null;
  if (current === content) continue;
  if (CHECK) { console.error(`À régénérer : ${path}`); stale++; continue; }
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
  console.log(`Écrit : ${path}`);
}
if (CHECK) {
  if (stale) { console.error('Lancez : node scripts/build.mjs'); process.exit(1); }
  console.log('dist/ et docs/ sont à jour.');
}
