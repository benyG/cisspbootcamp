-- Blog (SEO, 11/12/2026): one engine, two blogs (CISSP and Bâtisseur IA).
-- CreateTable
CREATE TABLE `blog_posts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `site` VARCHAR(8) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `description` VARCHAR(200) NOT NULL,
    `question` VARCHAR(240) NULL,
    `keyword` VARCHAR(120) NULL,
    `body` TEXT NOT NULL,
    `image_url` VARCHAR(500) NULL,
    `image_alt` VARCHAR(200) NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'draft',
    `publish_at` DATETIME(3) NULL,
    `origin` VARCHAR(16) NOT NULL DEFAULT 'ben',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `blog_posts_site_status_publish_at_idx`(`site`, `status`, `publish_at`),
    UNIQUE INDEX `blog_posts_site_slug_key`(`site`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

