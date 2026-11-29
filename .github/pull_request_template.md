## Description

<!-- Ce que change cette demande de fusion, et pourquoi. -->

## Vérifications

- [ ] `make ci` et `make test-browser` passent (Chromium, Firefox, WebKit, mobile)
- [ ] `make build` lancé si `src/` a changé (`dist/` et `docs/` régénérés, jamais modifiés à la main)
- [ ] Accessibilité : navigation au clavier et lecteur d’écran vérifiés si l’interface change
- [ ] Sécurité : aucune donnée insérée avec `innerHTML` ; nouvelles entrées filtrées et testées
      (`tests/browser/library.spec.js`, section « sécurité »)
- [ ] Types (`src/honeycomb-grid.d.ts`) et README mis à jour si l’API change
