#!/bin/sh
# Passe la démo à une autre version du DSFR : version dans docs/index.html et le README,
# empreintes SRI recalculées depuis jsDelivr.
#   scripts/update-dsfr.sh 1.15.4
set -eu
V="${1:?usage : $0 <version du DSFR, ex. 1.15.4>}"
case "$V" in *[!0-9.]*|'') echo "Version invalide : $V" >&2; exit 1 ;; esac
cd "$(dirname "$0")/.."

for f in dsfr.min.css dsfr.module.min.js; do
  url="https://cdn.jsdelivr.net/npm/@gouvfr/dsfr@$V/dist/$f"
  tmp=$(mktemp)
  curl -fsSL "$url" -o "$tmp" || { rm -f "$tmp"; echo "Introuvable : $url" >&2; exit 1; }
  sri="sha384-$(openssl dgst -sha384 -binary "$tmp" | openssl base64 -A)"
  rm -f "$tmp"
  F="$f" V="$V" SRI="$sri" perl -pi -e \
    's{\@gouvfr/dsfr\@[0-9.]+/dist/\Q$ENV{F}\E" integrity="sha384-[^"]+"}{\@gouvfr/dsfr\@$ENV{V}/dist/$ENV{F}" integrity="$ENV{SRI}"}g' \
    docs/index.html
  echo "$f $sri"
done

# Mentions de la version dans les commentaires de la page et dans le README
V="$V" perl -pi -e 's{DSFR [0-9]+\.[0-9]+\.[0-9]+}{DSFR $ENV{V}}g' docs/index.html README.md
# Tableau « Versions utilisées » du README
V="$V" perl -pi -e 's{^(\| Système de design de l.{1,3}État \(DSFR\) \| `)[0-9.]+(`)}{$1$ENV{V}$2}' README.md
echo "DSFR $V : docs/index.html et README.md mis à jour."
