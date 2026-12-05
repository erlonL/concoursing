CREATE TABLE `session_note` (
	`session_id` text NOT NULL,
	`question_id` text NOT NULL,
	`body` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`session_id`, `question_id`),
	FOREIGN KEY (`session_id`) REFERENCES `quiz_session`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `quiz_session` ADD `option_orders` text DEFAULT '{}' NOT NULL;