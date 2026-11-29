// Composant React <Honeycomb> dans une application react-dsfr (tests/react/app.tsx, construite par
// tests/global-setup.js), servie sous CSP stricte avec Trusted Types.
import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { settle } from './helpers.js';

const require = createRequire(import.meta.url);

test.describe('composant React (react-dsfr)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.__violations = [];
      document.addEventListener('securitypolicyviolation', (e) => window.__violations.push(`${e.violatedDirective} ${e.sourceFile}`));
    });
    await page.goto('/tests/react/');
    await page.waitForSelector('#h .hc-cell');
  });

  test('montage en mode strict, synchronisation par groupe, thème sombre', async ({ page }) => {
    await expect(page.locator('svg.hc-grid')).toHaveCount(4); // StrictMode : aucun doublon
    await page.hover('#a .hc-cell[data-index="3"]');
    await expect(page.locator('#b .hc-cell.hc-active')).toHaveAttribute('data-index', '3');
    await expect(page.locator('#c .hc-cell.hc-active')).toHaveCount(0); // autre groupe
    await expect(page.locator('.hc-tooltip.hc-show .fr-badge--error')).toHaveText(/Test 4/i);
    const fill = () => page.evaluate(() => getComputedStyle(document.querySelector('#a .hc-hex')).getPropertyValue('fill'));
    await page.mouse.move(1, 1);
    await settle(page);
    const before = await fill();
    await page.click('#dark');
    await expect(page.locator('html')).toHaveAttribute('data-fr-theme', 'dark');
    await settle(page); // les alvéoles changent de couleur par une transition
    expect(await fill()).not.toBe(before);
  });

  test('onNavigate sans rechargement de la page', async ({ page }) => {
    await page.click('#a .hc-cell[data-index="4"]');
    expect(await page.evaluate(() => window.navs)).toEqual(['/tests/5']);
    await expect(page).toHaveURL(/\/tests\/react\/$/);
  });

  test('données hostiles : aucune exécution, aucun lien piégé, infobulle en texte', async ({ page }) => {
    for (let i = 0; i < 3; i++) {
      await page.hover(`#h .hc-cell[data-index="${i}"]`);
      await page.click(`#h .hc-cell[data-index="${i}"]`);
    }
    await page.hover('#h .hc-cell[data-index="0"]');
    await expect(page.locator('.hc-tooltip.hc-show .tip')).toHaveText('<script>window.pw++</script>');
    expect(await page.evaluate(() => window.pw)).toBe(0);
    await expect(page.locator('#h .hc-cell[href]')).toHaveCount(0);
    expect(await page.evaluate(() => window.navs)).toEqual([]);
    // style-src : styles en ligne de react-dsfr, autorisés par la politique de la page
    const ours = (await page.evaluate(() => window.__violations)).filter((v) => !v.startsWith('style-src'));
    expect(ours).toEqual([]);
  });

  test('démontage complet : grille, infobulle et consigne retirées', async ({ page }) => {
    await page.hover('#a .hc-cell[data-index="1"]');
    await page.click('#toggle');
    await expect(page.locator('svg.hc-grid, .hc-tooltip, .hc-sr-only')).toHaveCount(0);
  });
});

test('rendu serveur : aucune donnée dans le HTML produit', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'exécuté côté Node : une seule fois suffit');
  const { render } = require('../react/dist/ssr.cjs');
  expect(render()).toBe('<div></div>');
});
