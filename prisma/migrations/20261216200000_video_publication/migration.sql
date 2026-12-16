-- The publication the studio prepares for each video (mission 2, piste 13).
-- AlterTable
ALTER TABLE `long_videos` ADD COLUMN `publication` JSON NULL;

-- AlterTable
ALTER TABLE `marketing_animations` ADD COLUMN `publication` JSON NULL;

