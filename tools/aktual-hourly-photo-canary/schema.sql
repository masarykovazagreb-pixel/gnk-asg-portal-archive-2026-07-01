CREATE TABLE IF NOT EXISTS country_snapshot (
  edition TEXT PRIMARY KEY CHECK(edition='kanada'),
  content_json TEXT NOT NULL CHECK(json_valid(content_json)),
  content_hash TEXT NOT NULL,
  checked_at INTEGER NOT NULL,
  changed_at INTEGER NOT NULL
);
