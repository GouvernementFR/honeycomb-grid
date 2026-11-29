// Comportement de la librairie dans un vrai navigateur : rendu, accessibilité, clavier, survol,
// toucher, liens, sécurité. Page de test : tests/fixtures/module.html (charge dist/honeycomb-grid.js).
import { test, expect } from '@playwright/test';

const cell = (page, host, i) => page.locator(`#${host} .hc-cell[data-index="${i}"]`);
const activeIndex = (page) => page.evaluate(() => document.activeElement?.getAttribute('data-index'));

/** Ouvre la page de test et crée des grilles : make = { a: options, b: options }. */
async function setup(page, make = {}) {
  const warnings = [];
  page.on('console', (m) => { if (m.type() === 'warning') warnings.push(m.text()); });
  await page.goto('/tests/fixtures/module.html');
  await page.waitForFunction(() => window.libReady);
  await page.evaluate((make) => {
    window.events = [];
    window.grids = {};
    for (const [id, opts] of Object.entries(make)) {
      const g = new window.lib.HoneycombGrid(`#${id}`, opts);
      for (const type of ['hover', 'select', 'open']) {
        g.on(type, (i, c, e) => window.events.push({ grid: id, type, i, label: c?.label ?? null, prevented: !!e?.defaultPrevented }));
      }
      window.grids[id] = g;
    }
  }, make);
  return { warnings, events: () => page.evaluate(() => window.events) };
}

const cells = (n, extra = () => ({})) => Array.from({ length: n }, (_, i) => ({ label: i + 1, ...extra(i) }));

test.describe('rendu', () => {
  test('une alvéole par cellule, dans un groupe nommé', async ({ page }) => {
    await setup(page, { a: { cells: cells(30), ariaLabel: 'Résultats' } });
    const svg = page.locator('#a svg.hc-grid');
    await expect(svg).toHaveAttribute('role', 'group');
    await expect(svg).toHaveAttribute('aria-label', 'Résultats');
    await expect(page.locator('#a .hc-cell')).toHaveCount(30);
    const { columns, rows } = await page.evaluate(() => ({ columns: grids.a.columns, rows: grids.a.rows }));
    expect(columns * rows).toBeGreaterThanOrEqual(30);
  });

  test('setCount, setCell et getCell', async ({ page }) => {
    await setup(page, { a: { cells: cells(10) } });
    await page.evaluate(() => grids.a.setCount(15));
    await expect(page.locator('#a .hc-cell')).toHaveCount(15);
    await page.evaluate(() => grids.a.setCell(2, { tone: 'error' }));
    await expect(cell(page, 'a', 2)).toHaveAttribute('aria-label', '3, échec');
    const isolated = await page.evaluate(() => { const c = grids.a.getCell(2); c.label = 'modifié'; return grids.a.getCell(2).label; });
    expect(isolated).toBe(3);
  });

  test('maxCount borne le nombre de cellules', async ({ page }) => {
    const { warnings } = await setup(page, { a: { count: 100, maxCount: 50 } });
    await expect(page.locator('#a .hc-cell')).toHaveCount(50);
    expect(warnings.join('\n')).toContain('maxCount');
  });

  test('responsive : moins de colonnes quand le conteneur rétrécit', async ({ page }) => {
    await setup(page, { a: { count: 60, ratio: 4, cellWidth: 48 } });
    const before = await page.evaluate(() => grids.a.columns);
    await page.evaluate(() => { document.getElementById('a').style.width = '200px'; });
    await expect.poll(() => page.evaluate(() => grids.a.columns)).toBeLessThan(before);
    await expect(page.locator('#a .hc-cell')).toHaveCount(60);
  });

  test('cellWidth donne la largeur exacte d’une cellule', async ({ page }) => {
    await setup(page, { a: { count: 10, cellWidth: 70, responsive: false } });
    // géométrie du polygone (getBBox) × échelle d'affichage, hors épaisseur du contour :
    // getBoundingClientRect inclut le contour sous Firefox, pas sous Chromium
    const width = await page.locator('#a .hc-hex').first().evaluate((e) => e.getBBox().width * e.getScreenCTM().a);
    expect(width).toBeGreaterThan(69.5);
    expect(width).toBeLessThan(70.5);
  });

  test('wrapToContainer supprime l’ascenseur horizontal', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      const host = document.getElementById('a'); host.style.width = '400px'; host.style.overflowX = 'auto';
      const g = new window.lib.HoneycombGrid(host, { count: 96, cellWidth: 80, responsive: false, wrapToContainer: true });
      return { columns: g.columns, overflow: host.scrollWidth > host.clientWidth };
    });
    expect(r.overflow).toBe(false);
    expect(r.columns).toBeLessThanOrEqual(4);
  });

  test('à 320 px, les cellules restent lisibles (≥ 40 px) et la page ne défile pas', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await setup(page);
    const r = await page.evaluate(() => {
      const host = document.getElementById('a'); host.style.width = 'auto';
      new window.lib.HoneycombGrid(host, { count: 96, cellWidth: 48 });
      return {
        cell: document.querySelector('#a .hc-hex').getBoundingClientRect().width,
        pageScroll: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    expect(r.cell).toBeGreaterThanOrEqual(39.5);
    expect(r.pageScroll).toBe(false);
  });

  test('destroy retire la grille, l’infobulle et les écouteurs', async ({ page }) => {
    const { events } = await setup(page, { a: { cells: cells(5) } });
    await cell(page, 'a', 1).hover();
    await expect(page.locator('.hc-tooltip')).toHaveCount(1);
    await page.evaluate(() => grids.a.destroy());
    await expect(page.locator('#a')).toBeEmpty();
    await expect(page.locator('.hc-tooltip')).toHaveCount(0);
    const count = (await events()).length;
    await page.keyboard.press('Escape');
    expect((await events()).length).toBe(count);
  });
});

