-- Delegation (Ben, 28/11): who decided a request, and the validator's note.
ALTER TABLE `mcp_requests` ADD COLUMN `decided_by` VARCHAR(16) NULL,
    ADD COLUMN `review_note` TEXT NULL;

-- CreateIndex
CREATE INDEX `mcp_requests_decided_by_decided_at_idx` ON `mcp_requests`(`decided_by`, `decided_at`);
