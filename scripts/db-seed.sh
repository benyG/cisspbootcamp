#!/bin/sh
# Seeds the database, unless this is a preview build on the production base (scripts/db-guard.sh).
sh scripts/db-guard.sh
case $? in
  0) exec pnpm exec tsx prisma/seed.ts ;;
  1) exit 0 ;;
  *) exit 1 ;;
esac
