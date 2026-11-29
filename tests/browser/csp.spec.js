// Politiques de sécurité du navigateur envoyées en en-tête HTTP par tests/server.mjs :
// CSP stricte avec nonce, CSP sans nonce avec feuille externe, Trusted Types imposés.
import { test, expect } from '@playwright/test';

async function open(page, name) {
  await page.addInitScript(() => {
    window.__violations = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__violations.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.goto(`/tests/fixtures/${name}.html`);
  await page.waitForFunction(() => window.libReady);
}
const violations = (page) => page.evaluate(() => window.__violations);

test('CSP stricte avec nonce : styles injectés appliqués, aucune violation', async ({ page }) => {
  await open(page, 'csp-nonce');
  const display = await page.evaluate(() => {
    window.lib.HoneycombGrid.cspNonce = 'test123';
    new window.lib.HoneycombGrid('#a', { cells: [{ label: 1, tone: 'error' }] });
    return getComputedStyle(document.querySelector('.hc-focus')).display;
  });
  expect(display).toBe('none'); // la feuille injectée s'applique
  expect(await violations(page)).toEqual([]);
});

test('CSP sans nonce : sans la feuille, les styles injectés sont bloqués', async ({ page }) => {
  await open(page, 'csp-nonce');
  await page.evaluate(() => new window.lib.HoneycombGrid('#a', { count: 2 })); // nonce oublié
  await expect.poll(() => violations(page)).toContainEqual(expect.stringMatching(/^style-src/));
});

test('CSP sans nonce + feuille externe (injectStyles: false) : aucune violation', async ({ page }) => {
  await open(page, 'csp-external');
  const r = await page.evaluate(() => {
    new window.lib.HoneycombGrid('#a', { count: 4, injectStyles: false });
    return [getComputedStyle(document.querySelector('.hc-focus')).display, !document.getElementById('hc-grid-styles')];
  });
  expect(r).toEqual(['none', true]);
  expect(await violations(page)).toEqual([]);
});

test('Trusted Types imposés : aucune violation sur tout le cycle de vie', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Trusted Types non pris en charge par WebKit');
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, 'trusted-types');
  await page.evaluate(() => {
    const g = new window.lib.HoneycombGrid('#a', { cells: Array.from({ length: 10 }, (_, i) => ({ label: i, href: `/t/${i}`, tooltip: '<img src=x>' })) });
    g.focus(3);
    g.setCell(2, { tone: 'success' }); g.setOptions({ ratio: 2 }); g.destroy();
  });
  expect(await violations(page)).toEqual([]);
  expect(errors).toEqual([]);
});
