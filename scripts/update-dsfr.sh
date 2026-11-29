#!/bin/sh
# Passe la démo à une autre version du DSFR : version dans docs/index.html (balises et CSP) et le README,
# empreintes SRI recalculées.
#   scripts/update-dsfr.sh 1.15.4
#
# Sécurité : l'empreinte est calculée sur le paquet npm officiel (npm vérifie son empreinte sha512
# publiée par le registre), puis le fichier servi par jsDelivr doit être identique octet pour octet.
# Un CDN compromis au moment de la mise à jour ne peut donc pas faire figer un fichier malveillant.
set -eu
V="${1:?usage : $0 <version du DSFR, ex. 1.15.4>}"
if ! printf '%s' "$V" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$'; then
  echo "Version invalide : $V (attendu : X.Y.Z)" >&2; exit 1
fi
cd "$(dirname "$0")/.."

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT INT TERM

npm pack "@gouvfr/dsfr@$V" --pack-destination "$WORK" --silent >/dev/null
tar -xzf "$WORK/gouvfr-dsfr-$V.tgz" -C "$WORK"

for f in dsfr.min.css dsfr.module.min.js; do
  pkg="$WORK/package/dist/$f"
  [ -f "$pkg" ] || { echo "Absent du paquet npm : dist/$f" >&2; exit 1; }
  url="https://cdn.jsdelivr.net/npm/@gouvfr/dsfr@$V/dist/$f"
  curl -fsSL --proto '=https' --tlsv1.2 "$url" -o "$WORK/cdn-$f" || { echo "Introuvable : $url" >&2; exit 1; }
  if ! cmp -s "$pkg" "$WORK/cdn-$f"; then
    echo "jsDelivr ne sert pas le même fichier que le paquet npm : $f. Abandon." >&2; exit 1
  fi
  sri="sha384-$(openssl dgst -sha384 -binary "$pkg" | openssl base64 -A)"
  F="$f" SRI="$sri" perl -pi -e \
    's{(\@gouvfr/dsfr\@[0-9.]+/dist/\Q$ENV{F}\E" integrity=")sha384-[^"]+"}{$1$ENV{SRI}"}g' \
    docs/index.html
  echo "$f $sri"
done

# Version : balises, CSP et commentaires de la page ; mentions et tableau « Versions utilisées » du README
V="$V" perl -pi -e 's{\@gouvfr/dsfr\@[0-9]+\.[0-9]+\.[0-9]+/}{\@gouvfr/dsfr\@$ENV{V}/}g; s{DSFR [0-9]+\.[0-9]+\.[0-9]+}{DSFR $ENV{V}}g' docs/index.html
V="$V" perl -pi -e 's{DSFR [0-9]+\.[0-9]+\.[0-9]+}{DSFR $ENV{V}}g' README.md
V="$V" perl -pi -e 's{^(\| Système de design de l.{1,3}État \(DSFR\) \| `)[0-9.]+(`)}{$1$ENV{V}$2}' README.md
echo "DSFR $V : docs/index.html (balises, empreintes SRI, CSP) et README.md mis à jour."
