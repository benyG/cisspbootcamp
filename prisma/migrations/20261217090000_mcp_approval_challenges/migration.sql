-- Ben approves « Avec mon oui » requests on an admin page, never through an agent (review of #198).
CREATE TABLE `mcp_approval_challenges` (
  `id` VARCHAR(32) NOT NULL,
  `client_id` VARCHAR(64) NOT NULL,
  `client_name` VARCHAR(120) NOT NULL,
  `requests` JSON NOT NULL,
  `status` VARCHAR(12) NOT NULL DEFAULT 'pending',
  `expires_at` DATETIME(3) NOT NULL,
  `approved_at` DATETIME(3) NULL,
  `receipt_hash` CHAR(64) NULL,
  `receipt_expires_at` DATETIME(3) NULL,
  `used_at` DATETIME(3) NULL,
  `revoked_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `mcp_approval_challenges_receipt_hash_key`(`receipt_hash`),
  INDEX `mcp_approval_challenges_status_created_at_idx`(`status`, `created_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
