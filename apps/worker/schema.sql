CREATE TABLE IF NOT EXISTS health_quantity (
	type TEXT NOT NULL,
	date TEXT NOT NULL,
	sum REAL,
	average REAL,
	minimum REAL,
	maximum REAL,
	PRIMARY KEY (type, date)
) STRICT, WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS health_category (
	type TEXT NOT NULL,
	date TEXT NOT NULL,
	value INTEGER NOT NULL,
	count INTEGER NOT NULL,
	minutes REAL NOT NULL,
	PRIMARY KEY (type, date, value)
) STRICT, WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS health_night (
	date TEXT PRIMARY KEY,
	spans TEXT NOT NULL CHECK (json_valid(spans))
) STRICT, WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS heart_rate (
	start INTEGER PRIMARY KEY,
	average REAL NOT NULL,
	minimum REAL NOT NULL,
	maximum REAL NOT NULL
) STRICT;

CREATE VIEW IF NOT EXISTS health_day AS
SELECT date, sum(step_count) AS step_count, sum(asleep_minutes) AS asleep_minutes,
	sum(apple_exercise_minutes) AS apple_exercise_minutes
FROM (
	SELECT date, sum AS step_count, NULL AS asleep_minutes, NULL AS apple_exercise_minutes
	FROM health_quantity WHERE type = 'HKQuantityTypeIdentifierStepCount'
	UNION ALL
	SELECT date, NULL, NULL, sum
	FROM health_quantity WHERE type = 'HKQuantityTypeIdentifierAppleExerciseTime'
	UNION ALL
	-- Health rounds each stage before it adds them up.
	SELECT date, NULL, round(minutes), NULL
	FROM health_category WHERE type = 'HKCategoryTypeIdentifierSleepAnalysis' AND value IN (1, 3, 4, 5)
)
GROUP BY date;

CREATE TABLE IF NOT EXISTS ledger (
	source TEXT NOT NULL,
	id TEXT NOT NULL,
	date TEXT NOT NULL,
	amount INTEGER NOT NULL,
	currency TEXT NOT NULL,
	description TEXT NOT NULL,
	category TEXT NOT NULL,
	created TEXT,
	settled TEXT,
	merchant TEXT,
	PRIMARY KEY (source, id)
) STRICT;

CREATE INDEX IF NOT EXISTS ledger_date ON ledger (date);

CREATE TABLE IF NOT EXISTS place (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	latitude REAL NOT NULL,
	longitude REAL NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS notice (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	text TEXT NOT NULL,
	until INTEGER
) STRICT;

CREATE TABLE IF NOT EXISTS hidden (
	section TEXT PRIMARY KEY
) STRICT;

CREATE TABLE IF NOT EXISTS layout (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	widgets TEXT NOT NULL CHECK (json_valid(widgets))
) STRICT;

CREATE TABLE IF NOT EXISTS report (
	part TEXT PRIMARY KEY,
	body TEXT NOT NULL CHECK (json_valid(body)),
	read_at INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS monzo_sign_in (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	state TEXT NOT NULL,
	expires INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS monzo (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	access_token TEXT NOT NULL,
	refresh_token TEXT NOT NULL,
	token_expires INTEGER NOT NULL,
	approved INTEGER NOT NULL DEFAULT 0,
	synced_at INTEGER,
	webhook_id TEXT,
	webhook_key_hash TEXT
) STRICT;

CREATE TABLE IF NOT EXISTS session (
	hash TEXT PRIMARY KEY,
	expires INTEGER NOT NULL
) STRICT;
