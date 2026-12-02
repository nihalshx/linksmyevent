CREATE TABLE `page_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`content` text NOT NULL,
	`template_id` text NOT NULL,
	`template_version` text NOT NULL,
	`summary` text NOT NULL,
	`published_by` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`published_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `page_versions_event_idx` ON `page_versions` (`event_id`,`created_at`);