test.describe('accessibilité', () => {
  test('nom accessible : « libellé, statut », title prioritaire', async ({ page }) => {
    await setup(page, { a: { cells: [
      { label: 1, tone: 'success' }, { label: 2, tone: 'error' }, { label: 3, tone: 'warning', status: 'instable' },
      { label: 4, title: 'Test 4 : ignoré' }, {},
    ] } });
    await expect(cell(page, 'a', 0)).toHaveAttribute('aria-label', '1, succès');
    await expect(cell(page, 'a', 1)).toHaveAttribute('aria-label', '2, échec');
    await expect(cell(page, 'a', 2)).toHaveAttribute('aria-label', '3, instable');
    await expect(cell(page, 'a', 3)).toHaveAttribute('aria-label', 'Test 4 : ignoré');
    await expect(cell(page, 'a', 4)).toHaveAttribute('aria-label', 'Cellule 5');
  });

  test('libellé et pictogramme masqués aux technologies d’assistance', async ({ page }) => {
    await setup(page, { a: { cells: [{ label: 1, tone: 'error' }] } });
    await expect(cell(page, 'a', 0).locator('.hc-label')).toHaveAttribute('aria-hidden', 'true');
    await expect(cell(page, 'a', 0).locator('.hc-symbol')).toHaveAttribute('aria-hidden', 'true');
    await expect(cell(page, 'a', 0).locator('.hc-symbol')).toHaveAttribute('d', /.+/);
  });

  test('sans lien : rôle bouton ; avec lien : vrai lien', async ({ page }) => {
    await setup(page, { a: { cells: [{ label: 1 }, { label: 2, href: '#t-2' }] } });
    await expect(cell(page, 'a', 0)).toHaveAttribute('role', 'button');
    await expect(cell(page, 'a', 0)).not.toHaveAttribute('href', /.*/);
    await expect(cell(page, 'a', 1)).toHaveAttribute('href', '#t-2');
    await expect(cell(page, 'a', 1)).not.toHaveAttribute('role', /.*/);
  });

  test('nouvelle fenêtre annoncée et protégée', async ({ page }) => {
    await setup(page, { a: { cells: [{ label: 1, href: '/t/1' }], linkTarget: '_blank' } });
    await expect(cell(page, 'a', 0)).toHaveAttribute('aria-label', '1 (nouvelle fenêtre)');
    await expect(cell(page, 'a', 0)).toHaveAttribute('target', '_blank');
    await expect(cell(page, 'a', 0)).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('consigne clavier et description reliées par aria-describedby', async ({ page }) => {
    await setup(page, { a: { count: 4, describedBy: 'desc' } });
    const ids = (await page.locator('#a svg').getAttribute('aria-describedby')).split(' ');
    expect(ids).toContain('desc');
    const hint = page.locator(`[id="${ids[0]}"]`);
    await expect(hint).toHaveText(/flèches/);
  });

  test('Tab atteint directement la première alvéole, sans arrêt sur le SVG', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari ne tabule pas vers les liens par défaut');
    await setup(page, { a: { count: 4 } });
    await page.keyboard.press('Tab');
    expect(await activeIndex(page)).toBe('0');
  });

  test('l’anneau de focus reste visible quand l’alvéole passe au premier plan', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari ne tabule pas vers les liens par défaut');
    await setup(page, { a: { count: 6 } });
    await page.keyboard.press('Tab');
    await page.keyboard.press('ArrowRight'); // l'alvéole 1 est mise au premier plan
    expect(await activeIndex(page)).toBe('1');
    await expect(cell(page, 'a', 1).locator('.hc-focus')).not.toHaveCSS('display', 'none');
  });

  test('une seule alvéole dans l’ordre de tabulation', async ({ page }) => {
    await setup(page, { a: { count: 20 } });
    await expect(page.locator('#a .hc-cell[tabindex="0"]')).toHaveCount(1);
    await page.evaluate(() => grids.a.focus(7));
    await expect(page.locator('#a .hc-cell[tabindex="0"]')).toHaveCount(1);
    await expect(cell(page, 'a', 7)).toHaveAttribute('tabindex', '0');
  });
});

