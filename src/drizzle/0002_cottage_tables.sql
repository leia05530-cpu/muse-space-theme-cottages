DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE settings (
  id INTEGER PRIMARY KEY,
  nickname TEXT NOT NULL DEFAULT '',
  cottage_name TEXT NOT NULL DEFAULT '',
  favorite_theme TEXT NOT NULL DEFAULT 'hobbit',
  onboarded INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE state (
  id INTEGER PRIMARY KEY,
  coins INTEGER NOT NULL DEFAULT 600,
  pulls INTEGER NOT NULL DEFAULT 0,
  theme TEXT NOT NULL DEFAULT 'hobbit',
  weather TEXT NOT NULL DEFAULT 'sunny',
  season TEXT NOT NULL DEFAULT 'auto',
  last_claim TEXT NOT NULL DEFAULT '',
  english_done TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE collection (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item TEXT NOT NULL,
  rarity TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🎁',
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
