CREATE TABLE `daily_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`child_id` integer NOT NULL,
	`at` text NOT NULL,
	`kind` text NOT NULL,
	`side` text,
	`duration_min` integer,
	`volume_ml` integer,
	`milk` text,
	`urine` integer,
	`stool` integer,
	`stool_aspect` text,
	`note` text,
	`created_by` integer,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `daily_logs_child_at` ON `daily_logs` (`child_id`,`at`);--> statement-breakpoint
ALTER TABLE `children` ADD `feeding_mode` text;