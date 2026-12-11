-- « Produire la vidéo finale »: the app mounts and renders on its own once the clips are ready.
ALTER TABLE `marketing_animations` ADD COLUMN `auto_render` VARCHAR(16) NULL;
