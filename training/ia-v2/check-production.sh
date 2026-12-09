#!/usr/bin/env bash
# Read-only smoke checks. Use deployed hostnames by default.
set -euo pipefail

ia_origin=${1:-https://batisseur-ia.com}
admin_origin=${2:-https://www.cisspbootcamp.online}
assets=$(mktemp -d)
trap 'rm -rf "$assets"' EXIT

request() {
  curl -sS --max-time 25 --retry 2 --retry-delay 1 \
    -D "$assets/headers" -o "$assets/body" -w '%{http_code}' "$1"
}

expect_page() {
  local path=$1 marker=$2 status
  status=$(request "$ia_origin$path")
  if [[ $status != 200 ]] || ! rg -qi -- "$marker" "$assets/body"; then
    printf 'Échec: %s (HTTP %s, contenu attendu: %s)\n' "$path" "$status" "$marker" >&2
    return 1
  fi
  printf 'OK %s HTTP %s\n' "$path" "$status"
}

expect_missing() {
  local path=$1 status
  status=$(request "$ia_origin$path")
  if [[ $status != 404 ]]; then
    printf 'Échec: %s (HTTP %s, attendu 404)\n' "$path" "$status" >&2
    return 1
  fi
  printf 'OK %s HTTP %s\n' "$path" "$status"
}

expect_page / 'Bâtisseur IA'
expect_page /entreprises 'processus métiers'
expect_page /guide 'Préparer votre première journée'
expect_page /diagnostic 'diagnostic'
expect_missing /calendrier/recette-jeton-inexistant-2026/skill/2
rg -qi '^cache-control:.*no-store' "$assets/headers"
archive=$(node -p 'require("./training/ia-v2/skills-manifest.json")[0].file')
expect_missing "/training/ia-v2/dist/$archive"

status=$(request "$admin_origin/admin/bibliotheque/skill/2")
case "$status" in
  302|303|307|308) rg -qi '^location:.*\/admin\/connexion' "$assets/headers" ;;
  401|404) ;;
  *) printf 'Échec: accès anonyme formateur HTTP %s\n' "$status" >&2; exit 1 ;;
esac
printf 'OK archive formateur anonyme HTTP %s\n' "$status"
