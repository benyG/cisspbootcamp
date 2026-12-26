-- The studio's orders (production-order.v1): what a product, or this site's own writers, asked the studio to make.
-- One row per order, so that one order is never produced twice.
CREATE TABLE `studio_orders` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_id` VARCHAR(80) NOT NULL,
    `origin` VARCHAR(10) NOT NULL,
    `brand_id` VARCHAR(40) NOT NULL,
    `format` VARCHAR(12) NOT NULL,
    `doc` JSON NOT NULL,
    `status` VARCHAR(15) NOT NULL DEFAULT 'requested',
    `told` VARCHAR(15) NOT NULL DEFAULT 'requested',
    `note` VARCHAR(500) NULL,
    `estimate_usd` DOUBLE NULL,
    `cost_usd` DOUBLE NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `retries` INTEGER NOT NULL DEFAULT 0,
    `producing_at` DATETIME(3) NULL,
    `animation_id` INTEGER NULL,
    `long_video_id` INTEGER NULL,
    `image_id` INTEGER NULL,
    `asset_ref` VARCHAR(200) NULL,
    `asset_sha256` CHAR(64) NULL,
    `started_at` DATETIME(3) NULL,
    `finished_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `studio_orders_order_id_key`(`order_id`),
    INDEX `studio_orders_status_idx`(`status`),
    INDEX `studio_orders_brand_id_started_at_idx`(`brand_id`, `started_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
