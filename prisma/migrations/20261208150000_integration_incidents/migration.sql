-- Integration error alerts (Ben, 08/12).
-- CreateTable
CREATE TABLE `integration_incidents` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `open_key` VARCHAR(64) NULL,
    `service` VARCHAR(32) NOT NULL,
    `cause` VARCHAR(32) NOT NULL,
    `source` VARCHAR(8) NOT NULL,
    `first_seen_at` DATETIME(3) NOT NULL,
    `last_seen_at` DATETIME(3) NOT NULL,
    `occurrences` INTEGER NOT NULL DEFAULT 1,
    `detail` VARCHAR(255) NULL,
    `fix` JSON NULL,
    `last_email_at` DATETIME(3) NULL,
    `email_count` INTEGER NOT NULL DEFAULT 0,
    `missed_email` BOOLEAN NOT NULL DEFAULT false,
    `resolved_at` DATETIME(3) NULL,
    `resolved_by` VARCHAR(8) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `integration_incidents_open_key_key`(`open_key`),
    INDEX `integration_incidents_service_resolved_at_idx`(`service`, `resolved_at`),
    INDEX `integration_incidents_resolved_at_idx`(`resolved_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
