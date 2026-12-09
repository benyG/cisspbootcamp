#!/usr/bin/env bash
# Read-only smoke checks. Use deployed hostnames by default.
set -euo pipefail

ia_origin=${1:-https://batisseur-ia.com}
admin_origin=${2:-https://www.cisspbootcamp.online}
assets=$(mktemp -d)
trap 'rm -rf "$assets"' EXIT

fail() {
  printf '::error::%s\n' "$*" >&2
  return 1
}

request() {
  curl -sS --max-time 25 --retry 2 --retry-delay 1 "$@" \
    -D "$assets/headers" -o "$assets/body" -w '%{http_code}'
}

expect_page() {
  local path=$1 marker=$2 status
  status=$(request --location --max-redirs 4 "$ia_origin$path") || fail "$path : connexion HTTP impossible"
  if [[ $status != 200 ]] || ! grep -Fqi -- "$marker" "$assets/body"; then
    fail "$path : HTTP $status, contenu attendu « $marker »"
  fi
  printf 'OK %s HTTP %s\n' "$path" "$status"
}

expect_missing() {
  local path=$1 status
  status=$(request --location --max-redirs 4 "$ia_origin$path") || fail "$path : connexion HTTP impossible"
  if [[ $status != 404 ]]; then
    fail "$path : HTTP $status, attendu 404"
  fi
  printf 'OK %s HTTP %s\n' "$path" "$status"
}

expect_page / 'Bâtisseur IA'
expect_page /entreprises 'processus métiers'
expect_page /guide 'Préparer votre première journée'
expect_page /diagnostic 'diagnostic'
expect_missing /calendrier/recette-jeton-inexistant-2026/skill/2
grep -qi '^cache-control:.*no-store' "$assets/headers" || fail 'Archive calendrier : en-tête no-store absent'
archive=$(node -p 'require("./training/ia-v2/skills-manifest.json")[0].file')
expect_missing "/training/ia-v2/dist/$archive"

admin_path=/admin/bibliotheque/skill/2
status=$(request "$admin_origin$admin_path") || fail 'Archive formateur : connexion HTTP impossible'
case "$status" in
  302|303|307|308)
    if ! grep -qi '^location:.*\/admin\/connexion' "$assets/headers"; then
      status=$(request --location --max-redirs 4 "$admin_origin$admin_path") || fail 'Archive formateur : redirection impossible'
      if [[ $status != 200 ]] || ! grep -Fqi 'Se connecter avec Google' "$assets/body"; then
        fail "Archive formateur : la redirection HTTP $status ne mène pas à la connexion"
      fi
    fi
    ;;
  401|404) ;;
  *) fail "Archive formateur anonyme : HTTP $status" ;;
esac
printf 'OK archive formateur anonyme HTTP %s\n' "$status"
