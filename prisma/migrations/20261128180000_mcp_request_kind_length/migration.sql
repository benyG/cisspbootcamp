-- MCP parity (28/11): domain request kinds have longer names (up to 29 characters).
ALTER TABLE `mcp_requests` MODIFY `kind` VARCHAR(48) NOT NULL;
