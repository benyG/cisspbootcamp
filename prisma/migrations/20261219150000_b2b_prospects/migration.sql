-- Outbound B2B prospect files and commercial library (19/12/2026). Additive only.
-- Rollback: DROP TABLE `prospects`; DROP TABLE `prospect_suppressions`;
--   ALTER TABLE `documents` DROP COLUMN `approved_at`, DROP COLUMN `sha256`, DROP COLUMN `version`, DROP COLUMN `language`;
ALTER TABLE `documents` ADD COLUMN `approved_at` DATETIME(3) NULL,
    ADD COLUMN `sha256` VARCHAR(64) NULL,
    ADD COLUMN `version` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `language` VARCHAR(5) NOT NULL DEFAULT 'fr';

CREATE TABLE `prospects` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `brand_id` VARCHAR(10) NOT NULL,
    `status` VARCHAR(10) NOT NULL DEFAULT 'research',
    `organization` VARCHAR(160) NOT NULL,
    `domain` VARCHAR(120) NOT NULL,
    `country` VARCHAR(2) NOT NULL,
    `sector` VARCHAR(120) NULL,
    `org_source_url` VARCHAR(500) NOT NULL,
    `org_source_date` VARCHAR(10) NOT NULL,
    `need` TEXT NOT NULL,
    `need_status` VARCHAR(12) NOT NULL DEFAULT 'hypothesis',
    `contact_name` VARCHAR(120) NULL,
    `contact_role` VARCHAR(120) NULL,
    `contact_email` VARCHAR(180) NULL,
    `contact_source_url` VARCHAR(500) NULL,
    `contact_verified_at` DATETIME(3) NULL,
    `score` INTEGER NOT NULL DEFAULT 0,
    `score_reasons` JSON NULL,
    `legal_basis` VARCHAR(40) NULL,
    `offer_code` VARCHAR(40) NULL,
    `email_subject` VARCHAR(160) NULL,
    `email_body` TEXT NULL,
    `attachments` JSON NULL,
    `blocked_reasons` JSON NULL,
    `approved_hash` VARCHAR(64) NULL,
    `request_id` INTEGER NULL,
    `sent_at` DATETIME(3) NULL,
    `provider_id` VARCHAR(120) NULL,
    `delivery` VARCHAR(12) NULL,
    `unsubscribe_token` VARCHAR(64) NOT NULL,
    `dedupe_key` VARCHAR(255) NOT NULL,
    `notes` TEXT NULL,
    `created_by` VARCHAR(120) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `prospects_unsubscribe_token_key`(`unsubscribe_token`),
    UNIQUE INDEX `prospects_dedupe_key_key`(`dedupe_key`),
    INDEX `prospects_brand_id_status_idx`(`brand_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `prospect_suppressions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `hash` VARCHAR(64) NOT NULL,
    `reason` VARCHAR(20) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `prospect_suppressions_hash_key`(`hash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
