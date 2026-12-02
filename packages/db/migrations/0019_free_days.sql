ALTER TABLE `workspaces` ADD `free_started_at` text;--> statement-breakpoint
ALTER TABLE `workspaces` ADD `free_reminded` integer DEFAULT 0 NOT NULL;