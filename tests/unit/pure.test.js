// Fonctions pures de la librairie, testées sous Node sans navigateur (node --test)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLayout, safeColor, dsfrTone, DSFR_TONES, DSFR_SYSTEM_TONES, DSFR_ILLUSTRATIVE_TONES,
  SYMBOLS, TONE_SYMBOL, HONEYCOMB_CSS,
} from '../../src/honeycomb-grid.js';

describe('computeLayout', () => {
  test('aucune cellule : grille vide', () => {
    for (const n of [0, -3, null, undefined, NaN]) assert.deepEqual(computeLayout(n), { columns: 0, rows: 0 });
  });

  test('toutes les cellules tiennent, sans ligne vide', () => {
    for (let count = 1; count <= 400; count++) {
      for (const ratio of [0.3, 1, 1.6, 5]) {
        const { columns, rows } = computeLayout(count, { ratio });
        assert.ok(columns >= 1 && rows >= 1, `count=${count} ratio=${ratio}`);
        assert.ok(columns * rows >= count, `cellules perdues : count=${count} ratio=${ratio}`);
        assert.ok(columns * (rows - 1) < count, `dernière ligne vide : count=${count} ratio=${ratio}`);
      }
    }
  });

  test('un ratio plus large donne plus de colonnes', () => {
    const narrow = computeLayout(120, { ratio: 0.5 });
    const wide = computeLayout(120, { ratio: 3 });
    assert.ok(wide.columns > narrow.columns);
    assert.ok(wide.rows < narrow.rows);
  });

  test('ratio invalide : repli sur 1', () => {
    assert.deepEqual(computeLayout(50, { ratio: 0 }), computeLayout(50, { ratio: 1 }));
    assert.deepEqual(computeLayout(50, { ratio: -2 }), computeLayout(50, { ratio: 1 }));
  });

  test('maxColumns est respecté', () => {
    for (const max of [1, 3, 7, 20]) assert.ok(computeLayout(100, { ratio: 5, maxColumns: max }).columns <= max);
  });

  test('maxRows est respecté quand il est compatible', () => {
    for (const max of [1, 2, 5, 10]) assert.ok(computeLayout(100, { ratio: 0.3, maxRows: max }).rows <= max);
  });

  test('maxColumns prioritaire sur maxRows incompatible, avec avertissement', (t) => {
    const warn = t.mock.method(console, 'warn', () => {});
    const { columns, rows } = computeLayout(100, { maxColumns: 5, maxRows: 5 });
    assert.equal(columns, 5);
    assert.equal(rows, 20);
    assert.equal(warn.mock.callCount(), 1);
  });

  test('jamais plus de colonnes que de cellules', () => {
    assert.deepEqual(computeLayout(3, { ratio: 50 }), { columns: 3, rows: 1 });
  });
});

