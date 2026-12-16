-- « Avec mon oui » after the security review of #198: validations presented by an agent, approved by Ben on his admin page (docs/VALIDATION-CONVERSATION.md §3).
-- The conversational code is withdrawn: its sealed secret, if one was enrolled, is deleted.

CREATE TABLE `mcp_approval_challenges` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ref` VARCHAR(40) NOT NULL,
    `client_id` VARCHAR(64) NOT NULL,
    `client_name` VARCHAR(120) NOT NULL,
    `items` JSON NOT NULL,
    `digest` CHAR(64) NOT NULL,
    `status` VARCHAR(12) NOT NULL DEFAULT 'open',
    `expires_at` DATETIME(3) NOT NULL,
    `decided_at` DATETIME(3) NULL,
    `results` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `mcp_approval_challenges_ref_key`(`ref`),
    INDEX `mcp_approval_challenges_status_expires_at_idx`(`status`, `expires_at`),
    INDEX `mcp_approval_challenges_client_id_idx`(`client_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

DELETE FROM `site_settings` WHERE `key` = 'mcp-approval-totp';
