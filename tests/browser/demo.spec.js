// Démo publiée sur GitHub Pages (docs/) : chargement sans erreur sous CSP, accessibilité
// automatisée (axe-core, critères WCAG 2.2 AA, base technique du RGAA 4.1), parcours utilisateur.
// Le DSFR est chargé depuis jsDelivr : ces tests demandent un accès réseau, sauf si DSFR_LOCAL_DIST
// désigne le dossier dist/ d'un paquet @gouvfr/dsfr local (les requêtes vers le CDN sont alors servies
// depuis ce dossier ; les empreintes SRI doivent correspondre).
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { settle } from './helpers.js';

const DEMO = '/docs/index.html';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
// analyse une fois les transitions terminées : un contraste mesuré pendant un fondu est faux
const axe = async (page) => {
  await settle(page);
  return (await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations.map((v) => `${v.id} : ${v.help} (${v.nodes.length})`);
};

/** Sert le DSFR depuis DSFR_LOCAL_DIST au lieu du CDN, pour tester sans réseau. */
async function routeDsfrCdn(page) {
  const dist = process.env.DSFR_LOCAL_DIST;
  if (!dist) return;
  const types = { css: 'text/css', js: 'text/javascript', woff2: 'font/woff2', woff: 'font/woff', svg: 'image/svg+xml' };
  await page.route('https://cdn.jsdelivr.net/npm/@gouvfr/dsfr@*/dist/**', async (route) => {
    const rel = route.request().url().split('/dist/')[1].split('?')[0];
    const headers = { 'access-control-allow-origin': '*', 'content-type': types[rel.split('.').pop()] ?? 'application/octet-stream' };
    try { await route.fulfill({ status: 200, body: await readFile(resolve(dist, rel)), headers }); }
    catch { await route.fulfill({ status: 404, headers, body: '' }); }
  });
}

// Page complète (deux grilles de 96 alvéoles, tableau, DSFR) : l'analyse axe peut être lente
test.describe.configure({ timeout: 90_000 });

/**
 * Survole une alvéole après l'avoir amenée à l'écran : le défilement automatique de hover()
 * émet un événement scroll juste après le survol, qui referme volontairement l'infobulle.
 */
async function hoverCell(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  await locator.hover();
}

/** Charge la démo et relève les erreurs de console (dont les violations CSP) et les exceptions. */
async function open(page, url = DEMO) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (res) => { if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`); });
  await routeDsfrCdn(page);
  await page.goto(url);
  await expect(page.locator('#gridA .hc-cell')).toHaveCount(96);
  return errors;
}

test('se charge sans erreur ni violation de la CSP', async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator('#gridB .hc-cell')).toHaveCount(96);
  await expect(page.locator('#tbody tr')).toHaveCount(96);
  expect(errors).toEqual([]);
});

test('CSP : jsDelivr limité au DSFR, aucune politique Trusted Types ne peut être créée', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async () => {
    const blocked = [];
    document.addEventListener('securitypolicyviolation', (e) => blocked.push(e.effectiveDirective));
    const other = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/';
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = `${other}css/bootstrap.min.css`;
    const img = document.createElement('img'); img.src = `${other}../README.md`;
    document.head.append(link); document.body.append(img);
    let policy = 'créée';
    try { window.trustedTypes?.createPolicy('attaque', { createScriptURL: (u) => u }); } catch { policy = 'refusée'; }
    let script = 'acceptée';
    try { const sc = document.createElement('script'); sc.src = `${other}js/bootstrap.min.js`; } catch { script = 'refusée'; }
    await new Promise((ok) => setTimeout(ok, 500));
    return { blocked: [...new Set(blocked)].sort(), policy, script, hasTT: !!window.trustedTypes };
  });
  expect(r.blocked).toContain('img-src');
  expect(r.blocked).toContain('style-src-elem');
  if (r.hasTT) { // navigateurs qui appliquent Trusted Types
    expect([r.policy, r.script]).toEqual(['refusée', 'refusée']);
    expect(r.blocked).toEqual(expect.arrayContaining(['trusted-types', 'require-trusted-types-for']));
  }
});

test('DSFR chargé (empreintes SRI valides) : JavaScript et police Marianne', async ({ page }) => {
  await open(page);
  await expect.poll(() => page.evaluate(() => typeof window.dsfr)).toBe('function');
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain('Marianne');
});

test('aucune erreur d’accessibilité détectée automatiquement (WCAG 2.2 AA) @mobile', async ({ page }) => {
  await open(page);
  expect(await axe(page)).toEqual([]);
});

test('aucune erreur d’accessibilité avec l’infobulle affichée', async ({ page, isMobile }) => {
  test.skip(isMobile, 'survol à la souris');
  await open(page);
  await hoverCell(page, page.locator('#gridA .hc-cell[data-index="3"]'));
  await expect(page.locator('.hc-tooltip.hc-show')).toBeVisible();
  expect(await axe(page)).toEqual([]);
});

test('aucune erreur d’accessibilité en thème sombre', async ({ page }) => {
  await open(page);
  await page.locator('#themeBtn').click();
  await expect(page.locator('html')).toHaveAttribute('data-fr-theme', 'dark');
  // le pointeur resté sur le bouton afficherait son état « survolé », hors du périmètre testé
  await page.mouse.move(0, 0);
  expect(await axe(page)).toEqual([]);
});

test('aucune erreur d’accessibilité sur la fiche de détail', async ({ page }) => {
  await open(page);
  await page.goto(`${DEMO}#test-20`);
  await expect(page.locator('#detail-view h1')).toHaveText('Test n° 20');
  expect(await axe(page)).toEqual([]);
});

