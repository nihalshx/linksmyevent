CREATE TABLE `reply_emails` (
	`event_id` text PRIMARY KEY NOT NULL,
	`mode` text DEFAULT 'daily' NOT NULL,
	`also_to` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade
);