describe('safeColor', () => {
  const accepted = [
    '#fff', '#FFFFFF', '#00000080', 'red', 'transparent', 'rgb(0, 0, 0)', 'rgba(0,0,0,.5)', 'hsl(120 50% 50%)',
    'oklch(0.7 0.1 200)', 'var(--background-contrast-info)', 'var(--x, #fff)', 'var(--x, rgba(0,0,0,.2))',
    '  #abc  ',
  ];
  const refused = [
    '', null, undefined, 'url(https://evil.example/x.png)', 'URL (x)', 'expression(alert(1))', 'red; background:url(x)',
    '#ff', '#gggggg', 'rgb(0,0,0) }', '<script>', 'var(--x, url(y))', 'var(--x, expression(1))', 'image-set("a.png" 1x)',
    'attr(data-x)', 'a\\62 c', 'var(x)', 'x'.repeat(201), 'calc(1px + 2px)', Object.create(null),
  ];
  for (const v of accepted) test(`accepte ${JSON.stringify(v)}`, () => assert.equal(safeColor(v), String(v).trim()));
  for (const v of refused) test(`refuse ${JSON.stringify(v)?.slice(0, 40)}`, () => assert.equal(safeColor(v), null));

  test('une valeur non textuelle ne lève pas d’exception', () => {
    assert.equal(safeColor({ toString: () => 'url(x)' }), null);
    assert.equal(safeColor(42), null);
    assert.equal(safeColor({ toString() { throw new Error('hostile'); } }), null);
  });

  // entrées construites pour provoquer des retours arrière en cascade (ReDoS) : 5000 cellules × 3
  // couleurs doivent rester très en dessous de la seconde (constat d'audit : 8 s avant correction)
  const hostile = [
    `var(--a,${' '.repeat(190)}!`, `var(--${'a'.repeat(80)},${'('.repeat(110)}`, `var(--a,${'x'.repeat(120)}!`,
    `var(${' '.repeat(190)}--a`, `var(--a${' '.repeat(180)},x`, `var(--a, rgba(${'1,'.repeat(60)}`, `rgb(${'1 '.repeat(98)}`,
  ];
  for (const h of hostile) {
    test(`temps de réponse borné (ReDoS) : ${JSON.stringify(h.slice(0, 24))}…`, () => {
      const start = performance.now();
      for (let i = 0; i < 15000; i++) safeColor(h);
      assert.ok(performance.now() - start < 500, `${(performance.now() - start).toFixed(0)} ms pour 15 000 appels`);
    });
  }

  test('var() imbriqué refusé', () => assert.equal(safeColor('var(--x, var(--y))'), null));
});

describe('dsfrTone', () => {
  test('chaque ton DSFR donne des jetons avec repli', () => {
    for (const tone of DSFR_TONES) {
      const t = dsfrTone(tone);
      assert.ok(t, tone);
      assert.match(t.fill, new RegExp(`^var\\(--background-contrast-${tone}, #[0-9a-f]{6}\\)$`));
      assert.match(t.fillHover, new RegExp(`^var\\(--background-contrast-${tone}-hover, #[0-9a-f]{6}\\)$`));
      assert.equal(safeColor(t.fill), t.fill, 'le jeton passe lui-même le filtre de couleurs');
    }
  });

  test('texte : default (système), mention (gris), label (illustratif)', () => {
    assert.match(dsfrTone('error').text, /^var\(--text-default-error,/);
    assert.match(dsfrTone('grey').text, /^var\(--text-mention-grey,/);
    assert.match(dsfrTone('blue-ecume').text, /^var\(--text-label-blue-ecume,/);
  });

  test('ton inconnu : null', () => {
    for (const v of ['rouge', '', null, undefined, '__proto__', 'constructor']) assert.equal(dsfrTone(v), null);
  });
});

describe('constantes', () => {
  test('les listes de tons sont cohérentes', () => {
    assert.deepEqual(DSFR_TONES, [...DSFR_SYSTEM_TONES, 'grey', ...DSFR_ILLUSTRATIVE_TONES]);
    assert.equal(new Set(DSFR_TONES).size, DSFR_TONES.length, 'pas de doublon');
  });

  test('chaque ton système et le gris ont un pictogramme existant', () => {
    for (const tone of [...DSFR_SYSTEM_TONES, 'grey']) assert.ok(SYMBOLS[TONE_SYMBOL[tone]], tone);
  });

  test('les pictogrammes sont des tracés SVG simples', () => {
    for (const d of Object.values(SYMBOLS)) assert.match(d, /^[MLml0-9.\s-]+$/);
  });

  test('HONEYCOMB_CSS et src/honeycomb-grid.css décrivent les mêmes sélecteurs', async () => {
    const { readFile } = await import('node:fs/promises');
    const file = await readFile(new URL('../../src/honeycomb-grid.css', import.meta.url), 'utf8');
    const selectors = (css) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}@]+)\{/g)]
      .map((m) => m[1].trim().replace(/\s+/g, ' ')).filter((s) => s.startsWith('.')));
    assert.deepEqual([...selectors(file)].sort(), [...selectors(HONEYCOMB_CSS)].sort());
  });
});
