-- « Les deux » (Ben, 28/11): MiniMax clips as the background of an animation's scenes.
-- AlterTable
ALTER TABLE `marketing_videos` MODIFY `post_id` INTEGER NULL,
    ADD COLUMN `animation_id` INTEGER NULL;

-- CreateIndex
CREATE INDEX `marketing_videos_animation_id_idx` ON `marketing_videos`(`animation_id`);

-- AddForeignKey
ALTER TABLE `marketing_videos` ADD CONSTRAINT `marketing_videos_animation_id_fkey` FOREIGN KEY (`animation_id`) REFERENCES `marketing_animations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
