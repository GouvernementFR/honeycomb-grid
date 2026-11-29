// Cohérence des fichiers distribués : module ES, version standalone et types TypeScript
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const read = (p) => readFile(new URL(`../../${p}`, import.meta.url), 'utf8');

test('dist/honeycomb-grid.js expose les mêmes exports que src/', async () => {
  const src = await import('../../src/honeycomb-grid.js');
  const dist = await import('../../dist/honeycomb-grid.js');
  assert.deepEqual(Object.keys(dist).sort(), Object.keys(src).sort());
});

// Exécute la version standalone comme le ferait un projet CommonJS (module.exports) ou un navigateur (global)
async function runStandalone(mode) {
  const code = await read('dist/honeycomb-grid.standalone.js');
  const context = mode === 'cjs' ? { module: { exports: {} } } : {};
  context.globalThis = context;
  vm.runInNewContext(code, context, { filename: 'honeycomb-grid.standalone.js' });
  return mode === 'cjs' ? context.module.exports : context.HoneycombGrid;
}

for (const mode of ['cjs', 'global']) {
  test(`la version standalone expose les mêmes exports que le module ES (${mode})`, async () => {
    const esm = await import('../../dist/honeycomb-grid.js');
    const umd = await runStandalone(mode);
    assert.equal(typeof umd, 'function', 'l’export principal est la classe');
    for (const name of Object.keys(esm)) assert.ok(name in umd, `export manquant : ${name}`);
    assert.equal(umd.HoneycombGrid, umd);
    assert.equal(umd.default, umd);
    assert.deepEqual([...umd.DSFR_TONES], esm.DSFR_TONES);
    assert.deepEqual({ ...umd.computeLayout(96, { ratio: 1.6 }) }, esm.computeLayout(96, { ratio: 1.6 }));
  });
}

test('la version standalone est un script classique (aucun import ni export)', async () => {
  const code = await read('dist/honeycomb-grid.standalone.js');
  assert.doesNotMatch(code, /^\s*(import|export)\s/m);
});

test('les types déclarent exactement les exports de la librairie', async () => {
  const src = await import('../../src/honeycomb-grid.js');
  const dts = await read('src/honeycomb-grid.d.ts');
  const declared = [...dts.matchAll(/^export\s+declare\s+(?:const|function|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
  if (/^export\s+default\s/m.test(dts)) declared.push('default');
  assert.deepEqual([...new Set(declared)].sort(), Object.keys(src).sort());
});

test('les types déclarent toutes les options de la librairie', async () => {
  const js = await read('src/honeycomb-grid.js');
  const dts = await read('src/honeycomb-grid.d.ts');
  const block = (re, text) => re.exec(text)?.[1] ?? '';
  const keys = (body) => new Set([...body.matchAll(/^\s{2}([a-zA-Z]+)\??:/gm)].map((m) => m[1]));
  const defaults = keys(block(/const DEFAULTS = \{([\s\S]*?)\n\};/, js));
  const options = keys(block(/interface HoneycombOptions<[^>]*> \{([\s\S]*?)\n\}/, dts));
  assert.ok(defaults.size > 20, 'options lues dans DEFAULTS');
  for (const k of defaults) assert.ok(options.has(k), `option non typée : ${k}`);
  const hlDefaults = keys(block(/const HIGHLIGHT_DEFAULTS = \{([\s\S]*?)\n\};/, js));
  const hlTypes = keys(block(/interface HoneycombHighlight \{([\s\S]*?)\n\}/, dts));
  for (const k of hlDefaults) assert.ok(hlTypes.has(k), `option highlight non typée : ${k}`);
});

test('le tableau « Versions utilisées » du README est à jour', async () => {
  const readme = await read('README.md');
  const row = (name) => new RegExp(`^\\| ${name} \\| \`([0-9.]+)\` \\|`, 'm').exec(readme)?.[1];
  const html = await read('docs/index.html');
  const cdn = [...html.matchAll(/@gouvfr\/dsfr@([0-9.]+)\//g)].map((m) => m[1]);
  assert.equal(new Set(cdn).size, 1, 'une seule version du DSFR dans docs/index.html');
  assert.equal(row('Système de design de l’État \\(DSFR\\)'), cdn[0], 'DSFR de la démo');
  const pkg = JSON.parse(await read('package.json'));
  assert.equal(row('react-dsfr'), pkg.devDependencies['@codegouvfr/react-dsfr'], 'react-dsfr');
  const embedded = /DSFR v([0-9.]+)/.exec(await read('node_modules/@codegouvfr/react-dsfr/dsfr/dsfr.css'))?.[1];
  assert.equal(row('DSFR embarqué par react-dsfr'), embedded, 'DSFR embarqué par react-dsfr');
});

// La référence du README (« Options », « Données d'une cellule », « Méthodes… », « Composant React »)
// doit citer tout ce que la librairie expose : une option ajoutée sans documentation fait échouer le test.
test('le README documente toutes les options, champs, méthodes et props', async () => {
  const readme = await read('README.md');
  const js = await read('src/honeycomb-grid.js');
  const dts = await read('src/honeycomb-grid.d.ts');
  const tsx = await read('src/Honeycomb.tsx');
  const section = (title) => {
    const start = readme.indexOf(`\n### ${title}\n`);
    assert.ok(start >= 0, `section « ${title} » absente du README`);
    const next = readme.indexOf('\n### ', start + 5);
    return readme.slice(start, next < 0 ? undefined : next);
  };
  const keys = (re, text) => [...new Set([...(re.exec(text)?.[1] ?? '').matchAll(/^\s{2}([a-zA-Z]+)\??:/gm)].map((m) => m[1]))];
  // `nom`, `nom(…)` ou `Classe.nom(…)`
  const cited = (text, name) => new RegExp(`[\`.]${name}[\`(]`).test(text);
  const check = (names, text, what) => {
    assert.ok(names.length > 0, `${what} : aucune entrée lue dans le code`);
    const missing = names.filter((n) => !cited(text, n));
    assert.deepEqual(missing, [], `${what} non documentés dans le README`);
  };

  const options = section('Options');
  check(keys(/const DEFAULTS = \{([\s\S]*?)\n\};/, js), options, 'options');
  check(keys(/const HIGHLIGHT_DEFAULTS = \{([\s\S]*?)\n\};/, js), options, 'options de highlight');
  check(keys(/interface HoneycombCell<[^>]*> \{([\s\S]*?)\n\}/, dts), section('Données d’une cellule'), 'champs de cellule');
  const methods = [...(/declare class HoneycombGrid<[^>]*> \{([\s\S]*?)\n\}/.exec(dts)?.[1] ?? '')
    .matchAll(/^\s{2}(?:static\s+)?([a-zA-Z]+)\(/gm)].map((m) => m[1]).filter((m) => m !== 'constructor');
  check(methods, section('Méthodes, propriétés et événements'), 'méthodes');
  check(keys(/HoneycombProps<[^>]*> = [^{]*\{([\s\S]*?)\n\};/, tsx), section('Composant React'), 'props React');
});
