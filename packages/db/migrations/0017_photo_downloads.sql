ALTER TABLE `exports` ADD `kind` text DEFAULT 'everything' NOT NULL;--> statement-breakpoint
ALTER TABLE `exports` ADD `event_id` text REFERENCES events(id) ON DELETE cascade;