test.describe('clavier', () => {
  test('flèches, Origine et Fin déplacent le focus', async ({ page }) => {
    await setup(page, { a: { count: 40, ratio: 2 } });
    const columns = await page.evaluate(() => grids.a.columns);
    await page.evaluate(() => grids.a.focus(0));
    await page.keyboard.press('ArrowRight');
    expect(await activeIndex(page)).toBe('1');
    await page.keyboard.press('ArrowDown');
    expect(await activeIndex(page)).toBe(String(1 + columns));
    await page.keyboard.press('ArrowLeft');
    expect(await activeIndex(page)).toBe(String(columns));
    await page.keyboard.press('ArrowUp');
    expect(await activeIndex(page)).toBe('0');
    await page.keyboard.press('ArrowUp'); // bord : reste en place
    expect(await activeIndex(page)).toBe('0');
    await page.keyboard.press('End');
    expect(await activeIndex(page)).toBe('39');
    await page.keyboard.press('Home');
    expect(await activeIndex(page)).toBe('0');
  });

  test('Entrée émet « open » et suit le lien', async ({ page }) => {
    const { events } = await setup(page, { a: { cells: cells(5, (i) => ({ href: `#cell-${i + 1}` })) } });
    await page.evaluate(() => grids.a.focus(2));
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#cell-3');
    expect((await events()).filter((e) => e.type === 'open')).toEqual([{ grid: 'a', type: 'open', i: 2, label: 3, prevented: false }]);
  });

  test('un écouteur « open » peut empêcher la navigation (routeur)', async ({ page }) => {
    await setup(page, { a: { cells: cells(5, (i) => ({ href: `#cell-${i + 1}` })) } });
    await page.evaluate(() => grids.a.on('open', (_i, _c, e) => e.preventDefault()));
    await page.evaluate(() => grids.a.focus(1));
    await page.keyboard.press('Enter');
    await page.keyboard.press(' ');
    expect(await page.evaluate(() => location.hash)).toBe('');
  });

  test('le focus clavier met l’alvéole en évidence et affiche l’infobulle', async ({ page }) => {
    await setup(page, { a: { cells: cells(5, (i) => ({ title: `Test ${i + 1}` })) } });
    await page.evaluate(() => grids.a.focus(3));
    await expect(cell(page, 'a', 3)).toHaveClass(/hc-active/);
    await expect(page.locator('.hc-tooltip.hc-show')).toHaveText('Test 4');
  });
});

