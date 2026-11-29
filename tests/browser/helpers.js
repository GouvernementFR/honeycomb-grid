// Outils partagés par les tests navigateur

/**
 * Attend la fin des transitions et animations CSS de la page (changement de thème, fondu de
 * l'infobulle, mise en évidence des alvéoles). Toute mesure de couleur ou analyse de contraste faite
 * avant lirait une valeur intermédiaire, d'autant plus souvent que la machine est lente (CI).
 */
export async function settle(page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
}
