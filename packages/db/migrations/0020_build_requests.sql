CREATE TABLE `build_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`event_id` text NOT NULL,
	`user_id` text NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`details` text NOT NULL,
	`changes` text DEFAULT '[]' NOT NULL,
	`assigned_user_id` text,
	`paid_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`assigned_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `build_requests_status_idx` ON `build_requests` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `build_requests_event_idx` ON `build_requests` (`event_id`);--> statement-breakpoint
CREATE INDEX `build_requests_user_idx` ON `build_requests` (`user_id`);