test.describe('survol et infobulle', () => {
  test.beforeEach(({ isMobile }) => test.skip(isMobile, 'survol à la souris'));

  test('le survol émet « hover » et affiche une infobulle reliée', async ({ page }) => {
    const { events } = await setup(page, { a: { cells: cells(10, (i) => ({ title: `Test ${i + 1}` })) } });
    await cell(page, 'a', 4).hover();
    const tip = page.locator('.hc-tooltip.hc-show');
    await expect(tip).toHaveText('Test 5');
    await expect(tip).toHaveAttribute('role', 'tooltip');
    const tipId = await tip.getAttribute('id');
    await expect(cell(page, 'a', 4)).toHaveAttribute('aria-describedby', tipId);
    await expect(cell(page, 'a', 4)).toHaveClass(/hc-active/);
    expect((await events()).some((e) => e.type === 'hover' && e.i === 4)).toBe(true);
  });

  test('Échap referme l’infobulle sans déplacer le pointeur (WCAG 1.4.13)', async ({ page }) => {
    await setup(page, { a: { cells: cells(10, (i) => ({ title: `Test ${i + 1}` })) } });
    await cell(page, 'a', 2).hover();
    await expect(page.locator('.hc-tooltip.hc-show')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.hc-tooltip.hc-show')).toHaveCount(0);
  });

  test('l’infobulle reste affichée quand on la survole (WCAG 1.4.13)', async ({ page }) => {
    await setup(page, { a: { cells: cells(10, (i) => ({ title: `Test ${i + 1}` })) } });
    await cell(page, 'a', 5).hover();
    const tip = page.locator('.hc-tooltip.hc-show');
    await expect(tip).toBeVisible();
    await tip.hover();
    await page.waitForTimeout(400); // au-delà du délai de grâce de 300 ms
    await expect(tip).toBeVisible();
  });

  test('tooltip: false n’affiche aucune infobulle ; « native » utilise <title>', async ({ page }) => {
    await setup(page, { a: { cells: cells(3, () => ({ title: 'T' })), tooltip: false }, b: { cells: cells(3, () => ({ title: 'Natif' })), tooltip: 'native' } });
    await cell(page, 'a', 1).hover();
    await expect(page.locator('.hc-tooltip.hc-show')).toHaveCount(0);
    await expect(cell(page, 'b', 1).locator('title')).toHaveText('Natif');
  });

  test('survol synchronisé entre deux grilles, infobulle sur la seule grille survolée', async ({ page }) => {
    await setup(page, { a: { cells: cells(20) }, b: { cells: cells(20) } });
    await page.evaluate(() => { window.unsync = window.lib.HoneycombGrid.sync(grids.a, grids.b); });
    await cell(page, 'a', 5).hover();
    await expect(cell(page, 'b', 5)).toHaveClass(/hc-active/);
    await expect(page.locator('.hc-tooltip.hc-show')).toHaveCount(1);
    await page.evaluate(() => window.unsync());
    await cell(page, 'a', 8).hover();
    await expect(cell(page, 'b', 8)).not.toHaveClass(/hc-active/);
  });

  test('estompage des autres alvéoles : le texte garde son contraste', async ({ page }) => {
    await setup(page, { a: { cells: cells(6, () => ({ tone: 'success' })) } });
    await cell(page, 'a', 0).hover();
    await expect(cell(page, 'a', 3).locator('.hc-inner')).toHaveCSS('opacity', '1');
    const fillOpacity = await cell(page, 'a', 3).locator('.hc-hex').evaluate((e) => Number(getComputedStyle(e).fillOpacity));
    expect(fillOpacity).toBeLessThan(1);
  });

  test('plusieurs groupes de synchronisation restent indépendants', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      const G = Array.from({ length: 5 }, () => {
        const d = document.createElement('div'); document.body.append(d);
        return new window.lib.HoneycombGrid(d, { count: 10 });
      });
      window.lib.HoneycombGrid.sync(G[0], G[1], G[2]);
      window.lib.HoneycombGrid.sync(G[3], G[4]);
      G[1]._setActive(4, true); // survol simulé sur la 2e grille du premier groupe
      return G.map((g) => g.activeIndex);
    });
    expect(r).toEqual([4, 4, 4, null, null]);
  });

  test('clic souris : ouverture directe', async ({ page }) => {
    const { events } = await setup(page, { a: { cells: cells(5) } });
    await cell(page, 'a', 1).click();
    expect((await events()).filter((e) => e.type === 'open').map((e) => e.i)).toEqual([1]);
  });
});

test.describe('toucher', () => {
  test('interaction « tap » : 1er appui sélectionne, 2e ouvre', async ({ page }) => {
    const { events } = await setup(page, { a: { cells: cells(5), interaction: 'tap' } });
    await cell(page, 'a', 2).click();
    expect((await events()).filter((e) => e.type !== 'hover').map((e) => e.type)).toEqual(['select']);
    await cell(page, 'a', 2).click();
    expect((await events()).filter((e) => e.type !== 'hover').map((e) => e.type)).toEqual(['select', 'open']);
  });

  test('écran tactile : le 1er toucher ne suit pas le lien, le 2e oui @touch', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'écran tactile uniquement');
    const { events } = await setup(page, { a: { cells: cells(5, (i) => ({ href: `#t-${i + 1}` })) } });
    // toucher direct au centre de l'alvéole : comme un doigt, sans les nouvelles tentatives de
    // locator.tap() (qui peuvent déplacer la souris virtuelle pendant l'animation d'agrandissement)
    const box = await cell(page, 'a', 3).boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.touchscreen.tap(x, y);
    await expect(cell(page, 'a', 3)).toHaveClass(/hc-active/);
    expect(await page.evaluate(() => location.hash)).toBe('');
    expect((await events()).some((e) => e.type === 'select' && e.i === 3)).toBe(true);
    await page.waitForTimeout(400); // délai réaliste entre deux touchers
    await page.touchscreen.tap(x, y);
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#t-4');
  });

  test('écran tactile : toucher en dehors retire la sélection @touch', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'écran tactile uniquement');
    await setup(page, { a: { cells: cells(5) } });
    await cell(page, 'a', 1).tap();
    await expect(cell(page, 'a', 1)).toHaveClass(/hc-active/);
    await page.locator('#desc').tap();
    await expect(cell(page, 'a', 1)).not.toHaveClass(/hc-active/);
  });
});

