-- No-op (13/12/2026): this name was once a renamed copy of 20261213120000_mcp_request_revisions, which a
-- preview build had already applied; the copy failed (« Duplicate column name 'tool' ») and was recorded as
-- failed. scripts/db-deploy.sh marks it rolled back, and this empty step then applies cleanly.
SELECT 1;
