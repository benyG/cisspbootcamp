-- The week's cycle (Ben, 08/12, lot 4).
-- CreateTable
CREATE TABLE `weekly_cycles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `week_key` VARCHAR(10) NOT NULL,
    `mode` VARCHAR(8) NOT NULL,
    `status` VARCHAR(10) NOT NULL DEFAULT 'active',
    `frame` JSON NOT NULL,
    `output` JSON NOT NULL,
    `plan` JSON NOT NULL,
    `measurements` JSON NOT NULL,
    `model` VARCHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `weekly_cycles_week_key_key`(`week_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