test.describe('sécurité', () => {
  const blocked = [
    'javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'java\tscript:alert(1)', '\u0001javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)', 'blob:https://x/y', 'file:///etc/passwd',
  ];

  test('protocoles dangereux refusés, même s’ils sont autorisés par erreur', async ({ page }) => {
    const { warnings } = await setup(page, { a: {
      cells: blocked.map((href, i) => ({ label: i + 1, href })),
      allowedProtocols: ['http:', 'https:', 'javascript:', 'data:'], allowedOrigins: null,
    } });
    for (let i = 0; i < blocked.length; i++) await expect(cell(page, 'a', i)).not.toHaveAttribute('href', /.*/);
    expect(warnings.join('\n')).toContain('lien refusé');
  });

  test('safeHref : liens relatifs admis, autres origines filtrées', async ({ page }) => {
    await setup(page);
    const results = await page.evaluate(() => {
      const { safeHref } = window.lib;
      return {
        relative: safeHref('/tests/1'),
        hash: safeHref('#x'),
        https: safeHref('https://autre.exemple/a'),
        otherOriginRefused: safeHref('https://autre.exemple/a', undefined, ['self']),
        otherOriginAllowed: safeHref('https://autre.exemple/a', undefined, ['https://autre.exemple']),
        self: safeHref(`${location.origin}/x`, undefined, ['self']),
        js: safeHref('javascript:alert(1)', ['javascript:']),
        tooLong: safeHref(`/${'a'.repeat(5000)}`),
        tricky: ['//evil.example', '/\\evil.example', 'https:evil.example', `${location.origin}@evil.example`]
          .filter((h) => safeHref(h, ['http:', 'https:'], ['self']) !== null),
      };
    });
    expect(results).toEqual({
      relative: '/tests/1', hash: '#x', https: 'https://autre.exemple/a', otherOriginRefused: null,
      otherOriginAllowed: 'https://autre.exemple/a', self: `${new URL(page.url()).origin}/x`, js: null, tooLong: null, tricky: [],
    });
  });

  test('test différentiel : aucun lien accepté que le navigateur résoudrait ailleurs', async ({ page }) => {
    await setup(page);
    const bypass = await page.evaluate(() => {
      const seeds = ['javascript:x', 'JaVaScRiPt:x', 'java\tscript:x', '//evil.example', '/\\evil.example', '\\\\evil.example',
        'https:evil.example', `${location.origin}@evil.example`, 'https://evil.example', '/ok', 'ok', '#a', `${location.origin}/ok`, 'data:x', 'vbscript:x'];
      const chars = ['j', 'a', 'v', 's', ':', '/', '\\', '\t', '\n', ' ', '\u0000', '%', '@', '.', '#'];
      let seed = 7; const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; }; // déterministe
      const cases = [...seeds];
      for (let k = 0; k < 4000; k++) {
        const x = seeds[rnd(seeds.length)].split('');
        for (let o = 0; o < 1 + rnd(3); o++) {
          const p = rnd(x.length + 1); const t = rnd(3);
          if (t === 0) x.splice(p, 0, chars[rnd(chars.length)]); else if (t === 1) x.splice(p, 1); else x[p] = chars[rnd(chars.length)];
        }
        cases.push(x.join(''));
      }
      const a = document.createElement('a'); const found = [];
      for (const c of cases) {
        if (window.lib.safeHref(c, ['http:', 'https:'], ['self']) === null) continue;
        a.setAttribute('href', c);
        if (!['http:', 'https:'].includes(a.protocol) || a.origin !== location.origin) found.push(c);
      }
      return found;
    });
    expect(bypass).toEqual([]);
  });

  test('liens piégés : rien n’est exécuté, ni au clic ni au clavier', async ({ page }) => {
    await setup(page);
    await page.evaluate(() => {
      window.pw = 0;
      new window.lib.HoneycombGrid('#a', { cells: [
        { label: 1, href: 'javascript:window.pw++' }, { label: 2, href: ' JaVa\tScRiPt:window.pw++' },
        { label: 3, href: 'data:text/html,<script>parent.pw++</script>' }, { label: 4, href: '//evil.example' },
      ] });
    });
    for (let i = 0; i < 4; i++) await cell(page, 'a', i).click();
    await page.evaluate(() => document.querySelector('#a .hc-cell[data-index="0"]').focus());
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => window.pw)).toBe(0);
    await expect(page.locator('#a .hc-cell[href]')).toHaveCount(0);
    expect(page.url()).toContain('/tests/fixtures/module.html');
  });

  test('liens vers une autre origine refusés par défaut, autorisés explicitement avec rel=noopener', async ({ page }) => {
    await setup(page, {
      a: { cells: [{ label: 1, href: 'https://autre.exemple/x' }] },
      b: { cells: [{ label: 1, href: 'https://autre.exemple/x' }], allowedOrigins: ['self', 'https://autre.exemple'] },
    });
    await expect(cell(page, 'a', 0)).not.toHaveAttribute('href', /.*/);
    await expect(cell(page, 'b', 0)).toHaveAttribute('href', 'https://autre.exemple/x');
    await expect(cell(page, 'b', 0)).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('libellés, titres et infobulles insérés comme texte, jamais comme HTML', async ({ page }) => {
    const payload = '<img src=x onerror="window.pwned=1">';
    await setup(page, { a: { cells: [{ label: payload, title: payload, tooltip: payload }] } });
    await page.evaluate(() => grids.a.focus(0));
    await expect(page.locator('.hc-tooltip.hc-show')).toHaveText(payload);
    await expect(page.locator('img')).toHaveCount(0);
    expect(await page.evaluate(() => window.pwned)).toBeUndefined();
    await expect(cell(page, 'a', 0)).toHaveAttribute('aria-label', payload);
  });

  test('couleurs dangereuses refusées, repli sur le ton', async ({ page }) => {
    const { warnings } = await setup(page, { a: { cells: [
      { label: 1, tone: 'error', fill: 'url(https://evil.example/x)' },
      { label: 2, fill: 'red;background:url(x)', textColor: 'expression(alert(1))' },
    ], borderColor: 'url(x)' } });
    for (const i of [0, 1]) {
      const style = await cell(page, 'a', i).getAttribute('style');
      expect(style).not.toMatch(/url|expression/i);
    }
    expect(await page.locator('#a svg').getAttribute('style')).not.toMatch(/url\(/i);
    expect(warnings.join('\n')).toContain('refusée');
  });

  test('couleurs refusées : aucune requête réseau émise', async ({ page }) => {
    const requests = [];
    page.on('request', (req) => { if (req.url().includes('exfil')) requests.push(req.url()); });
    await setup(page);
    const accepted = await page.evaluate(() => {
      const bad = ['url(/exfil-1)', 'URL(/exfil-2)', 'u\\rl(/exfil-3)', 'var(--a, url(/exfil-4))', 'red;}*{display:none',
        'expression(alert(1))', 'image-set("/exfil-5" 1x)', 'attr(data-x)'];
      new window.lib.HoneycombGrid('#a', { borderColor: 'url(/exfil-6)', cells: bad.map((c) => ({ fill: c, textColor: c, fillHover: c })) });
      return bad.filter((c) => window.lib.safeColor(c) !== null);
    });
    await page.locator('#a .hc-cell').first().hover();
    await page.waitForTimeout(300);
    expect(accepted).toEqual([]);
    expect(requests).toEqual([]);
  });

  test('options et cellules issues de JSON non fiable : pas de pollution', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      const g = new window.lib.HoneycombGrid('#a', JSON.parse('{"count":2,"__proto__":{"polluted":1},"highlight":{"__proto__":{"x":1}},"cells":[{"label":1,"__proto__":{"href":"javascript:1"}}]}'));
      return {
        global: ({}).polluted === 1 || ({}).x === 1,
        protoChanged: Object.getPrototypeOf(g.options) !== Object.prototype,
        href: document.querySelector('#a .hc-cell').getAttribute('href'),
      };
    });
    expect(r).toEqual({ global: false, protoChanged: false, href: null });
  });

  test('DOM clobbering : la grille fonctionne malgré des éléments nommés hostiles', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      const ce = document.createElement.bind(document);
      for (const n of ['baseURI', 'createElement', 'createElementNS', 'addEventListener', 'querySelector', 'head', 'body', 'activeElement']) {
        const img = ce('img'); img.setAttribute('name', n); document.documentElement.append(img);
      }
      const g = new window.lib.HoneycombGrid(document.getElementById('a'), { cells: [{ label: 1, href: '/x', tooltip: 't' }] });
      g._setActive(0, true);
      return {
        href: document.getElementsByClassName('hc-cell')[0].getAttribute('href'),
        tooltip: document.getElementsByClassName('hc-tooltip')[0]?.getClientRects().length > 0,
        style: document.querySelectorAll('style#hc-grid-styles').length,
      };
    });
    expect(r).toEqual({ href: '/x', tooltip: true, style: 1 });
  });

  test('types exotiques et nombre de cellules démesuré : ni plantage ni gel', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      const start = performance.now();
      const big = new window.lib.HoneycombGrid('#a', { count: 1e9 });
      const bigCells = document.querySelectorAll('#a .hc-cell').length;
      const ms = performance.now() - start;
      big.destroy();
      let exotic = 'ok';
      try {
        new window.lib.HoneycombGrid('#a', { ratio: Symbol('r'), cells: [{ tone: Symbol('x'), label: 10n, title: { toString() { throw new Error('x'); } } }] }).destroy();
      } catch (err) { exotic = String(err); }
      return { bigCells, fast: ms < 5000, exotic };
    });
    expect(r).toEqual({ bigCells: 5000, fast: true, exotic: 'ok' });
  });

  test('pollution d’Object.prototype sans effet', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      const polluted = { href: 'javascript:alert(1)', injectStyles: false, title: 'pollué', tone: 'error', tooltipContent: () => 'pollué' };
      Object.assign(Object.prototype, polluted);
      try {
        const g = new window.lib.HoneycombGrid('#a', { cells: [{ label: 1 }, { label: 2 }] });
        const a = document.querySelector('#a .hc-cell');
        return { href: a.getAttribute('href'), label: a.getAttribute('aria-label'), style: !!document.getElementById('hc-grid-styles'), count: g.count };
      } finally {
        for (const k of Object.keys(polluted)) delete Object.prototype[k];
      }
    });
    expect(r).toEqual({ href: null, label: '1', style: true, count: 2 });
  });

  test('options inconnues ignorées avec un avertissement', async ({ page }) => {
    const { warnings } = await setup(page, { a: { count: 3, inconnue: 1 } });
    await page.evaluate(() => grids.a.setOptions(JSON.parse('{"__proto__": {"x": 1}, "constructor": 1}')));
    expect(warnings.join('\n')).toContain('option inconnue ignorée « inconnue »');
    expect(await page.evaluate(() => ({}).x)).toBeUndefined();
  });

  test('un écouteur qui plante n’empêche pas les autres', async ({ page }) => {
    await setup(page, { a: { cells: cells(3) } });
    const r = await page.evaluate(() => {
      const seen = [];
      grids.a.on('open', () => { throw new Error('bug applicatif'); });
      grids.a.on('open', (i) => seen.push(i));
      grids.a.focus(1);
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      return seen;
    });
    expect(r).toEqual([1]);
  });

  test('valeurs numériques extrêmes bornées sans planter', async ({ page }) => {
    await setup(page, { a: { count: '7', ratio: Infinity, cellWidth: -5, gap: 1e9, maxColumns: 'abc', fontSize: NaN } });
    await expect(page.locator('#a .hc-cell')).toHaveCount(7);
  });
});

