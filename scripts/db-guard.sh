#!/bin/sh
# Whether this build may write to its database (migrations, seed).
# Exit 0: it may. Exit 1: it must not, and says why. Exit 2: unknown, refused.
#
# 13/12/2026 (EBOS): Vercel preview builds ran `pnpm db:deploy && pnpm db:seed`
# against the production DATABASE_URL, so a pull request migrated production
# before it was merged. A preview build now writes to its database only when
# a separate preview base is declared: DATABASE_URL scoped to « Preview » in
# Vercel, plus PREVIEW_DATABASE_ISOLATED=1 scoped to « Preview » too.
# Local runs and CI (no VERCEL_ENV) are unchanged.
case "${VERCEL_ENV:-}" in
  production)
    exit 0 ;;
  preview|development)
    if [ "${PREVIEW_DATABASE_ISOLATED:-}" = "1" ]; then
      echo "[db] Build $VERCEL_ENV : base de prévisualisation déclarée isolée (PREVIEW_DATABASE_ISOLATED=1)."
      exit 0
    fi
    echo "[db] Build $VERCEL_ENV : migrations et seed ignorés, la base de production n'est jamais modifiée par une prévisualisation."
    exit 1 ;;
  "")
    if [ -n "${VERCEL:-}" ]; then
      echo "[db] Build Vercel sans VERCEL_ENV : environnement inconnu, migrations refusées." >&2
      exit 2
    fi
    exit 0 ;;
  *)
    echo "[db] VERCEL_ENV=$VERCEL_ENV inconnu : migrations refusées." >&2
    exit 2 ;;
esac
