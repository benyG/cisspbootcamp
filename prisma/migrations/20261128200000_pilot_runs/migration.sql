-- Automatic pilot (Ben, 28/11): one row per run of the campaign agent.
-- CreateTable
CREATE TABLE `pilot_runs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `mode` VARCHAR(8) NOT NULL,
    `trigger` VARCHAR(8) NOT NULL DEFAULT 'cron',
    `status` VARCHAR(12) NOT NULL DEFAULT 'running',
    `report` TEXT NULL,
    `actions` JSON NULL,
    `error` VARCHAR(500) NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finished_at` DATETIME(3) NULL,

    INDEX `pilot_runs_started_at_idx`(`started_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
