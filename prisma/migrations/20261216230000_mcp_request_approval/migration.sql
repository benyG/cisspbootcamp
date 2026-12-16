-- No-op (16/12/2026). A renamed copy of 20261216120000_mcp_request_approval
-- ran once on the preview database, after the original had already added the
-- columns, and failed on the duplicate column. It is kept here empty so that
-- scripts/db-deploy.sh can mark that failure rolled back and let it apply.
SELECT 1;