test.describe('sécurité : constats de l’audit', () => {
  test('écouteurs et tooltipContent reçoivent le lien filtré, jamais le lien refusé', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      const seen = [];
      const g = new window.lib.HoneycombGrid('#a', {
        cells: [{ label: 1, href: 'javascript:alert(1)' }, { label: 2, href: 'https://evil.example/phish' }, { label: 3, href: '/ok' }],
        tooltipContent: (c, i) => { seen.push(['tip', i, c.href ?? null]); return 'x'; },
      });
      g.on('open', (i, c) => seen.push(['open', i, c.href ?? null]));
      for (const i of [0, 1, 2]) { g.focus(i); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }
      return { seen, raw: g.getCell(0).href };
    });
    expect(r.seen.filter(([t]) => t === 'open')).toEqual([['open', 0, null], ['open', 1, null], ['open', 2, '/ok']]);
    expect(r.seen.filter(([t]) => t === 'tip').map(([, , h]) => h)).toEqual([null, null, '/ok']);
    expect(r.raw).toBe('javascript:alert(1)'); // getCell rend la donnée brute (documenté)
  });

  test('une balise <base> injectée ne fait pas passer un autre domaine pour « self »', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      const base = document.createElement('base'); base.href = 'https://evil.example/'; document.body.append(base);
      new window.lib.HoneycombGrid('#a', { cells: [{ label: 1, href: 'https://evil.example/phish' }, { label: 2, href: '/login' }] });
      return [...document.querySelectorAll('#a .hc-cell')].map((n) => n.getAttribute('href'));
    });
    expect(r).toEqual([null, null]);
  });

  test('chemins en « // » et origines opaques refusés', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      const { safeHref } = window.lib;
      return [
        safeHref('/..//evil.example', undefined, ['self']), safeHref('%2e%2e/%2e%2e//evil.example', undefined, ['self']),
        safeHref('https://autre.exemple/', undefined, ['mailto:x']), safeHref('/ok', undefined, ['self']),
      ];
    });
    expect(r).toEqual([null, null, null, '/ok']);
  });

  test('pollution d’Object.prototype : ni infobulle, ni nom, ni lien hérités', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      const P = Object.prototype;
      Object.assign(P, { tooltip: 'POLLUÉ', title: 'POLLUÉ', label: 'POLLUÉ', href: '/detourne', count: 99 });
      try {
        const g = new window.lib.HoneycombGrid('#a', { count: 3, cells: [{ label: 1 }] });
        g.focus(0);
        const cells = [...document.querySelectorAll('#a .hc-cell')];
        return {
          count: cells.length,
          tip: document.querySelector('.hc-tooltip.hc-show')?.textContent ?? null,
          names: cells.map((n) => n.getAttribute('aria-label')).sort(),
          hrefs: cells.map((n) => n.getAttribute('href')),
        };
      } finally { for (const k of ['tooltip', 'title', 'label', 'href', 'count']) delete P[k]; }
    });
    expect(r).toEqual({ count: 3, tip: '1', names: ['1', 'Cellule 2', 'Cellule 3'], hrefs: [null, null, null] });
  });

  test('constructeur en échec : aucun SVG ni écouteur global orphelin', async ({ page }) => {
    await setup(page);
    const r = await page.evaluate(() => {
      let error = null;
      try { new window.lib.HoneycombGrid('#a', { cells: [{ get label() { throw new Error('hostile'); } }] }); } catch (e) { error = e.message; }
      return { error, svgs: document.querySelectorAll('svg.hc-grid').length, hints: document.querySelectorAll('.hc-sr-only').length };
    });
    expect(r).toEqual({ error: 'hostile', svgs: 0, hints: 0 });
  });

  test('focus() et highlight() ignorent les index non entiers ou hostiles', async ({ page }) => {
    await setup(page, { a: { count: 5 } });
    const r = await page.evaluate(() => {
      const errors = [];
      for (const v of ['__proto__', 'constructor', 'length', 1.5, NaN, -1, 99, {}]) {
        try { grids.a.focus(v); grids.a.highlight(v); } catch (e) { errors.push(`${String(v)} : ${e.message}`); }
      }
      grids.a.highlight('2');
      return { errors, active: grids.a.activeIndex };
    });
    expect(r).toEqual({ errors: [], active: 2 });
  });

  test('maxCount plafonné à 20 000, même par une option hostile', async ({ page }) => {
    const { warnings } = await setup(page, { a: { count: 30000, maxCount: 1e9, responsive: false, tooltip: false } });
    await expect(page.locator('#a .hc-cell')).toHaveCount(20000);
    expect(warnings.join('\n')).toContain('maxCount = 20000');
  });

  test('« _BLANK » est annoncé comme une nouvelle fenêtre', async ({ page }) => {
    await setup(page, { a: { cells: [{ label: 1, href: '/t' }], linkTarget: '_BLANK' } });
    await expect(cell(page, 'a', 0)).toHaveAttribute('aria-label', '1 (nouvelle fenêtre)');
    await expect(cell(page, 'a', 0)).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('infobulle texte limitée à 500 caractères', async ({ page }) => {
    await setup(page, { a: { cells: [{ label: 1, tooltip: 'x'.repeat(5000) }] } });
    await page.evaluate(() => grids.a.focus(0));
    expect((await page.locator('.hc-tooltip.hc-show').textContent()).length).toBe(500);
  });

  test('version standalone : un DOM « clobberé » n’empêche pas le chargement', async ({ page }) => {
    await page.goto('/tests/fixtures/standalone-clobber.html');
    expect(await page.evaluate(() => window.loaded)).toBe('function');
    await expect(page.locator('#a .hc-cell')).toHaveCount(3);
  });
});

