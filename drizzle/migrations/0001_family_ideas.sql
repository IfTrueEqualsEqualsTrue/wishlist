-- Gift ideas added by relatives. drizzle-kit leaves out ON DELETE here, so it is written by hand.
ALTER TABLE `items` ADD `suggested_by` text REFERENCES participants(id) ON DELETE cascade;
