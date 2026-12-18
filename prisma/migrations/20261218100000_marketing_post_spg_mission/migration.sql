-- A post whose account the SPG serves (delegated or hybrid route) is handed to it as a publication mission:
-- its mission id is kept here, and the post is published when the SPG reports it so (18/12).
ALTER TABLE `marketing_posts` ADD COLUMN `spg_mission_id` VARCHAR(64) NULL;
