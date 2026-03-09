CREATE TABLE `poop_checkins` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`checkinAt` bigint NOT NULL,
	`mood` varchar(16) DEFAULT '💩',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `poop_checkins_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `water_checkins` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`checkinAt` bigint NOT NULL,
	`glasses` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `water_checkins_id` PRIMARY KEY(`id`)
);
