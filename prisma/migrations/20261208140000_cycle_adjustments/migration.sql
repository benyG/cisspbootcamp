-- AlterTable
ALTER TABLE `weekly_cycles` ADD COLUMN `reviews` JSON NULL;

-- CreateTable
CREATE TABLE `cycle_adjustments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `week_key` VARCHAR(10) NOT NULL,
    `day` VARCHAR(10) NOT NULL,
    `type` VARCHAR(10) NOT NULL,
    `change` JSON NOT NULL,
    `before` JSON NULL,
    `item_id` VARCHAR(8) NULL,
    `status` VARCHAR(10) NOT NULL,
    `reason` VARCHAR(300) NOT NULL,
    `decided_by` VARCHAR(8) NULL,
    `decided_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cycle_adjustments_week_key_status_idx`(`week_key`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
