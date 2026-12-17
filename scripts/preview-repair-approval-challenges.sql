-- Preview database only (scripts/db-deploy.sh): the first version of #202 applied its own
-- 20261217090000_mcp_approval_challenges there (columns ref, items, digest); main's migration of the same
-- name was then skipped. If that old table is found, drop it and its history row so main's version runs.
SET @old_challenges = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'mcp_approval_challenges' AND column_name = 'digest');
SET @repair = IF(@old_challenges > 0, 'DROP TABLE `mcp_approval_challenges`', 'DO 0');
PREPARE repair_stmt FROM @repair;
EXECUTE repair_stmt;
DEALLOCATE PREPARE repair_stmt;
DELETE FROM `_prisma_migrations` WHERE @old_challenges > 0 AND migration_name = '20261217090000_mcp_approval_challenges';
