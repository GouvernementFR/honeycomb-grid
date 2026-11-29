# Politique de sécurité

## Signaler une vulnérabilité

**N’ouvrez pas de ticket public** pour signaler une faille : elle serait visible de tous avant
d’être corrigée.

Utilisez le **signalement privé de GitHub** : onglet **Security** du dépôt, puis
**Report a vulnerability**. Seuls les responsables du dépôt voient votre signalement, et vous
pourrez échanger avec eux dans ce cadre confidentiel jusqu’à la publication du correctif.

Pour faciliter l’analyse, indiquez si possible :

- la partie concernée (librairie, version standalone, composant React, démo) et la version ou le
  commit ;
- le type de faille (injection de code, contournement du filtre de liens ou de couleurs, déni de
  service, etc.) ;
- les étapes pour la reproduire, idéalement avec une page ou des données de démonstration
  minimales ;
- l’impact selon vous, et une piste de correction si vous en avez une.

## Ce qui se passe ensuite

1. Votre signalement fait l’objet d’un accusé de réception, puis d’une analyse.
2. Si la faille est confirmée, un correctif est préparé avec un test qui la reproduit.
3. Le correctif est publié, accompagné d’un avis de sécurité GitHub qui vous crédite si vous le
   souhaitez.

Merci de laisser le temps de corriger avant toute divulgation publique.

## Périmètre

| Dans le périmètre | Hors périmètre (à signaler au projet concerné) |
| --- | --- |
| `src/` : librairie, types, feuille de style, composant React | Le DSFR lui-même : [GouvernementFR/dsfr](https://github.com/GouvernementFR/dsfr) |
| `dist/` : module ES et version standalone générés | react-dsfr : [codegouvfr/react-dsfr](https://github.com/codegouvfr/react-dsfr) |
| `docs/` : démo publiée (CSP, page, script de démonstration) | jsDelivr, GitHub Pages, navigateurs |
| `scripts/`, `.github/` : génération, mise à jour du DSFR, CI | Une application qui intègre la librairie sans respecter sa documentation (par exemple en naviguant vers `getCell(i).href`, qui est la donnée brute) |

## Versions maintenues

Seule la dernière version de la branche `main` reçoit des correctifs de sécurité.

## Mesures en place

La librairie est conçue pour recevoir des données non fiables : aucune insertion de HTML, liens et
couleurs filtrés, résistance à la pollution de prototype et au DOM clobbering, bornes contre le
déni de service. La CI vérifie à chaque modification l’absence de secrets (gitleaks), la sécurité
du code (ESLint, CodeQL), les dépendances (audit et signatures npm) et le comportement de la
librairie face à des données hostiles. Le détail figure dans le [README](README.md), sections
« Tests et qualité » et « Sécurité de la démo ».
