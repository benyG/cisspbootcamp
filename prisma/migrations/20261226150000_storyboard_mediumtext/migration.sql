-- A story drawn by Claude carries the code of every plan (up to 8,000 characters each): past 64 KB the save failed
-- and drawings already paid for were lost (Ben, 26/12). Widening only: no row changes.
ALTER TABLE `marketing_animations` MODIFY `storyboard` MEDIUMTEXT NOT NULL;
