#!/bin/sh
# Applies the Prisma migrations (Vercel production build and CI).
# A preview build does not touch the production base (scripts/db-guard.sh):
sh scripts/db-guard.sh
case $? in
  0) ;;
  1) exit 0 ;;
  *) exit 1 ;;
esac

# 17/12/2026, preview database only: the first version of #202 applied its own
# 20261217090000_mcp_approval_challenges there, so main's migration of the same name (#206) was skipped and
# the table kept the old columns. The repair drops that old table and its history row when it finds it
# (column `digest`), so migrate deploy below applies main's version; elsewhere it does nothing.
if [ "${VERCEL_ENV:-}" = "preview" ]; then
  pnpm exec prisma db execute --file scripts/preview-repair-approval-challenges.sql --schema prisma/schema.prisma || exit 1
fi

# 16/11/2026: the first version of 20261116090000_card_only used
# CAST(... AS JSON), which MariaDB (production) rejects; nothing was changed,
# but Prisma recorded the migration as failed and blocks every deploy after
# it. Marking it rolled back lets the corrected SQL run. On a database where
# it is not failed (CI, or once fixed) the command errors and is ignored.
pnpm exec prisma migrate resolve --rolled-back 20261116090000_card_only >/dev/null 2>&1 || true
# 13/12/2026: 20261213130000_mcp_request_revisions first ran as a renamed copy of a migration already
# applied, and failed on the duplicate column; it is now a no-op, marked rolled back here so it applies.
pnpm exec prisma migrate resolve --rolled-back 20261213130000_mcp_request_revisions >/dev/null 2>&1 || true
# 16/12/2026: same story for 20261216230000_mcp_request_approval (a renamed copy of
# 20261216120000_mcp_request_approval, run once on the preview database): now a no-op.
pnpm exec prisma migrate resolve --rolled-back 20261216230000_mcp_request_approval >/dev/null 2>&1 || true
# 17/12/2026: 20261217090000_publishing_registry was renamed 20261217100000_publishing_registry after the
# isolated preview database had applied it; a preview build of the rename could fail on the existing tables
# before the SQL became idempotent. Marking that failure rolled back lets the idempotent SQL run.
pnpm exec prisma migrate resolve --rolled-back 20261217100000_publishing_registry >/dev/null 2>&1 || true
exec pnpm exec prisma migrate deploy
