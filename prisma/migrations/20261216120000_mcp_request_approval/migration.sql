-- Ben's approval, traced (docs/VALIDATION-CONVERSATION.md §3.4): his click in
-- the admin, or his 6-digit code relayed in a conversation (approve_request).
ALTER TABLE `mcp_requests`
  ADD COLUMN `approved_via` VARCHAR(8) NULL,
  ADD COLUMN `approval_client_id` VARCHAR(64) NULL,
  ADD COLUMN `approval_summary_sha` CHAR(64) NULL,
  ADD COLUMN `approval_words` TEXT NULL;