test('les réglages redessinent les deux grilles et le tableau', async ({ page }) => {
  await open(page);
  await page.locator('#count').fill('30');
  await expect(page.locator('#gridA .hc-cell')).toHaveCount(30);
  await expect(page.locator('#gridB .hc-cell')).toHaveCount(30);
  await expect(page.locator('#tbody tr')).toHaveCount(30);
});

test('ouvrir une alvéole affiche sa fiche, le retour rend le focus à l’alvéole', async ({ page, isMobile }) => {
  await open(page);
  await page.evaluate(() => document.querySelector('#gridA .hc-cell[data-index="11"]').focus());
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#test-12$/);
  await expect(page.locator('#detail-view h1')).toHaveText('Test n° 12');
  await expect(page.locator('#detail-view h1')).toBeFocused();
  await expect(page).toHaveTitle(/^Test n° 12 — Nid d’abeille/);
  await page.getByRole('link', { name: 'Retour au graphique' }).click();
  await expect(page.locator('#matrix-view')).toBeVisible();
  if (!isMobile) await expect(page.locator('#gridA .hc-cell[data-index="11"]')).toBeFocused();
});

test('survol synchronisé, clic, puis retour par l’historique du navigateur', async ({ page, isMobile }) => {
  test.skip(isMobile, 'survol à la souris');
  await open(page);
  await hoverCell(page, page.locator('#gridA .hc-cell[data-index="26"]'));
  await expect(page.locator('#gridB .hc-cell.hc-active')).toHaveAttribute('data-index', '26');
  await expect(page.locator('.hc-tooltip.hc-show')).toBeVisible();
  await page.locator('#gridA .hc-cell[data-index="26"]').click();
  await expect(page).toHaveURL(/#test-27$/);
  await expect(page.locator('#detail-view h1')).toHaveText('Test n° 27');
  await page.goBack();
  await expect(page.locator('#gridA .hc-cell[data-index="26"]')).toBeFocused();
});

test('pas de défilement horizontal sur mobile (RGAA 10.11) @mobile', async ({ page }) => {
  await open(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('les champs des réglages sont alignés', async ({ page, isMobile }) => {
  test.skip(isMobile, 'disposition sur plusieurs lignes');
  await page.setViewportSize({ width: 1400, height: 900 });
  await open(page);
  const tops = await page.locator('.hc-controls .fr-input, .hc-controls .fr-select').evaluateAll(
    (els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
});

test('s’ouvre aussi en file:// (version standalone)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'file:// vérifié sous Chromium');
  const errors = await open(page, pathToFileURL(resolve('docs/index.html')).href);
  expect(errors).toEqual([]);
});
