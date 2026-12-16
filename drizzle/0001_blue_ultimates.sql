CREATE TABLE `atlas_items` (
	`id` varchar(36) NOT NULL,
	`owner_hash` varchar(64) NOT NULL,
	`kind` varchar(16) NOT NULL,
	`payload` json NOT NULL,
	`version` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `atlas_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `atlas_owner_kind` ON `atlas_items` (`owner_hash`,`kind`);