test.describe('CSP', () => {
  test('une seule feuille de style injectée, avec le nonce fourni', async ({ page }) => {
    await setup(page, { a: { count: 3, cspNonce: 'n0nce' }, b: { count: 3 } });
    await expect(page.locator('style#hc-grid-styles')).toHaveCount(1);
    expect(await page.evaluate(() => document.getElementById('hc-grid-styles').nonce)).toBe('n0nce');
  });

  test('injectStyles: false n’injecte aucun style', async ({ page }) => {
    await setup(page, { a: { count: 3, injectStyles: false } });
    await expect(page.locator('style#hc-grid-styles')).toHaveCount(0);
  });

  test('un élément id="hc-grid-styles" de la page ne remplace pas la feuille', async ({ page }) => {
    await setup(page);
    const n = await page.evaluate(() => {
      const fake = document.createElement('div'); fake.id = 'hc-grid-styles'; document.body.append(fake);
      new window.lib.HoneycombGrid('#a', { count: 2 });
      return document.querySelectorAll('style#hc-grid-styles').length;
    });
    expect(n).toBe(1);
  });
});

test('version standalone : script classique, mêmes exports', async ({ page }) => {
  await page.goto('/tests/fixtures/standalone.html');
  await expect(page.locator('#a .hc-cell')).toHaveCount(12);
  await expect(page.locator('#a svg')).toHaveAttribute('aria-label', 'Grille standalone');
  await page.goto('/tests/fixtures/module.html');
  await page.waitForFunction(() => window.libReady);
  const esm = await page.evaluate(() => Object.keys(window.lib).sort());
  await page.goto('/tests/fixtures/standalone.html');
  const umd = await page.evaluate(() => window.exportsList);
  for (const name of esm) expect(umd).toContain(name);
});
