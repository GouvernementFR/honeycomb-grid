# Honeycomb Grid

Matrice d’alvéoles hexagonales pour visualiser des résultats de tests, aux couleurs du
[Système de design de l’État (DSFR)](https://www.systeme-de-design.gouv.fr/), accessible (RGAA)
et sans dépendance. Utilisable en JavaScript natif ou avec React / [react-dsfr](https://github.com/codegouvfr/react-dsfr).

**Démo :** `https://gouvernementfr.github.io/honeycomb-grid/` (après publication, voir plus bas).

## Contenu du dépôt

| Chemin | Rôle |
| --- | --- |
| `src/honeycomb-grid.js` | Librairie (module ES), **source à modifier** |
| `src/honeycomb-grid.d.ts` | Types TypeScript |
| `src/honeycomb-grid.css` | Feuille de style (CSP sans styles injectés) |
| `src/Honeycomb.tsx` | Composant React pour react-dsfr (Next.js ou SPA) |
| `dist/honeycomb-grid.js` | Module ES prêt à l’emploi (`import`) |
| `dist/honeycomb-grid.standalone.js` | Script classique (`<script src>`), expose `window.HoneycombGrid` |
| `dist/honeycomb-grid.d.ts`, `dist/honeycomb-grid.css` | Types et feuille de style |
| `docs/` | Site de démonstration publié par GitHub Pages |
| `scripts/` | Génération de `dist/` et mise à jour du DSFR, appelés par le `Makefile` |
| `tests/` | Tests unitaires (Node), navigateur (Playwright) et application React de test, voir « Tests et qualité » |
| `.github/` | Intégration continue et CodeQL (GitHub Actions), Dependabot, modèle de pull request |
| `SECURITY.md` | Politique de sécurité : comment signaler une faille |

`dist/` et les copies `docs/honeycomb-grid.standalone.js` et `docs/honeycomb-grid.css` sont
**générés** : ne les modifiez pas à la main. Après une modification de `src/` :

```sh
make build   # régénère dist/ et les copies de docs/
make check   # échoue si dist/ ou docs/ ne correspondent plus à src/ (à lancer en CI)
```

`make help` liste les commandes. Seul Node.js 18 ou plus est nécessaire, sans `npm install`.

## Versions utilisées

| Projet | Version | Utilisation dans ce dépôt | Dépôt |
| --- | --- | --- | --- |
| Système de design de l’État (DSFR) | `1.15.4` | Démo `docs/`, chargé depuis jsDelivr avec empreinte SRI | [GouvernementFR/dsfr](https://github.com/GouvernementFR/dsfr) |
| react-dsfr | `1.36.1` | Tests du composant React `<Honeycomb>` (dépendance de développement) | [codegouvfr/react-dsfr](https://github.com/codegouvfr/react-dsfr) |
| DSFR embarqué par react-dsfr | `1.14.2` | Styles de l’application React de test | [GouvernementFR/dsfr](https://github.com/GouvernementFR/dsfr) |

La librairie est donc testée avec deux versions du DSFR : celle de la démo et celle qu’embarque
react-dsfr. `make dsfr DSFR_VERSION=…` met à jour la première ; react-dsfr suit les mises à jour
proposées par Dependabot. Un test unitaire vérifie que ce tableau reste exact.

## Publier la démo sur GitHub Pages

1. Poussez le dépôt sur GitHub.
2. **Settings → Pages → Build and deployment** : *Source* = **Deploy from a branch**,
   branche `main`, dossier **`/docs`**, puis **Save**.
3. Cochez **Enforce HTTPS** sur la même page (connexion chiffrée obligatoire).
4. La démo est en ligne au bout d’une à deux minutes à l’adresse indiquée par GitHub.

La démo fonctionne dans un sous-chemin (`/honeycomb-grid/`) : tous les chemins sont relatifs et la
fiche de détail utilise le hash (`#test-12`), sans route serveur. Le fichier `docs/.nojekyll`
désactive le traitement Jekyll.

## Tester en local

La démo utilise la version standalone : `docs/index.html` s’ouvre directement dans le navigateur,
y compris en `file://`. Pour la servir comme sur GitHub Pages :

```sh
make serve   # http://localhost:8000 (autre port : make serve PORT=8080)
```

## Utilisation

Sans React, en module ES :

```html
<div id="qualif"></div>
<script type="module">
  import { HoneycombGrid } from './honeycomb-grid.js';
  new HoneycombGrid('#qualif', {
    ariaLabel: 'Résultats de la qualif desktop',
    cells: [
      { label: 1, tone: 'success', title: 'Test 1 : réussi', href: '/tests/1' },
      { label: 2, tone: 'error',   title: 'Test 2 : échec',  href: '/tests/2' },
    ],
  });
</script>
```

Sans React ni module ES (script classique, fonctionne aussi en `file://`) :

```html
<link rel="stylesheet" href="honeycomb-grid.css">
<div id="qualif"></div>
<script src="honeycomb-grid.standalone.js"></script>
<script src="mon-script.js"></script>
```

```js
// mon-script.js : window.HoneycombGrid est la classe, et porte aussi les autres exports
const { HoneycombGrid, dsfrTone } = window.HoneycombGrid;
new HoneycombGrid('#qualif', { injectStyles: false, ariaLabel: 'Résultats', cells: [/* … */] });
```

Copié dans un projet CommonJS, le même fichier se charge aussi avec `require()`.

Avec React / react-dsfr :

```tsx
<Honeycomb cells={cells} syncGroup="qualif" ariaLabel="Résultats de la qualif desktop"
  onNavigate={(href) => router.push(href)} />
```

### Synchroniser deux graphiques

Deux graphiques synchronisés se répondent : survoler (ou toucher, ou atteindre au clavier)
l’alvéole n° *i* de l’un met en évidence l’alvéole n° *i* de l’autre. C’est utile pour comparer
deux séries élément par élément, par exemple les mêmes tests sur desktop et sur mobile.

```html
<div id="desktop"></div>
<div id="mobile"></div>
<script type="module">
  import { HoneycombGrid } from './honeycomb-grid.js';

  const desktop = new HoneycombGrid('#desktop', { ariaLabel: 'Tests desktop', cells: cellsDesktop });
  const mobile = new HoneycombGrid('#mobile', { ariaLabel: 'Tests mobile', cells: cellsMobile });

  const unsync = HoneycombGrid.sync(desktop, mobile); // ou : desktop.syncWith(mobile)
  // plus tard, pour désactiver la synchronisation :
  // unsync();
</script>
```

- **Même nombre de cellules** : la correspondance se fait par position. Si les graphiques n’ont
  pas le même nombre de cellules, un avertissement est affiché dans la console.
- **Plus de deux graphiques** : `HoneycombGrid.sync(a, b, c)`. Chaque appel crée un groupe
  indépendant : `sync(a, b)` et `sync(c, d)` ne se mélangent pas.
- **Infobulle** : seul le graphique réellement survolé affiche son infobulle ; les autres
  se contentent de mettre l’alvéole en évidence. Pour montrer les deux valeurs, construisez
  l’infobulle avec `tooltipContent` (la démo affiche ainsi desktop et mobile dans la même bulle).
- **Réagir au survol** : `grid.on('hover', (index, cell) => …)` reçoit l’alvéole survolée
  (`null` en sortie), par exemple pour afficher un panneau de comparaison sous les graphiques.
- **Par programme** : `grid.highlight(i)` et `grid.clearHighlight()` mettent en évidence une
  alvéole sans émettre d’événement.
- **Avec React** : donnez le même `syncGroup` aux composants à synchroniser.

```tsx
<Honeycomb cells={cellsDesktop} syncGroup="comparaison" ariaLabel="Tests desktop" />
<Honeycomb cells={cellsMobile} syncGroup="comparaison" ariaLabel="Tests mobile" />
```

### Couleurs

Chaque cellule reçoit un **ton** (`tone`) qui pioche dans les couleurs du DSFR. Les couleurs
suivent automatiquement le thème clair ou sombre, sans redessiner le graphique. Sans DSFR chargé
sur la page, des valeurs de repli (thème clair) s’appliquent.

| `tone` | Usage | Pictogramme | Statut annoncé | Fond | Texte et contour | Repli (fond / survol / texte) |
| --- | --- | --- | --- | --- | --- | --- |
| `success` | Réussi | ✓ coche | « succès » | `--background-contrast-success` | `--text-default-success` | `#b8fec9` / `#46fd89` / `#18753c` |
| `error` | Échec | ✕ croix | « échec » | `--background-contrast-error` | `--text-default-error` | `#ffe9e9` / `#ffc5c5` / `#ce0500` |
| `warning` | Avertissement, instable | ! point d’exclamation | « avertissement » | `--background-contrast-warning` | `--text-default-warning` | `#ffe9e6` / `#ffc6bd` / `#b34000` |
| `info` | Information | i | « information » | `--background-contrast-info` | `--text-default-info` | `#e8edff` / `#c2d1ff` / `#0063cb` |
| `grey` | Neutre, ignoré (ton par défaut) | – tiret | aucun | `--background-contrast-grey` | `--text-mention-grey` | `#eeeeee` / `#d2d2d2` / `#666666` |
| tons illustratifs | Catégories sans notion de statut | aucun | aucun | `--background-contrast-<ton>` | `--text-label-<ton>` | valeurs du gris |

Le fond au survol utilise `--background-contrast-<ton>-hover` (avec `highlight: { hoverFill: true }`).

Tons illustratifs disponibles : `green-tilleul-verveine`, `green-bourgeon`, `green-emeraude`,
`green-menthe`, `green-archipel`, `blue-ecume`, `blue-cumulus`, `purple-glycine`, `pink-macaron`,
`pink-tuile`, `yellow-tournesol`, `yellow-moutarde`, `orange-terre-battue`, `brown-cafe-creme`,
`brown-caramel`, `brown-opera`, `beige-gris-galet` (liste exportée : `DSFR_TONES`).

La couleur n’est jamais seule à porter l’information (RGAA 3.1) : le pictogramme et le statut
inclus dans le nom accessible (« 12, échec ») la doublent.

#### Personnaliser les couleurs

Du plus simple au plus fin :

```js
new HoneycombGrid('#zone', {
  // 1. Ton par défaut des cellules sans tone, et ses couleurs
  defaultTone: 'blue-ecume',
  defaultFill: null,          // remplace le fond du ton par défaut
  defaultTextColor: null,     // remplace le texte du ton par défaut

  // 2. Contour : 'text' (couleur du texte de chaque cellule, recommandé) ou une couleur commune
  borderColor: 'var(--border-plain-blue-france)',
  borderWidth: 1,

  // 3. Statut annoncé aux lecteurs d'écran, par ton
  toneLabels: { success: 'réussi', error: 'en échec', warning: 'instable' },

  // 4. Effet de survol
  highlight: { hoverFill: true, dimOthers: 0.55, scale: 1.18 },

  cells: [
    { label: 1, tone: 'success' },
    // 5. Couleurs propres à une cellule : prioritaires sur le ton
    { label: 2, fill: '#fff3cd', fillHover: '#ffe69c', textColor: '#664d03', status: 'en cours' },
    // 6. Pictogramme imposé ('check', 'cross', 'warning', 'info', 'dash' ou 'none')
    { label: 3, tone: 'purple-glycine', symbol: 'info' },
  ],
});
```

- **Ordre de priorité** : `fill` / `textColor` de la cellule, puis son `tone`, puis
  `defaultFill` / `defaultTextColor`, puis `defaultTone`.
- **Formats acceptés** : hexadécimal (`#fff`, `#ffffff80`), nom de couleur (`red`),
  `rgb()` / `hsl()` / `oklch()`…, et `var(--jeton)` avec ou sans valeur de repli. Toute autre
  valeur (`url()`, `expression()`, `;`…) est refusée avec un avertissement dans la console, et
  la couleur du ton s’applique.
- **Changer une couleur du DSFR pour un seul graphique** : redéfinissez le jeton sur le
  conteneur, les alvéoles en héritent et le thème sombre reste géré si vous redéfinissez aussi
  le jeton sous `[data-fr-theme="dark"]` :

  ```css
  #zone { --background-contrast-success: #d1f5dc; --text-default-success: #0b5c2b; }
  ```

- **Sans pictogramme** : `symbols: false` (veillez alors à ce que le libellé ou le statut
  suffise à distinguer les cellules).
- **Contrastes** : avec des couleurs personnalisées, vérifiez un rapport d’au moins 4,5:1 entre
  le texte et le fond, et 3:1 pour le contour (RGAA 3.2 et 3.3). Les tons du DSFR les respectent.

Le guide d’intégration complet (options, accessibilité, sécurité, dépannage) peut être ajouté au
dépôt sous `GUIDE.md`.

## Tests et qualité

```sh
make install       # npm ci + Chromium pour Playwright (Node.js 22 ou plus)
make ci            # ESLint, types TypeScript, dist/ à jour, tests unitaires, shellcheck
make test-browser  # tests navigateur, tous les projets (ou PROJECT=chromium|firefox|webkit|mobile)
```

| Niveau | Outil | Ce qui est vérifié |
| --- | --- | --- |
| Qualité | ESLint (`eslint.config.js`) | Erreurs courantes, règles de sécurité (`eslint-plugin-security`, `eslint-plugin-no-unsanitized`), aucun `innerHTML` ni `eval` |
| Secrets | gitleaks (`make secrets`, job `secrets` de la CI) | Aucun secret (jeton, clé, mot de passe) dans tout l’historique Git ; bloquant : les tests navigateur ne démarrent pas sinon |
| Sécurité | CodeQL (`.github/workflows/codeql.yml`) | Analyse de sécurité du code (`security-extended`), résultats dans l’onglet *Security* de GitHub |
| Types | TypeScript (`tsconfig.json`) | `honeycomb-grid.d.ts`, le composant React et l’application React de test compilent en mode strict |
| Distribution | `make check` | `dist/` et `docs/` correspondent à `src/` |
| Unitaires | `node --test` (`tests/unit/`) | Calcul de la disposition, filtre des couleurs (y compris ReDoS), jetons DSFR, mêmes exports et mêmes options entre le code, les types et la version standalone |
| Librairie | Playwright (`tests/browser/library.spec.js`) | Rendu et disposition (`cellWidth`, `wrapToContainer`, 320 px), noms accessibles, tabulation et anneau de focus, clavier, survol et infobulle (WCAG 1.4.13), estompage, toucher, groupes de synchronisation, liens (dont un test différentiel de 4 000 variantes comparées à la résolution du navigateur), couleurs sans requête réseau, texte jamais inséré comme HTML, pollution de prototype, DOM clobbering, types exotiques |
| CSP | Playwright (`tests/browser/csp.spec.js`) | Politiques envoyées en en-tête HTTP : nonce, feuille externe sans nonce, Trusted Types ; aucune violation, et blocage effectif si le nonce manque |
| React | Playwright + esbuild (`tests/browser/react.spec.js`, `tests/react/`) | Application react-dsfr sous CSP et Trusted Types : mode strict, `syncGroup`, `onNavigate`, thème sombre, données hostiles, démontage, rendu serveur sans aucune donnée dans le HTML |
| Démo | Playwright + axe-core (`tests/browser/demo.spec.js`) | DSFR chargé (empreintes SRI valides), aucune erreur de console, de CSP ni de réponse HTTP, aucune erreur WCAG 2.2 AA détectée automatiquement (thèmes clair et sombre, infobulle affichée, fiche de détail), parcours avec retour par l’historique, pas de défilement horizontal sur mobile, ouverture en `file://` |

La CI (`.github/workflows/ci.yml`) exécute ces contrôles à chaque push sur `main`, à chaque
pull request et chaque lundi ; les tests navigateur ne démarrent qu’une fois les secrets, la
qualité et les tests unitaires validés. Pour qu’un échec bloque aussi la fusion, déclarez les jobs
comme vérifications obligatoires (**Settings → Branches → Branch protection rules → Require status
checks to pass**, au minimum « Secrets (gitleaks) »). gitleaks est téléchargé depuis ses
publications officielles, en version figée et avec vérification de l’empreinte SHA-256 ; Dependabot
ne le suit pas, sa mise à jour est manuelle (procédure en commentaire dans le workflow). Ils tournent sous Chromium, Firefox, WebKit (moteur de Safari) et un
mobile tactile émulé. Dependabot propose chaque semaine la mise à jour des actions (épinglées
par empreinte) et des outils de développement, avec un délai de 14 jours après chaque
publication pour écarter une version malveillante. Aucun script d’installation de dépendance
n’est exécuté : `npm ci --ignore-scripts` en CI, `allowScripts` en local (seul `esbuild` en
déclare un, inutile). La CI vérifie aussi les signatures du registre npm (`npm audit signatures`)
et échoue dès une vulnérabilité de gravité moyenne.

Les tests de la démo chargent le DSFR depuis jsDelivr. Sans accès réseau, pointez
`DSFR_LOCAL_DIST` vers le dossier `dist/` d’un paquet `@gouvfr/dsfr` de la même version :

```sh
DSFR_LOCAL_DIST=/chemin/vers/@gouvfr/dsfr/dist make test-browser
```

Les tests automatiques ne remplacent pas un audit RGAA : axe-core détecte une partie seulement
des critères.

## Signaler une faille

Voir la [politique de sécurité](SECURITY.md) : signalement privé par l’onglet **Security** du
dépôt, jamais par un ticket public.

## Sécurité de la démo

- **Aucun script ni style en ligne** : `index.html` charge `honeycomb-grid.standalone.js`, `demo.js`,
  `demo.css` et `honeycomb-grid.css`.
- **CSP en balise `<meta>`** (GitHub Pages ne permet pas d’envoyer d’en-têtes HTTP) :
  - scripts, styles, polices et images limités au site et au **chemin exact du DSFR** sur jsDelivr
    (`https://cdn.jsdelivr.net/npm/@gouvfr/dsfr@1.15.4/dist/`) : jsDelivr sert n’importe quel paquet
    npm ou dépôt GitHub, l’autoriser en entier rendrait la CSP contournable ;
  - Trusted Types imposés, et aucune politique Trusted Types ne peut être créée (`trusted-types 'none'`) ;
  - `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `connect-src 'self'`.
- **DSFR 1.15.4 depuis jsDelivr**, version figée et empreinte **SRI** : un fichier modifié sur le CDN
  serait refusé par le navigateur.
- **Limites liées à GitHub Pages** : sans en-têtes HTTP, la page ne peut pas interdire son
  intégration dans un cadre (`frame-ancestors`, `X-Frame-Options`) ni imposer `Referrer-Policy` ou
  `Permissions-Policy` côté serveur. La démo n’effectuant aucune action sensible, le risque de
  détournement de clic est jugé acceptable ; un hébergement qui envoie ces en-têtes reste préférable
  pour un usage en production.

Pour changer de version du DSFR, une commande met à jour `docs/index.html` (balises, empreintes et
CSP) et ce README. L’empreinte est calculée sur le paquet npm officiel, puis le script vérifie que
jsDelivr sert exactement le même fichier : un CDN compromis au moment de la mise à jour ne peut pas
faire figer un fichier malveillant (`npm`, `curl` et `openssl` requis) :

```sh
make dsfr DSFR_VERSION=1.15.4
```

Si la politique de votre organisation interdit les CDN, copiez `dist/` du paquet `@gouvfr/dsfr` dans
`docs/vendor/dsfr/`, pointez les deux balises vers ces fichiers et retirez le chemin jsDelivr
de la CSP.

## Points d’attention

- L’usage du DSFR et de la police Marianne est réservé aux sites de l’État.
- Chromium, Firefox et WebKit sont testés en CI ; Safari sur un vrai iPhone ou Mac et les lecteurs
  d’écran (NVDA, VoiceOver) restent à vérifier à la main.

## Crédits

Construit sur le [Système de design de l’État (DSFR)](https://github.com/GouvernementFR/dsfr)
et, pour le composant React, sur [react-dsfr](https://github.com/codegouvfr/react-dsfr).

## Licence

Code et documentation sous [Licence Ouverte Etalab 2.0](LICENSE.md) (identifiant SPDX `etalab-2.0`).
Le DSFR et la police Marianne, chargés depuis jsDelivr, restent soumis à leurs propres conditions
d’utilisation.
