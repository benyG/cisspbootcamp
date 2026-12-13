-- An agent amends its own pending request (Ben, 13/12): the tool that prepared it, and how often it was amended.
ALTER TABLE `mcp_requests` ADD COLUMN `tool` VARCHAR(64) NULL, ADD COLUMN `revisions` INTEGER NOT NULL DEFAULT 0;
